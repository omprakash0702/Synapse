// Mirrors backend: schemas/session.py and schemas/message.py

export interface Session {
  id: string;
  user_id: string;
  title: string;
  created_at: string;
  updated_at: string;
}

// Per-turn analysis attached to each assistant message after sending
export interface TurnAnalysis {
  new_memories:   number;
  contradictions: number;
  forgotten:      number;
  overexplaining: boolean;
  overexp_score:  number;
}

export interface Message {
  id: string;
  session_id: string;
  role: "user" | "assistant";
  content: string;
  created_at: string;
  analysis?: TurnAnalysis;  // only on assistant messages, only after send
}

// POST /api/v1/chat request body
export interface ChatRequest {
  session_id: string;
  content: string;
}

// POST /api/v1/chat response
export interface ChatResponse {
  user_message: Message;
  assistant_message: Message;
  new_events: string[];
  turn_analysis: TurnAnalysis;
}

// POST /api/v1/sessions request body
export interface SessionCreate {
  title: string;
}
