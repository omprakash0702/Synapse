"use client";

import { useEffect, useRef } from "react";
import { MessageSquare } from "lucide-react";
import { MessageBubble, MessageBubbleSkeleton } from "./MessageBubble";
import { ChatInput } from "./ChatInput";
import { EmptyState } from "@/components/ui/empty-state";
import type { Message } from "@/types/session";

interface ChatPanelProps {
  messages: Message[];
  isLoading?: boolean;
  isSending?: boolean;
  onSendMessage: (content: string) => void;
  demoRunning?: boolean;
  demoMessage?: string;
  demoProgress?: number;
  demoTotal?: number;
}

export function ChatPanel({
  messages,
  isLoading = false,
  isSending = false,
  onSendMessage,
  demoRunning = false,
  demoMessage = "",
  demoProgress = 0,
  demoTotal = 0,
}: ChatPanelProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to latest message
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  return (
    <div className="flex flex-col h-full">

      {/* Demo status strip */}
      {demoRunning && (
        <div
          className="shrink-0 px-3 py-1.5 flex items-center gap-2"
          style={{
            borderBottom: "1px solid rgba(0,255,65,0.15)",
            background: "rgba(0,255,65,0.04)",
          }}
        >
          <span
            className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse shrink-0"
            style={{ boxShadow: "0 0 6px #00ff41" }}
          />
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between mb-0.5">
              <span className="text-[9px] tracking-widest uppercase" style={{ color: "rgba(0,255,65,0.6)" }}>
                Demo Active
              </span>
              <span className="text-[9px] tabular-nums" style={{ color: "rgba(0,255,65,0.4)" }}>
                {demoProgress}/{demoTotal}
              </span>
            </div>
            <p className="text-[10px] truncate" style={{ color: "rgba(0,255,65,0.45)" }}>
              ▶ {demoMessage}
            </p>
          </div>
        </div>
      )}

      {/* Message list */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
        {isLoading ? (
          // Loading skeleton
          <>
            <MessageBubbleSkeleton isUser />
            <MessageBubbleSkeleton />
            <MessageBubbleSkeleton isUser />
            <MessageBubbleSkeleton />
          </>
        ) : messages.length === 0 ? (
          <EmptyState
            icon={<MessageSquare className="h-5 w-5" />}
            title="No messages yet"
            description="Send a message and watch the AI build memories from it on the right."
          />
        ) : (
          messages.map((msg) => <MessageBubble key={msg.id} message={msg} />)
        )}

        {/* Thinking indicator */}
        {isSending && (
          <div className="flex items-start gap-2">
            <div className="flex gap-1 rounded-xl rounded-tl-sm bg-muted px-3 py-2.5">
              <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground animate-bounce [animation-delay:-0.3s]" />
              <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground animate-bounce [animation-delay:-0.15s]" />
              <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground animate-bounce" />
            </div>
          </div>
        )}
      </div>

      <ChatInput
        onSend={onSendMessage}
        isLoading={isSending}
        disabled={isLoading}
      />
    </div>
  );
}
