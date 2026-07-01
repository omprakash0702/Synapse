import { getToken } from "@/lib/auth";
import type { AnalysisResponse } from "@/types/analysis";

const BASE = "/api/v1";

async function get<T>(path: string): Promise<T> {
  const token = getToken();
  const res = await fetch(`${BASE}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    let message = res.statusText;
    try {
      const d = await res.json();
      message = d?.detail ?? message;
    } catch {}
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}

export const AnalysisService = {
  getAnalysis: (sessionId: string): Promise<AnalysisResponse> =>
    get<AnalysisResponse>(`/analysis/${sessionId}`),
};
