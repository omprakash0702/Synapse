"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { REPLAY_INTERVAL } from "@/lib/constants";
import type { ReplayResponse, ReplayFrameResponse } from "@/types/event";

interface UseReplayReturn {
  currentStep: number;
  isPlaying: boolean;
  currentFrame: ReplayFrameResponse | null;
  totalSteps: number;
  play: () => void;
  pause: () => void;
  next: () => void;
  prev: () => void;
  jumpToStart: () => void;
  jumpToEnd: () => void;
  seek: (step: number) => void;
}

export function useReplay(result: ReplayResponse | null | undefined): UseReplayReturn {
  const frames = result?.frames ?? [];
  const totalSteps = frames.length;

  const [currentStep, setCurrentStep] = useState(1);
  const [isPlaying, setIsPlaying] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const currentFrame: ReplayFrameResponse | null =
    frames.length > 0 ? (frames[currentStep - 1] ?? null) : null;

  useEffect(() => {
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);

  // When new frames arrive (e.g. after sending a message), jump to the latest step
  const prevTotalRef = useRef(0);
  useEffect(() => {
    if (totalSteps > prevTotalRef.current && !isPlaying) {
      setCurrentStep(totalSteps);
    }
    prevTotalRef.current = totalSteps;
  }, [totalSteps, isPlaying]);

  useEffect(() => {
    if (isPlaying && currentStep >= totalSteps) {
      setIsPlaying(false);
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    }
  }, [isPlaying, currentStep, totalSteps]);

  const pause = useCallback(() => {
    setIsPlaying(false);
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  const play = useCallback(() => {
    if (totalSteps === 0) return;
    if (currentStep >= totalSteps) setCurrentStep(1);
    setIsPlaying(true);
    if (intervalRef.current) clearInterval(intervalRef.current);
    intervalRef.current = setInterval(() => {
      setCurrentStep((prev) => {
        if (prev >= totalSteps) {
          clearInterval(intervalRef.current!);
          intervalRef.current = null;
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, REPLAY_INTERVAL);
  }, [totalSteps, currentStep]);

  const next = useCallback(() => {
    pause();
    setCurrentStep((prev) => Math.min(prev + 1, Math.max(totalSteps, 1)));
  }, [pause, totalSteps]);

  const prev = useCallback(() => {
    pause();
    setCurrentStep((prev) => Math.max(prev - 1, 1));
  }, [pause]);

  const jumpToStart = useCallback(() => {
    pause();
    setCurrentStep(1);
  }, [pause]);

  const jumpToEnd = useCallback(() => {
    pause();
    setCurrentStep(Math.max(totalSteps, 1));
  }, [pause, totalSteps]);

  const seek = useCallback(
    (step: number) => {
      pause();
      setCurrentStep(Math.max(1, Math.min(step, Math.max(totalSteps, 1))));
    },
    [pause, totalSteps]
  );

  return {
    currentStep,
    isPlaying,
    currentFrame,
    totalSteps,
    play,
    pause,
    next,
    prev,
    jumpToStart,
    jumpToEnd,
    seek,
  };
}
