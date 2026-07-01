import { cn } from "@/lib/utils";
import { formatTime } from "@/lib/utils";
import type { Message, TurnAnalysis } from "@/types/session";

interface MessageBubbleProps {
  message: Message;
}

// ── Analysis badge strip ───────────────────────────────────────────────────

function AnalysisBadges({ a }: { a: TurnAnalysis }) {
  const badges: { label: string; color: string; bg: string; title: string }[] = [];

  if (a.contradictions > 0) {
    badges.push({
      label: `⚠ ${a.contradictions} contradiction${a.contradictions > 1 ? "s" : ""}`,
      color: "#ff6600",
      bg:    "rgba(255,102,0,0.12)",
      title: "The user said something that conflicts with a stored memory — confidence reduced",
    });
  }
  if (a.forgotten > 0) {
    badges.push({
      label: `${a.forgotten} memory${a.forgotten > 1 ? " nodes" : ""} faded`,
      color: "#ffaa00",
      bg:    "rgba(255,170,0,0.1)",
      title: "These memories weren't referenced this turn and started fading from context",
    });
  }
  if (a.overexplaining) {
    const pct = Math.round(a.overexp_score * 100);
    badges.push({
      label: `Overexplaining · ${pct}%`,
      color: "#aa88ff",
      bg:    "rgba(170,136,255,0.1)",
      title: `Verbosity score ${pct}% — response was longer or more hedged than necessary`,
    });
  }
  if (a.new_memories > 0) {
    badges.push({
      label: `+${a.new_memories} memory${a.new_memories > 1 ? " nodes" : ""}`,
      color: "#00ff41",
      bg:    "rgba(0,255,65,0.08)",
      title: "New facts extracted and stored from this turn",
    });
  }

  if (badges.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-1 mt-1.5">
      {badges.map((b) => (
        <span
          key={b.label}
          title={b.title}
          className="text-[9px] px-1.5 py-0.5 rounded cursor-default"
          style={{
            color:      b.color,
            background: b.bg,
            border:     `1px solid ${b.color}33`,
          }}
        >
          {b.label}
        </span>
      ))}
    </div>
  );
}

// ── Bubble ─────────────────────────────────────────────────────────────────

export function MessageBubble({ message }: MessageBubbleProps) {
  const isUser = message.role === "user";

  return (
    <div className={cn("flex flex-col gap-1", isUser ? "items-end" : "items-start")}>
      <div className="flex items-center gap-2">
        <span
          className="text-[10px] tracking-widest uppercase"
          style={{
            color: isUser ? "rgba(0,255,65,0.5)" : "rgba(0,229,255,0.5)",
            textShadow: isUser
              ? "0 0 6px rgba(0,255,65,0.4)"
              : "0 0 6px rgba(0,229,255,0.4)",
          }}
        >
          {isUser ? "▶ USER" : "◈ SYN"}
        </span>
        <span className="text-[10px] text-muted-foreground/50">
          {formatTime(message.created_at)}
        </span>
      </div>

      <div
        className={cn(
          "max-w-[272px] px-3 py-2 text-sm leading-relaxed",
          isUser ? "rounded-sm rounded-tr-none" : "rounded-sm rounded-tl-none"
        )}
        style={
          isUser
            ? {
                border:     "1px solid rgba(0,255,65,0.28)",
                background: "rgba(0,255,65,0.06)",
                color:      "rgba(0,255,65,0.92)",
                textShadow: "0 0 8px rgba(0,255,65,0.2)",
                boxShadow:  "0 0 12px rgba(0,255,65,0.06)",
              }
            : {
                border:     "1px solid rgba(0,229,255,0.18)",
                background: "rgba(0,10,12,0.72)",
                color:      "rgba(180,255,245,0.88)",
                textShadow: "0 0 8px rgba(0,229,255,0.15)",
              }
        }
      >
        {message.content}
      </div>

      {/* Analysis badges — only on assistant messages that have analysis data */}
      {!isUser && message.analysis && (
        <AnalysisBadges a={message.analysis} />
      )}
    </div>
  );
}

export function MessageBubbleSkeleton({ isUser = false }: { isUser?: boolean }) {
  return (
    <div className={cn("flex flex-col gap-1.5", isUser ? "items-end" : "items-start")}>
      <div className="h-2 w-12 bg-primary/10 animate-pulse" />
      <div
        className={cn("h-8 animate-pulse", isUser ? "w-40" : "w-52")}
        style={{ background: "rgba(0,255,65,0.06)", border: "1px solid rgba(0,255,65,0.1)" }}
      />
    </div>
  );
}
