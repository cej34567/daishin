// 저장소 읽기·쓰기 확인 (Node에서 가짜 IndexedDB로 실행): npm run check:store
// 고친 뒤에도 같은 결과가 나오는지 다시 돌린다. examples.md 예시 1·2의 기대 매핑을 사용.
import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import { deleteLogic, getLogic, getLogicMappings, listLogics, listMappings, saveLogic } from "../lib/store.ts";
import type { MappingRow } from "../lib/types.ts";

function row(tt: string, tc: string, st: string, sc: string, transform = ""): MappingRow {
  return { targetTable: tt, targetColumn: tc, sourceTable: st, sourceColumn: sc, transform, snippet: "" };
}

// 1) 예시 1 저장 (소문자·공백 섞어 입력 → 대문자·공백 제거 확인)
const ex1 = await saveLogic({ name: "PR_LOAD_B001", type: "BATCH", sqlText: "SQL1", javaText: "무시됨" }, [
  row(" tb_b001 ", "base_dt", "(파라미터)", "P_BASE_DT"),
  row("TB_B001", "CUST_ID", "TB_A001", "CUST_ID"),
  row("TB_B001", "TOT_AMT", "TB_A001", "AMT", "SUM(AMT)"),
  row("TB_B001", "TOT_AMT", "tb_a002", "amt", "반품 차감"),
  row("TB_B001", "CUST_GRD", "TB_C001", "GRD_CD", "NVL(GRD_CD,'99')"),
]);
assert.equal(ex1.mappingCount, 5);

// 2) 예시 2 저장 (화면입력 파라미터 이름은 대소문자 유지)
const ex2 = await saveLogic({ name: "고객등록", type: "WAS", sqlText: "SQL2", javaText: "JAVA2" }, [
  row("TB_C001", "CUST_ID", "(화면입력)", "custId"),
  row("TB_C001", "CUST_NM", "(화면입력)", "custNm"),
  row("TB_C001", "GRD_CD", "(화면입력)", "age", "60 이상 'S', 아니면 'N'"),
  row("TB_C001", "REG_DT", "(상수)", "SYSDATE"),
]);
assert.equal(ex2.mappingCount, 4);

// 3) 읽기
let logics = await listLogics();
assert.equal(logics.length, 2);
assert.equal(logics.find((l) => l.id === ex1.id)?.mappingCount, 5);
assert.equal((await getLogic(ex1.id))?.javaText, null, "WAS가 아니면 java_text는 null");
assert.equal((await getLogic(ex2.id))?.javaText, "JAVA2");

const m1 = await getLogicMappings(ex1.id);
assert.ok(m1.some((m) => m.target_table === "TB_B001" && m.target_column === "BASE_DT"), "대문자·공백 제거");
assert.ok(m1.some((m) => m.source_table === "TB_A002" && m.source_column === "AMT"));
const m2 = await getLogicMappings(ex2.id);
assert.ok(m2.some((m) => m.source_table === "(화면입력)" && m.source_column === "custId"), "화면입력 이름 유지");

// 4) 다시 저장 → 매핑 교체 (예시 2의 60 → 65)
await saveLogic({ id: ex2.id, name: "고객등록", type: "WAS", sqlText: "SQL2b", javaText: "JAVA2b" }, [
  row("TB_C001", "GRD_CD", "(화면입력)", "age", "65 이상 'S', 아니면 'N'"),
]);
const m2b = await getLogicMappings(ex2.id);
assert.equal(m2b.length, 1, "기존 매핑을 지우고 새로 넣음");
assert.equal(m2b[0].transform, "65 이상 'S', 아니면 'N'");
assert.equal((await getLogic(ex2.id))?.sqlText, "SQL2b");
assert.equal((await listLogics()).length, 2, "수정은 새 로직을 만들지 않음");

// 5) 삭제 → 매핑도 함께 삭제
await deleteLogic(ex1.id);
logics = await listLogics();
assert.deepEqual(logics.map((l) => l.id), [ex2.id]);
assert.equal((await listMappings()).filter((m) => m.logic_id === ex1.id).length, 0, "매핑 함께 삭제");
assert.equal(await getLogic(ex1.id), null);

console.log("저장소 읽기·쓰기 확인 통과");

// 6) 일괄 등록 파일: samples/complex-seed.json → 30개 추가, 다시 올리면 덮어쓰기
import { readFileSync } from "node:fs";
import { BulkFileError, importLogics, parseBulkFile } from "../lib/bulkImport.ts";
const seedText = readFileSync(new URL("../samples/complex-seed.json", import.meta.url), "utf8");
const items = parseBulkFile(seedText);
assert.equal(items.length, 30);
const first = await importLogics(items);
assert.deepEqual(first, { added: 30, replaced: 0, mappings: 157 });
const again = await importLogics(items);
assert.deepEqual(again, { added: 0, replaced: 30, mappings: 157 });
assert.equal((await listLogics()).length, 31, "기존 1건 + 30건, 다시 올려도 늘지 않음");
assert.equal((await listMappings()).length, 1 + 157, "매핑도 중복되지 않음");
assert.throws(() => parseBulkFile("not json"), BulkFileError);
assert.throws(() => parseBulkFile('[{"name":"A","type":"X","sql_text":"","mappings":[]}]'), /1번째 로직/);

console.log("일괄 등록 파일 확인 통과");
