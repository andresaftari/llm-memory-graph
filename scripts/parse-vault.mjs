#!/usr/bin/env node
/**
 * Parses the Obsidian vault and generates public/graph-data.json
 * Run with: node scripts/parse-vault.mjs
 */
import fs from "node:fs";
import path from "node:path";

const VAULT = "/Volumes/PS50U/Backup Dev/ObsidianVault/llm-memory-experiment";
const OUT   = path.join(process.cwd(), "public/graph-data.json");

// ── Node type classification ──────────────────────────────────────────────────
function classifyNode(filePath, content) {
  const rel = filePath.replace(VAULT + "/", "");
  if (rel === "00 - Home.md")              return "hub";
  if (rel === "Conversation Index.md")     return "hub";
  if (rel === "Claude Memory Profile.md")  return "memory";
  if (rel.startsWith("Topics/"))           return "topic";
  if (rel.startsWith("Conversations/"))    return "conversation";
  return "knowledge";
}

const TOPIC_COLORS = {
  "photography-and-videography": "#a78bfa",
  "software-development":        "#34d399",
  "ai-and-machine-learning":     "#60a5fa",
  "finance-and-business":        "#fbbf24",
  "automotive-and-f1":           "#f87171",
  "health-and-body":             "#fb923c",
  "projects":                    "#e879f9",
  "personal-and-life":           "#f472b6",
  "science-and-curiosity":       "#38bdf8",
  "creative-and-writing":        "#a3e635",
  "general":                     "#94a3b8",
};

function getNodeColor(type, tags) {
  if (type === "hub")          return "#7c3aed";
  if (type === "memory")       return "#ec4899";
  if (type === "knowledge")    return "#8b5cf6";
  if (type === "topic") {
    for (const tag of tags) {
      if (TOPIC_COLORS[tag]) return TOPIC_COLORS[tag];
    }
    return "#94a3b8";
  }
  // conversation — colour by first topic tag
  for (const tag of tags) {
    if (TOPIC_COLORS[tag]) return TOPIC_COLORS[tag];
  }
  return "#64748b";
}

// ── Parse frontmatter ─────────────────────────────────────────────────────────
function parseFrontmatter(content) {
  const match = content.match(/^---\n([\s\S]*?)\n---/);
  if (!match) return { tags: [], date: null, messages: null };
  const raw = match[1];
  const tags = [];
  const tagBlock = raw.match(/^tags:\n((?:  - .+\n?)+)/m);
  if (tagBlock) {
    for (const line of tagBlock[1].split("\n")) {
      const t = line.replace(/^\s*-\s*/, "").trim();
      if (t) tags.push(t);
    }
  } else {
    const inline = raw.match(/^tags:\s*\[(.+)\]/m);
    if (inline) tags.push(...inline[1].split(",").map(s => s.trim().replace(/^["']|["']$/g, "")));
  }
  const dateMatch  = raw.match(/^date:\s*(.+)$/m);
  const msgsMatch  = raw.match(/^messages:\s*(\d+)$/m);
  return {
    tags,
    date:     dateMatch  ? dateMatch[1].trim()  : null,
    messages: msgsMatch  ? parseInt(msgsMatch[1]) : null,
  };
}

// ── Extract wiki-links ────────────────────────────────────────────────────────
function extractLinks(content) {
  const links = new Set();
  // [[Target]] or [[Target|Label]] or [[Folder/Target|Label]]
  for (const [, target] of content.matchAll(/\[\[([^\]|]+)(?:\|[^\]]*)?\]\]/g)) {
    // Strip folder prefix to get just the filename
    const name = target.split("/").pop().trim();
    links.add(name);
  }
  return [...links];
}

// ── Walk vault ────────────────────────────────────────────────────────────────
function walkDir(dir, files = []) {
  for (const entry of fs.readdirSync(dir)) {
    if (entry.startsWith(".") || entry.startsWith("._")) continue;
    const full = path.join(dir, entry);
    const stat = fs.statSync(full);
    if (stat.isDirectory()) walkDir(full, files);
    else if (entry.endsWith(".md")) files.push(full);
  }
  return files;
}

console.log("Scanning vault…");
const allFiles = walkDir(VAULT);
console.log(`  ${allFiles.length} markdown files`);

// Build node map  name → node data
const nodeMap = new Map();

for (const filePath of allFiles) {
  const content = fs.readFileSync(filePath, "utf8");
  const name    = path.basename(filePath, ".md");
  const type    = classifyNode(filePath, content);
  const { tags, date, messages } = parseFrontmatter(content);
  const links   = extractLinks(content);

  // excerpt: first non-frontmatter non-heading paragraph
  const body = content.replace(/^---[\s\S]*?---\n/, "").trim();
  const excerptMatch = body.match(/^(?!#)(.+)/m);
  const excerpt = excerptMatch ? excerptMatch[1].slice(0, 200) : "";

  nodeMap.set(name, {
    id:       name,
    label:    name,
    type,
    tags,
    date,
    messages,
    excerpt,
    color:    getNodeColor(type, tags),
    links,    // raw link names — resolved to ids below
    val:      type === "hub" ? 8 : type === "topic" ? 4 : type === "knowledge" ? 2 : 1,
  });
}

// ── Build edges (only between known nodes) ────────────────────────────────────
const nodes = [...nodeMap.values()].map(n => {
  const { links, ...rest } = n;
  return rest;
});

const edges = [];
const seenEdges = new Set();

for (const node of nodeMap.values()) {
  for (const targetName of node.links) {
    if (!nodeMap.has(targetName)) continue;
    // de-duplicate bidirectional
    const key = [node.id, targetName].sort().join("|||");
    if (seenEdges.has(key)) continue;
    seenEdges.add(key);
    edges.push({ source: node.id, target: targetName });
  }
}

// ── Compute connection counts (boost val by degree) ───────────────────────────
const degree = new Map();
for (const e of edges) {
  degree.set(e.source, (degree.get(e.source) || 0) + 1);
  degree.set(e.target, (degree.get(e.target) || 0) + 1);
}
// val is now used only for d3 force physics repulsion, not visual size
for (const node of nodes) {
  if      (node.type === "hub")          node.val = 6;
  else if (node.type === "topic")        node.val = 3;
  else if (node.type === "memory")       node.val = 4;
  else if (node.type === "knowledge")    node.val = 1.5;
  else                                   node.val = 0.8; // conversation
}

const output = { nodes, edges, meta: { generatedAt: new Date().toISOString(), topicColors: TOPIC_COLORS } };
fs.writeFileSync(OUT, JSON.stringify(output, null, 2));

console.log(`\n✓ graph-data.json written`);
console.log(`  ${nodes.length} nodes`);
console.log(`  ${edges.length} edges`);
console.log(`  → ${OUT}`);
