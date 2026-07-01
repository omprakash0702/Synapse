import { EVENT_TYPE_COLOR, EVENT_TYPE_LABEL } from "@/lib/constants";
import type { TimelineItemResponse } from "@/types/event";

interface TimelineEventProps {
  item: TimelineItemResponse;
  isActive?: boolean;
  onClick?: (step: number) => void;
}

export function TimelineEvent({ item, isActive, onClick }: TimelineEventProps) {
  const color = EVENT_TYPE_COLOR[item.event_type as keyof typeof EVENT_TYPE_COLOR] ?? "#00ff41";
  const label = EVENT_TYPE_LABEL[item.event_type as keyof typeof EVENT_TYPE_LABEL] ?? item.event_type;

  return (
    <button
      type="button"
      onClick={() => onClick?.(item.step)}
      className="relative flex w-full items-start gap-0 text-left transition-all duration-100"
      style={{
        borderLeft: isActive ? `2px solid ${color}` : "2px solid rgba(0,255,65,0.08)",
        background: isActive ? `${color}08` : "transparent",
        boxShadow: isActive ? `inset 3px 0 16px ${color}10` : "none",
        padding: "10px 12px",
      }}
      onMouseEnter={(e) => {
        if (!isActive) {
          (e.currentTarget as HTMLElement).style.borderLeftColor = `${color}55`;
          (e.currentTarget as HTMLElement).style.background = `${color}05`;
        }
      }}
      onMouseLeave={(e) => {
        if (!isActive) {
          (e.currentTarget as HTMLElement).style.borderLeftColor = "rgba(0,255,65,0.08)";
          (e.currentTarget as HTMLElement).style.background = "transparent";
        }
      }}
    >
      {/* Step indicator */}
      <span
        className="text-[9px] tabular-nums w-8 shrink-0 mt-px"
        style={{ color: "rgba(0,255,65,0.3)" }}
      >
        {String(item.step).padStart(3, "0")}
      </span>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-0.5">
          <span
            className="text-[10px] font-bold tracking-wider uppercase"
            style={{
              color,
              textShadow: isActive ? `0 0 8px ${color}` : "none",
            }}
          >
            {label}
          </span>
          {isActive && (
            <span
              className="h-1.5 w-1.5 rounded-full animate-pulse"
              style={{ background: color, boxShadow: `0 0 6px ${color}` }}
            />
          )}
        </div>
        <p
          className="text-[11px] leading-snug line-clamp-2"
          style={{ color: "rgba(0,255,65,0.5)" }}
        >
          {item.summary}
        </p>
      </div>
    </button>
  );
}

export function TimelineEventSkeleton() {
  return (
    <div className="flex items-start gap-0 px-3 py-2.5" style={{ borderLeft: "2px solid rgba(0,255,65,0.06)" }}>
      <span className="w-8 shrink-0">
        <div className="h-2 w-5 animate-pulse" style={{ background: "rgba(0,255,65,0.1)" }} />
      </span>
      <div className="flex-1 space-y-1.5">
        <div className="h-2 w-16 animate-pulse" style={{ background: "rgba(0,255,65,0.12)" }} />
        <div className="h-2 w-full animate-pulse" style={{ background: "rgba(0,255,65,0.07)" }} />
        <div className="h-2 w-3/4 animate-pulse" style={{ background: "rgba(0,255,65,0.05)" }} />
      </div>
    </div>
  );
}
