"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Brain, Settings, ChevronRight, LogOut } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/contexts/AuthContext";

interface TopNavProps {
  sessionTitle?: string;
  sessionId?: string;
}

export function TopNav({ sessionTitle, sessionId }: TopNavProps) {
  const pathname = usePathname();
  const isReplay = pathname.startsWith("/replay");
  const { logout } = useAuth();

  return (
    <header
      className="flex items-center justify-between px-4 shrink-0 z-10 relative"
      style={{
        height: "var(--nav-height)",
        background: "rgba(0, 3, 0, 0.94)",
        backdropFilter: "blur(10px)",
        WebkitBackdropFilter: "blur(10px)",
        borderBottom: "1px solid rgba(0,255,65,0.18)",
        boxShadow: "0 1px 0 rgba(0,255,65,0.08), 0 4px 24px rgba(0,0,0,0.7)",
      }}
    >
      {/* Left: logo + breadcrumb */}
      <div className="flex items-center gap-2">
        <Link
          href="/"
          className="flex items-center gap-2 transition-opacity hover:opacity-80"
        >
          <Brain
            className="h-4 w-4 text-primary"
            strokeWidth={1.5}
            style={{ filter: "drop-shadow(0 0 6px #00ff41)" }}
          />
          <span
            className="text-sm font-semibold tracking-widest uppercase"
            style={{ textShadow: "0 0 10px rgba(0,255,65,0.8), 0 0 20px rgba(0,255,65,0.4)" }}
          >
            Synapse
          </span>
        </Link>

        {isReplay && sessionTitle && (
          <>
            <ChevronRight className="h-3 w-3 text-muted-foreground" />
            <span className="text-xs text-muted-foreground truncate max-w-[200px] tracking-wider">
              {sessionTitle}
            </span>
          </>
        )}
      </div>

      {/* Status indicator */}
      <div className="absolute left-1/2 -translate-x-1/2 flex items-center gap-1.5">
        <span
          className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse"
          style={{ boxShadow: "0 0 6px #00ff41" }}
        />
        <span className="text-[10px] text-muted-foreground tracking-widest uppercase">
          Neural Active
        </span>
      </div>

      {/* Right: actions */}
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/settings" aria-label="Settings">
            <Settings className="h-4 w-4" />
          </Link>
        </Button>
        <Button variant="ghost" size="icon" onClick={logout} aria-label="Sign out">
          <LogOut className="h-4 w-4" />
        </Button>
      </div>
    </header>
  );
}
