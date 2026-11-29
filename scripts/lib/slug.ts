/**
 * GitHub 兼容的标题锚点。
 *
 * 规则与 GitHub 的渲染一致：转小写、移除标点与 emoji、空格转连字符。
 * 章节标题不应包含 emoji，否则 GitHub 可能保留前导连字符，导致目录失配；
 * 校验脚本会对这类标题给出警告。
 */

export function slugify(text: string): string {
  return String(text)
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\p{M}\s_-]/gu, "")
    .trim()
    .replace(/\s+/g, "-");
}

/** 生成带去重后缀的 slugger：重复标题依次得到 `-1`、`-2`，后缀本身也查占用。 */
export function createSlugger(): (text: string) => string {
  const used = new Set<string>();
  return (text) => {
    const base = slugify(text);
    let slug = base;
    let suffix = 0;
    /* 字面标题「工具-1」会与「工具」的第二个锚点撞车，必须连后缀一起查。 */
    while (used.has(slug)) {
      suffix += 1;
      slug = `${base}-${suffix}`;
    }
    used.add(slug);
    return slug;
  };
}
