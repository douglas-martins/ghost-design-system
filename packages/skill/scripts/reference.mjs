// Turns a docs page into a skill reference: keeps text, tables and code examples, and leaves out
// what only renders on the site (frontmatter, HTML blocks such as live demos and gallery links,
// and the ::: container markers). Links between pages point to the reference files.
// Ported from uimed-vue's src/skills.ts.

/** HTML elements without a closing tag. */
const VOID = new Set([
  "area",
  "br",
  "col",
  "embed",
  "hr",
  "img",
  "input",
  "link",
  "meta",
  "source",
]);

/** Parts of a line that move the position inside an HTML block: comments, tag starts, quotes, `>`. */
const HTML_TOKEN = /<!--|-->|<(\/?)([a-zA-Z][\w.-]*)|["'>]/g;

/** Markdown links: `](target)`. */
const LINK = /\]\(([^)\s]+)\)/g;

/**
 * Follows the tags of one line inside an HTML block.
 * @param {string} line
 * @param {{ depth: number, tag?: { name: string, closing: boolean, quote?: string }, comment: boolean }} state
 */
function skipHtml(line, state) {
  let { depth, tag, comment } = state;
  for (const m of line.matchAll(HTML_TOKEN)) {
    const [token, slash, name] = m;
    if (comment) comment = token !== "-->";
    else if (tag) {
      if (tag.quote) {
        if (token === tag.quote) tag = { ...tag, quote: undefined };
      } else if (token === '"' || token === "'") tag = { ...tag, quote: token };
      else if (token === ">") {
        const selfClosing = line[m.index - 1] === "/";
        depth += tag.closing ? -1 : selfClosing || VOID.has(tag.name) ? 0 : 1;
        tag = undefined;
      }
    } else if (token === "<!--") comment = true;
    else if (name) tag = { name: name.toLowerCase(), closing: slash === "/" };
  }
  return { depth, tag, comment };
}

/**
 * Site path of a link target → reference file path, both relative to the references root.
 * `/guide/tokens` → `guide/tokens.md`, `/components/` → `components/index.md`.
 * Returns undefined for external links, anchors only and links to files (`.html`, `.css`…).
 */
export function referencePath(target, fromSitePath) {
  if (/^[a-z]+:/i.test(target) || target.startsWith("#")) return undefined;
  const hash = target.indexOf("#");
  const path = hash === -1 ? target : target.slice(0, hash);
  const anchor = hash === -1 ? "" : target.slice(hash);
  const fromDir = fromSitePath.slice(0, fromSitePath.lastIndexOf("/") + 1);
  const abs = path.startsWith("/") ? path : new URL(path, `http://x/${fromDir}`).pathname;
  const last = abs.slice(abs.lastIndexOf("/") + 1);
  if (last.includes(".") && !last.endsWith(".md")) return undefined;
  const file = abs.endsWith("/") ? `${abs}index.md` : last.endsWith(".md") ? abs : `${abs}.md`;
  return { file: file.replace(/^\//, ""), anchor };
}

/** Relative link from one reference file to another. */
function relative(fromFile, toFile) {
  const from = fromFile.split("/").slice(0, -1);
  const to = toFile.split("/");
  while (from.length && to.length > 1 && from[0] === to[0]) {
    from.shift();
    to.shift();
  }
  const up = from.map(() => "..");
  return (up.length ? up.join("/") + "/" : "./") + to.join("/");
}

/**
 * Converts one docs page into a reference.
 * @param {string} page Markdown source of the page.
 * @param {string} sitePath The page's path on the site, e.g. `guide/tokens.md`.
 */
export function toReference(page, sitePath) {
  const lines = page.split(/\r?\n/);
  const kept = [];
  let i = lines[0] === "---" ? lines.indexOf("---", 1) + 1 : 0;
  let fence = false;
  let html;
  for (; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();
    if (html || (!fence && trimmed.startsWith("<"))) {
      html = skipHtml(line, html ?? { depth: 0, comment: false });
      // A closing tag without its opening one does not swallow the rest of the page.
      if (html.depth <= 0 && !html.tag && !html.comment) html = undefined;
    } else if (trimmed.startsWith("```")) {
      fence = !fence;
      kept.push(line);
    } else if (fence) kept.push(line);
    else if (!trimmed.startsWith(":::"))
      kept.push(
        line.replaceAll(LINK, (all, target) => {
          const ref = referencePath(target, sitePath);
          return ref ? `](${relative(sitePath, ref.file)}${ref.anchor})` : all;
        }),
      );
  }
  // Headings whose content only rendered on the site (e.g. a live preview) are left empty: drop them.
  const level = (l) => /^(#{1,6}) /.exec(l)?.[1].length;
  const filled = kept.filter((l, j) => {
    const own = level(l);
    if (!own) return true;
    const next = kept.slice(j + 1).find((n) => n.trim() !== "");
    return next !== undefined && !(level(next) <= own);
  });
  return `${filled
    .join("\n")
    .replaceAll(/\n{3,}/g, "\n\n")
    .trim()}\n`;
}
