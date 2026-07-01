import { memo } from "react";
import { Handle, Position, type NodeProps } from "reactflow";
import { motion } from "framer-motion";
import { cn, truncate } from "@/lib/utils";
import { MEMORY_TYPE_COLOR, HIGHLIGHT_KIND_COLOR } from "@/lib/constants";
import type { ReplayNode } from "@/types/memory";
import type { HighlightKind } from "@/types/event";

export interface MemoryNodeData extends ReplayNode {
  highlight?: HighlightKind;
  isSelected?: boolean;
  onClick?: (id: string) => void;
}

function MemoryNodeComponent({ data, selected }: NodeProps<MemoryNodeData>) {
  const typeColor   = MEMORY_TYPE_COLOR[data.memory_type] ?? "#6b7280";
  const highlightColor = data.highlight ? HIGHLIGHT_KIND_COLOR[data.highlight] : null;
  const isForgotten = !data.is_active;
  const isActive    = data.isSelected || selected;

  const ringColor   = highlightColor ?? (isActive ? typeColor : "transparent");
  const opacity     = isForgotten ? 0.35 : 1;

  return (
    <motion.div
      initial={{ scale: 0.8, opacity: 0 }}
      animate={{ scale: 1, opacity }}
      transition={{ duration: 0.25, ease: "easeOut" }}
      onClick={() => data.onClick?.(data.id)}
      className={cn(
        "relative flex flex-col items-center justify-center cursor-pointer select-none",
        "border-2 rounded-full",
        "animate-matrix-glow",
        isForgotten && "brightness-[0.2] saturate-50"
      )}
      style={{
        width: 80 + Math.round((data.importance / 100) * 24),
        height: 80 + Math.round((data.importance / 100) * 24),
        borderColor: highlightColor ?? typeColor,
        boxShadow: ringColor !== "transparent"
          ? `0 0 0 2px ${ringColor}, 0 0 10px ${ringColor}cc, 0 0 22px ${ringColor}66, 0 0 40px ${ringColor}22`
          : `0 0 0 1px ${typeColor}55, 0 0 8px ${typeColor}44, 0 0 18px ${typeColor}18`,
        background: `radial-gradient(circle at 40% 40%, ${typeColor}22 0%, ${typeColor}06 100%)`,
        backgroundColor: "hsl(var(--card))",
      }}
    >
      {/* Importance ring */}
      <div
        className="absolute inset-0 rounded-full"
        style={{
          background: `conic-gradient(${typeColor}40 ${data.importance * 3.6}deg, transparent 0)`,
          mask: "radial-gradient(circle, transparent 70%, black 70%)",
          WebkitMask: "radial-gradient(circle, transparent 70%, black 70%)",
        }}
      />

      {/* Content */}
      <p className="relative z-10 px-2 text-center text-[10px] font-medium leading-tight text-foreground">
        {truncate(data.content, 36)}
      </p>

      {/* Type dot */}
      <span
        className="absolute bottom-2 h-1.5 w-1.5 rounded-full"
        style={{ backgroundColor: typeColor }}
      />

      {/* Highlight pulse ring */}
      {data.highlight && (
        <motion.div
          className="absolute inset-0 rounded-full"
          initial={{ scale: 1, opacity: 0.6 }}
          animate={{ scale: 1.5, opacity: 0 }}
          transition={{ duration: 0.8, ease: "easeOut" }}
          style={{ border: `2px solid ${highlightColor}` }}
        />
      )}

      <Handle type="target" position={Position.Top}    style={{ opacity: 0 }} />
      <Handle type="source" position={Position.Bottom} style={{ opacity: 0 }} />
    </motion.div>
  );
}

export default memo(MemoryNodeComponent);
