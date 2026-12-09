// 흐름도 규칙 확인 (examples.md 확인 시나리오 1): npm run check:graph
import assert from "node:assert/strict";
import { buildUpstreamFlow, searchColumns, type LogicInfo } from "../lib/graph.ts";
import type { MappingRecord } from "../lib/store.ts";

let nextId = 1;
function m(logicId: number, tt: string, tc: string, st: string, sc: string, transform = ""): MappingRecord {
  return {
    id: nextId++, logic_id: logicId, target_table: tt, target_column: tc,
    source_table: st, source_column: sc, transform, snippet: "",
  };
}

// examples.md 기대 매핑 (예시 2 → 예시 1 순서로 등록)
const logics = new Map<number, LogicInfo>([
  [2, { name: "고객등록", type: "WAS" }],
  [1, { name: "PR_LOAD_B001", type: "BATCH" }],
]);
const mappings = [
  m(2, "TB_C001", "CUST_ID", "(화면입력)", "custId"),
  m(2, "TB_C001", "CUST_NM", "(화면입력)", "custNm"),
  m(2, "TB_C001", "GRD_CD", "(화면입력)", "age", "60 이상 'S', 아니면 'N'"),
  m(2, "TB_C001", "REG_DT", "(상수)", "SYSDATE"),
  m(1, "TB_B001", "BASE_DT", "(파라미터)", "P_BASE_DT"),
  m(1, "TB_B001", "CUST_ID", "TB_A001", "CUST_ID"),
  m(1, "TB_B001", "TOT_AMT", "TB_A001", "AMT"),
  m(1, "TB_B001", "TOT_AMT", "TB_A002", "AMT"),
  m(1, "TB_B001", "CUST_GRD", "TB_C001", "GRD_CD"),
];

// 검색
assert.deepEqual(searchColumns(mappings, "cust_grd"), ["TB_B001.CUST_GRD"]);
assert.deepEqual(searchColumns(mappings, "tb_b001.cust_grd"), ["TB_B001.CUST_GRD"]);
assert.deepEqual(searchColumns(mappings, "없는컬럼"), []);
assert.ok(!searchColumns(mappings, "AGE").length, "특수 원천은 검색 목록에 없음");

// 시나리오 1: (화면입력).age → TB_C001.GRD_CD → TB_B001.CUST_GRD
const flow = buildUpstreamFlow("TB_B001.CUST_GRD", mappings, logics);
assert.deepEqual(flow.nodes.map((n) => n.id).sort(), ["(화면입력).age", "TB_B001.CUST_GRD", "TB_C001.GRD_CD"].sort());
assert.deepEqual(
  flow.edges.map((e) => `${e.source}>${e.target}:${e.logicName}`).sort(),
  ["(화면입력).age>TB_C001.GRD_CD:고객등록", "TB_C001.GRD_CD>TB_B001.CUST_GRD:PR_LOAD_B001"].sort(),
);
const age = flow.nodes.find((n) => n.id === "(화면입력).age")!;
assert.equal(age.isSpecial, true);
assert.equal(age.isUnregistered, false, "특수 원천에는 미등록 배지 없음");

// TB_A001, TB_A002 상자에는 원천 미등록
const amt = buildUpstreamFlow("TB_B001.TOT_AMT", mappings, logics);
for (const id of ["TB_A001.AMT", "TB_A002.AMT"]) {
  assert.equal(amt.nodes.find((n) => n.id === id)?.isUnregistered, true, `${id} 원천 미등록`);
}
assert.equal(amt.nodes.find((n) => n.id === "TB_B001.TOT_AMT")?.isUnregistered, false);

// 순환: A → B → A 여도 멈춤
const cycle = [m(9, "T_A", "X", "T_B", "X"), m(9, "T_B", "X", "T_A", "X")];
const loop = buildUpstreamFlow("T_A.X", cycle, new Map([[9, { name: "L", type: "BATCH" }]]));
assert.equal(loop.nodes.length, 2);
assert.equal(loop.edges.length, 2);

console.log("흐름도 규칙 확인 통과 (examples.md 시나리오 1)");
