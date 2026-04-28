"use client";

import type { ChangeEvent } from "react";

const NODE_TYPES = [
  { key: "hub", label: "Hubs", color: "#7c3aed" },
  { key: "topic", label: "Topics", color: "#a78bfa" },
  { key: "knowledge", label: "Knowledge", color: "#8b5cf6" },
  { key: "conversation", label: "Conversations", color: "#64748b" },
  { key: "memory", label: "Memory", color: "#ec4899" },
] as const;

interface Props {
  search: string;
  onSearch: (q: string) => void;
  filterTypes: Set<string>;
  onToggleType: (type: string) => void;
  totalNodes: number;
  totalEdges: number;
  visibleNodes: number;
}

export default function Toolbar({
  search,
  onSearch,
  filterTypes,
  onToggleType,
  totalNodes,
  totalEdges,
  visibleNodes,
}: Props) {
  return (
    <div className="flex flex-col gap-3 border-b border-white/10 bg-zinc-900 px-4 py-3">
      {/* Title + stats */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-base font-semibold text-white">
            LLM Memory Graph
          </span>
          <span className="rounded-full bg-violet-600/20 px-2 py-0.5 text-xs text-violet-300">
            {visibleNodes} / {totalNodes} nodes · {totalEdges} edges
          </span>
        </div>
      </div>

      {/* Search */}
      <input
        type="search"
        placeholder="Search nodes…"
        value={search}
        onChange={(e: ChangeEvent<HTMLInputElement>) =>
          onSearch(e.target.value)
        }
        className="w-full rounded-lg bg-white/10 px-3 py-2 text-sm text-white placeholder-zinc-500 outline-none focus:ring-1 focus:ring-violet-500"
      />

      {/* Filter chips */}
      <div className="flex flex-wrap gap-2">
        {NODE_TYPES.map(({ key, label, color }) => {
          const active = filterTypes.has(key);
          return (
            <button
              type="button"
              key={key}
              onClick={() => onToggleType(key)}
              className="flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-all"
              style={{
                backgroundColor: active ? `${color}33` : "transparent",
                color: active ? color : "#71717a",
                border: `1px solid ${active ? `${color}66` : "#3f3f46"}`,
              }}
            >
              <span
                className="inline-block h-2 w-2 rounded-full"
                style={{ backgroundColor: active ? color : "#52525b" }}
              />
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
