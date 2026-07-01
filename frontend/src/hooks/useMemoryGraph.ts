"use client";

import { useCallback, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ReplayService } from "@/services/replay";
import { useReplay } from "./useReplay";

export function useMemoryGraph(sessionId: string | null) {
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  const replayQuery = useQuery({
    queryKey: ["replay", sessionId],
    queryFn:  () => ReplayService.getReplay(sessionId!),
    enabled:  !!sessionId,
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  });

  const replay = useReplay(replayQuery.data ?? null);

  const timeline = useMemo(
    () => replayQuery.data?.timeline ?? [],
    [replayQuery.data]
  );

  const selectNode = useCallback((id: string) => {
    setSelectedNodeId((prev) => (prev === id ? null : id));
  }, []);

  const clearSelection = useCallback(() => {
    setSelectedNodeId(null);
  }, []);

  return {
    ...replay,
    timeline,
    selectedNodeId,
    selectNode,
    clearSelection,
    isLoading:  replayQuery.isLoading,
    error:      replayQuery.error,
    statistics: replayQuery.data?.statistics ?? null,
  };
}
