// Mirrors backend: schemas/memory.py and models/memory_node.py

export type MemoryType =
  | "LONG_TERM"
  | "SHORT_TERM"
  | "EPISODIC"
  | "FACT"
  | "PREFERENCE"
  | "GOAL"
  | "QUESTION"
  | "CONTEXT";

export interface MemoryNode {
  id: string;
  session_id: string;
  content: string;
  created_at: string;
  last_updated_at: string;
}

export interface GraphEdge {
  id: string;
  source_node_id: string;
  target_node_id: string;
  label: string | null;
}

// GET /api/v1/graph/{session_id} response
export interface GraphResponse {
  session_id: string;
  nodes: MemoryNode[];
  edges: GraphEdge[];
}

// Replay-layer node (includes cognition scores — from ReplayNodeResponse)
export interface ReplayNode {
  id: string;
  content: string;
  memory_type: MemoryType;
  importance: number;   // 0-100
  confidence: number;   // 0.0-1.0
  is_active: boolean;
  created_at: string;
}
