import meta from "../../data/meta.json";
import index from "../../data/sections.json";

/**
 * 站点数据：构建期由 Vite 静态解析，不依赖 cwd、不读文件系统。
 * 形状与 scripts/lib/io.mjs 的 loadProject 一致（README 生成仍走那边）。
 */
const sectionModules = import.meta.glob("../../data/sections/*.json", { eager: true });

export function loadSite() {
  const sections = new Map();
  const files = new Map();
  for (const [path, module] of Object.entries(sectionModules)) {
    const id = path
      .split("/")
      .pop()
      .replace(/\.json$/, "");
    sections.set(id, module.default ?? module);
    files.set(id, path);
  }
  return { meta, index, sections, files };
}
