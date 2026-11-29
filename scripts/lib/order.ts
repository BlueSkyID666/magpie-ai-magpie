/**
 * 分类 ordering 的共享逻辑：README 与站点共用同一份顺序与锚点，
 * 保证两边目录/导航永远一致。
 */

import { createSlugger } from "./slug.ts";
import type { OrderedSection, Section, SectionIndex } from "./types.ts";

/** 顺序与去重（createSlugger 保证重复标题得到 -1/-2 后缀）对两个渲染端一致。 */
export function orderedSections({
  index,
  sections
}: {
  index: SectionIndex;
  sections: Map<string, Section>;
}): OrderedSection[] {
  const slug = createSlugger();
  /* index.sections 的数组形状由 schema.ts 校验，这里只做 id 级防御，不重复判数组 */
  const order: readonly unknown[] = index.sections;
  const entries: OrderedSection[] = [];

  for (const id of order) {
    if (typeof id !== "string") continue;
    const section = sections.get(id);
    if (!section) continue;
    entries.push({ ...section, anchor: slug(section.title) });
  }

  return entries;
}
