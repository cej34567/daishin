"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { buildUpstreamFlow, searchColumns, type LogicInfo } from "@/lib/graph";
import { listLogics, listMappings, type MappingRecord } from "@/lib/store";
import type { FlowData } from "@/lib/types";
import { Button, EmptyState, Notice } from "@/components/ui";
import DetailPanel from "./DetailPanel";
import FlowGraph, { type FlowSelection } from "./FlowGraph";

type LoadState = "loading" | "ready" | "error";

export default function FlowScreen() {
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [mappings, setMappings] = useState<MappingRecord[]>([]);
  const [logics, setLogics] = useState<Map<number, LogicInfo>>(new Map());

  const [query, setQuery] = useState("");
  const [searched, setSearched] = useState<string | null>(null);
  const [results, setResults] = useState<string[]>([]);
  const [flow, setFlow] = useState<FlowData | null>(null);
  const [selection, setSelection] = useState<FlowSelection>(null);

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

  function openFlow(column: string) {
    setFlow(buildUpstreamFlow(column, mappings, logics));
    setSelection({ kind: "node", id: column });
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
    <div className="space-y-4">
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
            <FlowGraph flow={flow} onSelect={setSelection} />
          ) : (
            <div className="flex h-[560px] items-center justify-center rounded border border-dashed border-gray-300 text-sm text-gray-500">
              컬럼을 검색해 선택하면 흐름도가 표시됩니다.
            </div>
          )}
        </section>
        <aside className="rounded border border-gray-300 p-4 lg:w-[30%]">
          <h2 className="mb-3 text-sm font-semibold text-gray-700">상세</h2>
          <DetailPanel flow={flow} selection={selection} />
        </aside>
      </div>
    </div>
  );
}
