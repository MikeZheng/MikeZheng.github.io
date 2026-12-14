import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// 仓库根目录（本文件位于 utils/ 下）
const ROOT_DIR = fileURLToPath(new URL("..", import.meta.url));

// 这些目录/文件不参与侧边栏生成
const IGNORED_NAMES = new Set([
  ".git",
  ".github",
  ".idea",
  ".vitepress",
  "assets",
  "node_modules",
  "public",
  "README.md",
]);

const titleCache = new Map();

function splitFrontmatter(source) {
  const normalized = source.replace(/^\uFEFF/, "");
  const match = normalized.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!match) return { frontmatter: "", body: normalized };
  return {
    frontmatter: match[1],
    body: normalized.slice(match[0].length),
  };
}

function frontmatterTitle(frontmatter) {
  const match = frontmatter.match(/^title:\s*(.+?)\s*$/m);
  if (!match) return "";
  return match[1].replace(/^["']|["']$/g, "").trim();
}

function findFirstHeading(body) {
  let fenceChar = "";
  for (const line of body.split(/\r?\n/)) {
    const fence = line.match(/^\s{0,3}(`{3,}|~{3,})/);
    if (fence) {
      if (!fenceChar) fenceChar = fence[1][0];
      else if (fenceChar === fence[1][0]) fenceChar = "";
      continue;
    }
    if (fenceChar) continue;
    const heading = line.match(/^\s{0,3}#{1,6}\s+(.+?)(?:\s+#+)?\s*$/);
    if (heading) return heading[1] ?? "";
  }
  return "";
}

function cleanText(text) {
  return text
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[`*_~]/g, "")
    .trim();
}

// 标题优先级：frontmatter.title > 正文第一个标题（一级到六级）> 文件名/目录名
function readTitle(filePath, fallback) {
  if (titleCache.has(filePath)) return titleCache.get(filePath);
  const source = fs.readFileSync(filePath, "utf8");
  const { frontmatter, body } = splitFrontmatter(source);
  const title =
    cleanText(frontmatterTitle(frontmatter) || findFirstHeading(body)) ||
    fallback;
  titleCache.set(filePath, title);
  return title;
}

function joinRoute(base, segment) {
  return `${base}/${segment}`.replace(/\/+/g, "/");
}

function sortByText(items) {
  return items.sort((a, b) =>
    a.text.localeCompare(b.text, "zh-Hans-CN", {
      numeric: true,
      sensitivity: "base",
    })
  );
}

function buildDirectory(absDir, routePath) {
  const entries = fs.readdirSync(absDir, { withFileTypes: true });
  const files = [];
  const dirs = [];
  let index = null;

  for (const entry of entries) {
    if (IGNORED_NAMES.has(entry.name) || entry.name.startsWith(".")) continue;

    if (entry.isDirectory()) {
      dirs.push(entry);
      continue;
    }
    if (!entry.isFile() || !entry.name.endsWith(".md")) continue;

    if (entry.name === "index.md") {
      index = {
        text: readTitle(path.join(absDir, entry.name), path.basename(absDir)),
        link: routePath ? `${routePath}/` : "/",
      };
      continue;
    }

    const name = entry.name.slice(0, -".md".length);
    files.push({
      text: readTitle(path.join(absDir, entry.name), name),
      link: joinRoute(routePath, name),
    });
  }

  const fileItems = sortByText(files);
  const dirItems = sortByText(
    dirs
      .map((entry) => {
        const child = buildDirectory(
          path.join(absDir, entry.name),
          joinRoute(routePath, entry.name)
        );
        // 有 index.md 且没有子页面：直接作为叶子节点
        if (child.index && child.items.length === 0) {
          return child.index;
        }
        // 有 index.md：分组本身可点击，指向目录首页
        if (child.index) {
          return {
            text: child.index.text,
            link: child.index.link,
            items: child.items,
          };
        }
        // 没有 index.md：分组不可点击，标题使用目录名
        if (child.items.length === 0) return null;
        return {
          text: entry.name,
          items: child.items,
        };
      })
      .filter(Boolean)
  );

  return {
    index,
    // 同一层级：文件在前，目录在后
    items: [...fileItems, ...dirItems],
  };
}

/**
 * 根据目录自动生成 VitePress 侧边栏。
 * @param {string} pathname 文档目录，相对仓库根目录，例如 "/network/dns"
 */
export function set_sidebar(pathname) {
  const relativePath = pathname.replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
  const routePath = relativePath ? `/${relativePath}` : "";
  const absDir = path.join(ROOT_DIR, relativePath);

  if (!fs.existsSync(absDir) || !fs.statSync(absDir).isDirectory()) {
    throw new Error(`侧边栏目录不存在: ${absDir}`);
  }

  const { index, items } = buildDirectory(absDir, routePath);
  return index ? [index, ...items] : items;
}
