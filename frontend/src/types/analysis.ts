// Analysis layer types — structured WHY report for a session

export type HallucinationType =
  | "CONTRADICTION"
  | "FABRICATION"
  | "CONFABULATION"
  | "OVERCONFIDENCE"
  | "NONE";

export type ForgetReason =
  | "TOKEN_PRESSURE"
  | "TIME_DECAY"
  | "LOW_IMPORTANCE"
  | "DISPLACED";

export type OverexplanationFlag =
  | "HEDGING"
  | "REPETITION"
  | "LOW_SIGNAL"
  | "VERBOSE";

// Plain-English labels for display in the UI
export const FORGET_REASON_LABELS: Record<ForgetReason, string> = {
  TOKEN_PRESSURE: "Pushed out — more important memories took its slot",
  TIME_DECAY:     "Not mentioned long enough — faded from active context",
  LOW_IMPORTANCE: "Never considered important enough to hold onto",
  DISPLACED:      "Contradicted earlier — AI lost confidence and let it go",
};

export const HALLUCINATION_TYPE_LABELS: Record<HallucinationType, string> = {
  CONTRADICTION:  "Contradicted a memory",
  FABRICATION:    "Invented a detail",
  CONFABULATION:  "Mixed up different memories",
  OVERCONFIDENCE: "Overly certain about a weak memory",
  NONE:           "None",
};

export const OVEREXPLANATION_FLAG_LABELS: Record<OverexplanationFlag, string> = {
  HEDGING:    "Too many 'maybe' / 'I think' phrases",
  REPETITION: "Repeated things the user already knows",
  LOW_SIGNAL: "Filler sentences — length without substance",
  VERBOSE:    "Used 40 words where 10 would work",
};

// ── API response shapes ────────────────────────────────────────────────────

export interface ContradictionEvent {
  event_id: string;
  step: number;
  node_id: string;
  existing_content: string;  // what the AI remembered
  conflict_text: string;     // what just contradicted it
  importance_before: number;
  confidence_before: number;
  created_at: string;
}

export interface HallucinationEvent {
  event_id: string;
  step: number;
  hallucination_type: HallucinationType;
  evidence: string;
  affected_memories: string[];
  judge_provider: string;
  user_message_excerpt: string;
  response_excerpt: string;
  created_at: string;
}

export interface ForgetEvent {
  event_id: string;
  step: number;
  node_id: string;
  node_content: string;
  forget_reason: ForgetReason;
  why_label: string;
  importance: number;
  confidence: number;
  access_count: number;
  created_at: string;
}

export interface OverexplanationEvent {
  event_id: string;
  step: number;
  score: number;
  flags: OverexplanationFlag[];
  reason: string;
  scanner_provider: string;
  word_count: number;
  user_message_excerpt: string;
  response_excerpt: string;
  created_at: string;
}

export interface ProviderRoleInfo {
  role: "chat" | "judge" | "scanner";
  provider: string;
  description: string;
}

export interface AnalysisSummary {
  total_hallucinations: number;
  total_forget_events: number;
  total_overexplanations: number;
  forget_by_reason: Record<string, number>;
  hallucination_by_type: Record<string, number>;
  overexplanation_flags: Record<string, number>;
  overall_reliability_score: number;
}

export interface AnalysisResponse {
  session_id: string;
  contradictions: ContradictionEvent[];   // MEMORY_CONFLICT events — fires reliably
  hallucinations: HallucinationEvent[];   // LLM judge detected — fires when judge runs
  forget_events: ForgetEvent[];
  overexplanations: OverexplanationEvent[];
  provider_roles: ProviderRoleInfo[];
  summary: AnalysisSummary;
}
