"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Brain } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { getToken } from "@/lib/auth";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/Spinner";

export default function RegisterPage() {
  const { register } = useAuth();
  const router       = useRouter();
  const [email, setEmail]       = useState("");
  const [password, setPassword] = useState("");
  const [error, setError]       = useState<string | null>(null);
  const [loading, setLoading]   = useState(false);

  useEffect(() => {
    if (getToken()) router.replace("/");
  }, [router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await register({ email, password });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center px-6">

      {/* HUD labels */}
      <span className="fixed top-6 left-6 text-[10px] text-primary/30 tracking-widest uppercase select-none">
        SYN://NEURAL.NET/REGISTER
      </span>
      <span className="fixed top-6 right-6 text-[10px] text-primary/30 tracking-widest uppercase select-none animate-blink">
        ▮
      </span>
      <span className="fixed bottom-6 left-6 text-[10px] text-primary/20 tracking-widest uppercase select-none">
        [NEW_PROFILE_INIT]
      </span>
      <span className="fixed bottom-6 right-6 text-[10px] text-primary/20 tracking-widest uppercase select-none">
        v2.0.0
      </span>

      <div className="relative w-full max-w-sm">
        {/* Corner brackets */}
        <span className="absolute -top-2 -left-2 w-5 h-5 border-t border-l border-primary/50 pointer-events-none" />
        <span className="absolute -top-2 -right-2 w-5 h-5 border-t border-r border-primary/50 pointer-events-none" />
        <span className="absolute -bottom-2 -left-2 w-5 h-5 border-b border-l border-primary/50 pointer-events-none" />
        <span className="absolute -bottom-2 -right-2 w-5 h-5 border-b border-r border-primary/50 pointer-events-none" />

        <div
          className="space-y-7 p-8"
          style={{
            background: "rgba(0,5,0,0.82)",
            border: "1px solid rgba(0,255,65,0.18)",
            boxShadow: "0 0 40px rgba(0,255,65,0.06), inset 0 0 20px rgba(0,255,65,0.02)",
            backdropFilter: "blur(8px)",
          }}
        >
          {/* Header */}
          <div className="text-center space-y-3">
            <div className="flex justify-center">
              <Brain
                className="h-8 w-8 text-primary"
                strokeWidth={1.2}
                style={{ filter: "drop-shadow(0 0 10px #00ff41) drop-shadow(0 0 20px #00ff4155)" }}
              />
            </div>
            <div>
              <h1 className="text-xl font-semibold tracking-[0.2em] uppercase">
                Request Access
              </h1>
              <p className="text-[10px] text-muted-foreground tracking-widest uppercase mt-1">
                Neural Interface // New Profile Initialization
              </p>
            </div>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1">
              <label className="text-[10px] text-primary/50 tracking-widest uppercase">
                Neural_ID
              </label>
              <Input
                type="email"
                placeholder="user@domain.net"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoFocus
              />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] text-primary/50 tracking-widest uppercase">
                Access_Key
                <span className="ml-2 text-muted-foreground normal-case tracking-normal">
                  (min 8 chars)
                </span>
              </label>
              <Input
                type="password"
                placeholder="••••••••••••"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={8}
              />
            </div>

            {error && (
              <p
                className="text-xs tracking-wider px-3 py-2"
                style={{
                  border: "1px solid rgba(255,51,0,0.4)",
                  background: "rgba(255,51,0,0.08)",
                  color: "#ff3300",
                  textShadow: "0 0 6px rgba(255,51,0,0.6)",
                }}
              >
                ✕ {error.toUpperCase()}
              </p>
            )}

            <Button type="submit" className="w-full mt-2" disabled={loading}>
              {loading
                ? <><Spinner size="sm" className="mr-2" />INITIALIZING...</>
                : "Create Neural Profile"}
            </Button>
          </form>

          <p className="text-center text-[10px] text-muted-foreground tracking-wider">
            EXISTING CREDENTIALS?{" "}
            <Link
              href="/login"
              className="text-primary/70 hover:text-primary transition-colors uppercase"
              style={{ textShadow: "0 0 6px rgba(0,255,65,0.4)" }}
            >
              Authenticate
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
