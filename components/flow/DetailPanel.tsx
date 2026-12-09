import { LOGIC_TYPE_LABELS, type FlowData } from "@/lib/types";
import type { FlowSelection } from "./FlowGraph";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mb-3">
      <div className="text-xs text-gray-500">{label}</div>
      <div className="mt-0.5 text-sm text-gray-800">{children}</div>
    </div>
  );
}

// 오른쪽 패널: 선택한 상자·화살표의 상세
export default function DetailPanel({ flow, selection }: { flow: FlowData | null; selection: FlowSelection }) {
  if (!flow || !selection) {
    return <p className="text-sm text-gray-500">상자나 화살표를 누르면 상세가 표시됩니다.</p>;
  }

  if (selection.kind === "node") {
    const node = flow.nodes.find((n) => n.id === selection.id);
    if (!node) return null;
    const incoming = flow.edges.filter((e) => e.target === node.id);
    const outgoing = flow.edges.filter((e) => e.source === node.id);
    return (
      <div>
        <Field label="컬럼">{node.id}</Field>
        <Field label="적재 로직">
          {incoming.length === 0 ? "—" : [...new Set(incoming.map((e) => e.logicName))].join(", ")}
        </Field>
        <Field label="사용 로직">
          {outgoing.length === 0 ? "—" : [...new Set(outgoing.map((e) => e.logicName))].join(", ")}
        </Field>
        {node.isUnregistered && <Field label="상태">원천 미등록</Field>}
      </div>
    );
  }

  const edge = flow.edges.find((e) => e.id === selection.id);
  if (!edge) return null;
  return (
    <div>
      <Field label="로직 이름">{edge.logicName}</Field>
      <Field label="종류">{LOGIC_TYPE_LABELS[edge.logicType]}</Field>
      <Field label="흐름">
        {edge.source} → {edge.target}
      </Field>
      <Field label="가공 내용">{edge.transform || "—"}</Field>
      <Field label="해당 코드 부분">
        <pre className="overflow-x-auto whitespace-pre-wrap rounded bg-gray-50 p-2 font-mono text-xs">{edge.snippet || "—"}</pre>
      </Field>
    </div>
  );
}
