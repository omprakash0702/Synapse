"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { AuthService } from "@/services/auth";
import { getToken, setToken, clearToken, getStoredUser, setStoredUser } from "@/lib/auth";
import type { AuthUser, LoginRequest, RegisterRequest } from "@/types/auth";

interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login:    (data: LoginRequest)    => Promise<void>;
  register: (data: RegisterRequest) => Promise<void>;
  logout:   () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const PUBLIC_PATHS = ["/login", "/register"];

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router   = useRouter();
  const pathname = usePathname();

  // Start null/false on every render (including the server's) — localStorage
  // is only readable client-side, so reading it during the initial render
  // would make that render disagree with the server-rendered HTML and break
  // hydration. The real values are loaded in the effect below instead.
  const [user, setUser]                     = useState<AuthUser | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading]           = useState(true);

  // On mount, decide if we need to redirect to /login
  useEffect(() => {
    const token = getToken();
    setIsAuthenticated(!!token);
    setUser(getStoredUser<AuthUser>());
    if (!token && !PUBLIC_PATHS.includes(pathname)) {
      router.replace("/login");
    }
    setIsLoading(false);
  }, []); // intentionally run once on mount

  const login = useCallback(async (data: LoginRequest) => {
    const resp = await AuthService.login(data);
    setToken(resp.access_token);
    setStoredUser(resp.user);
    setUser(resp.user);
    setIsAuthenticated(true);
    router.replace("/");
  }, [router]);

  const register = useCallback(async (data: RegisterRequest) => {
    const resp = await AuthService.register(data);
    setToken(resp.access_token);
    setStoredUser(resp.user);
    setUser(resp.user);
    setIsAuthenticated(true);
    router.replace("/");
  }, [router]);

  const logout = useCallback(() => {
    clearToken();
    setUser(null);
    setIsAuthenticated(false);
    router.replace("/login");
  }, [router]);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated,
        isLoading,
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
