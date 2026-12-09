"use client";

import { useState } from "react";
import { MOCK_SIMPLIFY } from "@/lib/mock";
import type { LogicDetail, SimplifyResult } from "@/lib/types";
import { Button, EmptyState, Notice, TABLE, TD, TH } from "@/components/ui";
import { ReadOnlyCode } from "./CodeBox";

type Status = "idle" | "running" | "done" | "error";

// (2)단계: 가짜 데이터로 동작. (5)단계에서 /api/simplify 호출로 교체.
export default function SimplifyTab({ logic }: { logic: LogicDetail }) {
  const [status, setStatus] = useState<Status>("idle");
  const [result, setResult] = useState<SimplifyResult | null>(null);

  function suggest() {
    setStatus("running");
    setTimeout(() => {
      setResult(MOCK_SIMPLIFY);
      setStatus("done");
    }, 800);
  }

  return (
    <div className="space-y-4">
      <Notice tone="warning">AI 제안입니다. 결과가 같은지 반드시 테스트 후 반영하세요.</Notice>

      <Button onClick={suggest} disabled={status === "running"}>
        {status === "running" ? "제안 받는 중…" : "제안 받기"}
      </Button>

      {status === "error" && (
        <Notice tone="error" action={<Button variant="secondary" onClick={suggest}>다시 시도</Button>}>
          제안을 받지 못했습니다.
        </Notice>
      )}

      {status === "done" && result && result.changes.length === 0 && (
        <EmptyState>간소화할 부분을 찾지 못했습니다.</EmptyState>
      )}

      {status === "done" && result && result.changes.length > 0 && (
        <section className="space-y-6">
          <div className="flex flex-col gap-4 lg:flex-row">
            <ReadOnlyCode label="원본" code={logic.sqlText} />
            <ReadOnlyCode label="제안 코드" code={result.suggestedCode} />
          </div>
          <table className={TABLE}>
            <thead>
              <tr>
                <th className={TH}>바꾼 부분</th>
                <th className={TH}>이유</th>
              </tr>
            </thead>
            <tbody>
              {result.changes.map((c, i) => (
                <tr key={i}>
                  <td className={TD}>
                    <div className="text-gray-500">{c.before}</div>
                    <div>→ {c.after}</div>
                  </td>
                  <td className={TD}>{c.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
