"use client";

import Link from "next/link";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import type { ColumnNode } from "./layoutGraph";

// 흐름도 상자 1개 = 테이블.컬럼
export default function ColumnNodeView({ data }: NodeProps<ColumnNode>) {
  const base = "w-[220px] rounded border px-3 py-2 text-xs";
  const style = data.isSpecial
    ? "border-gray-300 bg-gray-100 text-gray-500"
    : data.isSelected
      ? "border-accent bg-accent text-white"
      : "border-gray-400 bg-white text-gray-800";

  return (
    <div className={`${base} ${style}`}>
      <Handle type="target" position={Position.Left} isConnectable={false} />
      <div className="truncate font-semibold">{data.table}</div>
      <div className="truncate">{data.column}</div>
      {data.isUnregistered && (
        <div className="mt-1 flex items-center justify-between gap-1">
          <span className="rounded border border-warning/50 px-1 text-[10px] text-warning">원천 미등록</span>
          <Link
            href={`/logic?table=${encodeURIComponent(data.table)}`}
            className="nodrag text-[10px] text-accent underline"
            onClick={(e) => e.stopPropagation()}
          >
            이 테이블 로직 등록하기
          </Link>
        </div>
      )}
      <Handle type="source" position={Position.Right} isConnectable={false} />
    </div>
  );
}
