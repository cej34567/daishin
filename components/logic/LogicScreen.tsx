"use client";

import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { deleteLogic, getLogic, listLogics, saveLogic } from "@/lib/store";
import { LOGIC_TYPE_LABELS, type LogicSummary, type LogicType, type MappingRow } from "@/lib/types";
import { Button, ConfirmDialog, Notice } from "@/components/ui";
import LogicList from "./LogicList";
import MappingTable from "./MappingTable";

const MAX_LENGTH = 300_000;
const TEXTAREA = "w-full rounded border border-gray-300 p-3 font-mono text-xs focus:border-accent focus:outline-none";

type AnalyzeStatus = "idle" | "running" | "done" | "error";

async function requestAnalysis(type: LogicType, sqlText: string, javaText: string): Promise<MappingRow[]> {
  const response = await fetch("/api/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type, sqlText, javaText: type === "WAS" ? javaText : null }),
  });
  if (!response.ok) throw new Error(`analyze ${response.status}`);
  const data = (await response.json()) as { mappings: MappingRow[] };
  return data.mappings;
}

export default function LogicScreen() {
  const fromTable = useSearchParams().get("table");

  const [editingId, setEditingId] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [type, setType] = useState<LogicType>("PROCEDURE");
  const [sqlText, setSqlText] = useState("");
  const [javaText, setJavaText] = useState("");
  const [touched, setTouched] = useState({ name: false, sql: false });

  const [status, setStatus] = useState<AnalyzeStatus>("idle");
  const [rows, setRows] = useState<MappingRow[]>([]);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);

  const [logics, setLogics] = useState<LogicSummary[]>([]);
  const [storeError, setStoreError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<LogicSummary | null>(null);

  const tooLong = sqlText.length + (type === "WAS" ? javaText.length : 0) > MAX_LENGTH;
  const canAnalyze = name.trim() !== "" && sqlText.trim() !== "" && !tooLong && status !== "running";

  const refreshList = useCallback(async () => {
    try {
      setLogics(await listLogics());
    } catch {
      setStoreError("로직 목록을 불러오지 못했습니다.");
    }
  }, []);

  useEffect(() => {
    // 첫 화면 진입 시 저장소에서 목록을 읽는다 (브라우저 IndexedDB는 비동기)
    void refreshList();
  }, [refreshList]);

  async function analyze() {
    setStatus("running");
    setSavedMessage(null);
    try {
      setRows(await requestAnalysis(type, sqlText, javaText));
      setStatus("done");
    } catch {
      setStatus("error");
    }
  }

  async function save() {
    setSaving(true);
    setStoreError(null);
    try {
      const result = await saveLogic(
        { id: editingId ?? undefined, name, type, sqlText, javaText: type === "WAS" ? javaText : null },
        rows,
      );
      setEditingId(result.id);
      setSavedMessage(`저장되었습니다. 매핑 ${result.mappingCount}건`);
      await refreshList();
    } catch {
      setStoreError("저장하지 못했습니다.");
    } finally {
      setSaving(false);
    }
  }

  async function startEdit(logic: LogicSummary) {
    const detail = await getLogic(logic.id);
    if (!detail) return;
    setEditingId(detail.id);
    setName(detail.name);
    setType(detail.type);
    setSqlText(detail.sqlText);
    setJavaText(detail.javaText ?? "");
    setRows([]);
    setStatus("idle");
    setSavedMessage(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    try {
      await deleteLogic(deleteTarget.id);
      if (editingId === deleteTarget.id) setEditingId(null);
      await refreshList();
    } catch {
      setStoreError("삭제하지 못했습니다.");
    }
    setDeleteTarget(null);
  }

  return (
    <div className="space-y-6">
      {fromTable && <Notice>{fromTable} 의 적재 로직을 등록해 주세요</Notice>}
      {savedMessage && <Notice tone="success">{savedMessage}</Notice>}
      {storeError && <Notice tone="error">{storeError}</Notice>}

      <section className="space-y-4">
        <div className="flex flex-wrap gap-4">
          <label className="flex-1">
            <span className="mb-1 block text-sm text-gray-700">로직 이름</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              onBlur={() => setTouched((t) => ({ ...t, name: true }))}
              className="w-full rounded border border-gray-300 px-3 py-2 text-sm focus:border-accent focus:outline-none"
            />
            {touched.name && name.trim() === "" && (
              <span className="mt-1 block text-xs text-error">로직 이름을 입력해 주세요.</span>
            )}
          </label>
          <label>
            <span className="mb-1 block text-sm text-gray-700">종류</span>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as LogicType)}
              className="rounded border border-gray-300 px-3 py-2 text-sm focus:border-accent focus:outline-none"
            >
              {(Object.keys(LOGIC_TYPE_LABELS) as LogicType[]).map((t) => (
                <option key={t} value={t}>
                  {LOGIC_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="block">
          <span className="mb-1 block text-sm text-gray-700">SQL·프로시저</span>
          <textarea
            value={sqlText}
            onChange={(e) => setSqlText(e.target.value)}
            onBlur={() => setTouched((t) => ({ ...t, sql: true }))}
            rows={14}
            spellCheck={false}
            className={TEXTAREA}
          />
          {touched.sql && sqlText.trim() === "" && (
            <span className="mt-1 block text-xs text-error">SQL·프로시저를 입력해 주세요.</span>
          )}
        </label>

        {type === "WAS" && (
          <label className="block">
            <span className="mb-1 block text-sm text-gray-700">Java 로직</span>
            <textarea
              value={javaText}
              onChange={(e) => setJavaText(e.target.value)}
              rows={10}
              spellCheck={false}
              className={TEXTAREA}
            />
          </label>
        )}

        {tooLong && <p className="text-xs text-error">로직이 너무 깁니다. 나눠서 등록해 주세요.</p>}

        <p className="text-sm text-gray-600">
          테이블명 등 민감한 이름은 가린 뒤 붙여넣어 주세요. 같은 테이블은 항상 같은 이름으로 가려야 흐름이 이어집니다.
        </p>

        <Button onClick={analyze} disabled={!canAnalyze}>
          {status === "running" ? "분석 중…" : "분석"}
        </Button>
      </section>

      {status === "error" && (
        <Notice
          tone="error"
          action={
            <Button variant="secondary" onClick={analyze}>
              다시 시도
            </Button>
          }
        >
          분석에 실패했습니다.
        </Notice>
      )}

      {status === "done" && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-gray-700">분석 결과</h2>
          {rows.length === 0 && (
            <p className="text-sm text-gray-600">
              찾은 매핑이 없습니다. INSERT/UPDATE/MERGE 문이 포함됐는지 확인해 주세요.
            </p>
          )}
          <MappingTable rows={rows} onChange={setRows} />
        </section>
      )}

      <Button onClick={save} disabled={status !== "done" || rows.length === 0 || saving}>
        저장
      </Button>

      <section className="space-y-3 border-t border-gray-300 pt-6">
        <h2 className="text-sm font-semibold text-gray-700">등록된 로직</h2>
        <LogicList logics={logics} onEdit={startEdit} onDelete={setDeleteTarget} />
      </section>

      <ConfirmDialog
        open={deleteTarget !== null}
        message={`이 로직과 매핑 ${deleteTarget?.mappingCount ?? 0}건을 삭제합니다.`}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
