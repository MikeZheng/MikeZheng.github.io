import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT_DIR = fileURLToPath(new URL("..", import.meta.url));
const DIST_DIR = path.join(ROOT_DIR, ".vitepress", "dist");

if (!fs.existsSync(DIST_DIR)) {
  console.error("未找到 .vitepress/dist，请先运行 npm run docs:build");
  process.exit(1);
}

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) return walk(fullPath);
    return entry.name.endsWith(".html") ? [fullPath] : [];
  });
}

function isFile(filePath) {
  try {
    return fs.statSync(filePath).isFile();
  } catch {
    return false;
  }
}

function resolveTarget(rawLink, sourceFile) {
  const [beforeHash] = rawLink.split("#");
  const [pathname] = beforeHash.split("?");
  if (!pathname) return null;

  let decoded = pathname;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    // 保留原始值，交给后续文件存在性检查
  }

  let target;
  if (decoded.startsWith("/")) {
    target = decoded.replace(/^\/+/, "");
  } else {
    const sourceDir = path
      .dirname(path.relative(DIST_DIR, sourceFile))
      .replace(/\\/g, "/");
    target = path.posix.normalize(
      path.posix.join(sourceDir === "." ? "" : sourceDir, decoded)
    );
  }

  target = target.replace(/\\/g, "/").replace(/^\.\//, "");
  if (target.startsWith("../") || target === "..") {
    return { target, exists: false };
  }

  const candidates =
    target === "" || target.endsWith("/")
      ? [`${target}index.html`]
      : [target, `${target}.html`, `${target}/index.html`];

  return {
    target: target || "index.html",
    exists: candidates.some((candidate) =>
      isFile(path.join(DIST_DIR, candidate))
    ),
  };
}

const htmlFiles = walk(DIST_DIR).sort();
const brokenLinks = new Map();
let internalLinkCount = 0;

for (const htmlFile of htmlFiles) {
  const html = fs
    .readFileSync(htmlFile, "utf8")
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "");

  const attributePattern = /\b(?:href|src)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;
  let match;
  while ((match = attributePattern.exec(html)) !== null) {
    const rawLink = (match[1] ?? match[2] ?? "").trim();
    if (!rawLink || rawLink.startsWith("#")) continue;
    // 忽略外部链接、协议链接（http:、mailto:、data: 等）以及协议相对链接
    if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(rawLink)) continue;

    internalLinkCount += 1;
    const result = resolveTarget(rawLink, htmlFile);
    if (!result || result.exists) continue;

    const source = path.relative(DIST_DIR, htmlFile).replace(/\\/g, "/");
    const key = `/${result.target}`;
    if (!brokenLinks.has(key)) {
      brokenLinks.set(key, { rawLink, sources: new Set() });
    }
    brokenLinks.get(key).sources.add(source);
  }
}

console.log(
  `已检查 ${htmlFiles.length} 个 HTML 文件中的 ${internalLinkCount} 个站内链接。`
);

if (brokenLinks.size === 0) {
  console.log("未发现站内死链。");
  process.exit(0);
}

console.error(`发现 ${brokenLinks.size} 个站内死链：`);
for (const [target, { rawLink, sources }] of brokenLinks) {
  const files = [...sources].sort();
  const sample = files.slice(0, 3).join(", ");
  const suffix =
    files.length > 3 ? ` 等 ${files.length} 个页面` : `（${files.length} 个页面）`;
  const raw = rawLink === target ? "" : `，原始链接: ${rawLink}`;
  console.error(`- ${target}${raw}；来源: ${sample}${suffix}`);
}
process.exit(1);
