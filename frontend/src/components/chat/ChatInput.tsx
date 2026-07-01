"use client";

import { useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { ChatTextarea } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface ChatInputProps {
  onSend: (content: string) => void;
  disabled?: boolean;
  isLoading?: boolean;
  placeholder?: string;
}

export function ChatInput({
  onSend,
  disabled = false,
  isLoading = false,
  placeholder = "Enter command…",
}: ChatInputProps) {
  const [value, setValue] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  function handleSubmit() {
    const trimmed = value.trim();
    if (!trimmed || disabled || isLoading) return;
    onSend(trimmed);
    setValue("");
    if (textareaRef.current) textareaRef.current.style.height = "auto";
  }

  function handleInput(e: React.ChangeEvent<HTMLTextAreaElement>) {
    setValue(e.target.value);
    const el = e.target;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 120) + "px";
  }

  const canSend = value.trim().length > 0 && !disabled && !isLoading;

  return (
    <div
      className="p-3"
      style={{ borderTop: "1px solid rgba(0,255,65,0.15)" }}
    >
      <div
        className="flex items-end gap-2 px-3 py-2 transition-all duration-150"
        style={{
          border: "1px solid rgba(0,255,65,0.2)",
          background: "rgba(0,255,65,0.03)",
          boxShadow: "inset 0 0 12px rgba(0,0,0,0.4)",
        }}
      >
        {/* Terminal prompt prefix */}
        <span
          className="text-sm shrink-0 mb-0.5 select-none"
          style={{
            color: "rgba(0,255,65,0.7)",
            textShadow: "0 0 6px rgba(0,255,65,0.5)",
          }}
        >
          ▶
        </span>

        <ChatTextarea
          ref={textareaRef}
          value={value}
          onChange={handleInput}
          onSubmit={handleSubmit}
          placeholder={placeholder}
          disabled={disabled || isLoading}
          className="min-h-[20px] max-h-[120px] leading-relaxed"
          aria-label="Message input"
        />

        <button
          type="button"
          onClick={handleSubmit}
          disabled={!canSend}
          className={cn(
            "shrink-0 flex h-7 w-7 items-center justify-center transition-all duration-150",
            canSend
              ? "text-primary"
              : "text-muted-foreground cursor-not-allowed opacity-30"
          )}
          style={
            canSend
              ? {
                  border: "1px solid rgba(0,255,65,0.5)",
                  background: "rgba(0,255,65,0.1)",
                  boxShadow: "0 0 8px rgba(0,255,65,0.3)",
                }
              : {
                  border: "1px solid rgba(255,255,255,0.08)",
                  background: "transparent",
                }
          }
          aria-label="Send message"
        >
          {isLoading ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : (
            <span className="text-[10px] font-bold">TX</span>
          )}
        </button>
      </div>

      <p
        className="mt-1.5 text-center text-[9px] tracking-widest uppercase"
        style={{ color: "rgba(0,255,65,0.22)" }}
      >
        Enter to send · Shift+Enter for new line
      </p>
    </div>
  );
}
