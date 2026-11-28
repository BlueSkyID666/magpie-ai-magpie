import meta from "../../data/meta.json";
import { siteUrl } from "../../scripts/lib/site.mjs";

export function GET() {
  const base = siteUrl(meta);
  const body = `User-agent: *\nAllow: /\nSitemap: ${new URL("sitemap.xml", base).href}\n`;
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
