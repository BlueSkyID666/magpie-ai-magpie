import type { APIRoute } from "astro";
import meta from "../../data/meta.json";
import { siteUrl } from "../../scripts/lib/site.ts";

export const GET: APIRoute = () => {
  const base = siteUrl(meta);
  /* Sitemap 文件名与 src/pages/sitemap.xml.ts 强耦合：路由由那边文件名决定，
     单独改名（如拆分多个 sitemap）时这里必须同步，否则 robots 指向 404。 */
  const body = `User-agent: *\nAllow: /\nSitemap: ${new URL("sitemap.xml", base).href}\n`;
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
};
