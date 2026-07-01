import { api } from "./api";
import type { Session, Message, SessionCreate, ChatResponse } from "@/types/session";

interface SessionListResponse {
  sessions: Session[];
  total: number;
}

export const SessionsService = {
  // Backend returns { sessions: [...], total: N } — unwrap to array
  listSessions: (): Promise<Session[]> =>
    api.get<SessionListResponse>("/sessions").then((r) => r.sessions),

  getSession: (sessionId: string): Promise<Session> =>
    api.get(`/sessions/${sessionId}`),

  createSession: (data: SessionCreate): Promise<Session> =>
    api.post("/sessions", data),

  getMessages: (sessionId: string): Promise<Message[]> =>
    api.get(`/sessions/${sessionId}/messages`),

  // Real endpoint: POST /chat  body: { session_id, content }
  sendMessage: (sessionId: string, content: string): Promise<ChatResponse> =>
    api.post("/chat", { session_id: sessionId, content }),
};
