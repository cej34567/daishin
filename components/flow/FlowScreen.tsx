"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  buildLineageFlow,
  columnId,
  listTableColumns,
  listTables,
  searchColumns,
  splitColumnId,
  type LogicInfo,
} from "@/lib/graph";
import { listLogics, listMappings, type MappingRecord } from "@/lib/store";
import type { FlowData } from "@/lib/types";
import { Button, EmptyState, Notice } from "@/components/ui";
import DetailPanel from "./DetailPanel";
import FlowGraph, { type FlowSelection } from "./FlowGraph";
import LogicCodeView, { type LoaderLogic } from "./LogicCodeView";

type CodeView = { table: string; column: string; loaders: LoaderLogic[] };

type LoadState = "loading" | "ready" | "error";

const SELECT =
  "w-56 rounded border border-gray-300 bg-white px-3 py-2 text-sm focus:border-accent focus:outline-none disabled:bg-gray-100 disabled:text-gray-400";

export default function FlowScreen() {
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [mappings, setMappings] = useState<MappingRecord[]>([]);
  const [logics, setLogics] = useState<Map<number, LogicInfo>>(new Map());

  const [table, setTable] = useState("");
  const [column, setColumn] = useState("");
  const [query, setQuery] = useState("");
  const [searched, setSearched] = useState<string | null>(null);
  const [results, setResults] = useState<string[]>([]);
  const [flow, setFlow] = useState<FlowData | null>(null);
  const [selection, setSelection] = useState<FlowSelection>(null);
  const [codeView, setCodeView] = useState<CodeView | null>(null);

  // 브라우저 뒤로가기로도 흐름도로 돌아온다. 흐름도는 화면에서 숨기기만 해서 보던 상태가 그대로 남는다
  useEffect(() => {
    const onPopState = () => setCodeView(null);
    // Next.js 라우터의 popstate 처리보다 먼저 받도록 capture 단계에 등록
    window.addEventListener("popstate", onPopState, true);
    return () => window.removeEventListener("popstate", onPopState, true);
  }, []);

  // 로직 보기는 맨 위에서, 돌아오면 보던 스크롤 위치로
  const lastScrollY = useRef(0);
  useEffect(() => {
    window.scrollTo(0, codeView ? 0 : lastScrollY.current);
  }, [codeView]);

  function openCode(id: string) {
    const [t, c] = splitColumnId(id);
    const ids = [...new Set(mappings.filter((m) => m.target_table === t && m.target_column === c).map((m) => m.logic_id))];
    const loaders = ids.map((logicId) => ({ id: logicId, name: logics.get(logicId)?.name ?? "" }));
    lastScrollY.current = window.scrollY;
    setSelection({ kind: "node", id });
    setCodeView({ table: t, column: c, loaders });
    window.history.pushState({ ...window.history.state, codeView: true }, "");
  }

  // 뒤로가기 버튼: 바로 흐름도로 돌아가고, 열 때 쌓은 기록 한 칸도 되돌린다
  function closeCode() {
    setCodeView(null);
    if (window.history.state?.codeView) window.history.back();
  }

  const load = useCallback(async () => {
    setLoadState("loading");
    try {
      const [logicList, mappingList] = await Promise.all([listLogics(), listMappings()]);
      setLogics(new Map(logicList.map((l) => [l.id, { name: l.name, type: l.type }])));
      setMappings(mappingList);
      setLoadState("ready");
    } catch {
      setLoadState("error");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function search() {
    if (!query.trim()) return;
    setSearched(query.trim());
    setResults(searchColumns(mappings, query));
  }

  const tables = useMemo(() => listTables(mappings), [mappings]);
  const tableColumns = useMemo(() => (table ? listTableColumns(mappings, table) : []), [mappings, table]);

  // 테이블만: 그 테이블 모든 컬럼의 사전·사후 흐름. 테이블+컬럼: 그 컬럼의 사전·사후 흐름
  function showFlow(nextTable: string, nextColumn: string) {
    setTable(nextTable);
    setColumn(nextColumn);
    if (!nextTable) {
      setFlow(null);
      setSelection(null);
      return;
    }
    if (nextColumn) {
      const id = columnId(nextTable, nextColumn);
      setFlow(buildLineageFlow(id, [id], mappings, logics));
      setSelection({ kind: "node", id });
      return;
    }
    const starts = listTableColumns(mappings, nextTable).map((c) => columnId(nextTable, c));
    setFlow(buildLineageFlow(nextTable, starts, mappings, logics));
    setSelection(null);
  }

  function openFlow(id: string) {
    const [t, c] = splitColumnId(id);
    showFlow(t, c);
  }

  if (loadState === "loading") return null;

  if (loadState === "ready" && logics.size === 0) {
    return (
      <EmptyState>
        <p className="mb-4">아직 등록된 로직이 없습니다.</p>
        <Link href="/logic" className="rounded bg-accent px-4 py-2 text-sm text-white">
          로직 등록하러 가기
        </Link>
      </EmptyState>
    );
  }

  return (
    <>
    {codeView && (
      <LogicCodeView
        key={`${codeView.table}.${codeView.column}`}
        table={codeView.table}
        column={codeView.column}
        loaders={codeView.loaders}
        onBack={closeCode}
      />
    )}
    <div className={codeView ? "hidden" : "space-y-4"}>
      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label="테이블"
          value={table}
          onChange={(e) => showFlow(e.target.value, "")}
          className={SELECT}
        >
          <option value="">테이블 선택</option>
          {tables.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <select
          aria-label="컬럼"
          value={column}
          disabled={!table}
          onChange={(e) => showFlow(table, e.target.value)}
          className={SELECT}
        >
          <option value="">{table ? "컬럼 전체" : "테이블을 먼저 선택"}</option>
          {tableColumns.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          search();
        }}
      >
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="테이블.컬럼 또는 컬럼명"
          className="w-80 rounded border border-gray-300 px-3 py-2 text-sm focus:border-accent focus:outline-none"
        />
        <Button type="submit">검색</Button>
      </form>
      </div>
      {flow && (
        <p className="text-xs text-gray-500">
          왼쪽은 이 값이 적재되는 사전 흐름, 오른쪽은 이 값이 사용되는 사후 흐름입니다. 진하게 표시된 상자가 선택한 {column ? "컬럼" : "테이블의 컬럼"}입니다. 상자를 두 번 누르면 그 컬럼을 적재하는 로직 전체를 볼 수 있습니다.
        </p>
      )}

      {loadState === "error" && (
        <Notice
          tone="error"
          action={
            <Button variant="secondary" onClick={() => void load()}>
              다시 시도
            </Button>
          }
        >
          흐름을 불러오지 못했습니다.
        </Notice>
      )}

      {searched !== null && results.length === 0 && (
        <p className="text-sm text-gray-600">&apos;{searched}&apos;과 일치하는 컬럼이 없습니다.</p>
      )}
      {results.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {results.map((c) => (
            <li key={c}>
              <button
                type="button"
                onClick={() => openFlow(c)}
                className={`rounded border px-2 py-1 text-xs ${
                  flow?.selected === c ? "border-accent bg-accent text-white" : "border-gray-300 hover:border-accent"
                }`}
              >
                {c}
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-col gap-4 lg:flex-row">
        <section className="lg:w-[70%]">
          {flow ? (
            <FlowGraph flow={flow} onSelect={setSelection} onOpenCode={openCode} />
          ) : (
            <div className="flex h-[560px] items-center justify-center rounded border border-dashed border-gray-300 text-sm text-gray-500">
              테이블이나 컬럼을 선택하면 흐름도가 표시됩니다.
            </div>
          )}
        </section>
        <aside className="rounded border border-gray-300 p-4 lg:w-[30%]">
          <h2 className="mb-3 text-sm font-semibold text-gray-700">상세</h2>
          <DetailPanel flow={flow} selection={selection} />
        </aside>
      </div>
    </div>
    </>
  );
}
