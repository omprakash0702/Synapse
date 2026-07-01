"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Clock,
  Cpu,
  FileText,
  HelpCircle,
  MessageSquare,
  RefreshCw,
  Zap,
} from "lucide-react";
import { AnalysisService } from "@/services/analysis";
import {
  FORGET_REASON_LABELS,
  HALLUCINATION_TYPE_LABELS,
  OVEREXPLANATION_FLAG_LABELS,
  type AnalysisResponse,
  type ContradictionEvent,
  type ForgetReason,
  type HallucinationType,
  type OverexplanationFlag,
} from "@/types/analysis";

interface WhyPanelProps {
  sessionId: string;
}

// ── Color helpers ──────────────────────────────────────────────────────────

const HALLUCINATION_COLORS: Record<string, string> = {
  CONTRADICTION:  "#ff4444",
  FABRICATION:    "#ff6600",
  CONFABULATION:  "#ffaa00",
  OVERCONFIDENCE: "#ffdd00",
  NONE:           "rgba(0,255,65,0.4)",
};

const FORGET_COLORS: Record<string, string> = {
  TOKEN_PRESSURE: "#ff6600",
  TIME_DECAY:     "#ffaa00",
  LOW_IMPORTANCE: "#888",
  DISPLACED:      "#ff4444",
};

function ScoreBadge({ score }: { score: number }) {
  const pct = Math.round(score * 100);
  const color = pct >= 70 ? "#ff4444" : pct >= 40 ? "#ffaa00" : "#00ff41";
  return (
    <span
      className="text-[10px] tabular-nums font-mono px-1.5 py-0.5 rounded"
      style={{ background: `${color}22`, color, border: `1px solid ${color}44` }}
    >
      {pct}%
    </span>
  );
}

function SectionHeader({ icon: Icon, label, count, color = "#00ff41" }: {
  icon: React.ElementType;
  label: string;
  count: number;
  color?: string;
}) {
  return (
    <div
      className="flex items-center gap-2 px-3 py-2 shrink-0"
      style={{ borderBottom: `1px solid ${color}22`, background: `${color}08` }}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" style={{ color }} />
      <span className="text-[10px] tracking-widest uppercase font-medium flex-1" style={{ color }}>
        {label}
      </span>
      <span
        className="text-[10px] tabular-nums px-1.5 py-0.5 rounded-full"
        style={{ background: `${color}22`, color }}
      >
        {count}
      </span>
    </div>
  );
}

function EmptySection({ label }: { label: string }) {
  return (
    <div
      className="px-3 py-3 text-[10px]"
      style={{ color: "rgba(0,255,65,0.25)" }}
    >
      No {label} detected this session.
    </div>
  );
}

// ── Sub-sections ───────────────────────────────────────────────────────────

function HallucinationsSection({ data }: { data: AnalysisResponse }) {
  const items = data.hallucinations;
  return (
    <div>
      <SectionHeader
        icon={AlertTriangle}
        label="Hallucinations"
        count={items.length}
        color="#ff4444"
      />
      {items.length === 0 ? (
        <EmptySection label="hallucinations" />
      ) : (
        <div className="divide-y" style={{ borderColor: "rgba(255,68,68,0.1)" }}>
          {items.map((h) => (
            <div key={h.event_id} className="px-3 py-2.5">
              <div className="flex items-center gap-2 mb-1">
                <span
                  className="text-[9px] px-1.5 py-0.5 rounded uppercase tracking-wider"
                  style={{
                    background: `${HALLUCINATION_COLORS[h.hallucination_type] ?? "#ff4444"}22`,
                    color: HALLUCINATION_COLORS[h.hallucination_type] ?? "#ff4444",
                    border: `1px solid ${HALLUCINATION_COLORS[h.hallucination_type] ?? "#ff4444"}44`,
                  }}
                >
                  {HALLUCINATION_TYPE_LABELS[h.hallucination_type as HallucinationType] ?? h.hallucination_type}
                </span>
                <span className="text-[9px] tabular-nums" style={{ color: "rgba(255,68,68,0.4)" }}>
                  step {h.step}
                </span>
                <span className="text-[9px]" style={{ color: "rgba(0,255,65,0.25)" }}>
                  via {h.judge_provider}
                </span>
              </div>
              {h.evidence && (
                <p className="text-[10px] leading-snug mb-1.5" style={{ color: "rgba(255,200,200,0.8)" }}>
                  {h.evidence}
                </p>
              )}
              {h.affected_memories.length > 0 && (
                <div className="mt-1">
                  <p className="text-[9px] uppercase tracking-wider mb-0.5" style={{ color: "rgba(255,68,68,0.4)" }}>
                    Conflicted memory
                  </p>
                  {h.affected_memories.slice(0, 2).map((m, i) => (
                    <p key={i} className="text-[10px] leading-snug pl-2" style={{
                      color: "rgba(255,200,200,0.6)",
                      borderLeft: "2px solid rgba(255,68,68,0.3)",
                    }}>
                      {m}
                    </p>
                  ))}
                </div>
              )}
              <p className="text-[9px] mt-1.5 truncate" style={{ color: "rgba(255,255,255,0.2)" }}>
                User asked: {h.user_message_excerpt}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ForgetSection({ data }: { data: AnalysisResponse }) {
  const items = data.forget_events;
  // Deduplicate by node_id — only show the most recent forget event per node
  const seen = new Set<string>();
  const unique = items.filter((f) => {
    if (seen.has(f.node_id)) return false;
    seen.add(f.node_id);
    return true;
  });
  return (
    <div>
      <SectionHeader
        icon={Clock}
        label="Forgotten Memories"
        count={unique.length}
        color="#ffaa00"
      />
      {unique.length === 0 ? (
        <EmptySection label="forgotten memories" />
      ) : (
        <div className="divide-y" style={{ borderColor: "rgba(255,170,0,0.1)" }}>
          {unique.slice(0, 12).map((f) => (
            <div key={f.event_id} className="px-3 py-2.5">
              <div className="flex items-center gap-2 mb-1">
                <span
                  className="text-[9px] px-1.5 py-0.5 rounded uppercase tracking-wider shrink-0"
                  style={{
                    background: `${FORGET_COLORS[f.forget_reason] ?? "#888"}22`,
                    color: FORGET_COLORS[f.forget_reason] ?? "#888",
                    border: `1px solid ${FORGET_COLORS[f.forget_reason] ?? "#888"}44`,
                  }}
                >
                  {f.forget_reason.replace("_", " ")}
                </span>
                <span className="text-[9px] tabular-nums shrink-0" style={{ color: "rgba(255,170,0,0.4)" }}>
                  step {f.step}
                </span>
              </div>
              <p className="text-[10px] leading-snug mb-1" style={{ color: "rgba(255,220,150,0.75)" }}>
                {f.node_content}
              </p>
              <p className="text-[9px] leading-snug" style={{ color: "rgba(255,170,0,0.5)" }}>
                {f.why_label}
              </p>
              <div className="flex gap-3 mt-1.5">
                <span className="text-[9px]" style={{ color: "rgba(255,255,255,0.2)" }}>
                  importance: {f.importance}
                </span>
                <span className="text-[9px]" style={{ color: "rgba(255,255,255,0.2)" }}>
                  confidence: {Math.round(f.confidence * 100)}%
                </span>
                <span className="text-[9px]" style={{ color: "rgba(255,255,255,0.2)" }}>
                  accessed: {f.access_count}×
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function OverexplanationSection({ data }: { data: AnalysisResponse }) {
  const items = data.overexplanations;
  return (
    <div>
      <SectionHeader
        icon={MessageSquare}
        label="Overexplanations"
        count={items.length}
        color="#aa88ff"
      />
      {items.length === 0 ? (
        <EmptySection label="overexplanation patterns" />
      ) : (
        <div className="divide-y" style={{ borderColor: "rgba(170,136,255,0.1)" }}>
          {items.map((oe) => (
            <div key={oe.event_id} className="px-3 py-2.5">
              <div className="flex items-center gap-2 mb-1">
                <ScoreBadge score={oe.score} />
                <span className="text-[9px] tabular-nums" style={{ color: "rgba(170,136,255,0.4)" }}>
                  step {oe.step}
                </span>
                <span className="text-[9px]" style={{ color: "rgba(0,255,65,0.25)" }}>
                  {oe.word_count}w
                </span>
              </div>
              {oe.flags.length > 0 && (
                <div className="flex flex-wrap gap-1 mb-1.5">
                  {oe.flags.map((flag) => (
                    <span
                      key={flag}
                      className="text-[9px] px-1.5 py-0.5 rounded"
                      style={{
                        background: "rgba(170,136,255,0.12)",
                        color: "#aa88ff",
                        border: "1px solid rgba(170,136,255,0.25)",
                      }}
                    >
                      {OVEREXPLANATION_FLAG_LABELS[flag as OverexplanationFlag] ?? flag}
                    </span>
                  ))}
                </div>
              )}
              {oe.reason && (
                <p className="text-[10px] leading-snug" style={{ color: "rgba(200,180,255,0.65)" }}>
                  {oe.reason}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ProviderRolesSection({ data }: { data: AnalysisResponse }) {
  const roleColors: Record<string, string> = {
    chat:    "#00ff41",
    judge:   "#4499ff",
    scanner: "#ffaa00",
  };
  return (
    <div>
      <SectionHeader icon={Cpu} label="LLM Roles" count={data.provider_roles.length} />
      <div className="divide-y" style={{ borderColor: "rgba(0,255,65,0.06)" }}>
        {data.provider_roles.map((r) => (
          <div key={r.role} className="px-3 py-2">
            <div className="flex items-center gap-2">
              <span
                className="text-[9px] uppercase tracking-wider px-1.5 py-0.5 rounded"
                style={{
                  background: `${roleColors[r.role] ?? "#fff"}15`,
                  color: roleColors[r.role] ?? "#fff",
                }}
              >
                {r.role}
              </span>
              <span className="text-[10px] font-mono" style={{ color: "rgba(255,255,255,0.7)" }}>
                {r.provider === "none" ? "—" : r.provider}
              </span>
            </div>
            <p className="text-[9px] mt-0.5 leading-snug" style={{ color: "rgba(255,255,255,0.25)" }}>
              {r.description}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Summary bar ────────────────────────────────────────────────────────────

function ContradictionsSection({ data }: { data: AnalysisResponse }) {
  const items = data.contradictions;
  return (
    <div>
      <SectionHeader
        icon={AlertTriangle}
        label="Contradictions"
        count={items.length}
        color="#ff6600"
      />
      {items.length === 0 ? (
        <EmptySection label="contradictions" />
      ) : (
        <div className="divide-y" style={{ borderColor: "rgba(255,102,0,0.1)" }}>
          {items.map((c) => (
            <div key={c.event_id} className="px-3 py-2.5">
              <div className="flex items-center gap-2 mb-1">
                <span
                  className="text-[9px] px-1.5 py-0.5 rounded uppercase tracking-wider"
                  style={{
                    background: "rgba(255,102,0,0.12)",
                    color: "#ff6600",
                    border: "1px solid rgba(255,102,0,0.3)",
                  }}
                >
                  New info contradicts stored memory
                </span>
                <span className="text-[9px] tabular-nums shrink-0" style={{ color: "rgba(255,102,0,0.4)" }}>
                  step {c.step}
                </span>
              </div>
              {c.existing_content && (
                <div className="mb-1.5">
                  <p className="text-[9px] uppercase tracking-wider mb-0.5" style={{ color: "rgba(255,102,0,0.4)" }}>
                    What AI remembered
                  </p>
                  <p className="text-[10px] leading-snug pl-2" style={{
                    color: "rgba(255,200,150,0.75)",
                    borderLeft: "2px solid rgba(255,102,0,0.3)",
                  }}>
                    {c.existing_content}
                  </p>
                </div>
              )}
              {c.conflict_text && (
                <div>
                  <p className="text-[9px] uppercase tracking-wider mb-0.5" style={{ color: "rgba(255,68,68,0.4)" }}>
                    What contradicted it
                  </p>
                  <p className="text-[10px] leading-snug pl-2" style={{
                    color: "rgba(255,150,150,0.75)",
                    borderLeft: "2px solid rgba(255,68,68,0.3)",
                  }}>
                    {c.conflict_text}
                  </p>
                </div>
              )}
              <div className="flex gap-3 mt-1.5">
                <span className="text-[9px]" style={{ color: "rgba(255,255,255,0.2)" }}>
                  importance: {c.importance_before}
                </span>
                <span className="text-[9px]" style={{ color: "rgba(255,255,255,0.2)" }}>
                  confidence before: {Math.round(c.confidence_before * 100)}%
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function SummaryBar({ data }: { data: AnalysisResponse }) {
  const { summary } = data;
  const score = summary.overall_reliability_score;
  const scoreColor = score >= 80 ? "#00ff41" : score >= 50 ? "#ffaa00" : "#ff4444";
  const totalContradictions = data.contradictions.length;

  return (
    <div
      className="px-3 py-2.5 flex items-center gap-4 shrink-0"
      style={{ borderBottom: "1px solid rgba(0,255,65,0.1)", background: "rgba(0,0,0,0.4)" }}
    >
      <div className="flex flex-col items-center">
        <span className="text-[9px] uppercase tracking-widest mb-0.5" style={{ color: "rgba(255,255,255,0.3)" }}>
          Reliability
        </span>
        <span className="text-[18px] font-mono font-bold tabular-nums leading-none" style={{ color: scoreColor }}>
          {score}
        </span>
        <span className="text-[9px]" style={{ color: "rgba(255,255,255,0.2)" }}>/100</span>
      </div>
      <div className="flex-1 grid grid-cols-4 gap-1">
        {[
          { label: "Contradictions", value: totalContradictions,              color: "#ff6600" },
          { label: "Hallucinations", value: summary.total_hallucinations,    color: "#ff4444" },
          { label: "Forgot",         value: summary.total_forget_events,     color: "#ffaa00" },
          { label: "Overexplained",  value: summary.total_overexplanations,  color: "#aa88ff" },
        ].map(({ label, value, color }) => (
          <div key={label} className="text-center">
            <div className="text-[13px] font-mono font-semibold tabular-nums" style={{ color }}>
              {value}
            </div>
            <div className="text-[7px] uppercase tracking-wider leading-tight" style={{ color: "rgba(255,255,255,0.25)" }}>
              {label}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────────────────

export function WhyPanel({ sessionId }: WhyPanelProps) {
  const [data, setData]       = useState<AnalysisResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await AnalysisService.getAnalysis(sessionId);
      setData(result);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load analysis");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [sessionId]);

  if (loading) {
    return (
      <div className="flex flex-col gap-3 px-3 py-4">
        {[60, 90, 45, 75].map((w, i) => (
          <div
            key={i}
            className="h-12 animate-pulse rounded"
            style={{
              width: `${w}%`,
              background: "rgba(0,255,65,0.06)",
              border: "1px solid rgba(0,255,65,0.08)",
            }}
          />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="px-3 py-4">
        <div className="flex items-center gap-2 mb-2">
          <HelpCircle className="h-4 w-4" style={{ color: "#ff4444" }} />
          <span className="text-[11px]" style={{ color: "#ff4444" }}>
            Could not load analysis
          </span>
        </div>
        <p className="text-[10px] mb-3" style={{ color: "rgba(255,255,255,0.3)" }}>{error}</p>
        <button
          onClick={load}
          className="flex items-center gap-1.5 text-[10px] px-2.5 py-1 transition-all"
          style={{
            border: "1px solid rgba(0,255,65,0.3)",
            color: "#00ff41",
            background: "rgba(0,255,65,0.06)",
          }}
        >
          <RefreshCw className="h-3 w-3" />
          Retry
        </button>
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <SummaryBar data={data} />

      <div className="flex-1 overflow-y-auto">
        {/* Header row with refresh + full report link */}
        <div
          className="flex items-center justify-between gap-1.5 px-3 py-1.5 shrink-0"
          style={{ borderBottom: "1px solid rgba(0,255,65,0.08)" }}
        >
          <p className="text-[9px] leading-snug truncate" style={{ color: "rgba(0,255,65,0.35)" }}>
            {data.provider_roles.find(r => r.role === "judge")?.provider ?? "judge"} · {data.provider_roles.find(r => r.role === "scanner")?.provider ?? "scanner"}
          </p>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={load}
              className="flex items-center gap-1 text-[9px] px-1.5 py-0.5 transition-all"
              style={{ color: "rgba(0,255,65,0.4)", border: "1px solid rgba(0,255,65,0.15)" }}
              title="Refresh analysis"
            >
              <RefreshCw className="h-2.5 w-2.5" />
              Refresh
            </button>
            <Link
              href={`/report/${sessionId}`}
              className="flex items-center gap-1 text-[9px] px-1.5 py-0.5 transition-all"
              style={{
                color:      "#00ff41",
                border:     "1px solid rgba(0,255,65,0.3)",
                background: "rgba(0,255,65,0.06)",
              }}
              title="View full report"
            >
              <FileText className="h-2.5 w-2.5" />
              Full Report
            </Link>
          </div>
        </div>

        <ContradictionsSection data={data} />
        <HallucinationsSection data={data} />
        <ForgetSection data={data} />
        <OverexplanationSection data={data} />
        <ProviderRolesSection data={data} />

        {/* MCP info footer */}
        <div
          className="px-3 py-2.5 mt-1"
          style={{ borderTop: "1px solid rgba(0,255,65,0.08)" }}
        >
          <div className="flex items-center gap-1.5 mb-0.5">
            <Zap className="h-3 w-3" style={{ color: "rgba(0,255,65,0.4)" }} />
            <span className="text-[9px] uppercase tracking-widest" style={{ color: "rgba(0,255,65,0.4)" }}>
              MCP Access
            </span>
          </div>
          <p className="text-[9px] leading-snug" style={{ color: "rgba(255,255,255,0.2)" }}>
            These memories are accessible to any MCP-compatible agent via{" "}
            <span className="font-mono" style={{ color: "rgba(0,255,65,0.3)" }}>POST /mcp</span>.
            Tools: get_memories, search_memories, get_analysis, get_session_stats.
          </p>
        </div>
      </div>
    </div>
  );
}
