import type { LoginRequest, RegisterRequest, TokenResponse } from "@/types/auth";

const BASE = "/api/v1";

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method:  "POST",
    headers: { "Content-Type": "application/json" },
    body:    JSON.stringify(body),
  });
  if (!res.ok) {
    let message = res.statusText;
    try { const d = await res.json(); message = d?.detail ?? message; } catch {}
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}

export const AuthService = {
  // Register account then immediately log in to get a token
  register: async (data: RegisterRequest): Promise<TokenResponse> => {
    await post("/auth/register", data);
    return post<TokenResponse>("/auth/login", data);
  },

  login: (data: LoginRequest): Promise<TokenResponse> =>
    post<TokenResponse>("/auth/login", data),
};
