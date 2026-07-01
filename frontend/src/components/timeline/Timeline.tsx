"use client";

import { useEffect, useRef } from "react";
import { GitBranch } from "lucide-react";
import { TimelineEvent, TimelineEventSkeleton } from "./TimelineEvent";
import { EmptyState } from "@/components/ui/empty-state";
import type { TimelineItemResponse } from "@/types/event";

interface TimelineProps {
  items: TimelineItemResponse[];
  activeStep?: number;
  isLoading?: boolean;
  onStepClick?: (step: number) => void;
}

export function Timeline({ items, activeStep, isLoading, onStepClick }: TimelineProps) {
  const activeRef = useRef<HTMLDivElement>(null);

  // Scroll active item into view when step changes
  useEffect(() => {
    activeRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [activeStep]);

  if (isLoading) {
    return (
      <div className="overflow-y-auto h-full">
        {Array.from({ length: 5 }).map((_, i) => (
          <TimelineEventSkeleton key={i} />
        ))}
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <EmptyState
        icon={<GitBranch className="h-4 w-4" />}
        title="No events recorded"
        description="Cognition events appear here as memories are created and updated."
      />
    );
  }

  return (
    <div className="overflow-y-auto h-full">
      {items.map((item) => (
        <div
          key={item.event_id}
          ref={item.step === activeStep ? activeRef : null}
        >
          <TimelineEvent
            item={item}
            isActive={item.step === activeStep}
            onClick={onStepClick}
          />
        </div>
      ))}
    </div>
  );
}
