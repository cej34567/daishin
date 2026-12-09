// 저장소: 브라우저 IndexedDB (DB 서버 없이 동작). ※ 임의 결정 — current_status.md 참고
// 테이블 구조는 CLAUDE.md 3. 데이터 구조와 같다 (logic, column_mapping).
import type { LogicDetail, LogicSummary, LogicType, MappingRow } from "./types.ts";
import { normalizeName, normalizeSourceColumn } from "./normalize.ts";

const DB_NAME = "data-lineage-tracker";
const DB_VERSION = 1;
const LOGIC = "logic";
const MAPPING = "column_mapping";

type LogicRecord = {
  id: number;
  name: string;
  type: LogicType;
  sql_text: string;
  java_text: string | null;
  created_at: string;
  updated_at: string;
};

export type MappingRecord = {
  id: number;
  logic_id: number;
  target_table: string;
  target_column: string;
  source_table: string;
  source_column: string;
  transform: string;
  snippet: string;
};

export type LogicInput = {
  id?: number; // 있으면 수정(매핑 교체), 없으면 새로 등록
  name: string;
  type: LogicType;
  sqlText: string;
  javaText: string | null;
};

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(LOGIC)) {
        db.createObjectStore(LOGIC, { keyPath: "id", autoIncrement: true });
      }
      if (!db.objectStoreNames.contains(MAPPING)) {
        const store = db.createObjectStore(MAPPING, { keyPath: "id", autoIncrement: true });
        store.createIndex("logic_id", "logic_id");
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      dbPromise = null;
      reject(request.error);
    };
  });
  return dbPromise;
}

function promisify<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function done(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error("transaction aborted"));
  });
}

function toMappingRecord(logicId: number, row: MappingRow): Omit<MappingRecord, "id"> {
  return {
    logic_id: logicId,
    target_table: normalizeName(row.targetTable),
    target_column: normalizeName(row.targetColumn),
    source_table: normalizeName(row.sourceTable),
    source_column: normalizeSourceColumn(row.sourceTable, row.sourceColumn),
    transform: row.transform.trim(),
    snippet: row.snippet,
  };
}

// 로직 목록 (매핑 수 포함, 최근 수정 순)
export async function listLogics(): Promise<LogicSummary[]> {
  const db = await openDb();
  const tx = db.transaction([LOGIC, MAPPING], "readonly");
  const [logics, mappings] = await Promise.all([
    promisify(tx.objectStore(LOGIC).getAll() as IDBRequest<LogicRecord[]>),
    promisify(tx.objectStore(MAPPING).getAll() as IDBRequest<MappingRecord[]>),
  ]);
  const counts = new Map<number, number>();
  mappings.forEach((m) => counts.set(m.logic_id, (counts.get(m.logic_id) ?? 0) + 1));
  return logics
    .map((l) => ({
      id: l.id,
      name: l.name,
      type: l.type,
      mappingCount: counts.get(l.id) ?? 0,
      updatedAt: l.updated_at.slice(0, 10),
    }))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || b.id - a.id);
}

export async function getLogic(id: number): Promise<LogicDetail | null> {
  const db = await openDb();
  const record = await promisify(
    db.transaction(LOGIC, "readonly").objectStore(LOGIC).get(id) as IDBRequest<LogicRecord | undefined>,
  );
  if (!record) return null;
  return { id: record.id, name: record.name, type: record.type, sqlText: record.sql_text, javaText: record.java_text };
}

export async function getLogicMappings(logicId: number): Promise<MappingRecord[]> {
  const db = await openDb();
  const index = db.transaction(MAPPING, "readonly").objectStore(MAPPING).index("logic_id");
  return promisify(index.getAll(logicId) as IDBRequest<MappingRecord[]>);
}

// 전체 매핑 (흐름도·영향도 탐색용)
export async function listMappings(): Promise<MappingRecord[]> {
  const db = await openDb();
  return promisify(db.transaction(MAPPING, "readonly").objectStore(MAPPING).getAll() as IDBRequest<MappingRecord[]>);
}

// 저장: 로직을 쓰고, 그 로직의 매핑을 모두 지운 뒤 새로 넣는다 (한 트랜잭션)
export async function saveLogic(input: LogicInput, rows: MappingRow[]): Promise<{ id: number; mappingCount: number }> {
  const db = await openDb();
  const tx = db.transaction([LOGIC, MAPPING], "readwrite");
  const logicStore = tx.objectStore(LOGIC);
  const mappingStore = tx.objectStore(MAPPING);
  const now = new Date().toISOString();

  const existing =
    input.id === undefined
      ? undefined
      : await promisify(logicStore.get(input.id) as IDBRequest<LogicRecord | undefined>);

  const record: Omit<LogicRecord, "id"> & { id?: number } = {
    ...(existing ? { id: existing.id } : {}),
    name: input.name.trim(),
    type: input.type,
    sql_text: input.sqlText,
    java_text: input.type === "WAS" ? input.javaText : null,
    created_at: existing?.created_at ?? now,
    updated_at: now,
  };
  const id = (await promisify(logicStore.put(record))) as number;

  const oldKeys = await promisify(mappingStore.index("logic_id").getAllKeys(id));
  oldKeys.forEach((key) => mappingStore.delete(key));

  const valid = rows.filter((r) => r.targetTable.trim() && r.targetColumn.trim() && r.sourceTable.trim());
  valid.forEach((row) => mappingStore.add(toMappingRecord(id, row)));

  await done(tx);
  return { id, mappingCount: valid.length };
}

// 삭제: 로직과 그 매핑을 함께 지운다
export async function deleteLogic(id: number): Promise<void> {
  const db = await openDb();
  const tx = db.transaction([LOGIC, MAPPING], "readwrite");
  const mappingStore = tx.objectStore(MAPPING);
  const keys = await promisify(mappingStore.index("logic_id").getAllKeys(id));
  keys.forEach((key) => mappingStore.delete(key));
  tx.objectStore(LOGIC).delete(id);
  await done(tx);
}
