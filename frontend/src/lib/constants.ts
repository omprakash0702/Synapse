import type { CognitionEventType, HighlightKind } from "@/types/event";
import type { MemoryType } from "@/types/memory";

// ── Event type display ────────────────────────────────────────────────────

export const EVENT_TYPE_LABEL: Record<CognitionEventType, string> = {
  MEMORY_CREATED:   "Created",
  MEMORY_UPDATED:   "Updated",
  MEMORY_RETRIEVED: "Reinforced",
  MEMORY_CONFLICT:  "Weakened",
  MEMORY_FORGOTTEN: "Forgotten",
  MEMORY_RESTORED:  "Restored",
};

// Hex colours — matrix / cyber palette
export const EVENT_TYPE_COLOR: Record<CognitionEventType, string> = {
  MEMORY_CREATED:   "#00ff41",  // matrix green
  MEMORY_UPDATED:   "#00e5ff",  // cyan
  MEMORY_RETRIEVED: "#ccff00",  // yellow-green
  MEMORY_CONFLICT:  "#ff6600",  // orange
  MEMORY_FORGOTTEN: "#004400",  // dark/dead green
  MEMORY_RESTORED:  "#00ff41",  // matrix green
};

export const HIGHLIGHT_KIND_COLOR: Record<HighlightKind, string> = {
  NEW:        "#00ff41",
  UPDATED:    "#00e5ff",
  REINFORCED: "#ccff00",
  WEAKENED:   "#ff6600",
  FORGOTTEN:  "#004400",
};

export const HIGHLIGHT_KIND_LABEL: Record<HighlightKind, string> = {
  NEW:        "New",
  UPDATED:    "Updated",
  REINFORCED: "Reinforced",
  WEAKENED:   "Weakened",
  FORGOTTEN:  "Forgotten",
};

// ── Memory type display ───────────────────────────────────────────────────

export const MEMORY_TYPE_LABEL: Record<MemoryType, string> = {
  LONG_TERM:  "Long Term",
  SHORT_TERM: "Short Term",
  EPISODIC:   "Episodic",
  FACT:       "Fact",
  PREFERENCE: "Preference",
  GOAL:       "Goal",
  QUESTION:   "Question",
  CONTEXT:    "Context",
};

export const MEMORY_TYPE_COLOR: Record<MemoryType, string> = {
  LONG_TERM:  "#00ff41",  // matrix green — deep/persistent
  SHORT_TERM: "#00cc33",  // dimmer green — transient
  EPISODIC:   "#00ffcc",  // cyan-green — experiential
  FACT:       "#00e5ff",  // cyan — cold/objective
  PREFERENCE: "#00ff88",  // mint — personal
  GOAL:       "#ccff00",  // yellow-green — active/drive
  QUESTION:   "#ff9900",  // amber — open/unknown
  CONTEXT:    "#0099ff",  // blue — framing
};

// ── Layout ────────────────────────────────────────────────────────────────

export const NAV_HEIGHT      = 48;   // px
export const CONTROLS_HEIGHT = 64;   // px
export const PANEL_WIDTH     = 320;  // px
export const REPLAY_INTERVAL = 1200; // ms between auto-play steps
