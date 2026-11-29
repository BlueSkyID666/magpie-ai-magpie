/**
 * GitHub 兼容的标题锚点。
 *
 * 规则与 GitHub 的渲染一致：转小写、移除标点与 emoji、空格转连字符。
 * 分类标题不应包含 emoji，否则 GitHub 可能保留前导连字符，导致目录失配；
 * 校验脚本会对这类标题给出警告。
 *
 * 刻意保留 NFKC 归一化：GitHub 实际不做 NFKC，全角括号等兼容字符的处理有偏差。
 * 这里选择归一化是因为数据源含中英文混排，NFKC 能让「％」→「%」这类输入得到
 * 更稳定的锚点；风险是极端标题（大量兼容字符）在 GitHub 上可能产生不同锚点。
 */

/** 纯符号标题 slugify 结果为空时的占位符，避免目录出现 href="#" 空锚点。 */
const EMPTY_SLUG_FALLBACK = "section";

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
    let base = slugify(text);
    if (base === "") base = EMPTY_SLUG_FALLBACK;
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
