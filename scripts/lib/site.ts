/**
 * 站点地址与列表展示用的字符串工具。纯函数，浏览器端与服务端共用。
 */

/** HTML 转义：文本节点与属性值共用。 */
export function escapeHtml(value: unknown): string {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/**
 * 站点地址：优先 meta.site，否则按 GitHub Pages 项目站点推导。
 * site 一律规范化成“带尾斜杠、无 query/hash”：否则子路径站点上
 * `new URL("og.png", site)` 会解析到域名根，canonical/sitemap 也会与实际地址不一致。
 */
export function siteUrl(meta: { site?: string; repo: string }): string {
  const raw = meta.site?.trim();
  if (raw) {
    const url = new URL(raw);
    if (!url.pathname.endsWith("/")) url.pathname = `${url.pathname}/`;
    url.search = "";
    url.hash = "";
    return url.href;
  }
  const [owner, name] = String(meta.repo).split("/");
  return `https://${owner}.github.io/${name}/`;
}

/** 取链接的主机名，去掉 www 前缀。 */
export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

/** 两级公共后缀：这些域名要保留三段。 */
const MULTI_SUFFIX = new Set([
  "co.uk",
  "org.uk",
  "ac.uk",
  "com.cn",
  "net.cn",
  "org.cn",
  "com.br",
  "co.jp",
  "co.kr",
  "com.au"
]);

/** 可注册域名（去掉子域），用于列表里的站点列。 */
export function siteOf(url: string): string {
  const host = hostOf(url);
  if (!host || !host.includes(".")) return host;
  const parts = host.split(".");
  if (MULTI_SUFFIX.has(parts.slice(-2).join("."))) return parts.slice(-3).join(".");
  return parts.slice(-2).join(".");
}

/** 稳定的 32 位字符串哈希（FNV-1a），用于确定性地派生颜色。 */
function hashOf(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** 色相档位数量，与 mechanics.css 里的 .mg-h* 工具类一一对应。 */
const HUE_STEPS = 8;

/**
 * 名称到色相档位（0..7）的确定性映射。
 * 用工具类而不是内联样式，是为了在 style-src 'self' 的 CSP 下仍然生效。
 */
export function hueOf(name: string): number {
  return hashOf(name) % HUE_STEPS;
}

/** 单字块的首字：优先拉丁字母，纯中文名才退回首个汉字。 */
export function initialOf(name: string): string {
  const latin = String(name).match(/[A-Za-z]/);
  if (latin) return latin[0].toUpperCase();
  return [...String(name).trim()][0] ?? "·";
}

/** 多租户域名：站点列显示 owner/repo 比重复的域名更有信息量。 */
const MULTI_TENANT = new Set(["github.com", "gitee.com", "gitlab.com", "huggingface.co", "hf.co"]);
const TENANT_PREFIX = new Set(["spaces", "datasets", "models", "collections"]);

/**
 * 列表「站点」列：多租户域名取路径前两段（去掉 spaces/datasets 这类前缀），
 * 其余仍显示可注册域名。只有一段路径的产品页（如 huggingface.co/learn）
 * 退回域名本身，避免只显示一个「learn」这样无信息量的词。
 */
/** 多租户域名的完整 owner/repo（或域名）标签，不做长度收敛，用于 title。 */
export function fullSiteLabel(url: string): string {
  const host = hostOf(url);
  const site = siteOf(url);
  if (!MULTI_TENANT.has(host)) return site;
  try {
    const parts = new URL(url).pathname
      .split("/")
      .filter(Boolean)
      .filter((part) => !TENANT_PREFIX.has(part));
    if (parts.length >= 2) return `${parts[0]}/${parts[1]!.replace(/\.git$/, "")}`;
    return site;
  } catch {
    return site;
  }
}

/**
 * 列表「站点」列：多租户域名统一成 owner/repo；181px 放得下 25 字符，
 * 超长时压缩 owner（保留前几个字符 + 省略号），repo 名始终完整。
 */
export function labelOf(url: string): string {
  const full = fullSiteLabel(url);
  const slash = full.indexOf("/");
  if (slash === -1 || full.length <= 25) return full;
  const repo = full.slice(slash + 1);
  const keep = Math.max(4, 25 - repo.length - 2);
  return `${full.slice(0, keep)}…/${repo}`;
}
