// 흐름 연결·탐색 규칙 (AI 사용 안 함). CLAUDE.md 5. 그래프 규칙
import type { ChangedMapping, FlowData, FlowEdge, FlowNode, ImpactResult, ImpactRow, LogicType, MappingRow } from "./types.ts";
import { isSpecialSource } from "./types.ts";
import type { MappingRecord } from "./store.ts";
import { normalizeName, normalizeSourceColumn } from "./normalize.ts";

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

// 테이블 목록 (특수 원천 제외)
export function listTables(mappings: MappingRecord[]): string[] {
  return [...new Set(listColumns(mappings).map((id) => splitColumnId(id)[0]))].sort();
}

// 테이블의 컬럼 목록
export function listTableColumns(mappings: MappingRecord[], table: string): string[] {
  return listColumns(mappings)
    .filter((id) => splitColumnId(id)[0] === table)
    .map((id) => splitColumnId(id)[1]);
}

// 원천 방향 탐색: target = 현재 인 매핑을 따라 재귀. 이미 방문한 노드는 다시 가지 않는다
export function buildUpstreamFlow(
  selected: string,
  mappings: MappingRecord[],
  logics: Map<number, LogicInfo>,
): FlowData {
  return buildLineageFlow(selected, [selected], mappings, logics, false);
}

// 사전·사후 흐름: 시작 컬럼들에서 원천 방향(사전, 적재되는 흐름)과
// 하류 방향(사후, source = 현재 인 매핑을 따라 사용되는 흐름)을 함께 모은다. 방향마다 방문한 노드는 다시 가지 않는다
export function buildLineageFlow(
  selected: string,
  starts: string[],
  mappings: MappingRecord[],
  logics: Map<number, LogicInfo>,
  includeDownstream = true,
): FlowData {
  const byTarget = new Map<string, MappingRecord[]>();
  const bySource = new Map<string, MappingRecord[]>();
  for (const m of mappings) {
    byTarget.set(targetId(m), [...(byTarget.get(targetId(m)) ?? []), m]);
    bySource.set(sourceId(m), [...(bySource.get(sourceId(m)) ?? []), m]);
  }

  const nodes = new Map<string, FlowNode>();
  const edges = new Map<string, FlowEdge>();

  function addNode(id: string, table: string, column: string) {
    if (nodes.has(id)) return;
    const isSpecial = isSpecialSource(table);
    nodes.set(id, { id, table, column, isSpecial, isUnregistered: !isSpecial && !byTarget.has(id) });
  }

  function addEdge(m: MappingRecord) {
    const logic = logics.get(m.logic_id);
    edges.set(`m${m.id}`, {
      id: `m${m.id}`,
      source: sourceId(m),
      target: targetId(m),
      logicName: logic?.name ?? "",
      logicType: logic?.type ?? "PROCEDURE",
      transform: m.transform,
      snippet: m.snippet,
    });
  }

  // 한 방향으로 너비 우선 탐색
  function walk(index: Map<string, MappingRecord[]>, nextOf: (m: MappingRecord) => [string, string, string]) {
    const visited = new Set<string>();
    const queue = [...starts];
    while (queue.length > 0) {
      const current = queue.shift()!;
      if (visited.has(current)) continue;
      visited.add(current);
      for (const m of index.get(current) ?? []) {
        const [id, table, column] = nextOf(m);
        addNode(id, table, column);
        addEdge(m);
        if (!visited.has(id)) queue.push(id);
      }
    }
  }

  for (const id of starts) addNode(id, ...splitColumnId(id));
  walk(byTarget, (m) => [sourceId(m), m.source_table, m.source_column]);
  if (includeDownstream) walk(bySource, (m) => [targetId(m), m.target_table, m.target_column]);

  return { selected, focus: starts, nodes: [...nodes.values()], edges: [...edges.values()] };
}

// `SCHEMA.TABLE.COLUMN`도 있으므로 마지막 점 기준으로 나눈다
export function splitColumnId(id: string): [string, string] {
  const dot = id.lastIndexOf(".");
  return dot < 0 ? [id, ""] : [id.slice(0, dot), id.slice(dot + 1)];
}

// ---------- 영향도 (CLAUDE.md 5. 하류 탐색·비교 키) ----------

type TargetGroup = { sources: Set<string>; transforms: Set<string> };

// 화면에서 받은 행을 저장 형식과 같은 기준으로 맞춘다 (대문자·공백 정리)
export function rowsToRecords(logicId: number, rows: MappingRow[]): MappingRecord[] {
  return rows
    .filter((r) => r.targetTable.trim() && r.targetColumn.trim() && r.sourceTable.trim())
    .map((r, i) => ({
      id: -(i + 1),
      logic_id: logicId,
      target_table: normalizeName(r.targetTable),
      target_column: normalizeName(r.targetColumn),
      source_table: normalizeName(r.sourceTable),
      source_column: normalizeSourceColumn(r.sourceTable, r.sourceColumn),
      transform: r.transform.trim(),
      snippet: r.snippet,
    }));
}

function groupByTarget(mappings: MappingRecord[]): Map<string, TargetGroup> {
  const groups = new Map<string, TargetGroup>();
  for (const m of mappings) {
    const key = targetId(m);
    const group = groups.get(key) ?? { sources: new Set(), transforms: new Set() };
    group.sources.add(sourceId(m));
    if (m.transform) group.transforms.add(m.transform);
    groups.set(key, group);
  }
  return groups;
}

function describeGroup(group: TargetGroup | undefined): string {
  if (!group) return "";
  const sources = [...group.sources].sort().join(", ");
  const transforms = [...group.transforms].sort().join("; ");
  return transforms ? `${sources} / ${transforms}` : sources;
}

const sameSet = (a: Set<string>, b: Set<string>) => a.size === b.size && [...a].every((v) => b.has(v));

// 비교 키 (target_table, target_column). 원천 집합이나 transform이 다르면 "변경"
export function compareMappings(before: MappingRecord[], after: MappingRecord[]): ChangedMapping[] {
  const oldGroups = groupByTarget(before);
  const newGroups = groupByTarget(after);
  const targets = [...new Set([...oldGroups.keys(), ...newGroups.keys()])].sort();
  const changes: ChangedMapping[] = [];

  for (const target of targets) {
    const oldGroup = oldGroups.get(target);
    const newGroup = newGroups.get(target);
    if (!oldGroup) changes.push({ kind: "추가", target, before: "", after: describeGroup(newGroup) });
    else if (!newGroup) changes.push({ kind: "삭제", target, before: describeGroup(oldGroup), after: "" });
    else if (!sameSet(oldGroup.sources, newGroup.sources) || !sameSet(oldGroup.transforms, newGroup.transforms)) {
      changes.push({ kind: "변경", target, before: describeGroup(oldGroup), after: describeGroup(newGroup) });
    }
  }
  return changes;
}

// 하류 탐색: source = 현재 인 매핑을 따라 재귀, 단계 수 기록. 먼저 도달한(가장 가까운) 단계만 남긴다
export function findDownstream(
  starts: string[],
  mappings: MappingRecord[],
  logics: Map<number, LogicInfo>,
): ImpactRow[] {
  const bySource = new Map<string, MappingRecord[]>();
  for (const m of mappings) {
    const key = sourceId(m);
    bySource.set(key, [...(bySource.get(key) ?? []), m]);
  }

  const visited = new Set<string>(starts);
  const rows: ImpactRow[] = [];
  const seenRow = new Set<string>();
  let frontier = [...starts];

  for (let depth = 1; frontier.length > 0; depth++) {
    const next: string[] = [];
    for (const current of frontier) {
      for (const m of bySource.get(current) ?? []) {
        const target = targetId(m);
        if (visited.has(target) && !next.includes(target)) continue;
        const logicName = logics.get(m.logic_id)?.name ?? "";
        const rowKey = `${target}|${logicName}`;
        if (!seenRow.has(rowKey)) {
          seenRow.add(rowKey);
          rows.push({ target, logicName, depth });
        }
        if (!visited.has(target)) {
          visited.add(target);
          next.push(target);
        }
      }
    }
    frontier = next;
  }
  return rows;
}

// 수정본 영향도: 수정 로직의 기존 매핑 vs 수정본 매핑 비교 → 바뀐 대상 컬럼의 하류.
// 하류 탐색에는 다른 로직의 저장된 매핑 + 수정본 매핑을 쓴다 (수정 로직의 옛 매핑은 제외)
export function computeImpact(
  logicId: number,
  allMappings: MappingRecord[],
  revisedRows: MappingRow[],
  logics: Map<number, LogicInfo>,
): ImpactResult {
  const before = allMappings.filter((m) => m.logic_id === logicId);
  const after = rowsToRecords(logicId, revisedRows);
  const changed = compareMappings(before, after);
  const graph = [...allMappings.filter((m) => m.logic_id !== logicId), ...after];
  const impacted = findDownstream(changed.map((c) => c.target), graph, logics);
  return { changed, impacted };
}
