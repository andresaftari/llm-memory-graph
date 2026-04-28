"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";

const ForceGraph2D = dynamic(() => import("react-force-graph-2d"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-[#09090b] text-zinc-500 text-sm">
      Loading graph…
    </div>
  ),
});

export interface GraphNode {
  id: string;
  label: string;
  type: "hub" | "topic" | "knowledge" | "conversation" | "memory";
  tags: string[];
  date: string | null;
  messages: number | null;
  excerpt: string;
  color: string;
  val: number;
  x?: number;
  y?: number;
}

export interface GraphEdge {
  source: string;
  target: string;
}

interface GraphData {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

interface Props {
  data: GraphData;
  selectedId: string | null;
  highlightIds: Set<string>;
  onNodeClick: (node: GraphNode) => void;
  filterTypes: Set<string>;
}

// Pixel radii — completely independent of `val`
const RADIUS: Record<GraphNode["type"], number> = {
  hub: 7,
  memory: 5,
  topic: 4,
  knowledge: 2.5,
  conversation: 1.8,
};

// Parse "#rrggbb" → [r, g, b]
function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.replace("#", ""), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgba(hex: string, a: number) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}

export default function GraphCanvas({
  data,
  selectedId,
  highlightIds,
  onNodeClick,
  filterTypes,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  // biome-ignore lint/suspicious/noExplicitAny: react-force-graph-2d has no exported ref type
  const graphRef = useRef<any>(null);
  const forcesConfigured = useRef(false);
  const [dimensions, setDimensions] = useState({ width: 800, height: 600 });

  // Track container size
  useEffect(() => {
    const update = () => {
      if (containerRef.current) {
        setDimensions({
          width: containerRef.current.offsetWidth,
          height: containerRef.current.offsetHeight,
        });
      }
    };
    update();
    const ro = new ResizeObserver(update);
    if (containerRef.current) ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, []);

  // Phase 1: reconfigure forces and reheat once; Phase 2: zoom-to-fit
  const handleEngineStop = useCallback(() => {
    const fg = graphRef.current;
    if (!fg) return;
    if (!forcesConfigured.current) {
      forcesConfigured.current = true;
      fg.d3Force("charge")?.strength(-180);
      fg.d3Force("link")?.distance(65).iterations(2);
      fg.d3Force("center")?.strength(0.03);
      fg.d3ReheatSimulation();
    } else {
      // Simulation fully settled — fit everything into view with padding
      fg.zoomToFit(600, 60);
    }
  }, []);

  // Filter nodes/links by active types
  const filtered = {
    nodes: data.nodes.filter((n) => filterTypes.has(n.type)),
    links: data.edges.filter((e) => {
      const sId =
        typeof e.source === "object" ? (e.source as GraphNode).id : e.source;
      const tId =
        typeof e.target === "object" ? (e.target as GraphNode).id : e.target;
      const sNode = data.nodes.find((n) => n.id === sId);
      const tNode = data.nodes.find((n) => n.id === tId);
      return (
        sNode &&
        tNode &&
        filterTypes.has(sNode.type) &&
        filterTypes.has(tNode.type)
      );
    }),
  };

  const drawNode = useCallback(
    (node: GraphNode, ctx: CanvasRenderingContext2D, globalScale: number) => {
      const x = node.x ?? 0;
      const y = node.y ?? 0;
      const r = RADIUS[node.type] ?? 2;
      const isSelected = node.id === selectedId;
      const isHighlighted = highlightIds.has(node.id);
      const hasSelection = selectedId !== null || highlightIds.size > 0;
      const dim = hasSelection && !isSelected && !isHighlighted;

      // ── Outer glow (hub / topic / memory / selected / highlighted) ──────────
      const wantsGlow =
        !dim &&
        (node.type === "hub" ||
          node.type === "topic" ||
          node.type === "memory" ||
          isSelected ||
          isHighlighted);

      if (wantsGlow) {
        const glowR = r * (isSelected ? 4.5 : 3.5);
        const grd = ctx.createRadialGradient(x, y, r * 0.5, x, y, glowR);
        const glowColor = isSelected ? "#ffffff" : node.color;
        grd.addColorStop(0, rgba(glowColor, isSelected ? 0.18 : 0.12));
        grd.addColorStop(1, rgba(glowColor, 0));
        ctx.beginPath();
        ctx.arc(x, y, glowR, 0, Math.PI * 2);
        ctx.fillStyle = grd;
        ctx.fill();
      }

      // ── Main disc ─────────────────────────────────────────────────────────
      ctx.globalAlpha = dim ? 0.12 : 1;

      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = isSelected ? "#ffffff" : node.color;
      ctx.fill();

      // ── Inner highlight (glass / bubble effect) ────────────────────────────
      if (!dim && r >= 2.5) {
        const hiGrd = ctx.createRadialGradient(
          x - r * 0.28,
          y - r * 0.32,
          0,
          x,
          y,
          r,
        );
        hiGrd.addColorStop(0, "rgba(255,255,255,0.28)");
        hiGrd.addColorStop(0.5, "rgba(255,255,255,0.06)");
        hiGrd.addColorStop(1, "rgba(255,255,255,0)");
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fillStyle = hiGrd;
        ctx.fill();
      }

      // ── Stroke ring (hub / topic / selected) ─────────────────────────────
      if (
        !dim &&
        (node.type === "hub" ||
          node.type === "topic" ||
          node.type === "memory" ||
          isSelected)
      ) {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.strokeStyle = isSelected
          ? "rgba(255,255,255,0.9)"
          : rgba(node.color, 0.6);
        ctx.lineWidth = isSelected ? 1.2 : 0.7;
        ctx.stroke();
      }

      ctx.globalAlpha = 1;

      // ── Label ─────────────────────────────────────────────────────────────
      const isImportant =
        node.type === "hub" || node.type === "topic" || node.type === "memory";
      const showLabel =
        !dim &&
        (isImportant || isSelected || isHighlighted || globalScale > 2.5);

      if (showLabel) {
        // Screen-space font size: stays readable regardless of zoom
        const screenPx =
          node.type === "hub"
            ? 12
            : node.type === "topic"
              ? 10
              : node.type === "memory"
                ? 10
                : 9;

        const px = screenPx / globalScale;
        ctx.font = `${px}px Inter, ui-sans-serif, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "top";

        const maxChars =
          node.type === "hub" ? 22 : node.type === "topic" ? 26 : 28;
        const text =
          node.label.length > maxChars
            ? `${node.label.slice(0, maxChars - 1)}…`
            : node.label;

        const gap = (r + 3) / globalScale;
        const textY = y + gap;

        // Drop shadow for legibility on any background
        ctx.fillStyle = "rgba(0,0,0,0.8)";
        ctx.fillText(text, x + 0.4 / globalScale, textY + 0.4 / globalScale);

        ctx.fillStyle = isSelected
          ? "#ffffff"
          : isImportant
            ? "rgba(255,255,255,0.88)"
            : "rgba(255,255,255,0.60)";
        ctx.fillText(text, x, textY);
      }

      ctx.textBaseline = "alphabetic";
    },
    [selectedId, highlightIds],
  );

  const linkColor = useCallback(
    (link: GraphEdge) => {
      const sId =
        typeof link.source === "object"
          ? (link.source as GraphNode).id
          : link.source;
      const tId =
        typeof link.target === "object"
          ? (link.target as GraphNode).id
          : link.target;
      const active =
        highlightIds.has(sId) ||
        highlightIds.has(tId) ||
        sId === selectedId ||
        tId === selectedId;
      if (active) return "rgba(255,255,255,0.5)";
      if (selectedId || highlightIds.size > 0) return "rgba(255,255,255,0.04)";
      return "rgba(255,255,255,0.10)";
    },
    [selectedId, highlightIds],
  );

  const linkWidth = useCallback(
    (link: GraphEdge) => {
      const sId =
        typeof link.source === "object"
          ? (link.source as GraphNode).id
          : link.source;
      const tId =
        typeof link.target === "object"
          ? (link.target as GraphNode).id
          : link.target;
      const active =
        highlightIds.has(sId) ||
        highlightIds.has(tId) ||
        sId === selectedId ||
        tId === selectedId;
      return active ? 1.2 : 0.4;
    },
    [selectedId, highlightIds],
  );

  // Invisible hit-test area — larger than the visual dot for easy clicking
  const paintPointerArea = useCallback(
    (node: GraphNode, color: string, ctx: CanvasRenderingContext2D) => {
      const hitR = Math.max(RADIUS[node.type] ?? 3, 6) + 4;
      ctx.beginPath();
      ctx.arc(node.x ?? 0, node.y ?? 0, hitR, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    },
    [],
  );

  return (
    <div ref={containerRef} className="h-full w-full bg-[#09090b]">
      <ForceGraph2D
        ref={graphRef}
        width={dimensions.width}
        height={dimensions.height}
        graphData={filtered}
        nodeCanvasObject={drawNode as never}
        nodeCanvasObjectMode={() => "replace"}
        nodePointerAreaPaint={paintPointerArea as never}
        nodeRelSize={1}
        linkColor={linkColor as never}
        linkWidth={linkWidth as never}
        onNodeClick={(node) => onNodeClick(node as unknown as GraphNode)}
        nodeLabel={() => ""}
        onEngineStop={handleEngineStop}
        cooldownTicks={250}
        d3AlphaDecay={0.012}
        d3VelocityDecay={0.28}
        warmupTicks={80}
        backgroundColor="#09090b"
      />
    </div>
  );
}
