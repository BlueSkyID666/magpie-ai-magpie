import meta from "../../data/meta.json";
import index from "../../data/sections.json";
import type { Project, Section } from "../../scripts/lib/types.ts";

/**
 * 站点数据：构建期由 Vite 静态解析，不依赖 cwd、不读文件系统。
 * 形状与 scripts/lib/io.ts 的 loadProject 一致（README 生成仍走那边）。
 */
const sectionModules = import.meta.glob<{ default: Section }>("../../data/sections/*.json", {
  eager: true
});

export function loadSite(): Project {
  const sections = new Map<string, Section>();
  const files = new Map<string, string>();
  for (const [path, module] of Object.entries(sectionModules)) {
    const id = path
      .split("/")
      .pop()!
      .replace(/\.json$/, "");
    sections.set(id, module.default);
    files.set(id, path);
  }
  return { meta, index, sections, files };
}
