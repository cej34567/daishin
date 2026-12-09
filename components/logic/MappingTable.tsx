"use client";

import type { MappingRow } from "@/lib/types";
import { Button, TABLE, TD, TH } from "@/components/ui";

const COLUMNS: { key: keyof MappingRow; label: string }[] = [
  { key: "targetTable", label: "대상 테이블" },
  { key: "targetColumn", label: "대상 컬럼" },
  { key: "sourceTable", label: "원천 테이블" },
  { key: "sourceColumn", label: "원천 컬럼" },
  { key: "transform", label: "가공 내용" },
];

export const EMPTY_ROW: MappingRow = {
  targetTable: "",
  targetColumn: "",
  sourceTable: "",
  sourceColumn: "",
  transform: "",
  snippet: "",
};

// 분석 결과 표: 칸 직접 수정, 행 추가·삭제
export default function MappingTable({
  rows,
  onChange,
}: {
  rows: MappingRow[];
  onChange: (rows: MappingRow[]) => void;
}) {
  function updateCell(index: number, key: keyof MappingRow, value: string) {
    onChange(rows.map((row, i) => (i === index ? { ...row, [key]: value } : row)));
  }

  return (
    <div>
      <table className={TABLE}>
        <thead>
          <tr>
            {COLUMNS.map((c) => (
              <th key={c.key} className={TH}>
                {c.label}
              </th>
            ))}
            <th className={`${TH} w-16`} />
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index}>
              {COLUMNS.map((c) => (
                <td key={c.key} className={TD}>
                  <input
                    value={row[c.key]}
                    onChange={(e) => updateCell(index, c.key, e.target.value)}
                    aria-label={c.label}
                    className="w-full rounded border border-transparent px-1 py-0.5 hover:border-gray-300 focus:border-accent focus:outline-none"
                  />
                </td>
              ))}
              <td className={TD}>
                <button
                  type="button"
                  onClick={() => onChange(rows.filter((_, i) => i !== index))}
                  className="text-xs text-error hover:underline"
                >
                  삭제
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <Button variant="secondary" className="mt-2" onClick={() => onChange([...rows, { ...EMPTY_ROW }])}>
        행 추가
      </Button>
    </div>
  );
}
