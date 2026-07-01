"use client";

import { Play, Pause, SkipBack, SkipForward, ChevronsLeft, ChevronsRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface ReplayControlsProps {
  currentStep: number;
  totalSteps: number;
  isPlaying: boolean;
  onPlay: () => void;
  onPause: () => void;
  onNext: () => void;
  onPrev: () => void;
  onJumpToStart: () => void;
  onJumpToEnd: () => void;
  onSeek: (step: number) => void;
  disabled?: boolean;
}

export function ReplayControls({
  currentStep,
  totalSteps,
  isPlaying,
  onPlay,
  onPause,
  onNext,
  onPrev,
  onJumpToStart,
  onJumpToEnd,
  onSeek,
  disabled = false,
}: ReplayControlsProps) {
  const progress  = totalSteps > 0 ? currentStep / totalSteps : 0;
  const hasSteps  = totalSteps > 0;

  return (
    <div
      className="flex items-center gap-4 px-5 shrink-0"
      style={{
        height: "var(--controls-height)",
        background: "rgba(0,4,0,0.95)",
        borderTop: "1px solid rgba(0,255,65,0.18)",
        boxShadow: "0 -1px 0 rgba(0,255,65,0.08), 0 -4px 20px rgba(0,0,0,0.6)",
        backdropFilter: "blur(8px)",
      }}
    >
      {/* Transport */}
      <div className="flex items-center gap-0.5">
        <TransportBtn
          onClick={onJumpToStart}
          disabled={disabled || !hasSteps || currentStep <= 1}
          label="Jump to start"
        >
          <ChevronsLeft className="h-3.5 w-3.5" />
        </TransportBtn>
        <TransportBtn
          onClick={onPrev}
          disabled={disabled || !hasSteps || currentStep <= 1}
          label="Prev"
        >
          <SkipBack className="h-3.5 w-3.5" />
        </TransportBtn>

        {/* Play/Pause — larger */}
        <button
          onClick={isPlaying ? onPause : onPlay}
          disabled={disabled || !hasSteps}
          aria-label={isPlaying ? "Pause" : "Play"}
          className="flex h-9 w-9 items-center justify-center transition-all duration-150 mx-1 disabled:opacity-30 disabled:cursor-not-allowed"
          style={{
            border: "1px solid rgba(0,255,65,0.5)",
            background: isPlaying ? "rgba(0,255,65,0.18)" : "rgba(0,255,65,0.08)",
            color: "#00ff41",
            boxShadow: isPlaying
              ? "0 0 12px #00ff4188, inset 0 0 8px rgba(0,255,65,0.1)"
              : "0 0 6px rgba(0,255,65,0.3)",
          }}
        >
          {isPlaying
            ? <Pause className="h-4 w-4" style={{ filter: "drop-shadow(0 0 4px #00ff41)" }} />
            : <Play  className="h-4 w-4" style={{ filter: "drop-shadow(0 0 4px #00ff41)" }} />
          }
        </button>

        <TransportBtn
          onClick={onNext}
          disabled={disabled || !hasSteps || currentStep >= totalSteps}
          label="Next"
        >
          <SkipForward className="h-3.5 w-3.5" />
        </TransportBtn>
        <TransportBtn
          onClick={onJumpToEnd}
          disabled={disabled || !hasSteps || currentStep >= totalSteps}
          label="Jump to end"
        >
          <ChevronsRight className="h-3.5 w-3.5" />
        </TransportBtn>
      </div>

      {/* Scrubber */}
      <div className="flex flex-1 items-center gap-3">
        <input
          type="range"
          min={1}
          max={Math.max(1, totalSteps)}
          value={currentStep}
          onChange={(e) => onSeek(Number(e.target.value))}
          disabled={disabled || !hasSteps}
          className={cn("h-0.5 w-full cursor-pointer", disabled || !hasSteps ? "opacity-30" : "")}
          style={{
            background: `linear-gradient(to right, #00ff41 ${progress * 100}%, rgba(0,255,65,0.12) ${progress * 100}%)`,
          }}
          aria-label="Replay progress"
        />
      </div>

      {/* Step counter */}
      <div
        className="shrink-0 text-right px-3 py-1.5"
        style={{ border: "1px solid rgba(0,255,65,0.15)", background: "rgba(0,255,65,0.04)" }}
      >
        <div className="flex items-baseline gap-1">
          <span
            className="text-base tabular-nums font-bold"
            style={{ color: "#00ff41", textShadow: "0 0 8px #00ff41, 0 0 16px #00ff4155" }}
          >
            {hasSteps ? String(currentStep).padStart(3, "0") : "---"}
          </span>
          <span className="text-xs text-muted-foreground">/</span>
          <span className="text-xs tabular-nums text-muted-foreground">
            {hasSteps ? String(totalSteps).padStart(3, "0") : "---"}
          </span>
        </div>
        <p
          className="text-[9px] tracking-widest uppercase text-right"
          style={{ color: "rgba(0,255,65,0.3)" }}
        >
          STEPS
        </p>
      </div>
    </div>
  );
}

function TransportBtn({
  onClick,
  disabled,
  label,
  children,
}: {
  onClick: () => void;
  disabled: boolean;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="flex h-7 w-7 items-center justify-center transition-all duration-150 disabled:opacity-25 disabled:cursor-not-allowed text-muted-foreground hover:text-primary"
      style={{ border: "1px solid transparent" }}
      onMouseEnter={(e) => {
        if (!disabled) {
          (e.currentTarget as HTMLElement).style.borderColor = "rgba(0,255,65,0.3)";
          (e.currentTarget as HTMLElement).style.boxShadow = "0 0 6px rgba(0,255,65,0.25)";
        }
      }}
      onMouseLeave={(e) => {
        (e.currentTarget as HTMLElement).style.borderColor = "transparent";
        (e.currentTarget as HTMLElement).style.boxShadow = "none";
      }}
    >
      {children}
    </button>
  );
}
