"use client";

import { useMemo } from "react";
import { Background, Controls, ReactFlow } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import type { FlowData } from "@/lib/types";
import ColumnNodeView from "./ColumnNodeView";
import { layoutGraph } from "./layoutGraph";

const NODE_TYPES = { column: ColumnNodeView };

export type FlowSelection = { kind: "node" | "edge"; id: string } | null;

export default function FlowGraph({
  flow,
  onSelect,
  onOpenCode,
}: {
  flow: FlowData;
  onSelect: (selection: FlowSelection) => void;
  onOpenCode: (columnId: string) => void;
}) {
  const { nodes, edges } = useMemo(() => layoutGraph(flow), [flow]);

  return (
    <div className="h-[560px] rounded border border-gray-300">
      <ReactFlow
        key={flow.selected}
        minZoom={0.1}
        nodes={nodes}
        edges={edges}
        nodeTypes={NODE_TYPES}
        nodesDraggable={false}
        nodesConnectable={false}
        fitView
        zoomOnDoubleClick={false}
        onNodeClick={(_, node) => onSelect({ kind: "node", id: node.id })}
        onNodeDoubleClick={(_, node) => onOpenCode(node.id)}
        onEdgeClick={(_, edge) => onSelect({ kind: "edge", id: edge.id })}
        onPaneClick={() => onSelect(null)}
      >
        <Background />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  );
}
