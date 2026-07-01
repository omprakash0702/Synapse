"use client";

import { useMemo } from "react";
import { EVENT_TYPE_COLOR, EVENT_TYPE_LABEL } from "@/lib/constants";
import type { ReplayFrameResponse, TimelineItemResponse } from "@/types/event";

interface MetricsPanelProps {
  frame: ReplayFrameResponse | null;
  timeline: TimelineItemResponse[];
}

const EVENT_ORDER = [
  "MEMORY_CREATED",
  "MEMORY_UPDATED",
  "MEMORY_RETRIEVED",
  "MEMORY_CONFLICT",
  "MEMORY_FORGOTTEN",
] as const;

function computeMetrics(frame: ReplayFrameResponse | null, timeline: TimelineItemResponse[]) {
  if (!frame) return null;

  const nodes = frame.memory_nodes;
  const activeNodes = nodes.filter((n) => n.is_active);
  const forgottenCount = nodes.length - activeNodes.length;

  const avgConfidence =
    activeNodes.length > 0
      ? activeNodes.reduce((s, n) => s + n.confidence, 0) / activeNodes.length
      : 1;

  const memoryHealth = nodes.length > 0 ? activeNodes.length / nodes.length : 1;

  const eventsToNow = timeline.filter((t) => t.step <= frame.step);
  const eventCounts: Record<string, number> = {};
  for (const item of eventsToNow) {
    eventCounts[item.event_type] = (eventCounts[item.event_type] || 0) + 1;
  }

  const conflictCount = eventCounts["MEMORY_CONFLICT"] || 0;
  const totalEvents = eventsToNow.length;

  // Hallucination risk: weighted composite
  const confidenceRisk = (1 - avgConfidence) * 42;
  const forgettingRisk = (1 - memoryHealth) * 33;
  const conflictRisk = Math.min((conflictCount / Math.max(totalEvents, 1)) * 200, 25);
  const hallucinationRisk = Math.min(Math.round(confidenceRisk + forgettingRisk + conflictRisk), 100);

  const riskLevel =
    hallucinationRisk < 20 ? "NOMINAL" :
    hallucinationRisk < 42 ? "ELEVATED" :
    hallucinationRisk < 68 ? "HIGH" : "CRITICAL";

  const riskColor =
    hallucinationRisk < 20 ? "#00ff41" :
    hallucinationRisk < 42 ? "#ccff00" :
    hallucinationRisk < 68 ? "#ff9900" : "#ff3300";

  const neuralIntegrity = 100 - hallucinationRisk;

  return {
    avgConfidence,
    memoryHealth,
    hallucinationRisk,
    neuralIntegrity,
    riskLevel,
    riskColor,
    activeNodes: activeNodes.length,
    totalNodes: nodes.length,
    forgottenCount,
    eventCounts,
    conflictCount,
    totalEvents,
  };
}

export function MetricsPanel({ frame, timeline }: MetricsPanelProps) {
  const m = useMemo(() => computeMetrics(frame, timeline), [frame, timeline]);

  if (!m) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-3 p-6">
        <div
          className="h-8 w-8 border-2 rounded-full animate-spin"
          style={{ borderColor: "rgba(0,255,65,0.15)", borderTopColor: "#00ff41" }}
        />
        <p className="text-[10px] tracking-widest uppercase" style={{ color: "rgba(0,255,65,0.35)" }}>
          No data yet — send a message to begin
        </p>
      </div>
    );
  }

  const maxEventCount = Math.max(...EVENT_ORDER.map((e) => m.eventCounts[e] || 0), 1);

  return (
    <div className="flex flex-col h-full overflow-y-auto">

      <p
        className="px-4 pt-3 text-[10px] leading-relaxed"
        style={{ color: "rgba(0,255,65,0.4)" }}
      >
        These numbers update live as the conversation goes — they show how well the AI is
        remembering, and how likely it is to make something up.
      </p>

      {/* ── Neural Integrity Gauge ─────────────────────────────── */}
      <section className="p-4" style={{ borderBottom: "1px solid rgba(0,255,65,0.1)" }}>
        <div className="flex items-center justify-between mb-2">
          <span
            className="text-[10px] tracking-[0.18em] uppercase"
            style={{ color: "rgba(0,255,65,0.5)" }}
            title="How trustworthy the AI's memory is right now — combines confidence, forgetting, and conflicting facts"
          >
            Neural Integrity
          </span>
          <span
            className="text-[10px] tracking-widest font-bold px-2 py-0.5"
            style={{
              color: m.riskColor,
              border: `1px solid ${m.riskColor}55`,
              background: `${m.riskColor}0a`,
              textShadow: `0 0 8px ${m.riskColor}`,
            }}
          >
            {m.riskLevel}
          </span>
        </div>

        {/* Integrity bar */}
        <div
          className="relative h-3 w-full mb-1"
          style={{ background: "rgba(0,255,65,0.08)", border: "1px solid rgba(0,255,65,0.12)" }}
        >
          <div
            className="absolute inset-y-0 left-0 transition-all duration-700"
            style={{
              width: `${m.neuralIntegrity}%`,
              background: `linear-gradient(90deg, ${m.riskColor}88, ${m.riskColor})`,
              boxShadow: `0 0 10px ${m.riskColor}99`,
            }}
          />
          {/* Tick marks */}
          {[25, 50, 75].map((pct) => (
            <div
              key={pct}
              className="absolute top-0 bottom-0 w-px"
              style={{ left: `${pct}%`, background: "rgba(0,0,0,0.4)" }}
            />
          ))}
        </div>

        <div className="flex justify-between">
          <span
            className="text-[9px]"
            style={{ color: "rgba(0,255,65,0.35)" }}
            title="The chance the AI makes something up because its memory is weak, conflicting, or has forgotten too much"
          >
            HALLUCINATION RISK: {m.hallucinationRisk}%
          </span>
          <span className="text-[9px]" style={{ color: m.riskColor, textShadow: `0 0 6px ${m.riskColor}` }}>
            INTEGRITY: {m.neuralIntegrity}%
          </span>
        </div>
      </section>

      {/* ── Stats Grid ────────────────────────────────────────── */}
      <section className="grid grid-cols-3 gap-px p-0" style={{ borderBottom: "1px solid rgba(0,255,65,0.1)", background: "rgba(0,255,65,0.06)" }}>
        {[
          { label: "ACTIVE", value: m.activeNodes, color: "#00ff41", hint: "Memories the AI currently remembers" },
          { label: "FORGOTTEN", value: m.forgottenCount, color: m.forgottenCount > 0 ? "#ff9900" : "rgba(0,255,65,0.4)", hint: "Memories that have faded or been replaced" },
          { label: "CONFLICTS", value: m.conflictCount, color: m.conflictCount > 0 ? "#ff3300" : "rgba(0,255,65,0.4)", hint: "Times the AI said something that contradicted an earlier memory" },
        ].map((s) => (
          <div key={s.label} className="stat-cell" style={{ background: "rgba(0,3,0,0.9)" }} title={s.hint}>
            <span className="stat-value" style={{ color: s.color, textShadow: `0 0 8px ${s.color}88` }}>
              {s.value}
            </span>
            <span className="stat-label">{s.label}</span>
          </div>
        ))}
      </section>

      {/* ── Memory Health Metrics ──────────────────────────────── */}
      <section className="p-4 space-y-3" style={{ borderBottom: "1px solid rgba(0,255,65,0.1)" }}>
        <p className="text-[10px] tracking-[0.18em] uppercase mb-3" style={{ color: "rgba(0,255,65,0.5)" }}>
          Memory Health
        </p>

        <MetricBar
          label="AVG CONFIDENCE"
          value={m.avgConfidence}
          display={`${(m.avgConfidence * 100).toFixed(1)}%`}
          color={m.avgConfidence > 0.7 ? "#00ff41" : m.avgConfidence > 0.5 ? "#ccff00" : "#ff9900"}
          hint="On average, how sure the AI is that each memory is correct"
        />
        <MetricBar
          label="MEM RETENTION"
          value={m.memoryHealth}
          display={`${m.activeNodes}/${m.totalNodes}`}
          color={m.memoryHealth > 0.7 ? "#00ff41" : m.memoryHealth > 0.5 ? "#ccff00" : "#ff9900"}
          hint="How many memories are still active out of everything the AI has formed"
        />
      </section>

      {/* ── Event Distribution ─────────────────────────────────── */}
      <section className="p-4 space-y-2">
        <p className="text-[10px] tracking-[0.18em] uppercase mb-3" style={{ color: "rgba(0,255,65,0.5)" }}>
          Event Distribution — Step {frame?.step ?? 0}
        </p>

        {EVENT_ORDER.map((eventType) => {
          const count = m.eventCounts[eventType] || 0;
          const color = EVENT_TYPE_COLOR[eventType as keyof typeof EVENT_TYPE_COLOR] ?? "#00ff41";
          const label = EVENT_TYPE_LABEL[eventType as keyof typeof EVENT_TYPE_LABEL] ?? eventType;
          const pct = (count / maxEventCount) * 100;

          return (
            <div key={eventType} className="flex items-center gap-2">
              <span
                className="text-[9px] tracking-widest uppercase w-20 shrink-0"
                style={{ color: "rgba(0,255,65,0.4)" }}
              >
                {label.toUpperCase()}
              </span>
              <div className="flex-1 relative h-1.5" style={{ background: "rgba(0,255,65,0.06)" }}>
                <div
                  className="absolute inset-y-0 left-0 transition-all duration-500"
                  style={{
                    width: `${pct}%`,
                    background: color,
                    boxShadow: `0 0 6px ${color}88`,
                    opacity: count > 0 ? 1 : 0,
                  }}
                />
              </div>
              <span
                className="text-[10px] tabular-nums w-5 text-right shrink-0"
                style={{ color: count > 0 ? color : "rgba(0,255,65,0.2)" }}
              >
                {count}
              </span>
            </div>
          );
        })}
      </section>

      {/* ── Risk Explanation ──────────────────────────────────── */}
      <section
        className="mx-4 mb-4 p-3"
        style={{
          border: `1px solid ${m.riskColor}33`,
          background: `${m.riskColor}06`,
        }}
      >
        <p
          className="text-[9px] tracking-[0.16em] uppercase mb-1.5"
          style={{ color: `${m.riskColor}88` }}
        >
          What this means
        </p>
        <p className="text-[10px] leading-relaxed" style={{ color: `${m.riskColor}bb` }}>
          {m.riskLevel === "NOMINAL" &&
            "Memory state is healthy. High confidence, low forgetting rate."}
          {m.riskLevel === "ELEVATED" &&
            "Some confidence degradation detected. Monitor for conflicting memories."}
          {m.riskLevel === "HIGH" &&
            "Significant memory pressure. Model may begin hallucinating forgotten details."}
          {m.riskLevel === "CRITICAL" &&
            "Critical memory failure. High probability of hallucination on recalled facts."}
        </p>
      </section>
    </div>
  );
}

function MetricBar({
  label,
  value,
  display,
  color,
  hint,
}: {
  label: string;
  value: number;
  display: string;
  color: string;
  hint?: string;
}) {
  return (
    <div>
      <div className="flex justify-between mb-1">
        <span className="text-[9px] tracking-widest uppercase" style={{ color: "rgba(0,255,65,0.4)" }} title={hint}>
          {label}
        </span>
        <span className="text-[10px] tabular-nums font-medium" style={{ color, textShadow: `0 0 6px ${color}66` }}>
          {display}
        </span>
      </div>
      <div className="relative h-1" style={{ background: "rgba(0,255,65,0.08)" }}>
        <div
          className="absolute inset-y-0 left-0 transition-all duration-500"
          style={{
            width: `${value * 100}%`,
            background: color,
            boxShadow: `0 0 6px ${color}88`,
          }}
        />
      </div>
    </div>
  );
}
