"use client";

import { useEffect, useRef, useCallback } from "react";
import ReactFlow, {
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  type Node,
  type Edge,
  BackgroundVariant,
  type NodeMouseHandler,
} from "reactflow";
import "reactflow/dist/style.css";
import { Network } from "lucide-react";
import MemoryNodeComponent, { type MemoryNodeData } from "./MemoryNode";
import MemoryEdgeComponent from "./MemoryEdge";
import { GraphLegend } from "./GraphLegend";
import { EmptyState } from "@/components/ui/empty-state";
import { MEMORY_TYPE_COLOR } from "@/lib/constants";
import type { ReplayFrameResponse } from "@/types/event";

const nodeTypes = { memory: MemoryNodeComponent };
const edgeTypes = { memory: MemoryEdgeComponent };

interface MemoryGraphProps {
  frame: ReplayFrameResponse | null;
  selectedNodeId?: string | null;
  onNodeClick?: (nodeId: string) => void;
}

export function MemoryGraph({ frame, selectedNodeId, onNodeClick }: MemoryGraphProps) {
  const [nodes, setNodes, onNodesChange] = useNodesState<MemoryNodeData>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);

  // Stable ref so the effect doesn't re-run when onNodeClick identity changes
  const onNodeClickRef = useRef(onNodeClick);
  useEffect(() => { onNodeClickRef.current = onNodeClick; });

  // Persist user-dragged node positions across frame changes
  const positionsRef = useRef<Map<string, { x: number; y: number }>>(new Map());

  useEffect(() => {
    if (!frame || frame.memory_nodes.length === 0) {
      setNodes([]);
      setEdges([]);
      return;
    }

    const highlightMap = new Map(
      frame.highlighted_changes.map((c) => [c.memory_id, c.kind])
    );
    const count  = frame.memory_nodes.length;
    const radius = Math.max(160, count * 50);

    setNodes((current) => {
      // Snapshot positions from last React Flow render so we preserve drag
      current.forEach((n) => positionsRef.current.set(n.id, n.position));

      return frame.memory_nodes.map((node, i) => {
        if (!positionsRef.current.has(node.id)) {
          const angle = (2 * Math.PI * i) / Math.max(count, 1);
          positionsRef.current.set(node.id, {
            x: Math.cos(angle) * radius,
            y: Math.sin(angle) * radius,
          });
        }
        return {
          id:   node.id,
          type: "memory",
          position: positionsRef.current.get(node.id)!,
          data: {
            ...node,
            highlight:  highlightMap.get(node.id),
            isSelected: node.id === selectedNodeId,
            onClick:    (id: string) => onNodeClickRef.current?.(id),
          },
        } satisfies Node<MemoryNodeData>;
      });
    });

    setEdges(
      frame.memory_edges.map((e) => ({
        id:     e.id,
        source: e.source_node_id,
        target: e.target_node_id,
        type:   "memory",
        data:   { label: e.label ?? undefined },
      } satisfies Edge))
    );
  }, [frame, selectedNodeId]);

  const handleNodeClick: NodeMouseHandler = useCallback(
    (_, node) => onNodeClickRef.current?.(node.id),
    []
  );

  const isEmpty = !frame || frame.memory_nodes.length === 0;

  return (
    <div className="relative h-full w-full bg-background">
      {isEmpty ? (
        <div className="flex h-full items-center justify-center">
          <EmptyState
            icon={<Network className="h-5 w-5" />}
            title="No memories yet"
            description="Memory nodes appear here as the AI processes your conversation."
          />
        </div>
      ) : (
        <>
          <GraphLegend />
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onNodeClick={handleNodeClick}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            fitView
            fitViewOptions={{ padding: 0.3 }}
            minZoom={0.3}
            maxZoom={2}
            attributionPosition="bottom-right"
          >
            <Background
              variant={BackgroundVariant.Dots}
              gap={24}
              size={1}
              color="hsl(var(--border))"
            />
            <Controls showInteractive={false} />
            <MiniMap
              nodeStrokeWidth={2}
              nodeColor={(n) => MEMORY_TYPE_COLOR[(n.data as MemoryNodeData).memory_type] ?? "hsl(var(--muted))"}
              maskColor="rgba(0,0,0,0.5)"
            />
          </ReactFlow>
        </>
      )}
    </div>
  );
}
