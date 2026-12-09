export type LogicType = "PROCEDURE" | "WAS" | "BATCH";

export const LOGIC_TYPE_LABELS: Record<LogicType, string> = {
  PROCEDURE: "프로시저",
  WAS: "화면(WAS)",
  BATCH: "배치",
};

// 테이블이 아닌 원천 표시값
export const SPECIAL_SOURCES = ["(상수)", "(화면입력)", "(파라미터)"] as const;

export function isSpecialSource(table: string): boolean {
  return (SPECIAL_SOURCES as readonly string[]).includes(table);
}

export type LogicSummary = {
  id: number;
  name: string;
  type: LogicType;
  mappingCount: number;
  updatedAt: string;
};

export type LogicDetail = {
  id: number;
  name: string;
  type: LogicType;
  sqlText: string;
  javaText: string | null;
};

// 화면 2 분석 결과 표의 한 행 (원천 1개)
export type MappingRow = {
  targetTable: string;
  targetColumn: string;
  sourceTable: string;
  sourceColumn: string;
  transform: string;
  snippet: string;
};

// 화면 1 흐름도
export type FlowNode = {
  id: string; // "테이블.컬럼"
  table: string;
  column: string;
  isSpecial: boolean;
  isUnregistered: boolean; // 원천 미등록
};

export type FlowEdge = {
  id: string;
  source: string;
  target: string;
  logicName: string;
  logicType: LogicType;
  transform: string;
  snippet: string;
};

export type FlowData = {
  selected: string; // 선택 표시 (테이블 또는 테이블.컬럼)
  focus: string[]; // 강조할 시작 컬럼
  nodes: FlowNode[];
  edges: FlowEdge[];
};

// 화면 3 영향도
export type ChangeKind = "추가" | "삭제" | "변경";

export type ChangedMapping = {
  kind: ChangeKind;
  target: string;
  before: string;
  after: string;
};

export type ImpactRow = {
  target: string;
  logicName: string;
  depth: number;
};

export type ImpactResult = {
  changed: ChangedMapping[];
  impacted: ImpactRow[];
};

// 화면 3 간소화
export type SimplifyResult = {
  suggestedCode: string;
  changes: { before: string; after: string; reason: string }[];
};
