"use client";

import { useState } from "react";
import { MOCK_LOGIC_DETAILS } from "@/lib/mock";
import { EmptyState } from "@/components/ui";
import ImpactTab from "./ImpactTab";
import SimplifyTab from "./SimplifyTab";

type Tab = "impact" | "simplify";

const TABS: { key: Tab; label: string }[] = [
  { key: "impact", label: "영향도" },
  { key: "simplify", label: "간소화" },
];

// (2)단계: 가짜 데이터로 동작. (4)단계에서 /api/logic 호출로 교체.
export default function ReviewScreen() {
  const [logicId, setLogicId] = useState<number | null>(null);
  const [tab, setTab] = useState<Tab>("impact");
  const logic = MOCK_LOGIC_DETAILS.find((l) => l.id === logicId) ?? null;

  return (
    <div className="space-y-4">
      <select
        value={logicId ?? ""}
        onChange={(e) => setLogicId(e.target.value ? Number(e.target.value) : null)}
        className="w-80 rounded border border-gray-300 px-3 py-2 text-sm focus:border-accent focus:outline-none"
        aria-label="로직 선택"
      >
        <option value="">로직 선택</option>
        {MOCK_LOGIC_DETAILS.map((l) => (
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
