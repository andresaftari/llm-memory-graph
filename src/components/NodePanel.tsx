"use client";

import type { GraphNode } from "./GraphCanvas";

const TYPE_LABELS: Record<string, string> = {
  hub: "Hub",
  topic: "Topic Cluster",
  knowledge: "Knowledge Note",
  conversation: "Conversation",
  memory: "Memory Profile",
};

interface Props {
  node: GraphNode | null;
  neighbourCount: number;
  onClose: () => void;
}

export default function NodePanel({ node, neighbourCount, onClose }: Props) {
  if (!node) return null;

  return (
    <div className="flex h-full w-80 flex-shrink-0 flex-col border-l border-white/10 bg-zinc-900 text-sm text-zinc-100 overflow-hidden">
      {/* Header */}
      <div className="flex items-start justify-between gap-2 border-b border-white/10 p-4">
        <div className="flex flex-col gap-1 min-w-0">
          <span
            className="rounded-full px-2 py-0.5 text-xs font-medium w-fit"
            style={{ backgroundColor: `${node.color}33`, color: node.color }}
          >
            {TYPE_LABELS[node.type] ?? node.type}
          </span>
          <h2 className="font-semibold leading-snug text-white break-words">
            {node.label}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="flex-shrink-0 rounded p-1 text-zinc-400 hover:bg-white/10 hover:text-white transition-colors"
          aria-label="Close panel"
        >
          ✕
        </button>
      </div>

      {/* Meta */}
      <div className="flex flex-wrap gap-x-4 gap-y-1 border-b border-white/10 px-4 py-3 text-xs text-zinc-400">
        {node.date && <span>📅 {node.date}</span>}
        {node.messages != null && <span>💬 {node.messages} messages</span>}
        <span>🔗 {neighbourCount} connections</span>
      </div>

      {/* Tags */}
      {node.tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5 border-b border-white/10 px-4 py-3">
          {node.tags.map((tag) => (
            <span
              key={tag}
              className="rounded bg-white/10 px-2 py-0.5 text-xs text-zinc-300"
            >
              #{tag}
            </span>
          ))}
        </div>
      )}

      {/* Excerpt */}
      {node.excerpt && (
        <div className="border-b border-white/10 px-4 py-3">
          <p className="text-xs font-medium uppercase tracking-wider text-zinc-500 mb-2">
            Preview
          </p>
          <p className="text-zinc-300 leading-relaxed text-xs line-clamp-6">
            {node.excerpt}
          </p>
        </div>
      )}

      {/* Stats by type */}
      <div className="px-4 py-3 flex-1 overflow-y-auto">
        {node.type === "hub" && (
          <p className="text-xs text-zinc-400">
            This is a central hub note. It connects to all major sections of the
            knowledge graph.
          </p>
        )}
        {node.type === "topic" && (
          <p className="text-xs text-zinc-400">
            This topic cluster groups related conversations and knowledge notes
            together.
          </p>
        )}
        {node.type === "conversation" && (
          <p className="text-xs text-zinc-400">
            A conversation exported from Claude. Click a connected topic node to
            explore related conversations.
          </p>
        )}
        {node.type === "memory" && (
          <p className="text-xs text-zinc-400">
            Accumulated memory profile — Claude's synthesis of your context
            across all conversations.
          </p>
        )}
      </div>
    </div>
  );
}
