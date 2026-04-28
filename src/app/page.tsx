"use client";

import { useEffect, useMemo, useState } from "react";
import GraphCanvas, {
  type GraphEdge,
  type GraphNode,
} from "@/components/GraphCanvas";
import NodePanel from "@/components/NodePanel";
import Toolbar from "@/components/Toolbar";

interface GraphData {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

const ALL_TYPES = new Set([
  "hub",
  "topic",
  "knowledge",
  "conversation",
  "memory",
]);

export default function Home() {
  const [data, setData] = useState<GraphData | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filterTypes, setFilterTypes] = useState<Set<string>>(
    new Set(ALL_TYPES),
  );

  useEffect(() => {
    fetch("/graph-data.json")
      .then((r) => r.json())
      .then((d: GraphData) => setData(d));
  }, []);

  const selectedNode = useMemo(
    () => data?.nodes.find((n) => n.id === selectedId) ?? null,
    [data, selectedId],
  );

  const { highlightIds, neighbourCount } = useMemo(() => {
    if (!data) return { highlightIds: new Set<string>(), neighbourCount: 0 };

    const ids = new Set<string>();
    let count = 0;

    if (selectedId) {
      for (const e of data.edges) {
        const s =
          typeof e.source === "object" ? (e.source as GraphNode).id : e.source;
        const t =
          typeof e.target === "object" ? (e.target as GraphNode).id : e.target;
        if (s === selectedId) {
          ids.add(t);
          count++;
        } else if (t === selectedId) {
          ids.add(s);
          count++;
        }
      }
    }

    if (search.trim()) {
      const q = search.toLowerCase();
      for (const n of data.nodes) {
        if (
          n.label.toLowerCase().includes(q) ||
          n.tags.some((tag) => tag.toLowerCase().includes(q))
        ) {
          ids.add(n.id);
        }
      }
    }

    return { highlightIds: ids, neighbourCount: count };
  }, [data, selectedId, search]);

  function toggleType(type: string) {
    setFilterTypes((prev) => {
      const next = new Set(prev);
      if (next.has(type)) next.delete(type);
      else next.add(type);
      return next;
    });
  }

  function handleNodeClick(node: GraphNode) {
    setSelectedId((prev) => (prev === node.id ? null : node.id));
  }

  const visibleNodes = data
    ? data.nodes.filter((n) => filterTypes.has(n.type)).length
    : 0;

  if (!data) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#09090b] text-sm text-zinc-500">
        Loading graph data…
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#09090b]">
      <Toolbar
        search={search}
        onSearch={setSearch}
        filterTypes={filterTypes}
        onToggleType={toggleType}
        totalNodes={data.nodes.length}
        totalEdges={data.edges.length}
        visibleNodes={visibleNodes}
      />
      <div className="flex flex-1 overflow-hidden">
        <div className="flex-1 overflow-hidden">
          <GraphCanvas
            data={data}
            selectedId={selectedId}
            highlightIds={highlightIds}
            onNodeClick={handleNodeClick}
            filterTypes={filterTypes}
          />
        </div>
        <NodePanel
          node={selectedNode}
          neighbourCount={neighbourCount}
          onClose={() => setSelectedId(null)}
        />
      </div>
    </div>
  );
}
