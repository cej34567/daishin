import { isSpecialSource } from "./types.ts";

// 테이블·컬럼 이름: 앞뒤 공백 제거 후 대문자. SCHEMA.TABLE 형태는 그대로 둔다.
export function normalizeName(name: string): string {
  return name.trim().toUpperCase();
}

// 원천 컬럼: (상수)·(화면입력)·(파라미터)는 값·식·파라미터 이름이므로 대소문자를 유지한다.
export function normalizeSourceColumn(sourceTable: string, sourceColumn: string): string {
  return isSpecialSource(sourceTable.trim()) ? sourceColumn.trim() : normalizeName(sourceColumn);
}
