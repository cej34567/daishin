"use client";

import { useState } from "react";
import { requestAnalysis } from "@/lib/analyzeClient";
import { computeImpact } from "@/lib/graph";
import { listLogics, listMappings } from "@/lib/store";
import type { ImpactResult, LogicDetail } from "@/lib/types";
import { Button, EmptyState, Notice, TABLE, TD, TH } from "@/components/ui";
import { EditableCode, ReadOnlyCode } from "./CodeBox";

type Status = "idle" | "running" | "done" | "error";

// 수정본은 AI로 매핑 추출, 비교·하류 탐색은 규칙(lib/graph.ts). DB(저장소)는 바꾸지 않는다
async function checkImpact(logic: LogicDetail, sqlDraft: string, javaDraft: string): Promise<ImpactResult> {
  const [revisedRows, mappings, logics] = await Promise.all([
    requestAnalysis(logic.type, sqlDraft, javaDraft),
    listMappings(),
    listLogics(),
  ]);
  const logicInfo = new Map(logics.map((l) => [l.id, { name: l.name, type: l.type }]));
  return computeImpact(logic.id, mappings, revisedRows, logicInfo);
}

export default function ImpactTab({ logic }: { logic: LogicDetail }) {
  const [sqlDraft, setSqlDraft] = useState(logic.sqlText);
  const [javaDraft, setJavaDraft] = useState(logic.javaText ?? "");
  const [status, setStatus] = useState<Status>("idle");
  const [result, setResult] = useState<ImpactResult | null>(null);

  async function check() {
    setStatus("running");
    try {
      setResult(await checkImpact(logic, sqlDraft, javaDraft));
      setStatus("done");
    } catch {
      setStatus("error");
    }
  }

  const impactedTables = new Set(result?.impacted.map((r) => r.target.split(".")[0]) ?? []);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-4 lg:flex-row">
        <ReadOnlyCode label="현재 로직" code={logic.sqlText} />
        <EditableCode label="수정본" code={sqlDraft} onChange={setSqlDraft} />
      </div>
      {logic.type === "WAS" && (
        <div className="flex flex-col gap-4 lg:flex-row">
          <ReadOnlyCode label="현재 로직 (Java)" code={logic.javaText ?? ""} />
          <EditableCode label="수정본 (Java)" code={javaDraft} onChange={setJavaDraft} />
        </div>
      )}

      <Button onClick={check} disabled={status === "running" || sqlDraft.trim() === ""}>
        {status === "running" ? "확인 중…" : "영향도 확인"}
      </Button>

      {status === "error" && (
        <Notice tone="error" action={<Button variant="secondary" onClick={check}>다시 시도</Button>}>
          영향도를 확인하지 못했습니다.
        </Notice>
      )}

      {status === "done" && result && (
        <section className="space-y-6">
          <p className="text-sm font-semibold text-gray-800">
            바뀐 컬럼 {result.changed.length}개 · 영향받는 테이블 {impactedTables.size}개
          </p>

          <div>
            <h3 className="mb-2 text-sm font-semibold text-gray-700">바뀐 매핑</h3>
            {result.changed.length === 0 ? (
              <EmptyState>바뀐 매핑이 없습니다.</EmptyState>
            ) : (
              <table className={TABLE}>
                <thead>
                  <tr>
                    <th className={TH}>구분</th>
                    <th className={TH}>대상 컬럼</th>
                    <th className={TH}>이전 원천·가공</th>
                    <th className={TH}>이후 원천·가공</th>
                  </tr>
                </thead>
                <tbody>
                  {result.changed.map((c) => (
                    <tr key={`${c.kind}-${c.target}`}>
                      <td className={TD}>{c.kind}</td>
                      <td className={TD}>{c.target}</td>
                      <td className={TD}>{c.before || "—"}</td>
                      <td className={TD}>{c.after || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div>
            <h3 className="mb-2 text-sm font-semibold text-gray-700">영향받는 곳</h3>
            {result.impacted.length === 0 ? (
              <EmptyState>영향받는 다른 적재가 없습니다.</EmptyState>
            ) : (
              <div className="space-y-2">
                <Notice tone="warning">다른 적재에 영향을 줍니다. 확인 후 반영하세요.</Notice>
                <table className={TABLE}>
                  <thead>
                    <tr>
                      <th className={TH}>하류 테이블.컬럼</th>
                      <th className={TH}>연결 로직</th>
                      <th className={TH}>단계 수</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.impacted.map((r) => (
                      <tr key={`${r.target}-${r.logicName}`}>
                        <td className={TD}>{r.target}</td>
                        <td className={TD}>{r.logicName}</td>
                        <td className={TD}>{r.depth}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
