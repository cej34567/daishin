"use client";

import { useRef, useState } from "react";
import { BulkFileError, importLogics, parseBulkFile, type BulkLogic } from "@/lib/bulkImport";
import type { LogicSummary } from "@/lib/types";
import { Button, ConfirmDialog, Notice } from "@/components/ui";

type Pending = { fileName: string; items: BulkLogic[]; replaceCount: number };

// 로직 일괄 등록: JSON 파일의 로직·매핑을 AI 분석 없이 그대로 저장
export default function BulkUpload({ logics, onDone }: { logics: LogicSummary[]; onDone: () => Promise<void> }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [running, setRunning] = useState(false);

  async function readFile(file: File) {
    setMessage(null);
    try {
      const items = parseBulkFile(await file.text());
      const names = new Set(logics.map((l) => l.name));
      setPending({ fileName: file.name, items, replaceCount: items.filter((i) => names.has(i.name)).length });
    } catch (error) {
      const text = error instanceof BulkFileError ? error.message : "파일을 읽지 못했습니다.";
      setMessage({ tone: "error", text: `일괄 등록할 수 없습니다. ${text}` });
    }
  }

  async function confirm() {
    if (!pending) return;
    const { items } = pending;
    setPending(null);
    setRunning(true);
    try {
      const result = await importLogics(items);
      await onDone();
      setMessage({
        tone: "success",
        text: `일괄 등록했습니다. 새 로직 ${result.added}개, 덮어쓴 로직 ${result.replaced}개, 매핑 ${result.mappings}건`,
      });
    } catch {
      setMessage({ tone: "error", text: "일괄 등록 중 저장하지 못했습니다." });
      await onDone();
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="space-y-2">
      <input
        ref={inputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = ""; // 같은 파일을 다시 골라도 동작하도록
          if (file) void readFile(file);
        }}
      />
      <Button variant="secondary" disabled={running} onClick={() => inputRef.current?.click()}>
        {running ? "등록 중..." : "파일로 일괄 등록"}
      </Button>
      {message && <Notice tone={message.tone}>{message.text}</Notice>}
      <ConfirmDialog
        open={pending !== null}
        message={
          pending
            ? `${pending.fileName}의 로직 ${pending.items.length}개를 등록합니다.` +
              (pending.replaceCount > 0 ? ` 같은 이름의 로직 ${pending.replaceCount}개는 파일 내용으로 덮어씁니다.` : "")
            : ""
        }
        confirmLabel="등록"
        onConfirm={() => void confirm()}
        onCancel={() => setPending(null)}
      />
    </div>
  );
}
