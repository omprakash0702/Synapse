import * as React from "react";
import { cn } from "@/lib/utils";

export interface InputProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  onSubmit?: () => void;
}

export const ChatTextarea = React.forwardRef<HTMLTextAreaElement, InputProps>(
  ({ className, onSubmit, onKeyDown, ...props }, ref) => {
    function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        onSubmit?.();
      }
      onKeyDown?.(e);
    }
    return (
      <textarea
        ref={ref}
        rows={1}
        className={cn(
          "w-full resize-none bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none",
          className
        )}
        onKeyDown={handleKeyDown}
        {...props}
      />
    );
  }
);
ChatTextarea.displayName = "ChatTextarea";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        "h-9 w-full border bg-transparent px-3 text-sm text-foreground",
        "border-border/60 placeholder:text-muted-foreground",
        "focus:outline-none focus:border-primary/70",
        "focus:shadow-[0_0_0_1px_rgba(0,255,65,0.5),0_0_12px_rgba(0,255,65,0.2)]",
        "transition-all duration-150 disabled:opacity-50",
        "rounded-none",
        className
      )}
      {...props}
    />
  )
);
Input.displayName = "Input";
