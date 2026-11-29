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
    /* 文件名即分类 id：内容里的 id 字段（若存在）必须与 glob 推导的一致，
       错位会让锚点与链接指向错误分类，越早失败越好。 */
    if (module.default.id !== undefined && module.default.id !== id) {
      throw new Error(`${path}: 内容里的 id "${module.default.id}" 与文件名推导的 "${id}" 不一致`);
    }
    sections.set(id, module.default);
    files.set(id, path);
  }
  /* index 与实际分类的对应关系在这里提早暴露：
     引用不存在的 id 会让 orderedSections 静默丢分类，多余文件则说明清单没同步。 */
  const missing = index.sections.filter((id) => !sections.has(id));
  if (missing.length > 0) {
    throw new Error(`data/sections.json 引用了不存在的分类：${missing.join("、")}`);
  }
  const orphan = [...sections.keys()].filter((id) => !index.sections.includes(id));
  if (orphan.length > 0) {
    throw new Error(`分类文件未被 data/sections.json 引用：${orphan.join("、")}`);
  }
  return { meta, index, sections, files };
}
