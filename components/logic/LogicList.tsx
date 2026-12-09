"use client";

import { LOGIC_TYPE_LABELS, type LogicSummary } from "@/lib/types";
import { EmptyState, TABLE, TD, TH } from "@/components/ui";

// 등록된 로직 목록 표
export default function LogicList({
  logics,
  onEdit,
  onDelete,
}: {
  logics: LogicSummary[];
  onEdit: (logic: LogicSummary) => void;
  onDelete: (logic: LogicSummary) => void;
}) {
  if (logics.length === 0) return <EmptyState>등록된 로직이 없습니다.</EmptyState>;

  return (
    <table className={TABLE}>
      <thead>
        <tr>
          <th className={TH}>이름</th>
          <th className={TH}>종류</th>
          <th className={TH}>매핑 수</th>
          <th className={TH}>수정일</th>
          <th className={`${TH} w-28`} />
        </tr>
      </thead>
      <tbody>
        {logics.map((logic) => (
          <tr key={logic.id}>
            <td className={TD}>{logic.name}</td>
            <td className={TD}>{LOGIC_TYPE_LABELS[logic.type]}</td>
            <td className={TD}>{logic.mappingCount}</td>
            <td className={TD}>{logic.updatedAt}</td>
            <td className={`${TD} space-x-3 whitespace-nowrap`}>
              <button type="button" onClick={() => onEdit(logic)} className="text-accent hover:underline">
                수정
              </button>
              <button type="button" onClick={() => onDelete(logic)} className="text-error hover:underline">
                삭제
              </button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
