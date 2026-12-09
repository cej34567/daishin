// 흐름 연결·탐색 규칙 (AI 사용 안 함). CLAUDE.md 5. 그래프 규칙
import type { FlowData, FlowEdge, FlowNode, LogicType } from "./types.ts";
import { isSpecialSource } from "./types.ts";
import type { MappingRecord } from "./store.ts";

export type LogicInfo = { name: string; type: LogicType };

export function columnId(table: string, column: string): string {
  return `${table}.${column}`;
}

const targetId = (m: MappingRecord) => columnId(m.target_table, m.target_column);
const sourceId = (m: MappingRecord) => columnId(m.source_table, m.source_column);

// 검색 대상: 저장된 매핑에 나오는 모든 테이블.컬럼 (특수 원천 제외)
export function listColumns(mappings: MappingRecord[]): string[] {
  const set = new Set<string>();
  for (const m of mappings) {
    set.add(targetId(m));
    if (!isSpecialSource(m.source_table)) set.add(sourceId(m));
  }
  return [...set].sort();
}

// 검색: `테이블.컬럼` 또는 컬럼명 일부. 대소문자 무시
export function searchColumns(mappings: MappingRecord[], query: string): string[] {
  const keyword = query.trim().toUpperCase();
  if (!keyword) return [];
  return listColumns(mappings).filter((id) => {
    if (keyword.includes(".")) return id.includes(keyword);
    const column = id.slice(id.lastIndexOf(".") + 1);
    return column.includes(keyword);
  });
}

// 원천 방향 탐색: target = 현재 인 매핑을 따라 재귀. 이미 방문한 노드는 다시 가지 않는다
export function buildUpstreamFlow(
  selected: string,
  mappings: MappingRecord[],
  logics: Map<number, LogicInfo>,
): FlowData {
  const byTarget = new Map<string, MappingRecord[]>();
  for (const m of mappings) {
    const key = targetId(m);
    byTarget.set(key, [...(byTarget.get(key) ?? []), m]);
  }

  const nodes = new Map<string, FlowNode>();
  const edges: FlowEdge[] = [];
  const visited = new Set<string>();

  function addNode(id: string, table: string, column: string) {
    if (nodes.has(id)) return;
    const isSpecial = isSpecialSource(table);
    nodes.set(id, { id, table, column, isSpecial, isUnregistered: !isSpecial && !byTarget.has(id) });
  }

  const [startTable, startColumn] = splitColumnId(selected);
  addNode(selected, startTable, startColumn);

  const queue = [selected];
  while (queue.length > 0) {
    const current = queue.shift()!;
    if (visited.has(current)) continue;
    visited.add(current);

    for (const m of byTarget.get(current) ?? []) {
      const src = sourceId(m);
      addNode(src, m.source_table, m.source_column);
      const logic = logics.get(m.logic_id);
      edges.push({
        id: `m${m.id}`,
        source: src,
        target: current,
        logicName: logic?.name ?? "",
        logicType: logic?.type ?? "PROCEDURE",
        transform: m.transform,
        snippet: m.snippet,
      });
      if (!visited.has(src)) queue.push(src);
    }
  }

  return { selected, nodes: [...nodes.values()], edges };
}

// `SCHEMA.TABLE.COLUMN`도 있으므로 마지막 점 기준으로 나눈다
export function splitColumnId(id: string): [string, string] {
  const dot = id.lastIndexOf(".");
  return dot < 0 ? [id, ""] : [id.slice(0, dot), id.slice(dot + 1)];
}
