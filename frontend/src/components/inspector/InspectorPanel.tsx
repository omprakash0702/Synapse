"use client";

import { Search } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { cn, formatTime, confidencePct, importanceLabel } from "@/lib/utils";
import {
  MEMORY_TYPE_LABEL,
  MEMORY_TYPE_COLOR,
  HIGHLIGHT_KIND_COLOR,
  HIGHLIGHT_KIND_LABEL,
} from "@/lib/constants";
import type { ReplayFrameResponse } from "@/types/event";
import type { ReplayNode } from "@/types/memory";

interface InspectorPanelProps {
  frame: ReplayFrameResponse | null;
  selectedNodeId: string | null;
}

export function InspectorPanel({ frame, selectedNodeId }: InspectorPanelProps) {
  if (!frame) {
    return (
      <EmptyState
        icon={<Search className="h-4 w-4" />}
        title="No step selected"
        description="Start the replay or click a step to inspect its memory state."
      />
    );
  }

  const selectedNode = selectedNodeId
    ? frame.memory_nodes.find((n) => n.id === selectedNodeId)
    : null;

  const highlightForNode = selectedNodeId
    ? frame.highlighted_changes.find((c) => c.memory_id === selectedNodeId)
    : null;

  return (
    <div className="flex flex-col h-full overflow-y-auto">
      {/* Frame summary */}
      <FrameSummary frame={frame} />

      <div className="w-full h-px bg-border my-1" />

      {/* Selected node details — or all nodes */}
      {selectedNode ? (
        <NodeDetails
          node={selectedNode}
          highlightKind={highlightForNode?.kind}
          before={highlightForNode?.before}
          after={highlightForNode?.after}
        />
      ) : (
        <NodeList nodes={frame.memory_nodes} />
      )}
    </div>
  );
}

// ── Sub-components ────────────────────────────────────────────────────────

function FrameSummary({ frame }: { frame: ReplayFrameResponse }) {
  const s = frame.statistics;
  return (
    <div className="p-4 space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium">Step {frame.step}</span>
        <span className="text-[10px] text-muted-foreground">
          {formatTime(frame.timestamp)}
        </span>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <Stat label="Active" value={s.active_nodes} />
        <Stat label="Total" value={s.total_nodes} />
        <Stat label="Edges" value={s.total_edges} />
      </div>
      {frame.highlighted_changes.length > 0 && (
        <div className="space-y-1">
          {frame.highlighted_changes.map((c) => {
            const color = HIGHLIGHT_KIND_COLOR[c.kind];
            const label = HIGHLIGHT_KIND_LABEL[c.kind];
            return (
              <div
                key={c.memory_id}
                className="flex items-center gap-2 rounded-md bg-muted/40 px-2 py-1.5 text-xs"
                style={{ borderLeft: `2px solid ${color}` }}
              >
                <span className="font-medium" style={{ color }}>
                  {label}
                </span>
                <span className="text-muted-foreground text-[10px] truncate">
                  {frame.memory_nodes.find((n) => n.id === c.memory_id)?.content.slice(0, 48)}…
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function NodeDetails({
  node,
  highlightKind,
  before,
  after,
}: {
  node: ReplayNode;
  highlightKind?: string;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
}) {
  const typeColor = MEMORY_TYPE_COLOR[node.memory_type] ?? "#6b7280";
  const typeLabel = MEMORY_TYPE_LABEL[node.memory_type] ?? node.memory_type;

  return (
    <div className="p-4 space-y-4 animate-fade-in">
      {/* Content */}
      <div className="space-y-1.5">
        <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Content</p>
        <p className="text-sm leading-relaxed text-foreground">{node.content}</p>
      </div>

      {/* Meta */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <p className="text-[10px] text-muted-foreground mb-1">Type</p>
          <span className="text-xs font-medium" style={{ color: typeColor }}>
            {typeLabel}
          </span>
        </div>
        <div>
          <p className="text-[10px] text-muted-foreground mb-1">Status</p>
          <span className={cn("text-xs font-medium", node.is_active ? "text-green-400" : "text-muted-foreground")}>
            {node.is_active ? "Active" : "Forgotten"}
          </span>
        </div>
        <div>
          <p className="text-[10px] text-muted-foreground mb-1">Importance</p>
          <div className="flex items-center gap-1.5">
            <div className="h-1 flex-1 rounded-full bg-muted overflow-hidden">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${node.importance}%`,
                  backgroundColor: typeColor,
                }}
              />
            </div>
            <span className="text-[10px] text-muted-foreground w-8">
              {importanceLabel(node.importance)}
            </span>
          </div>
        </div>
        <div>
          <p className="text-[10px] text-muted-foreground mb-1">Confidence</p>
          <span className="text-xs font-medium text-foreground">
            {confidencePct(node.confidence)}
          </span>
        </div>
      </div>

      {/* Change diff */}
      {(before || after) && (
        <div className="space-y-1.5">
          <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Change</p>
          {before && Object.keys(before).length > 0 && (
            <DiffRow label="Before" data={before} color="#6b7280" />
          )}
          {after && Object.keys(after).length > 0 && (
            <DiffRow label="After" data={after} color={highlightKind ? HIGHLIGHT_KIND_COLOR[highlightKind as keyof typeof HIGHLIGHT_KIND_COLOR] : "#22c55e"} />
          )}
        </div>
      )}
    </div>
  );
}

function DiffRow({
  label,
  data,
  color,
}: {
  label: string;
  data: Record<string, unknown>;
  color: string;
}) {
  return (
    <div
      className="rounded-md bg-muted/40 px-2.5 py-2 text-[11px] space-y-0.5"
      style={{ borderLeft: `2px solid ${color}` }}
    >
      <span className="font-medium" style={{ color }}>{label}</span>
      {Object.entries(data).map(([k, v]) => (
        <div key={k} className="flex gap-2 text-muted-foreground">
          <span className="text-foreground/70">{k}:</span>
          <span>{String(v)}</span>
        </div>
      ))}
    </div>
  );
}

function NodeList({ nodes }: { nodes: ReplayNode[] }) {
  return (
    <div className="px-3 py-2 space-y-1.5">
      <p className="text-[10px] uppercase tracking-widest text-muted-foreground px-1 mb-2">
        All Memories ({nodes.length})
      </p>
      {nodes.map((node) => {
        const typeColor = MEMORY_TYPE_COLOR[node.memory_type] ?? "#6b7280";
        return (
          <div
            key={node.id}
            className={cn(
              "rounded-md bg-muted/30 px-2.5 py-2 text-xs leading-snug",
              !node.is_active && "opacity-40"
            )}
            style={{ borderLeft: `2px solid ${typeColor}` }}
          >
            <p className="line-clamp-2 text-foreground">{node.content}</p>
            <p className="mt-1 text-[10px] text-muted-foreground">
              {node.memory_type} · {node.importance}% importance
            </p>
          </div>
        );
      })}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-md bg-muted/40 px-2.5 py-2 text-center">
      <p className="text-base font-semibold tabular-nums">{value}</p>
      <p className="text-[10px] text-muted-foreground">{label}</p>
    </div>
  );
}
