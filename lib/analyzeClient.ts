// 브라우저에서 /api/analyze 호출 (화면 2 분석, 화면 3 영향도에서 함께 사용)
import type { LogicType, MappingRow } from "./types";

export async function requestAnalysis(type: LogicType, sqlText: string, javaText: string): Promise<MappingRow[]> {
  const response = await fetch("/api/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type, sqlText, javaText: type === "WAS" ? javaText : null }),
  });
  if (!response.ok) throw new Error(`analyze ${response.status}`);
  const data = (await response.json()) as { mappings: MappingRow[] };
  return data.mappings;
}
