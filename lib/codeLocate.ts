// 로직 원문에서 대상 컬럼이 적재되는 줄 찾기 (규칙, AI 사용 안 함)
// 1) 대상 테이블에 쓰는 문장(INSERT INTO / UPDATE / MERGE INTO) 시작 줄을 찾고
// 2) 그 줄부터 컬럼 이름이 처음 나오는 줄. 없으면 원문 전체에서 처음 나오는 줄. 못 찾으면 -1
export function findLoadLine(text: string, table: string, column: string): number {
  if (!column) return -1;
  const lines = text.split(/\r?\n/);
  const columnRe = new RegExp(`\\b${escape(column)}\\b`, "i");
  const writeRe = new RegExp(`\\b(INSERT\\s+INTO|UPDATE|MERGE\\s+INTO)\\s+${escape(table)}\\b`, "i");

  for (let start = 0; start < lines.length; start++) {
    if (!writeRe.test(lines[start])) continue;
    for (let i = start; i < lines.length; i++) {
      if (columnRe.test(lines[i])) return i;
    }
  }
  return lines.findIndex((line) => columnRe.test(line));
}

function escape(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
