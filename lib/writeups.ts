import fs from "node:fs";
import path from "node:path";
import type { Root } from "hast";
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkRehype from "remark-rehype";
import rehypeStringify from "rehype-stringify";
import rehypeShiki from "@shikijs/rehype";
import { visit } from "unist-util-visit";

/**
 * A writeup = one folder under public/writeups/<slug>/ containing:
 *   - exactly one Markdown file   (the writeup; required)
 *   - optionally one .asm file    (objdump listing -> disassembly graph, for pwn)
 *   - any images referenced by the Markdown (served at /writeups/<slug>/<file>)
 *
 * The Markdown starts with YAML-style frontmatter:
 *   ---
 *   title: kyc
 *   tag: Pwn · BlahajCTF
 *   summary: short card preview text
 *   order: 1            # optional; lower = earlier. Falls back to title sort.
 *   ---
 *
 * Drop a new folder in and it shows up automatically — no code changes.
 */
export type Writeup = {
  name: string; // folder slug, e.g. "kyc" (also the #disasm:<name> target)
  title: string;
  tag: string;
  summary: string; // card preview
  html: string; // body rendered to HTML (frontmatter stripped, code highlighted)
  asm?: string; // objdump listing, when present
  order?: number;
};

const WRITEUPS_DIR = path.join(process.cwd(), "public", "writeups");

function parseFrontmatter(raw: string): { data: Record<string, string>; body: string } {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(raw);
  if (!m) return { data: {}, body: raw };
  const data: Record<string, string> = {};
  for (const line of m[1].split(/\r?\n/)) {
    const i = line.indexOf(":");
    if (i === -1) continue;
    const key = line.slice(0, i).trim();
    const val = line
      .slice(i + 1)
      .trim()
      .replace(/^["']|["']$/g, "");
    if (key) data[key] = val;
  }
  return { data, body: raw.slice(m[0].length) };
}

/**
 * Rewrite image sources that are stored alongside the writeup:
 *   "diagram.png" / "./diagram.png"  ->  "/writeups/<slug>/diagram.png"
 * Absolute URLs and root-relative paths are left untouched.
 */
function rehypeRewriteImages(options: { slug: string }) {
  return (tree: Root) => {
    visit(tree, "element", (node) => {
      if (node.tagName !== "img") return;
      const src = node.properties?.src;
      if (typeof src !== "string" || !src) return;
      if (/^(https?:)?\/\//.test(src) || src.startsWith("/")) return;
      node.properties!.src = `/writeups/${options.slug}/${src.replace(/^\.\//, "")}`;
    });
  };
}

/**
 * Markdown -> HTML at build time, with Shiki syntax highlighting for fenced
 * code blocks. Shiki's inline background is stripped so the site's own
 * `.prose pre` framing governs the block; only the token colours come from the
 * theme. Unknown/custom fence labels (e.g. ```kyc) fall back to plain text.
 */
async function renderMarkdown(body: string, slug: string): Promise<string> {
  const file = await unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkRehype)
    .use(rehypeRewriteImages, { slug })
    .use(rehypeShiki, {
      theme: "github-dark",
      fallbackLanguage: "text",
      transformers: [
        {
          pre(node) {
            if (node.properties) delete node.properties.style;
          },
        },
      ],
    })
    .use(rehypeStringify)
    .process(body);
  return String(file);
}

export async function getWriteups(): Promise<Writeup[]> {
  if (!fs.existsSync(WRITEUPS_DIR)) return [];
  const writeups: Writeup[] = [];

  for (const slug of fs
    .readdirSync(WRITEUPS_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)) {
    const dir = path.join(WRITEUPS_DIR, slug);
    const files = fs.readdirSync(dir);
    // Prefer <slug>.md; otherwise fall back to the first Markdown file found.
    const mdFiles = files.filter((f) => f.toLowerCase().endsWith(".md"));
    const mdFile = mdFiles.find((f) => f.toLowerCase() === `${slug.toLowerCase()}.md`) ?? mdFiles[0];
    if (!mdFile) continue; // a folder without Markdown isn't a writeup

    const { data, body } = parseFrontmatter(fs.readFileSync(path.join(dir, mdFile), "utf8"));
    const asmFile = files.find((f) => f.toLowerCase().endsWith(".asm"));

    writeups.push({
      name: slug,
      title: data.title ?? slug,
      tag: data.tag ?? "",
      summary: data.summary ?? "",
      html: await renderMarkdown(body, slug),
      asm: asmFile ? fs.readFileSync(path.join(dir, asmFile), "utf8") : undefined,
      order: data.order !== undefined ? Number(data.order) : undefined,
    });
  }

  // Explicit `order` first (ascending), then the rest alphabetically by title.
  return writeups.sort((a, b) => {
    if (a.order !== undefined && b.order !== undefined) return a.order - b.order;
    if (a.order !== undefined) return -1;
    if (b.order !== undefined) return 1;
    return a.title.localeCompare(b.title);
  });
}
