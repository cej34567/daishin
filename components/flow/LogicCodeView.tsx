"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { getLogic } from "@/lib/store";
import { findLoadLine } from "@/lib/codeLocate";
import { LOGIC_TYPE_LABELS, type LogicDetail } from "@/lib/types";
import { Button, Notice } from "@/components/ui";

export type LoaderLogic = { id: number; name: string };

type Props = {
  table: string;
  column: string;
  loaders: LoaderLogic[];
  onBack: () => void;
};

// 상자 더블클릭: 그 컬럼을 적재하는 로직 원문 전체. 적재 위치를 첫 화면에 보여 준다
export default function LogicCodeView({ table, column, loaders, onBack }: Props) {
  const [logicId, setLogicId] = useState<number | null>(loaders[0]?.id ?? null);
  const [logic, setLogic] = useState<LogicDetail | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (logicId === null) return;
    let alive = true;
    setLogic(null);
    setFailed(false);
    getLogic(logicId)
      .then((detail) => {
        if (!alive) return;
        if (detail) setLogic(detail);
        else setFailed(true);
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [logicId]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="secondary" onClick={onBack}>
          ← 뒤로가기
        </Button>
        <h2 className="text-base font-semibold text-gray-800">
          {table}.{column}
        </h2>
        {logic && (
          <span className="text-sm text-gray-600">
            {logic.name} · {LOGIC_TYPE_LABELS[logic.type]}
          </span>
        )}
      </div>

      {loaders.length === 0 && <Notice tone="info">이 컬럼을 적재하는 등록된 로직이 없습니다.</Notice>}

      {loaders.length > 1 && (
        <div className="flex flex-wrap gap-2">
          <span className="self-center text-xs text-gray-500">적재 로직 {loaders.length}개:</span>
          {loaders.map((l) => (
            <button
              key={l.id}
              type="button"
              onClick={() => setLogicId(l.id)}
              className={`rounded border px-2 py-1 text-xs ${
                l.id === logicId ? "border-accent bg-accent text-white" : "border-gray-300 hover:border-accent"
              }`}
            >
              {l.name}
            </button>
          ))}
        </div>
      )}

      {failed && <Notice tone="error">로직을 불러오지 못했습니다.</Notice>}

      {logic && (
        <>
          <CodeWithLocation key={`sql-${logic.id}`} label={logic.type === "WAS" ? "SQL (Mapper)" : "SQL"} text={logic.sqlText} table={table} column={column} scrollTo />
          {logic.javaText && (
            <CodeWithLocation key={`java-${logic.id}`} label="Java" text={logic.javaText} table={table} column={column} />
          )}
        </>
      )}
    </div>
  );
}

function CodeWithLocation({
  label,
  text,
  table,
  column,
  scrollTo = false,
}: {
  label: string;
  text: string;
  table: string;
  column: string;
  scrollTo?: boolean;
}) {
  const lines = text.split(/\r?\n/);
  const loadLine = findLoadLine(text, table, column);
  const boxRef = useRef<HTMLDivElement>(null);
  const lineRef = useRef<HTMLDivElement>(null);

  // 적재 위치가 상자 가운데쯤 오도록
  useLayoutEffect(() => {
    if (!scrollTo || !boxRef.current || !lineRef.current) return;
    const box = boxRef.current;
    box.scrollTop = Math.max(0, lineRef.current.offsetTop - box.clientHeight / 3);
  }, [scrollTo, text]);

  return (
    <section>
      <div className="mb-1 flex items-center gap-3 text-xs text-gray-500">
        <span className="font-semibold text-gray-700">{label}</span>
        {scrollTo &&
          (loadLine >= 0 ? (
            <span>노란 줄: {column} 적재 위치 ({loadLine + 1}번째 줄)</span>
          ) : (
            <span>코드에서 {column} 적재 위치를 찾지 못했습니다.</span>
          ))}
      </div>
      <div ref={boxRef} className="relative max-h-[600px] overflow-auto rounded border border-gray-300 bg-gray-50 font-mono text-xs">
        {lines.map((line, i) => (
          <div
            key={i}
            ref={i === loadLine ? lineRef : undefined}
            className={`flex ${i === loadLine ? "bg-yellow-200" : ""}`}
          >
            <span className="w-10 shrink-0 select-none border-r border-gray-200 pr-2 text-right text-gray-400">{i + 1}</span>
            <span className="whitespace-pre pl-3 pr-3">
              <Marked line={line} column={column} />
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

// 줄 안의 컬럼 이름을 굵게 표시 (텍스트로만 렌더링)
function Marked({ line, column }: { line: string; column: string }) {
  if (!column) return <>{line || " "}</>;
  const parts = line.split(new RegExp(`(\\b${escapeRegExp(column)}\\b)`, "i"));
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <mark key={i} className="rounded bg-yellow-300 px-0.5 font-semibold text-gray-900">
            {part}
          </mark>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
      {line === "" && " "}
    </>
  );
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
