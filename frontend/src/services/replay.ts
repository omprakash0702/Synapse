import { api } from "./api";
import type { ReplayResponse, TimelineResponse } from "@/types/event";

export const ReplayService = {
  getReplay: (sessionId: string): Promise<ReplayResponse> =>
    api.get(`/timeline/${sessionId}`),

  getEvents: (sessionId: string): Promise<TimelineResponse> =>
    api.get(`/events/${sessionId}`),
};
