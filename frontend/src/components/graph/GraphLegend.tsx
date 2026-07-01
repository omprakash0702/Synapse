import { MEMORY_TYPE_COLOR, MEMORY_TYPE_LABEL } from "@/lib/constants";
import type { MemoryType } from "@/types/memory";

const LEGEND_TYPES: MemoryType[] = ["FACT", "PREFERENCE", "GOAL", "QUESTION"];

/** Plain-language key explaining what the dots in the memory graph mean. */
export function GraphLegend() {
  return (
    <div
      className="absolute left-3 top-3 z-10 max-w-[200px] p-3 text-[10px] leading-relaxed"
      style={{
        border: "1px solid rgba(0,255,65,0.18)",
        background: "rgba(0,5,0,0.85)",
        backdropFilter: "blur(6px)",
        WebkitBackdropFilter: "blur(6px)",
        color: "rgba(0,255,65,0.6)",
      }}
    >
      <p className="mb-2 tracking-[0.14em] uppercase" style={{ color: "rgba(0,255,65,0.45)" }}>
        How to read this
      </p>
      <ul className="space-y-1 mb-2">
        {LEGEND_TYPES.map((type) => (
          <li key={type} className="flex items-center gap-1.5">
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ backgroundColor: MEMORY_TYPE_COLOR[type] }}
            />
            {MEMORY_TYPE_LABEL[type]}
          </li>
        ))}
      </ul>
      <p>Bigger dot = the AI thinks it's more important.</p>
      <p>Dim / faded dot = the AI has forgotten it.</p>
      <p>Glowing ring = it just changed.</p>
    </div>
  );
}
