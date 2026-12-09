"use client";

import { useEffect, useState } from "react";
import { getLogic, listLogics } from "@/lib/store";
import type { LogicDetail, LogicSummary } from "@/lib/types";
import { EmptyState, Notice } from "@/components/ui";
import ImpactTab from "./ImpactTab";
import SimplifyTab from "./SimplifyTab";

type Tab = "impact" | "simplify";

const TABS: { key: Tab; label: string }[] = [
  { key: "impact", label: "영향도" },
  { key: "simplify", label: "간소화" },
];

export default function ReviewScreen() {
  const [logics, setLogics] = useState<LogicSummary[]>([]);
  const [logic, setLogic] = useState<LogicDetail | null>(null);
  const [tab, setTab] = useState<Tab>("impact");
  const [storeError, setStoreError] = useState(false);

  useEffect(() => {
    listLogics()
      .then(setLogics)
      .catch(() => setStoreError(true));
  }, []);

  async function selectLogic(value: string) {
    if (!value) {
      setLogic(null);
      return;
    }
    try {
      setLogic(await getLogic(Number(value)));
    } catch {
      setStoreError(true);
    }
  }

  return (
    <div className="space-y-4">
      {storeError && <Notice tone="error">로직 목록을 불러오지 못했습니다.</Notice>}

      <select
        value={logic?.id ?? ""}
        onChange={(e) => void selectLogic(e.target.value)}
        className="w-80 rounded border border-gray-300 px-3 py-2 text-sm focus:border-accent focus:outline-none"
        aria-label="로직 선택"
      >
        <option value="">로직 선택</option>
        {logics.map((l) => (
          <option key={l.id} value={l.id}>
            {l.name}
          </option>
        ))}
      </select>

      <div className="flex border-b border-gray-300">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`-mb-px border-b-2 px-4 py-2 text-sm ${
              tab === t.key ? "border-accent font-semibold text-accent" : "border-transparent text-gray-600"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {!logic ? (
        <EmptyState>
          {tab === "impact" ? "확인할 로직을 선택해 주세요." : "제안받을 로직을 선택해 주세요."}
        </EmptyState>
      ) : tab === "impact" ? (
        <ImpactTab key={logic.id} logic={logic} />
      ) : (
        <SimplifyTab key={logic.id} logic={logic} />
      )}
    </div>
  );
}
