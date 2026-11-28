import { createHash } from "node:crypto";
import { readFile, readdir, stat } from "node:fs/promises";
import { join, relative, sep } from "node:path";
import {
  findRootRelativeAssets,
  findStylesheetLinks
} from "../../src/integrations/lib/html-assets.js";

/** 条目行改为组件类后（2026-11-28）约 200 KB；上限留 10% 余量挡住回退。 */
const INDEX_SIZE_BUDGET = 220 * 1024;
const NOT_FOUND_SIZE_BUDGET = 20 * 1024;

/**
 * 校验 dist 的产物契约。纯函数式：只读不写，返回错误列表。
 * @param {string} outDir
 * @returns {Promise<{ errors: string[], notes: string[] }>}
 */
export async function checkDist(outDir) {
  /** @type {string[]} */
  const errors = [];
  /** @type {string[]} */
  const notes = [];

  const files = await collectHtml(outDir);
  if (files.length === 0) {
    return { errors: [`${outDir} 下没有 HTML 文件`], notes };
  }

  for (const file of files) {
    const html = await readFile(file, "utf8");
    const rel = relative(outDir, file).split(sep).join("/");

    for (const ref of findRootRelativeAssets(html)) {
      errors.push(`${rel}: 根相对资源 ${ref}（子路径部署会 404）`);
    }

    for (const ref of collectLocalAssetRefs(html, rel)) {
      const target = join(outDir, ref.pathname.replace(/^\//, ""));
      if (!(await exists(target))) {
        errors.push(`${rel}: 引用的文件不存在 ${ref.raw}`);
      }
    }

    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]);
    const idSet = new Set(ids);
    for (const match of html.matchAll(/href="#([^"]+)"/g)) {
      if (!idSet.has(match[1])) {
        errors.push(`${rel}: 锚点 #${match[1]} 没有对应的 id`);
      }
    }
    const duplicates = ids.filter((id, index) => ids.indexOf(id) !== index);
    for (const id of new Set(duplicates)) {
      errors.push(`${rel}: 重复 id "${id}"`);
    }

    errors.push(...checkCspHashes(html, rel));

    if (rel === "index.html") {
      const size = Buffer.byteLength(html);
      notes.push(`index.html ${(size / 1024).toFixed(1)} KB / 预算 ${INDEX_SIZE_BUDGET / 1024} KB`);
      if (size > INDEX_SIZE_BUDGET) {
        errors.push(`${rel}: ${size} 字节超出体积预算 ${INDEX_SIZE_BUDGET}`);
      }
    }
  }

  errors.push(...(await checkNotFound(outDir, notes)));
  return { errors, notes };
}

/**
 * 404 是单文件零请求页：恰好 1 个 <style>、0 个外链样式、无外部 url()、带 noindex。
 * @param {string} outDir
 * @param {string[]} notes
 * @returns {Promise<string[]>}
 */
async function checkNotFound(outDir, notes) {
  /** @type {string[]} */
  const errors = [];
  const file = join(outDir, "404.html");
  let html;
  try {
    html = await readFile(file, "utf8");
  } catch {
    return ["404.html 不存在"];
  }

  const styleCount = [...html.matchAll(/<style\b/g)].length;
  if (styleCount !== 1) errors.push(`404.html: 期望恰好 1 个内联 <style>，实际 ${styleCount}`);
  if (findStylesheetLinks(html).length > 0) errors.push("404.html: 仍有外链样式表");

  const style = html.match(/<style>([\s\S]*?)<\/style>/);
  if (style && /url\(\s*['"]?\.?\/\.\//.test(style[1])) {
    errors.push("404.html: 内联样式里仍有根相对 url()");
  }
  if (!/noindex/i.test(html)) errors.push("404.html: 缺少 noindex");

  const size = Buffer.byteLength(html);
  notes.push(`404.html ${(size / 1024).toFixed(1)} KB / 预算 ${NOT_FOUND_SIZE_BUDGET / 1024} KB`);
  if (size > NOT_FOUND_SIZE_BUDGET) {
    errors.push(`404.html: ${size} 字节超出体积预算 ${NOT_FOUND_SIZE_BUDGET}`);
  }
  return errors;
}

/**
 * 只检查“指向文件”的本地引用；页面链接（如 `./`）不在契约内。
 * @param {string} html
 * @param {string} pageRel 相对 dist 的页面路径
 * @returns {Array<{ raw: string, pathname: string }>}
 */
function collectLocalAssetRefs(html, pageRel) {
  const pageDir = pageRel.includes("/") ? pageRel.slice(0, pageRel.lastIndexOf("/") + 1) : "";
  const base = new URL(`https://dist.invalid/${pageDir}`);
  const refs = [];
  for (const match of html.matchAll(/(?:href|src)="([^"]*)"/g)) {
    const raw = match[1];
    if (raw === "" || raw.startsWith("#") || raw.startsWith("?")) continue;
    if (/^[a-z][a-z0-9+.-]*:/i.test(raw) || raw.startsWith("//")) continue;
    let url;
    try {
      url = new URL(raw, base);
    } catch {
      continue;
    }
    if (!/\.[a-z0-9]{1,6}$/i.test(url.pathname)) continue;
    refs.push({ raw, pathname: safeDecode(url.pathname) });
  }
  return refs;
}

/** @param {string} value */
function safeDecode(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** @param {string} target */
async function exists(target) {
  try {
    await stat(target);
    return true;
  } catch {
    return false;
  }
}

/** @param {string} dir */
async function collectHtml(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await collectHtml(full)));
    else if (entry.name.endsWith(".html")) files.push(full);
  }
  return files;
}

/**
 * CSP 里的内联脚本/样式哈希必须与页面内容逐字节一致，否则浏览器会静默拦掉它们
 * （主题引导不执行 = 首屏闪白 + 主题不跟随）。
 * @param {string} html
 * @param {string} rel
 * @returns {string[]}
 */
function checkCspHashes(html, rel) {
  const tag = html.match(/<meta[^>]*http-equiv="Content-Security-Policy"[^>]*>/)?.[0];
  if (!tag) return [];
  const content = tag.match(/content="([^"]*)"/)?.[1] ?? "";
  const errors = [];

  /** @param {string} text */
  const hashOf = (text) => `'sha256-${createHash("sha256").update(text, "utf8").digest("base64")}'`;

  const scripts = [...html.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)]
    .map((match) => match[1])
    .filter((text) => text.trim() !== "");
  const styles = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)].map((match) => match[1]);

  for (const [kind, texts] of [
    ["脚本", scripts],
    ["样式", styles]
  ]) {
    for (const text of texts) {
      if (!content.includes(hashOf(text))) {
        errors.push(`${rel}: CSP 缺少内联${kind}的 sha256（会被浏览器拦掉）`);
      }
    }
  }
  return errors;
}
