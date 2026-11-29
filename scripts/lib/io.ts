import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import type { Meta, Project, Section, SectionIndex } from "./types.ts";

/**
 * 读取并解析 JSON，出错时给出带路径的提示。
 *
 * 返回 `unknown`：文件内容是外部输入，形状交给 validateData 守卫。
 */
export async function readJson(file: string): Promise<unknown> {
  const text = await readFile(file, "utf8");
  try {
    return JSON.parse(text);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`${file}: JSON 解析失败（${reason}）`);
  }
}

/**
 * 加载 data/ 下的全部数据。只负责读取，不做校验。
 *
 * 这里的断言是刻意的：形状由 validateData 担当守卫，两个入口（build / 站点渲染）
 * 都会在消费数据前先校验；把校验逻辑塞进加载器只会让读取和判定纠缠在一起。
 */
export async function loadProject(root: string): Promise<Project> {
  const dataDir = join(root, "data");
  const meta = (await readJson(join(dataDir, "meta.json"))) as Meta;
  const index = (await readJson(join(dataDir, "sections.json"))) as SectionIndex;

  const sectionDir = join(dataDir, "sections");
  const names = (await readdir(sectionDir)).filter((name) => name.endsWith(".json"));
  const files = new Map(
    names.map((name) => [name.slice(0, -".json".length), join(sectionDir, name)])
  );

  const order = Array.isArray(index?.sections) ? index.sections : [];
  const sections = new Map<string, Section>();
  for (const id of order) {
    if (typeof id !== "string") continue;
    const file = files.get(id);
    if (file) sections.set(id, (await readJson(file)) as Section);
  }

  return { meta, index, files, sections };
}
