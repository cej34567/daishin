import { z } from "zod";
import { askJson, describeError } from "@/lib/ai";
import { normalizeName, normalizeSourceColumn } from "@/lib/normalize";
import type { MappingRow } from "@/lib/types";

export const maxDuration = 60;

const MAX_LENGTH = 300_000;

const RequestSchema = z.object({
  type: z.enum(["PROCEDURE", "WAS", "BATCH"]),
  sqlText: z.string().min(1),
  javaText: z.string().nullable().optional(),
});

// CLAUDE.md 4. 매핑 추출 응답 형식
const ResponseSchema = z.object({
  mappings: z.array(
    z.object({
      target_table: z.string(),
      target_column: z.string(),
      sources: z.array(z.object({ table: z.string(), column: z.string() })),
      transform: z.string().nullable().optional(),
      snippet: z.string().nullable().optional(),
    }),
  ),
});

const SYSTEM_PROMPT = `You extract column-level data lineage from Oracle ETL logic (PL/SQL procedures, batch SQL, MyBatis XML with Java).

For every column that the logic writes (INSERT, UPDATE SET, MERGE), list where its value comes from.

Rules:
- target_table / target_column: the table and column being written. Use the real table name, not an alias.
- sources: every column that feeds the value, as { "table", "column" } with real table names (resolve aliases). A value computed from several columns lists each of them. Include sources from later UPDATE/MERGE statements that change the same target column.
- Columns used only in WHERE, JOIN ON or GROUP BY conditions are not sources.
- Non-table sources use these exact table values:
  - "(상수)" for literals, SYSDATE, sequences and similar; column = the value or expression.
  - "(화면입력)" for values coming from the WAS screen (e.g. MyBatis #{param}); column = the parameter name. If Java code derives the parameter from another input (e.g. dto.getAge()), use the original input name (e.g. "age").
  - "(파라미터)" for procedure input parameters; column = the parameter name.
- transform: short description of how the value is computed (functions, aggregation, conditions). Empty string if copied as is.
- snippet: the short piece of code that produces the value (one or two lines).
- Table and column names may be masked; keep them exactly as written.
- Do not invent columns that are not in the code.

Respond with JSON only, no other text, in this exact shape:
{"mappings":[{"target_table":"TB_B001","target_column":"TOT_AMT","sources":[{"table":"TB_A001","column":"AMT"}],"transform":"SUM(AMT) GROUP BY CUST_ID","snippet":"SUM(A.AMT)"}]}
If nothing is written, respond with {"mappings":[]}.`;

function buildUserContent(type: string, sqlText: string, javaText: string | null | undefined): string {
  const parts = [`Logic type: ${type}`, "<sql>", sqlText, "</sql>"];
  if (type === "WAS" && javaText?.trim()) parts.push("<java>", javaText, "</java>");
  return parts.join("\n");
}

// sources 하나마다 1행으로 펼친다
function toRows(data: z.infer<typeof ResponseSchema>): MappingRow[] {
  return data.mappings.flatMap((m) =>
    m.sources.map((s) => ({
      targetTable: normalizeName(m.target_table),
      targetColumn: normalizeName(m.target_column),
      sourceTable: normalizeName(s.table),
      sourceColumn: normalizeSourceColumn(s.table, s.column),
      transform: m.transform ?? "",
      snippet: m.snippet ?? "",
    })),
  );
}

export async function POST(request: Request) {
  const body = RequestSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ error: "invalid_request" }, { status: 400 });

  const { type, sqlText, javaText } = body.data;
  if (sqlText.length + (javaText?.length ?? 0) > MAX_LENGTH) {
    return Response.json({ error: "too_long" }, { status: 413 });
  }

  try {
    const data = await askJson(SYSTEM_PROMPT, buildUserContent(type, sqlText, javaText), ResponseSchema);
    return Response.json({ mappings: toRows(data) });
  } catch (error) {
    console.error("analyze failed:", describeError(error));
    return Response.json({ error: "analyze_failed" }, { status: 502 });
  }
}
