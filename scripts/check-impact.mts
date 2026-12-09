// 영향도 규칙 확인 (examples.md 확인 시나리오 2): npm run check:impact
import assert from "node:assert/strict";
import { computeImpact, findDownstream, type LogicInfo } from "../lib/graph.ts";
import type { MappingRecord } from "../lib/store.ts";
import type { MappingRow } from "../lib/types.ts";

let nextId = 1;
function m(logicId: number, tt: string, tc: string, st: string, sc: string, transform = ""): MappingRecord {
  return {
    id: nextId++, logic_id: logicId, target_table: tt, target_column: tc,
    source_table: st, source_column: sc, transform, snippet: "",
  };
}
function row(tt: string, tc: string, st: string, sc: string, transform = ""): MappingRow {
  return { targetTable: tt, targetColumn: tc, sourceTable: st, sourceColumn: sc, transform, snippet: "" };
}

const logics = new Map<number, LogicInfo>([
  [1, { name: "PR_LOAD_B001", type: "BATCH" }],
  [2, { name: "고객등록", type: "WAS" }],
]);
const stored = [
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

// 시나리오 2: 예시 2 수정본에서 GRD_CD 기준을 >= 65로 변경 (AI가 이렇게 추출했다고 가정)
const revised = [
  row("TB_C001", "CUST_ID", "(화면입력)", "custId"),
  row("TB_C001", "CUST_NM", "(화면입력)", "custNm"),
  row("TB_C001", "GRD_CD", "(화면입력)", "age", "65 이상 'S', 아니면 'N'"),
  row("tb_c001", "reg_dt", "(상수)", "SYSDATE"), // 소문자로 와도 같은 것으로 비교
];
const result = computeImpact(2, stored, revised, logics);
assert.deepEqual(result.changed.map((c) => `${c.kind}:${c.target}`), ["변경:TB_C001.GRD_CD"]);
assert.equal(result.changed[0].before, "(화면입력).age / 60 이상 'S', 아니면 'N'");
assert.equal(result.changed[0].after, "(화면입력).age / 65 이상 'S', 아니면 'N'");
assert.deepEqual(result.impacted, [{ target: "TB_B001.CUST_GRD", logicName: "PR_LOAD_B001", depth: 1 }]);

// 바뀐 것 없음 → 바뀐 매핑·영향 모두 없음
const same = computeImpact(2, stored, stored.filter((x) => x.logic_id === 2).map((x) =>
  row(x.target_table, x.target_column, x.source_table, x.source_column, x.transform)), logics);
assert.equal(same.changed.length, 0);
assert.equal(same.impacted.length, 0);

// 추가·삭제: REG_DT 삭제, EMAIL 추가
const addDel = computeImpact(2, stored, [...revised.slice(0, 3), row("TB_C001", "EMAIL", "(화면입력)", "email")], logics);
assert.deepEqual(addDel.changed.map((c) => `${c.kind}:${c.target}`).sort(),
  ["변경:TB_C001.GRD_CD", "삭제:TB_C001.REG_DT", "추가:TB_C001.EMAIL"].sort());

// 여러 단계 + 순환: A → B → C → A
const chain = [m(9, "T_B", "X", "T_A", "X"), m(9, "T_C", "X", "T_B", "X"), m(9, "T_A", "X", "T_C", "X")];
const down = findDownstream(["T_A.X"], chain, new Map([[9, { name: "L", type: "BATCH" }]]));
assert.deepEqual(down.map((r) => `${r.target}:${r.depth}`), ["T_B.X:1", "T_C.X:2"]);

console.log("영향도 규칙 확인 통과 (examples.md 시나리오 2)");
