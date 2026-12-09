// AI 호출 공통 함수. 서버(API 라우트)에서만 import 한다.
import Anthropic from "@anthropic-ai/sdk";
import type { z } from "zod";

const DEFAULT_MODEL = "claude-sonnet-5-5";

// 거절(refusal) 시 서버 쪽 대체 모델로 자동 재시도하는 기능을 지원하는 모델
const FALLBACK_MODELS = new Set([
  "claude-sonnet-5-5",
  "claude-opus-5-5",
  "claude-opus-5",
  "claude-fable-5-1",
  "claude-fable-5-2",
]);

export class AiError extends Error {}

let client: Anthropic | null = null;
function getClient(): Anthropic {
  if (!client) client = new Anthropic();
  return client;
}

function modelName(): string {
  return process.env.ANTHROPIC_MODEL?.trim() || DEFAULT_MODEL;
}

// 응답 글에서 JSON 객체 부분만 꺼낸다 (```json 감싸기 대비)
function extractJson(text: string): unknown {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) throw new AiError("JSON not found");
  return JSON.parse(text.slice(start, end + 1));
}

async function callOnce(system: string, userContent: string): Promise<string> {
  const model = modelName();
  const useFallback = FALLBACK_MODELS.has(model);

  const stream = getClient().beta.messages.stream({
    model,
    max_tokens: 64000,
    system,
    messages: [{ role: "user", content: userContent }],
    output_config: { effort: "medium" },
    ...(useFallback ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
  });
  const message = await stream.finalMessage();

  if (message.stop_reason === "refusal") throw new AiError("refusal");
  if (message.stop_reason === "max_tokens") throw new AiError("max_tokens");

  return message.content
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("");
}

// JSON만 받도록 지시한 뒤 zod로 검사. 실패하면 1회 재시도
export async function askJson<T>(system: string, userContent: string, schema: z.ZodType<T>): Promise<T> {
  let lastError: unknown = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const text = await callOnce(system, userContent);
      const parsed = schema.safeParse(extractJson(text));
      if (parsed.success) return parsed.data;
      lastError = new AiError("schema mismatch");
    } catch (error) {
      // 키 없음·인증 실패는 다시 해도 같으므로 바로 중단
      if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) throw error;
      lastError = error;
    }
  }
  throw lastError instanceof Error ? lastError : new AiError("unknown");
}

// 로그에는 원문을 남기지 않고 오류 종류만 남긴다
export function describeError(error: unknown): string {
  if (error instanceof Anthropic.APIError) return `${error.constructor.name} ${error.status ?? ""}`.trim();
  if (error instanceof Error) return `${error.constructor.name}: ${error.message}`;
  return "unknown error";
}
