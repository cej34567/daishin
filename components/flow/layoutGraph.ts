import dagre from "@dagrejs/dagre";
import { MarkerType, Position, type Edge, type Node } from "@xyflow/react";
import type { FlowData, FlowNode } from "@/lib/types";

export const NODE_WIDTH = 220;
export const NODE_HEIGHT = 72;

export type ColumnNodeData = FlowNode & { isSelected: boolean };
export type ColumnNode = Node<ColumnNodeData, "column">;

// dagre로 왼쪽(원천) → 오른쪽(선택 컬럼) 배치
export function layoutGraph(flow: FlowData): { nodes: ColumnNode[]; edges: Edge[] } {
  const g = new dagre.graphlib.Graph();
  g.setGraph({ rankdir: "LR", nodesep: 40, ranksep: 120 });
  g.setDefaultEdgeLabel(() => ({}));

  flow.nodes.forEach((n) => g.setNode(n.id, { width: NODE_WIDTH, height: NODE_HEIGHT }));
  flow.edges.forEach((e) => g.setEdge(e.source, e.target));
  dagre.layout(g);

  const nodes: ColumnNode[] = flow.nodes.map((n) => {
    const pos = g.node(n.id);
    return {
      id: n.id,
      type: "column",
      position: { x: pos.x - NODE_WIDTH / 2, y: pos.y - NODE_HEIGHT / 2 },
      data: { ...n, isSelected: flow.focus.includes(n.id) },
      sourcePosition: Position.Right,
      targetPosition: Position.Left,
    };
  });

  const edges: Edge[] = flow.edges.map((e) => ({
    id: e.id,
    source: e.source,
    target: e.target,
    label: e.logicName,
    markerEnd: { type: MarkerType.ArrowClosed },
    labelBgPadding: [4, 2],
    labelStyle: { fontSize: 11 },
  }));

  return { nodes, edges };
}
