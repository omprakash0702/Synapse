"use client";

import { use, useMemo } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  AlertTriangle,
  Clock,
  MessageSquare,
  Brain,
  FileText,
  Zap,
  TrendingDown,
  Eye,
  Lightbulb,
} from "lucide-react";
import { AnalysisService } from "@/services/analysis";
import { SessionsService } from "@/services/sessions";
import type { AnalysisResponse } from "@/types/analysis";
import type { Message } from "@/types/session";
import {
  FORGET_REASON_LABELS,
  HALLUCINATION_TYPE_LABELS,
  OVEREXPLANATION_FLAG_LABELS,
} from "@/types/analysis";

// ── Observation generator ─────────────────────────────────────────────────

function generateObservations(data: AnalysisResponse, messageCount: number): string[] {
  const obs: string[] = [];
  const { summary, contradictions } = data;
  const score = summary.overall_reliability_score;
  const totalIssues =
    contradictions.length +
    summary.total_hallucinations +
    summary.total_forget_events +
    summary.total_overexplanations;

  // 1. Session-level reliability
  if (score >= 85) {
    obs.push(
      `Across ${messageCount} messages, the AI maintained strong memory consistency — no major conflicts, minimal forgetting, and concise responses. This is the ideal behaviour for a well-functioning memory system.`
    );
  } else if (score >= 60) {
    obs.push(
      `Over ${messageCount} messages, the AI experienced moderate memory friction — a normal pattern when conversations carry contradictory, dense, or topic-shifting information. Human conversations are rarely perfectly consistent either.`
    );
  } else {
    obs.push(
      `Across ${messageCount} messages, the AI's memory system came under significant stress: ${totalIssues} distinct issue${totalIssues !== 1 ? "s" : ""} were detected. This session is a strong illustration of how AI memory breaks down under adversarial or complex input.`
    );
  }

  // 2. Contradiction insight
  if (contradictions.length > 0) {
    obs.push(
      `The AI detected ${contradictions.length} memory conflict${contradictions.length !== 1 ? "s" : ""} — moments when new information clashed with an already-stored belief. Rather than holding two contradictory beliefs at once, the system reduced the confidence of the older memory. This is analogous to how a human updates an assumption when corrected, but the old belief may linger partially rather than vanishing completely.`
    );
  } else {
    obs.push(
      "No memory conflicts were detected — the user's statements were internally consistent throughout the session, and the AI had no stored facts to contradict."
    );
  }

  // 3. Forgetting insight
  if (summary.total_forget_events > 0) {
    const topEntry = Object.entries(summary.forget_by_reason).sort(
      (a, b) => b[1] - a[1]
    )[0];
    const reasonMap: Record<string, string> = {
      TOKEN_PRESSURE:
        "newer and more contextually relevant memories competed for the same limited slots and won",
      TIME_DECAY:
        "the memories went unreferenced for several turns, causing their retention score to drop below the threshold",
      DISPLACED:
        "contradictions eroded these memories' confidence until they were no longer viable",
      LOW_IMPORTANCE:
        "the system initially assigned them low importance scores, making them early candidates for pruning",
    };
    const why =
      topEntry ? (reasonMap[topEntry[0]] ?? "various factors") : "various factors";
    obs.push(
      `${summary.total_forget_events} memor${summary.total_forget_events === 1 ? "y" : "ies"} faded during this session — primarily because ${why}. This mirrors the Ebbinghaus forgetting curve: without active rehearsal, information decays. AI models have a finite "working memory" (the context window), and they must constantly decide what to keep.`
    );
  } else {
    obs.push(
      "No memories were forgotten during this session. The conversation was either short enough that all stored facts remained active, or the information was reinforced consistently across turns."
    );
  }

  // 4. Hallucination insight
  if (summary.total_hallucinations > 0) {
    obs.push(
      `The AI judge (Gemini) flagged ${summary.total_hallucinations} hallucination${summary.total_hallucinations !== 1 ? "s" : ""} — responses where the AI asserted something that exceeded or contradicted what its stored memories could support. This is the most dangerous failure mode: the AI sounded confident about something that wasn't reliably grounded.`
    );
  } else {
    obs.push(
      "The AI judge (Gemini) found no significant hallucinations. Every response was consistent with the memories the AI had stored — no fabricated facts or unfounded assertions were detected."
    );
  }

  // 5. Overexplanation insight
  if (summary.total_overexplanations > 0) {
    obs.push(
      `${summary.total_overexplanations} response${summary.total_overexplanations !== 1 ? "s were" : " was"} flagged as overly verbose. AI models learn that longer, more qualified answers often receive better human feedback during training — so they systematically over-hedge on uncertain or sensitive topics. The result is responses padded with "I think", "it depends", and disclaimers that add word count without adding information.`
    );
  } else {
    obs.push(
      "No overexplanation was detected — responses were appropriately scoped for the questions asked. The Groq scanner found no significant hedging, repetition, or filler patterns."
    );
  }

  // 6. Big picture
  if (totalIssues === 0) {
    obs.push(
      "All three detection systems (memory conflict engine, Gemini hallucination judge, Groq verbosity scanner) found nothing anomalous. This is either an exceptionally clean session or a very short one. Try running the 'Full Stack Demo' to see all three failure modes in action."
    );
  } else {
    obs.push(
      `These ${totalIssues} detected issue${totalIssues !== 1 ? "s" : ""} are not signs of a broken AI — they reflect real, documented limitations of current large language models: finite context windows, probabilistic memory management, uncertainty-driven verbosity, and the challenge of staying factually grounded across long conversations. Understanding these failure modes is the first step to building more reliable AI systems.`
    );
  }

  return obs;
}

// ── Sub-components ────────────────────────────────────────────────────────

function ReliabilityGauge({ score }: { score: number }) {
  const color =
    score >= 80 ? "#00ff41" : score >= 50 ? "#ffaa00" : "#ff4444";
  const label =
    score >= 80 ? "Strong" : score >= 60 ? "Moderate" : score >= 40 ? "Weak" : "Poor";

  return (
    <div className="flex flex-col items-center gap-1">
      <div
        className="text-[56px] font-mono font-black tabular-nums leading-none"
        style={{ color, textShadow: `0 0 30px ${color}66` }}
      >
        {score}
      </div>
      <div className="text-[11px] tabular-nums" style={{ color: "rgba(255,255,255,0.3)" }}>
        / 100
      </div>
      <div
        className="mt-1 text-[10px] tracking-widest uppercase px-2.5 py-0.5 rounded-full"
        style={{
          background: `${color}18`,
          color,
          border: `1px solid ${color}44`,
        }}
      >
        {label}
      </div>
      {/* Bar */}
      <div
        className="mt-2 h-1.5 w-24 rounded-full overflow-hidden"
        style={{ background: "rgba(255,255,255,0.08)" }}
      >
        <div
          className="h-full rounded-full transition-all duration-700"
          style={{ width: `${score}%`, background: color, boxShadow: `0 0 8px ${color}` }}
        />
      </div>
    </div>
  );
}

function StatPill({
  icon: Icon,
  label,
  value,
  color,
  sub,
}: {
  icon: React.ElementType;
  label: string;
  value: number;
  color: string;
  sub?: string;
}) {
  return (
    <div
      className="flex items-center gap-3 px-4 py-3 rounded"
      style={{
        background: `${color}0c`,
        border: `1px solid ${color}28`,
      }}
    >
      <Icon className="h-5 w-5 shrink-0" style={{ color }} />
      <div>
        <div className="text-[22px] font-mono font-bold tabular-nums leading-none" style={{ color }}>
          {value}
        </div>
        <div className="text-[10px] uppercase tracking-wider mt-0.5" style={{ color: "rgba(255,255,255,0.4)" }}>
          {label}
        </div>
        {sub && (
          <div className="text-[9px] mt-0.5" style={{ color: `${color}80` }}>
            {sub}
          </div>
        )}
      </div>
    </div>
  );
}

function SectionTitle({
  icon: Icon,
  label,
  count,
  color,
}: {
  icon: React.ElementType;
  label: string;
  count: number;
  color: string;
}) {
  return (
    <div
      className="flex items-center gap-2.5 py-3 mb-3"
      style={{ borderBottom: `1px solid ${color}28` }}
    >
      <Icon className="h-4 w-4 shrink-0" style={{ color }} />
      <span
        className="text-[11px] uppercase tracking-widest font-semibold flex-1"
        style={{ color }}
      >
        {label}
      </span>
      <span
        className="text-[10px] tabular-nums px-2 py-0.5 rounded-full"
        style={{ background: `${color}1c`, color, border: `1px solid ${color}40` }}
      >
        {count} detected
      </span>
    </div>
  );
}

function NoneDetected({ label, color }: { label: string; color: string }) {
  return (
    <div
      className="text-[11px] px-3 py-2.5 rounded"
      style={{
        color: "rgba(255,255,255,0.3)",
        background: "rgba(255,255,255,0.03)",
        border: "1px solid rgba(255,255,255,0.06)",
      }}
    >
      No {label} detected in this session.
    </div>
  );
}

// ── Section components ────────────────────────────────────────────────────

function ContradictionsSection({ data }: { data: AnalysisResponse }) {
  const items = data.contradictions;
  return (
    <section>
      <SectionTitle icon={AlertTriangle} label="Memory Contradictions" count={items.length} color="#ff6600" />
      {items.length === 0 ? (
        <NoneDetected label="contradictions" color="#ff6600" />
      ) : (
        <>
          <p className="text-[12px] leading-relaxed mb-4" style={{ color: "rgba(255,255,255,0.5)" }}>
            A contradiction happens when the AI has stored a belief about something, then the user
            says something that directly clashes with it. The AI updates its memory but the confidence
            drops — it becomes less certain about the topic.
          </p>
          <div className="space-y-3">
            {items.map((c, i) => (
              <div
                key={c.event_id}
                className="rounded p-3 space-y-2"
                style={{
                  background: "rgba(255,102,0,0.05)",
                  border: "1px solid rgba(255,102,0,0.2)",
                }}
              >
                <div className="flex items-center gap-2">
                  <span
                    className="text-[9px] font-mono tabular-nums px-1.5 py-0.5 rounded"
                    style={{ background: "rgba(255,102,0,0.15)", color: "#ff6600" }}
                  >
                    #{i + 1} · turn {c.step}
                  </span>
                  <span className="text-[9px]" style={{ color: "rgba(255,255,255,0.2)" }}>
                    confidence before: {Math.round(c.confidence_before * 100)}%
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="text-[9px] uppercase tracking-wider mb-1" style={{ color: "rgba(255,102,0,0.5)" }}>
                      What the AI believed
                    </div>
                    <div
                      className="text-[11px] leading-snug px-2 py-1.5 rounded"
                      style={{
                        color: "rgba(255,200,150,0.8)",
                        background: "rgba(255,102,0,0.08)",
                        borderLeft: "3px solid rgba(255,102,0,0.4)",
                      }}
                    >
                      {c.existing_content || "—"}
                    </div>
                  </div>
                  <div>
                    <div className="text-[9px] uppercase tracking-wider mb-1" style={{ color: "rgba(255,68,68,0.5)" }}>
                      What contradicted it
                    </div>
                    <div
                      className="text-[11px] leading-snug px-2 py-1.5 rounded"
                      style={{
                        color: "rgba(255,160,160,0.8)",
                        background: "rgba(255,68,68,0.08)",
                        borderLeft: "3px solid rgba(255,68,68,0.4)",
                      }}
                    >
                      {c.conflict_text || "—"}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

function ForgettingSection({ data }: { data: AnalysisResponse }) {
  const seen = new Set<string>();
  const unique = data.forget_events.filter((f) => {
    if (seen.has(f.node_id)) return false;
    seen.add(f.node_id);
    return true;
  });

  const FORGET_COLORS: Record<string, string> = {
    TOKEN_PRESSURE: "#ff6600",
    TIME_DECAY:     "#ffaa00",
    LOW_IMPORTANCE: "#888888",
    DISPLACED:      "#ff4444",
  };

  return (
    <section>
      <SectionTitle icon={Clock} label="Forgotten Memories" count={unique.length} color="#ffaa00" />
      {unique.length === 0 ? (
        <NoneDetected label="forgotten memories" color="#ffaa00" />
      ) : (
        <>
          <p className="text-[12px] leading-relaxed mb-4" style={{ color: "rgba(255,255,255,0.5)" }}>
            Forgetting happens when a memory's retention score drops below the survival threshold.
            This occurs due to lack of use (time decay), being crowded out by newer memories
            (token pressure), or losing confidence after contradictions (displaced).
          </p>
          <div className="space-y-2">
            {unique.slice(0, 15).map((f, i) => {
              const color = FORGET_COLORS[f.forget_reason] ?? "#888";
              return (
                <div
                  key={f.event_id}
                  className="flex items-start gap-3 p-3 rounded"
                  style={{
                    background: "rgba(255,170,0,0.04)",
                    border: "1px solid rgba(255,170,0,0.15)",
                  }}
                >
                  <span
                    className="text-[9px] font-mono tabular-nums shrink-0 mt-0.5 px-1.5 py-0.5 rounded"
                    style={{ background: "rgba(255,170,0,0.12)", color: "#ffaa00" }}
                  >
                    #{i + 1}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="text-[11px] leading-snug mb-1.5" style={{ color: "rgba(255,220,150,0.8)" }}>
                      {f.node_content}
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className="text-[9px] px-1.5 py-0.5 rounded uppercase tracking-wider"
                        style={{
                          background: `${color}18`,
                          color,
                          border: `1px solid ${color}40`,
                        }}
                      >
                        {f.forget_reason.replace(/_/g, " ")}
                      </span>
                      <span className="text-[9px] leading-snug" style={{ color: "rgba(255,170,0,0.5)" }}>
                        {FORGET_REASON_LABELS[f.forget_reason as keyof typeof FORGET_REASON_LABELS] ?? f.forget_reason}
                      </span>
                    </div>
                    <div className="flex gap-3 mt-1.5">
                      <span className="text-[9px]" style={{ color: "rgba(255,255,255,0.2)" }}>
                        importance {f.importance}
                      </span>
                      <span className="text-[9px]" style={{ color: "rgba(255,255,255,0.2)" }}>
                        confidence {Math.round(f.confidence * 100)}%
                      </span>
                      <span className="text-[9px]" style={{ color: "rgba(255,255,255,0.2)" }}>
                        referenced {f.access_count}×
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}

function HallucinationsSection({ data }: { data: AnalysisResponse }) {
  const HALL_COLORS: Record<string, string> = {
    CONTRADICTION:  "#ff4444",
    FABRICATION:    "#ff6600",
    CONFABULATION:  "#ffaa00",
    OVERCONFIDENCE: "#ffdd00",
    NONE:           "#00ff41",
  };

  return (
    <section>
      <SectionTitle
        icon={Brain}
        label="Hallucinations (LLM Judge)"
        count={data.hallucinations.length}
        color="#ff4444"
      />
      {data.hallucinations.length === 0 ? (
        <NoneDetected label="hallucinations" color="#ff4444" />
      ) : (
        <>
          <p className="text-[12px] leading-relaxed mb-4" style={{ color: "rgba(255,255,255,0.5)" }}>
            Hallucinations were detected by Gemini acting as an independent judge — evaluating whether
            the AI's response was faithful to what it had actually stored in memory. Each finding below
            represents a moment where the AI's output went beyond or contradicted its own stored beliefs.
          </p>
          <div className="space-y-3">
            {data.hallucinations.map((h, i) => {
              const color = HALL_COLORS[h.hallucination_type] ?? "#ff4444";
              return (
                <div
                  key={h.event_id}
                  className="p-3 rounded space-y-2"
                  style={{
                    background: "rgba(255,68,68,0.05)",
                    border: "1px solid rgba(255,68,68,0.2)",
                  }}
                >
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className="text-[9px] font-mono tabular-nums px-1.5 py-0.5 rounded"
                      style={{ background: "rgba(255,68,68,0.15)", color: "#ff4444" }}
                    >
                      #{i + 1} · turn {h.step}
                    </span>
                    <span
                      className="text-[9px] px-1.5 py-0.5 rounded uppercase tracking-wider"
                      style={{
                        background: `${color}18`,
                        color,
                        border: `1px solid ${color}40`,
                      }}
                    >
                      {HALLUCINATION_TYPE_LABELS[h.hallucination_type as keyof typeof HALLUCINATION_TYPE_LABELS] ?? h.hallucination_type}
                    </span>
                    <span className="text-[9px]" style={{ color: "rgba(255,255,255,0.2)" }}>
                      judged by {h.judge_provider}
                    </span>
                  </div>
                  {h.evidence && (
                    <p className="text-[11px] leading-snug" style={{ color: "rgba(255,200,200,0.75)" }}>
                      {h.evidence}
                    </p>
                  )}
                  {h.affected_memories.length > 0 && (
                    <div>
                      <div className="text-[9px] uppercase tracking-wider mb-1" style={{ color: "rgba(255,68,68,0.4)" }}>
                        Conflicted memory
                      </div>
                      {h.affected_memories.slice(0, 2).map((m, mi) => (
                        <div
                          key={mi}
                          className="text-[10px] leading-snug pl-2"
                          style={{
                            color: "rgba(255,200,200,0.6)",
                            borderLeft: "2px solid rgba(255,68,68,0.3)",
                          }}
                        >
                          {m}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}

function OverexplanationSection({ data }: { data: AnalysisResponse }) {
  return (
    <section>
      <SectionTitle
        icon={MessageSquare}
        label="Overexplanations (Verbosity)"
        count={data.overexplanations.length}
        color="#aa88ff"
      />
      {data.overexplanations.length === 0 ? (
        <NoneDetected label="overexplanation" color="#aa88ff" />
      ) : (
        <>
          <p className="text-[12px] leading-relaxed mb-4" style={{ color: "rgba(255,255,255,0.5)" }}>
            Overexplanation is detected by a fast Groq scanner that measures verbosity, hedging,
            and signal-to-noise ratio. Flagged responses had more words than the question warranted,
            or used excessive qualifiers ("I think", "it depends", "possibly") that reduce clarity.
          </p>
          <div className="space-y-3">
            {data.overexplanations.map((oe, i) => {
              const pct = Math.round(oe.score * 100);
              const color = pct >= 70 ? "#ff4444" : pct >= 40 ? "#ffaa00" : "#aa88ff";
              return (
                <div
                  key={oe.event_id}
                  className="p-3 rounded space-y-2"
                  style={{
                    background: "rgba(170,136,255,0.05)",
                    border: "1px solid rgba(170,136,255,0.18)",
                  }}
                >
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className="text-[9px] font-mono tabular-nums px-1.5 py-0.5 rounded"
                      style={{ background: "rgba(170,136,255,0.15)", color: "#aa88ff" }}
                    >
                      #{i + 1} · turn {oe.step}
                    </span>
                    <span
                      className="text-[10px] font-mono tabular-nums px-2 py-0.5 rounded"
                      style={{
                        background: `${color}18`,
                        color,
                        border: `1px solid ${color}40`,
                      }}
                    >
                      {pct}% verbose
                    </span>
                    <span className="text-[9px]" style={{ color: "rgba(255,255,255,0.2)" }}>
                      {oe.word_count} words · scanned by {oe.scanner_provider}
                    </span>
                  </div>
                  {oe.flags.length > 0 && (
                    <div className="flex flex-wrap gap-1">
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
                          {OVEREXPLANATION_FLAG_LABELS[flag as keyof typeof OVEREXPLANATION_FLAG_LABELS] ?? flag}
                        </span>
                      ))}
                    </div>
                  )}
                  {oe.reason && (
                    <p className="text-[11px] leading-snug" style={{ color: "rgba(200,180,255,0.65)" }}>
                      {oe.reason}
                    </p>
                  )}
                  {oe.user_message_excerpt && (
                    <div className="text-[9px]" style={{ color: "rgba(255,255,255,0.2)" }}>
                      Asked: "{oe.user_message_excerpt}"
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}

function KeyObservations({ observations }: { observations: string[] }) {
  return (
    <section
      className="rounded p-5"
      style={{
        background: "rgba(0,255,65,0.04)",
        border: "1px solid rgba(0,255,65,0.18)",
      }}
    >
      <div
        className="flex items-center gap-2.5 mb-4 pb-3"
        style={{ borderBottom: "1px solid rgba(0,255,65,0.15)" }}
      >
        <Lightbulb className="h-4 w-4 shrink-0" style={{ color: "#00ff41" }} />
        <span className="text-[11px] uppercase tracking-widest font-semibold" style={{ color: "#00ff41" }}>
          Key Observations
        </span>
      </div>
      <ol className="space-y-4">
        {observations.map((obs, i) => (
          <li key={i} className="flex gap-3">
            <span
              className="text-[11px] font-mono tabular-nums shrink-0 mt-px w-5 text-right"
              style={{ color: "rgba(0,255,65,0.4)" }}
            >
              {i + 1}.
            </span>
            <p className="text-[13px] leading-relaxed" style={{ color: "rgba(255,255,255,0.75)" }}>
              {obs}
            </p>
          </li>
        ))}
      </ol>
    </section>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────

interface ReportPageProps {
  params: Promise<{ sessionId: string }>;
}

export default function ReportPage({ params }: ReportPageProps) {
  const { sessionId } = use(params);

  const analysisQ = useQuery({
    queryKey: ["analysis", sessionId],
    queryFn:  () => AnalysisService.getAnalysis(sessionId),
    staleTime: 60_000,
  });

  const sessionQ = useQuery({
    queryKey: ["session", sessionId],
    queryFn:  () => SessionsService.getSession(sessionId),
  });

  const messagesQ = useQuery({
    queryKey: ["messages", sessionId],
    queryFn:  () => SessionsService.getMessages(sessionId),
  });

  const data      = analysisQ.data;
  const session   = sessionQ.data;
  const messages  = messagesQ.data as Message[] | undefined;
  const msgCount  = messages?.length ?? 0;
  const isLoading = analysisQ.isLoading || sessionQ.isLoading;
  const error     = analysisQ.error ?? sessionQ.error;

  const observations = useMemo(
    () => (data ? generateObservations(data, msgCount) : []),
    [data, msgCount]
  );

  const createdAt = session?.created_at
    ? new Date(session.created_at).toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : null;

  // ── Background ─────────────────────────────────────────────────────────
  return (
    <div
      className="min-h-screen"
      style={{
        background: "radial-gradient(ellipse at 20% 20%, rgba(0,255,65,0.04) 0%, transparent 60%), radial-gradient(ellipse at 80% 80%, rgba(0,229,255,0.03) 0%, transparent 60%), rgb(2,4,6)",
        color: "rgba(255,255,255,0.85)",
        fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
      }}
    >
      {/* ── Navbar ──────────────────────────────────────────────────────── */}
      <div
        className="sticky top-0 z-10 flex items-center gap-3 px-6 py-3"
        style={{
          borderBottom: "1px solid rgba(0,255,65,0.12)",
          background:   "rgba(2,4,6,0.92)",
          backdropFilter: "blur(8px)",
        }}
      >
        <Link
          href={`/replay/${sessionId}`}
          className="flex items-center gap-1.5 text-[10px] px-2.5 py-1.5 rounded transition-all"
          style={{
            color:      "rgba(0,255,65,0.7)",
            border:     "1px solid rgba(0,255,65,0.2)",
            background: "rgba(0,255,65,0.05)",
          }}
        >
          <ArrowLeft className="h-3 w-3" />
          Back to Session
        </Link>

        <div className="flex items-center gap-2 flex-1">
          <FileText className="h-3.5 w-3.5" style={{ color: "rgba(0,255,65,0.5)" }} />
          <span className="text-[11px] uppercase tracking-widest" style={{ color: "rgba(0,255,65,0.5)" }}>
            Memory Analysis Report
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <Zap className="h-3 w-3" style={{ color: "rgba(0,255,65,0.3)" }} />
          <span className="text-[9px] font-mono" style={{ color: "rgba(0,255,65,0.3)" }}>
            SYNAPSE
          </span>
        </div>
      </div>

      {/* ── Loading ─────────────────────────────────────────────────────── */}
      {isLoading && (
        <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
          <div
            className="w-8 h-8 rounded-full animate-spin"
            style={{ border: "2px solid rgba(0,255,65,0.1)", borderTopColor: "#00ff41" }}
          />
          <p className="text-[11px] uppercase tracking-widest" style={{ color: "rgba(0,255,65,0.4)" }}>
            Generating report…
          </p>
        </div>
      )}

      {/* ── Error ───────────────────────────────────────────────────────── */}
      {error && !isLoading && (
        <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
          <AlertTriangle className="h-8 w-8" style={{ color: "#ff4444" }} />
          <p className="text-[12px]" style={{ color: "#ff4444" }}>
            {error instanceof Error ? error.message : "Failed to load report"}
          </p>
          <Link
            href={`/replay/${sessionId}`}
            className="text-[10px] px-3 py-1.5 rounded"
            style={{ border: "1px solid rgba(0,255,65,0.3)", color: "#00ff41" }}
          >
            ← Back to session
          </Link>
        </div>
      )}

      {/* ── Report body ─────────────────────────────────────────────────── */}
      {data && !isLoading && (
        <div className="max-w-3xl mx-auto px-6 py-8 space-y-10">

          {/* ── Hero ──────────────────────────────────────────────────── */}
          <div
            className="rounded p-6 flex gap-8 items-center"
            style={{
              background: "rgba(0,10,8,0.7)",
              border:     "1px solid rgba(0,255,65,0.14)",
            }}
          >
            <ReliabilityGauge score={data.summary.overall_reliability_score} />

            <div className="flex-1">
              <h1
                className="text-[18px] font-bold leading-snug mb-1"
                style={{ color: "rgba(255,255,255,0.9)" }}
              >
                {session?.title ?? "Session Report"}
              </h1>
              {createdAt && (
                <p className="text-[10px] mb-3" style={{ color: "rgba(255,255,255,0.3)" }}>
                  {createdAt} · {msgCount} messages
                </p>
              )}
              <p className="text-[12px] leading-relaxed" style={{ color: "rgba(255,255,255,0.5)" }}>
                This report analyses every memory event that occurred during the conversation —
                contradictions, forgotten facts, hallucinations, and verbosity — and explains
                what each one reveals about how this AI's memory system works.
              </p>
            </div>
          </div>

          {/* ── Stats grid ──────────────────────────────────────────── */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatPill
              icon={AlertTriangle}
              label="Contradictions"
              value={data.contradictions.length}
              color="#ff6600"
              sub="memory conflicts"
            />
            <StatPill
              icon={Brain}
              label="Hallucinations"
              value={data.summary.total_hallucinations}
              color="#ff4444"
              sub="judge-detected"
            />
            <StatPill
              icon={TrendingDown}
              label="Forgotten"
              value={data.summary.total_forget_events}
              color="#ffaa00"
              sub="memory nodes"
            />
            <StatPill
              icon={MessageSquare}
              label="Overexplained"
              value={data.summary.total_overexplanations}
              color="#aa88ff"
              sub="verbose responses"
            />
          </div>

          {/* ── Provider roles bar ─────────────────────────────────── */}
          {data.provider_roles.length > 0 && (
            <div
              className="flex items-center gap-4 px-4 py-2.5 rounded text-[10px]"
              style={{
                background: "rgba(0,255,65,0.04)",
                border:     "1px solid rgba(0,255,65,0.1)",
              }}
            >
              <Eye className="h-3.5 w-3.5 shrink-0" style={{ color: "rgba(0,255,65,0.4)" }} />
              <span style={{ color: "rgba(0,255,65,0.4)" }}>Analysed by:</span>
              {data.provider_roles.map((r) => (
                <span key={r.role} style={{ color: "rgba(255,255,255,0.5)" }}>
                  <span style={{ color: "rgba(0,255,65,0.5)" }}>{r.role}</span> → {r.provider === "none" ? "—" : r.provider}
                </span>
              ))}
            </div>
          )}

          {/* ── Section divider helper ──────────────────────────────── */}
          <ContradictionsSection data={data} />
          <ForgettingSection     data={data} />
          <HallucinationsSection data={data} />
          <OverexplanationSection data={data} />

          {/* ── Key Observations ───────────────────────────────────── */}
          <KeyObservations observations={observations} />

          {/* ── Footer ─────────────────────────────────────────────── */}
          <div
            className="flex items-center justify-between pt-4"
            style={{ borderTop: "1px solid rgba(0,255,65,0.1)" }}
          >
            <p className="text-[9px]" style={{ color: "rgba(255,255,255,0.18)" }}>
              Reliability = 100 − (contradictions×8 + hallucinations×15 + overexplanations×5)
            </p>
            <Link
              href={`/replay/${sessionId}`}
              className="flex items-center gap-1.5 text-[10px] px-3 py-1.5 rounded transition-all"
              style={{
                color:      "rgba(0,255,65,0.7)",
                border:     "1px solid rgba(0,255,65,0.2)",
                background: "rgba(0,255,65,0.05)",
              }}
            >
              <ArrowLeft className="h-3 w-3" />
              Back to Session
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
