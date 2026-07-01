"use client";

import { use, useState, useCallback } from "react";
import { Zap } from "lucide-react";
import { DashboardShell }       from "@/components/layout/DashboardShell";
import { ChatPanel }            from "@/components/chat/ChatPanel";
import { MemoryGraph }          from "@/components/graph/MemoryGraph";
import { Timeline }             from "@/components/timeline/Timeline";
import { InspectorPanel }       from "@/components/inspector/InspectorPanel";
import { MetricsPanel }         from "@/components/metrics/MetricsPanel";
import { WhyPanel }             from "@/components/analysis/WhyPanel";
import { ReplayControls }       from "@/components/replay/ReplayControls";
import { ReplayFrameIndicator } from "@/components/replay/ReplayFrame";
import { DemoPanel }            from "@/components/demo/DemoPanel";
import { Spinner }              from "@/components/ui/Spinner";
import { useSession }           from "@/hooks/useSession";
import { useMemoryGraph }       from "@/hooks/useMemoryGraph";
import { useDemo }              from "@/hooks/useDemo";

interface ReplayPageProps {
  params: Promise<{ sessionId: string }>;
}

type MiddleTab = "graph" | "timeline" | "why";
type RightTab  = "inspector" | "metrics";

// Tab definitions — label + caption shown below the tab bar
const MIDDLE_TABS: { id: MiddleTab; label: string; caption: string }[] = [
  {
    id: "graph",
    label: "Memory Graph",
    caption:
      "Each glowing dot is a memory the AI formed from this conversation. Click one to see its details on the right.",
  },
  {
    id: "timeline",
    label: "Timeline",
    caption:
      "A step-by-step log of every memory the AI created, updated, or forgot — in the order it happened.",
  },
  {
    id: "why",
    label: "Why",
    caption:
      "Understand why the AI hallucinated, forgot memories, or over-explained — with evidence and reasons.",
  },
];

const RIGHT_TABS: { id: RightTab; label: string; caption: string }[] = [
  {
    id: "inspector",
    label: "Inspector",
    caption: "Details for the memory you've selected — what it says, how the AI is using it.",
  },
  {
    id: "metrics",
    label: "Metrics",
    caption:
      "A live health check of the AI's memory: how confident it is, and how much it has forgotten.",
  },
];

// ── Shared panel shell ─────────────────────────────────────────────────────

function Panel({
  width,
  children,
  className = "",
}: {
  width: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`flex flex-col shrink-0 overflow-hidden ${className}`}
      style={{
        width,
        borderRight: "1px solid rgba(0,255,65,0.08)",
        background: "rgba(0,4,0,0.55)",
      }}
    >
      {children}
    </div>
  );
}

function PanelHeader({ label }: { label: string }) {
  return (
    <div
      className="shrink-0 px-3 flex items-center"
      style={{
        height: "38px",
        borderBottom: "1px solid rgba(0,255,65,0.12)",
        background: "rgba(0,4,0,0.8)",
      }}
    >
      <span
        className="text-[10px] tracking-widest uppercase"
        style={{ color: "rgba(0,255,65,0.55)" }}
      >
        {label}
      </span>
    </div>
  );
}

// ── Tab bar ────────────────────────────────────────────────────────────────

function TabBar<T extends string>({
  tabs,
  active,
  onSelect,
  rightSlot,
}: {
  tabs: { id: T; label: string }[];
  active: T;
  onSelect: (id: T) => void;
  rightSlot?: React.ReactNode;
}) {
  return (
    <div
      className="shrink-0 flex items-center justify-between px-1"
      style={{
        height: "38px",
        borderBottom: "1px solid rgba(0,255,65,0.12)",
        background: "rgba(0,4,0,0.9)",
      }}
    >
      <div className="flex items-center">
        {tabs.map((tab) => {
          const isActive = active === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => onSelect(tab.id)}
              className="px-3 h-full text-[10px] tracking-widest uppercase transition-all"
              style={{
                color: isActive ? "#00ff41" : "rgba(0,255,65,0.35)",
                borderBottom: isActive ? "2px solid #00ff41" : "2px solid transparent",
                textShadow: isActive ? "0 0 8px #00ff41" : "none",
                background: "transparent",
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
      {rightSlot && <div className="flex items-center gap-2 pr-1">{rightSlot}</div>}
    </div>
  );
}

function TabCaption({ text }: { text: string }) {
  return (
    <div
      className="shrink-0 px-3 py-1.5 text-[10px] leading-snug"
      style={{
        color: "rgba(0,255,65,0.38)",
        borderBottom: "1px solid rgba(0,255,65,0.07)",
        background: "rgba(0,4,0,0.55)",
      }}
    >
      {text}
    </div>
  );
}

// ── Page ───────────────────────────────────────────────────────────────────

export default function ReplayPage({ params }: ReplayPageProps) {
  const { sessionId } = use(params);

  const { session, messages, isLoading: sessionLoading, isSending, sendMessage } =
    useSession(sessionId);
  const graph = useMemoryGraph(sessionId);

  const [middleTab, setMiddleTab] = useState<MiddleTab>("graph");
  const [rightTab, setRightTab]   = useState<RightTab>("inspector");
  const [demoOpen, setDemoOpen]   = useState(false);

  const stableSend = useCallback((content: string) => sendMessage(content), [sendMessage]);
  const demo = useDemo(stableSend);

  const activeMiddle = MIDDLE_TABS.find((t) => t.id === middleTab)!;
  const activeRight  = RIGHT_TABS.find((t) => t.id === rightTab)!;

  if (sessionLoading && !session) {
    return (
      <DashboardShell>
        <div className="flex flex-1 items-center justify-center">
          <Spinner size="lg" />
        </div>
      </DashboardShell>
    );
  }

  return (
    <DashboardShell>
      {/* Session title breadcrumb */}
      <div
        className="shrink-0 px-4 flex items-center gap-2"
        style={{
          height: "40px",
          borderBottom: "1px solid rgba(0,255,65,0.1)",
          background: "rgba(0,4,0,0.6)",
        }}
      >
        <span className="text-[11px] tracking-widest uppercase" style={{ color: "rgba(0,255,65,0.35)" }}>
          Session
        </span>
        <span className="text-[11px]" style={{ color: "rgba(0,255,65,0.2)" }}>/</span>
        <span className="text-[11px] truncate max-w-xs" style={{ color: "rgba(0,255,65,0.7)" }}>
          {session?.title ?? sessionId}
        </span>
      </div>

      {/* 3-column main content */}
      <div className="flex flex-1 overflow-hidden">

        {/* ── LEFT: Chat ──────────────────────────────────────────── */}
        <Panel width="280px">
          <PanelHeader label="Conversation" />
          <div className="flex-1 overflow-hidden">
            <ChatPanel
              messages={messages}
              isLoading={sessionLoading}
              isSending={isSending}
              onSendMessage={sendMessage}
              demoRunning={demo.state.isRunning}
              demoMessage={demo.state.currentMessage}
              demoProgress={demo.state.progress}
              demoTotal={demo.state.total}
            />
          </div>
        </Panel>

        {/* ── CENTRE: Graph / Timeline / Why ──────────────────────── */}
        <div
          className="flex flex-col flex-1 min-w-0 overflow-hidden"
          style={{ borderRight: "1px solid rgba(0,255,65,0.08)" }}
        >
          <TabBar
            tabs={MIDDLE_TABS}
            active={middleTab}
            onSelect={setMiddleTab}
            rightSlot={
              <>
                {demo.state.isRunning ? (
                  <>
                    <span
                      className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse"
                      style={{ boxShadow: "0 0 6px #00ff41" }}
                    />
                    <span
                      className="text-[10px] tracking-widest uppercase"
                      style={{ color: "rgba(0,255,65,0.7)", textShadow: "0 0 6px #00ff41" }}
                    >
                      Demo {demo.state.progress}/{demo.state.total}
                    </span>
                    <button
                      onClick={demo.stopScenario}
                      className="text-[9px] tracking-widest uppercase px-2 py-0.5 transition-all"
                      style={{
                        border: "1px solid rgba(255,51,0,0.4)",
                        color: "#ff3300",
                        background: "rgba(255,51,0,0.06)",
                      }}
                    >
                      Stop
                    </button>
                  </>
                ) : (
                  <ReplayFrameIndicator frame={graph.currentFrame} />
                )}
                <button
                  onClick={() => setDemoOpen(true)}
                  title="Run a pre-written conversation to watch AI memory form without typing"
                  className="flex items-center gap-1.5 px-2.5 py-1 text-[10px] tracking-widest uppercase transition-all"
                  style={{
                    border: "1px solid rgba(0,255,65,0.3)",
                    color: "#00ff41",
                    background: "rgba(0,255,65,0.06)",
                    textShadow: "0 0 6px rgba(0,255,65,0.5)",
                  }}
                >
                  <Zap className="h-3 w-3" />
                  Auto Demo
                </button>
              </>
            }
          />

          <TabCaption text={activeMiddle.caption} />

          <div className="flex-1 overflow-hidden relative">
            {graph.isLoading && middleTab !== "why" && (
              <div
                className="absolute inset-0 flex items-center justify-center z-10"
                style={{ background: "rgba(0,0,0,0.6)" }}
              >
                <Spinner size="md" />
              </div>
            )}

            {middleTab === "graph" && (
              <MemoryGraph
                frame={graph.currentFrame}
                selectedNodeId={graph.selectedNodeId}
                onNodeClick={graph.selectNode}
              />
            )}
            {middleTab === "timeline" && (
              <Timeline
                items={graph.timeline}
                activeStep={graph.currentStep}
                isLoading={graph.isLoading}
                onStepClick={graph.seek}
              />
            )}
            {middleTab === "why" && (
              <WhyPanel sessionId={sessionId} />
            )}
          </div>
        </div>

        {/* ── RIGHT: Inspector / Metrics ───────────────────────────── */}
        <div className="flex flex-col overflow-hidden" style={{ width: "280px" }}>
          <TabBar
            tabs={RIGHT_TABS}
            active={rightTab}
            onSelect={setRightTab}
          />
          <TabCaption text={activeRight.caption} />
          <div className="flex-1 overflow-hidden">
            {rightTab === "inspector" ? (
              <InspectorPanel
                frame={graph.currentFrame}
                selectedNodeId={graph.selectedNodeId}
              />
            ) : (
              <MetricsPanel
                frame={graph.currentFrame}
                timeline={graph.timeline}
              />
            )}
          </div>
        </div>

      </div>

      {/* ── Bottom: Replay Controls ──────────────────────────────── */}
      <ReplayControls
        currentStep={graph.currentStep}
        totalSteps={graph.totalSteps}
        isPlaying={graph.isPlaying}
        onPlay={graph.play}
        onPause={graph.pause}
        onNext={graph.next}
        onPrev={graph.prev}
        onJumpToStart={graph.jumpToStart}
        onJumpToEnd={graph.jumpToEnd}
        onSeek={graph.seek}
        disabled={graph.isLoading}
      />

      {/* ── Demo modal ────────────────────────────────────────────── */}
      {demoOpen && (
        <DemoPanel
          state={demo.state}
          scenarios={demo.scenarios}
          onStart={(s) => { demo.startScenario(s); setDemoOpen(false); }}
          onStop={demo.stopScenario}
          onClose={() => setDemoOpen(false)}
        />
      )}
    </DashboardShell>
  );
}
