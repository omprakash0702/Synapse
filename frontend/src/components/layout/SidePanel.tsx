import * as React from "react";
import { cn } from "@/lib/utils";

interface SidePanelProps {
  label: string;
  side?: "left" | "right";
  children: React.ReactNode;
  className?: string;
  headerActions?: React.ReactNode;
}

export function SidePanel({ label, side = "left", children, className, headerActions }: SidePanelProps) {
  return (
    <aside
      className={cn("flex flex-col overflow-hidden", className)}
      style={{
        width: "var(--panel-width)",
        background: "rgba(0,5,0,0.82)",
        backdropFilter: "blur(8px)",
        WebkitBackdropFilter: "blur(8px)",
        borderRight:  side === "left"  ? "1px solid rgba(0,255,65,0.18)" : undefined,
        borderLeft:   side === "right" ? "1px solid rgba(0,255,65,0.18)" : undefined,
      }}
    >
      {/* Header */}
      <div
        className="flex items-center justify-between px-4 shrink-0"
        style={{
          height: "36px",
          borderBottom: "1px solid rgba(0,255,65,0.15)",
          background: "rgba(0,255,65,0.03)",
        }}
      >
        <div className="flex items-center gap-2">
          <span
            className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse"
            style={{ boxShadow: "0 0 4px #00ff41, 0 0 8px #00ff4188" }}
          />
          <span
            className="text-[10px] font-medium tracking-[0.18em] uppercase"
            style={{
              color: "rgba(0,255,65,0.65)",
              textShadow: "0 0 6px rgba(0,255,65,0.4)",
            }}
          >
            {label}
          </span>
        </div>
        {headerActions}
      </div>

      <div className="flex-1 overflow-hidden">{children}</div>
    </aside>
  );
}
