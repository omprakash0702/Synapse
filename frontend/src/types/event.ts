// Mirrors backend: schemas/event.py
// Includes both the raw event types and the full Replay Engine response types.

import type { GraphEdge, ReplayNode } from "./memory";

// ── Raw event (GET /api/v1/events/{session_id}) ───────────────────────────

export interface MemoryEventResponse {
  id: string;
  session_id: string;
  memory_node_id: string | null;
  event_type: CognitionEventType;
  step: number;
  event_data: Record<string, unknown> | null;
  created_at: string;
}

export interface TimelineResponse {
  session_id: string;
  total_steps: number;
  events: MemoryEventResponse[];
}

// ── Cognition event types ─────────────────────────────────────────────────

export type CognitionEventType =
  | "MEMORY_CREATED"
  | "MEMORY_UPDATED"
  | "MEMORY_RETRIEVED"
  | "MEMORY_CONFLICT"
  | "MEMORY_FORGOTTEN"
  | "MEMORY_RESTORED";

// How a change is visually highlighted in the UI
export type HighlightKind = "NEW" | "UPDATED" | "REINFORCED" | "WEAKENED" | "FORGOTTEN";

// ── Replay Engine types (GET /api/v1/timeline/{session_id}) ───────────────

export interface TimelineItemResponse {
  step: number;
  timestamp: string;
  event_id: string;
  event_type: CognitionEventType;
  memory_id: string | null;
  summary: string;
}

export interface HighlightedChangeResponse {
  memory_id: string;
  kind: HighlightKind;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
}

export interface FrameStatisticsResponse {
  active_nodes: number;
  total_nodes: number;
  total_edges: number;
}

export interface GraphEdgeResponse {
  id: string;
  source_node_id: string;
  target_node_id: string;
  label: string | null;
}

export interface ReplayFrameResponse {
  step: number;
  timestamp: string;
  event_id: string;
  event_type: CognitionEventType;
  memory_nodes: ReplayNode[];
  memory_edges: GraphEdgeResponse[];
  highlighted_changes: HighlightedChangeResponse[];
  statistics: FrameStatisticsResponse;
}

export interface ReplayStatisticsResponse {
  total_steps: number;
  total_nodes: number;
  total_edges: number;
  event_type_counts: Record<string, number>;
  peak_active_nodes: number;
}

export interface ReplayResponse {
  session_id: string;
  frames: ReplayFrameResponse[];
  timeline: TimelineItemResponse[];
  statistics: ReplayStatisticsResponse;
}
