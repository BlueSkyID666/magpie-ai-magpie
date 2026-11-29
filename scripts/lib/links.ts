/**
 * 外链检查的纯函数部分：从项目数据收集 URL、对 HTTP 状态分类。
 *
 * 入参按「未校验数据」建模：这里会跳过非法工具而不是抛错，
 * 校验交给 schema.ts，两件事不要混在一起。
 */

import { isRecord } from "./guards.ts";

/** 状态码分类结果。 */
export type LinkKind = "ok" | "blocked" | "broken" | "error";

/** 只要有序的分类列表与按 id 索引的分类内容，便于测试构造最小输入。 */
export interface LooseSections {
  index?: { sections?: unknown };
  sections: Map<string, unknown>;
}

/** 按 sections.json 顺序收集去重后的 URL。 */
export function collectUrls({ index, sections }: LooseSections): string[] {
  const order = Array.isArray(index?.sections) ? index.sections : [];
  const seen = new Set<string>();
  const urls: string[] = [];

  for (const id of order) {
    if (typeof id !== "string") continue;
    const section = sections.get(id);
    if (!isRecord(section) || !Array.isArray(section.items)) continue;

    for (const item of section.items) {
      const url = isRecord(item) ? item.url : undefined;
      if (typeof url !== "string" || seen.has(url)) continue;
      seen.add(url);
      urls.push(url);
    }
  }

  return urls;
}

/**
 * 判断 URL 是否命中已知受限域名（含子域名）。
 * 两侧的 www 前缀都归一：配置里写 www.canva.com 也能命中裸域 canva.com 的
 * URL，反之亦然——否则链接换写法后「已知受限」分类会静默失效。
 */
export function isKnownRestricted(url: string, hosts: Iterable<string>): boolean {
  let hostname: string;
  try {
    hostname = new URL(url).hostname.toLowerCase();
  } catch {
    return false;
  }

  const bareHost = hostname.replace(/^www\./, "");
  for (const host of hosts) {
    const bare = host.toLowerCase().replace(/^www\./, "");
    if (bareHost === bare || bareHost.endsWith(`.${bare}`)) return true;
  }
  return false;
}

/**
 * 状态码分类：
 * - ok：2xx/3xx，可访问
 * - blocked：反爬或限流，站点存在但拒绝脚本
 * - broken：404/410，链接失效
 * - error：网络错误、超时或 5xx 等
 *
 * 注意：3xx 归入 ok 是针对 fetch(redirect: "follow") 的调用方——重定向已在
 * 底层跟随，最终响应通常不会是 3xx；分类函数本身按「3xx = 可访问」处理，
 * 供未来改用 manual 重定向时复用，勿在此改动语义。
 */
export function classifyStatus(status: number): LinkKind {
  if (status >= 200 && status < 400) return "ok";
  if (status === 401 || status === 403 || status === 405 || status === 429) return "blocked";
  if (status === 404 || status === 410) return "broken";
  return "error";
}
