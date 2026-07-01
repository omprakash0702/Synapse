"use client";

import { X, Zap, ChevronRight } from "lucide-react";
import type { DemoScenario, DemoState } from "@/hooks/useDemo";

const PHENOM_COLORS: Record<string, string> = {
  contradiction:   "#ff6600",
  forgetting:      "#ffaa00",
  overexplanation: "#aa88ff",
  all:             "#00ff41",
};

interface DemoPanelProps {
  state: DemoState;
  scenarios: DemoScenario[];
  onStart: (scenario: DemoScenario) => void;
  onStop: () => void;
  onClose: () => void;
}

export function DemoPanel({ state, scenarios, onStart, onStop, onClose }: DemoPanelProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-6"
      style={{ background: "rgba(0,0,0,0.88)" }}
    >
      {/* Scanline overlay inside modal */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "repeating-linear-gradient(0deg,transparent,transparent 2px,rgba(0,255,65,0.018) 2px,rgba(0,255,65,0.018) 4px)",
        }}
      />

      <div
        className="relative w-full max-w-2xl"
        style={{
          border: "1px solid rgba(0,255,65,0.3)",
          background: "rgba(0,5,0,0.95)",
          boxShadow:
            "0 0 40px rgba(0,255,65,0.12), 0 0 80px rgba(0,255,65,0.04), inset 0 0 30px rgba(0,0,0,0.5)",
        }}
      >
        {/* Corner brackets */}
        <span className="absolute -top-px -left-px w-4 h-4 border-t border-l border-primary pointer-events-none" />
        <span className="absolute -top-px -right-px w-4 h-4 border-t border-r border-primary pointer-events-none" />
        <span className="absolute -bottom-px -left-px w-4 h-4 border-b border-l border-primary pointer-events-none" />
        <span className="absolute -bottom-px -right-px w-4 h-4 border-b border-r border-primary pointer-events-none" />

        {/* Header */}
        <div
          className="flex items-center justify-between px-6 py-4"
          style={{ borderBottom: "1px solid rgba(0,255,65,0.18)" }}
        >
          <div className="flex items-center gap-3">
            <Zap
              className="h-4 w-4 text-primary"
              style={{ filter: "drop-shadow(0 0 6px #00ff41)" }}
            />
            <div>
              <h2
                className="text-sm font-bold tracking-[0.2em] uppercase"
                style={{ textShadow: "0 0 10px rgba(0,255,65,0.8)" }}
              >
                Auto Demo
              </h2>
              <p className="text-[10px] text-muted-foreground tracking-widest uppercase">
                Watch AI memory form, live
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-muted-foreground hover:text-primary transition-colors p-1"
            style={{ border: "1px solid rgba(0,255,65,0.15)" }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Plain-language intro */}
        {!state.isRunning && (
          <div className="px-6 pt-4">
            <p className="text-[11px] leading-relaxed" style={{ color: "rgba(0,255,65,0.55)" }}>
              Pick a conversation below and it will play out automatically — no typing needed.
              Switch to the <strong>Memory Graph</strong> or <strong>Metrics</strong> tab to watch the AI
              create, update, and forget memories as it happens.
            </p>
          </div>
        )}

        {/* Running state */}
        {state.isRunning && (
          <div
            className="px-6 py-4"
            style={{ borderBottom: "1px solid rgba(0,255,65,0.12)" }}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <span
                  className="h-2 w-2 rounded-full bg-primary animate-pulse"
                  style={{ boxShadow: "0 0 6px #00ff41" }}
                />
                <span
                  className="text-xs tracking-widest uppercase font-medium"
                  style={{ color: "#00ff41", textShadow: "0 0 8px #00ff41" }}
                >
                  {state.scenarioTitle} — Running
                </span>
              </div>
              <button
                onClick={onStop}
                className="text-[10px] tracking-widest uppercase px-3 py-1 transition-all"
                style={{
                  border: "1px solid rgba(255,51,0,0.5)",
                  color: "#ff3300",
                  background: "rgba(255,51,0,0.06)",
                }}
              >
                Stop
              </button>
            </div>

            {/* Progress bar */}
            <div
              className="relative h-1.5 w-full mb-2"
              style={{ background: "rgba(0,255,65,0.1)" }}
            >
              <div
                className="absolute inset-y-0 left-0 transition-all duration-500"
                style={{
                  width: `${(state.progress / state.total) * 100}%`,
                  background: "#00ff41",
                  boxShadow: "0 0 8px #00ff41, 0 0 16px #00ff4155",
                }}
              />
            </div>

            <div className="flex items-center justify-between">
              <p
                className="text-[10px] text-muted-foreground truncate max-w-xs"
                style={{ color: "rgba(0,255,65,0.5)" }}
              >
                {state.phase === "sending" ? `▶ ${state.currentMessage}` : "… waiting for the AI to reply"}
              </p>
              <span className="text-[10px] tabular-nums" style={{ color: "rgba(0,255,65,0.6)" }}>
                {state.progress} / {state.total}
              </span>
            </div>
          </div>
        )}

        {/* Scenario list */}
        <div className="p-6 space-y-3">
          {!state.isRunning && (
            <p
              className="text-[10px] tracking-widest uppercase mb-4"
              style={{ color: "rgba(0,255,65,0.4)" }}
            >
              Choose a conversation to run
            </p>
          )}

          {scenarios.map((scenario) => {
            const isActive = state.scenarioId === scenario.id && state.isRunning;
            return (
              <button
                key={scenario.id}
                onClick={() => !state.isRunning && onStart(scenario)}
                disabled={state.isRunning && !isActive}
                className="w-full text-left transition-all duration-150 p-4 group"
                style={{
                  border: isActive
                    ? "1px solid rgba(0,255,65,0.6)"
                    : "1px solid rgba(0,255,65,0.15)",
                  background: isActive
                    ? "rgba(0,255,65,0.06)"
                    : "rgba(0,255,65,0.02)",
                  opacity: state.isRunning && !isActive ? 0.35 : 1,
                  cursor: state.isRunning ? "not-allowed" : "pointer",
                  boxShadow: isActive ? "0 0 16px rgba(0,255,65,0.08)" : "none",
                }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <span
                        className="text-sm font-medium tracking-wider"
                        style={{
                          color: isActive ? "#00ff41" : "rgba(0,255,65,0.85)",
                          textShadow: isActive ? "0 0 8px #00ff41" : "none",
                        }}
                      >
                        {scenario.title}
                      </span>
                      {/* Phenomenon badge */}
                      {PHENOM_COLORS[scenario.phenomenon] && (
                        <span
                          className="text-[8px] tracking-widest uppercase px-1.5 py-0.5 rounded-full"
                          style={{
                            background: `${PHENOM_COLORS[scenario.phenomenon]}18`,
                            color:       PHENOM_COLORS[scenario.phenomenon],
                            border:     `1px solid ${PHENOM_COLORS[scenario.phenomenon]}40`,
                          }}
                        >
                          {scenario.phenomenon === "all" ? "all phenomena" : scenario.phenomenon}
                        </span>
                      )}
                      <span
                        className="text-[9px] tracking-widest"
                        style={{ color: "rgba(0,255,65,0.35)" }}
                      >
                        {scenario.messages.length} msgs · {(scenario.delayMs / 1000).toFixed(0)}s delay
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-foreground leading-relaxed mb-2">
                      {scenario.description}
                    </p>
                    <div className="flex gap-1.5 flex-wrap">
                      {scenario.tags.map((tag) => (
                        <span
                          key={tag}
                          className="text-[9px] tracking-widest px-2 py-0.5"
                          style={{
                            border: "1px solid rgba(0,255,65,0.2)",
                            color: "rgba(0,255,65,0.5)",
                            background: "rgba(0,255,65,0.04)",
                          }}
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                  <ChevronRight
                    className="h-4 w-4 shrink-0 mt-1 opacity-0 group-hover:opacity-100 transition-opacity text-primary"
                  />
                </div>
              </button>
            );
          })}
        </div>

        <div
          className="px-6 py-3"
          style={{ borderTop: "1px solid rgba(0,255,65,0.1)" }}
        >
          <p
            className="text-[10px] text-center tracking-widest"
            style={{ color: "rgba(0,255,65,0.25)" }}
          >
            Close this and switch tabs to watch it happen live
          </p>
        </div>
      </div>
    </div>
  );
}
