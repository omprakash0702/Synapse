"use client";

import { useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { SessionsService } from "@/services/sessions";
import type { Message } from "@/types/session";

export function useSession(sessionId: string | null) {
  const qc = useQueryClient();

  const sessionQuery = useQuery({
    queryKey: ["session", sessionId],
    queryFn:  () => SessionsService.getSession(sessionId!),
    enabled:  !!sessionId,
  });

  const messagesQuery = useQuery({
    queryKey: ["messages", sessionId],
    queryFn:  () => SessionsService.getMessages(sessionId!),
    enabled:  !!sessionId,
  });

  const sendMutation = useMutation({
    mutationFn: (content: string) =>
      SessionsService.sendMessage(sessionId!, content),

    onMutate: async (content) => {
      await qc.cancelQueries({ queryKey: ["messages", sessionId] });
      const prev = qc.getQueryData<Message[]>(["messages", sessionId]) ?? [];
      const optimistic: Message = {
        id:         `optimistic-${Date.now()}`,
        session_id: sessionId!,
        role:       "user",
        content,
        created_at: new Date().toISOString(),
      };
      qc.setQueryData(["messages", sessionId], [...prev, optimistic]);
      return { prev };
    },

    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(["messages", sessionId], ctx.prev);
    },

    onSuccess: (response) => {
      // Attach the turn_analysis directly to the assistant message in the cache
      // so MessageBubble can show badges without waiting for a refetch.
      const current = qc.getQueryData<Message[]>(["messages", sessionId]) ?? [];
      const withAnalysis = current.map((m) =>
        m.id === response.assistant_message.id
          ? { ...response.assistant_message, analysis: response.turn_analysis }
          : m
      );
      // Append both messages with analysis attached, replacing the optimistic user msg
      const withoutOptimistic = current.filter((m) => !m.id.startsWith("optimistic-"));
      qc.setQueryData(["messages", sessionId], [
        ...withoutOptimistic,
        response.user_message,
        { ...response.assistant_message, analysis: response.turn_analysis },
      ]);
    },

    onSettled: () => {
      // Don't invalidate messages — onSuccess already set the cache with analysis badges.
      // Refetching would strip the analysis field since the server doesn't persist it.
      qc.invalidateQueries({ queryKey: ["replay", sessionId] });
    },
  });

  const sendMessage = useCallback(
    (content: string) => sendMutation.mutate(content),
    [sendMutation]
  );

  return {
    session:   sessionQuery.data ?? null,
    messages:  messagesQuery.data ?? [],
    isLoading: sessionQuery.isLoading || messagesQuery.isLoading,
    isSending: sendMutation.isPending,
    sendMessage,
    error:     sessionQuery.error ?? messagesQuery.error,
  };
}

export function useSessionList() {
  return useQuery({
    queryKey: ["sessions"],
    queryFn:  SessionsService.listSessions,
  });
}

export function useCreateSession() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: SessionsService.createSession,
    onSuccess:  () => qc.invalidateQueries({ queryKey: ["sessions"] }),
  });
}
