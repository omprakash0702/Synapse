"use client";

import { AnimatePresence, motion } from "framer-motion";
import { EVENT_TYPE_LABEL, EVENT_TYPE_COLOR, HIGHLIGHT_KIND_LABEL, HIGHLIGHT_KIND_COLOR } from "@/lib/constants";
import type { ReplayFrameResponse } from "@/types/event";

interface ReplayFrameProps {
  frame: ReplayFrameResponse | null;
}

export function ReplayFrameIndicator({ frame }: ReplayFrameProps) {
  if (!frame) return null;

  const eventLabel = EVENT_TYPE_LABEL[frame.event_type as keyof typeof EVENT_TYPE_LABEL] ?? frame.event_type;
  const eventColor = EVENT_TYPE_COLOR[frame.event_type as keyof typeof EVENT_TYPE_COLOR] ?? "#00ff41";

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={frame.step}
        initial={{ opacity: 0, x: 8 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: -8 }}
        transition={{ duration: 0.14, ease: "easeOut" }}
        className="flex items-center gap-2"
      >
        {/* Event type */}
        <div
          className="flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-bold tracking-widest uppercase"
          style={{
            border: `1px solid ${eventColor}44`,
            background: `${eventColor}0c`,
            color: eventColor,
            textShadow: `0 0 8px ${eventColor}`,
            boxShadow: `0 0 8px ${eventColor}18`,
          }}
        >
          <span
            className="h-1.5 w-1.5 rounded-full animate-pulse"
            style={{ background: eventColor, boxShadow: `0 0 4px ${eventColor}` }}
          />
          {eventLabel}
        </div>

        {/* Highlighted changes */}
        {frame.highlighted_changes.map((c) => {
          const kindColor = HIGHLIGHT_KIND_COLOR[c.kind as keyof typeof HIGHLIGHT_KIND_COLOR];
          const kindLabel = HIGHLIGHT_KIND_LABEL[c.kind as keyof typeof HIGHLIGHT_KIND_LABEL];
          return (
            <div
              key={c.memory_id}
              className="hidden sm:flex items-center px-2 py-1 text-[10px] tracking-widest uppercase"
              style={{
                border: `1px solid ${kindColor}30`,
                background: `${kindColor}08`,
                color: `${kindColor}cc`,
              }}
            >
              {kindLabel}
            </div>
          );
        })}
      </motion.div>
    </AnimatePresence>
  );
}
