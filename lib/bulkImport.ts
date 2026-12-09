// 로직 일괄 등록 파일(JSON) 읽기·저장. AI를 쓰지 않고 파일에 있는 매핑을 그대로 저장한다
// 형식: [{ name, type, sql_text, java_text, mappings: [{ target_table, target_column, source_table, source_column, transform, snippet }] }]
import { z } from "zod";
import { listLogics, saveLogic } from "./store.ts";
import type { MappingRow } from "./types.ts";

const mappingSchema = z.object({
  target_table: z.string().min(1),
  target_column: z.string().min(1),
  source_table: z.string().min(1),
  source_column: z.string(),
  transform: z.string().nullish(),
  snippet: z.string().nullish(),
});

const logicSchema = z.object({
  name: z.string().trim().min(1),
  type: z.enum(["PROCEDURE", "WAS", "BATCH"]),
  sql_text: z.string(),
  java_text: z.string().nullish(),
  mappings: z.array(mappingSchema),
});

const fileSchema = z.array(logicSchema).min(1);

export type BulkLogic = z.infer<typeof logicSchema>;

export class BulkFileError extends Error {}

// 파일 내용 검사. 형식이 틀리면 BulkFileError (몇 번째 로직이 왜 틀렸는지)
export function parseBulkFile(text: string): BulkLogic[] {
  let data: unknown;
  try {
    data = JSON.parse(text.replace(/^﻿/, ""));
  } catch {
    throw new BulkFileError("JSON 형식이 아닙니다.");
  }
  const result = fileSchema.safeParse(data);
  if (!result.success) {
    const issue = result.error.issues[0];
    const where = typeof issue.path[0] === "number" ? `${issue.path[0] + 1}번째 로직` : "파일";
    throw new BulkFileError(`${where}의 형식이 맞지 않습니다. (${issue.path.slice(1).join(".") || "목록"})`);
  }
  const names = new Set<string>();
  for (const logic of result.data) {
    if (names.has(logic.name)) throw new BulkFileError(`로직 이름이 파일 안에서 중복됩니다: ${logic.name}`);
    names.add(logic.name);
  }
  return result.data;
}

function toRows(logic: BulkLogic): MappingRow[] {
  return logic.mappings.map((m) => ({
    targetTable: m.target_table,
    targetColumn: m.target_column,
    sourceTable: m.source_table,
    sourceColumn: m.source_column,
    transform: m.transform ?? "",
    snippet: m.snippet ?? "",
  }));
}

// 저장: 같은 이름의 로직이 있으면 덮어쓴다(그 로직의 매핑을 지우고 새로 넣음)
export async function importLogics(items: BulkLogic[]): Promise<{ added: number; replaced: number; mappings: number }> {
  const existing = new Map((await listLogics()).map((l) => [l.name, l.id]));
  let added = 0;
  let replaced = 0;
  let mappings = 0;
  for (const logic of items) {
    const id = existing.get(logic.name);
    const result = await saveLogic(
      { id, name: logic.name, type: logic.type, sqlText: logic.sql_text, javaText: logic.type === "WAS" ? logic.java_text ?? "" : null },
      toRows(logic),
    );
    if (id === undefined) added++;
    else replaced++;
    mappings += result.mappingCount;
  }
  return { added, replaced, mappings };
}

