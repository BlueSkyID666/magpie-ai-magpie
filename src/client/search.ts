import { $, $$, setState } from "./dom.ts";

/**
 * 搜索：分词 → 全命中 → 高亮 → 回写计数/空态/URL。
 * 纯函数（tokenize / matches / highlightRanges）不碰 DOM，可直接单测。
 */

/** 按空白切词并去重；大小写不敏感。 */
export function tokenize(query: string): string[] {
  return [...new Set(String(query).toLowerCase().split(/\s+/).filter(Boolean))];
}

/** 全部命中才算命中（AND）。 */
export function matches(haystack: string, tokens: string[]): boolean {
  return tokens.every((token) => haystack.includes(token));
}

/** 文本区间 [start, end)，用于把命中词包成 <mark>。 */
export type Range = [number, number];

/** 把文本里所有命中位置合成若干不重叠区间。 */
export function highlightRanges(text: string, tokens: string[]): Range[] {
  const lower = text.toLowerCase();
  const ranges: Range[] = [];
  for (const token of tokens) {
    if (!token) continue;
    let from = 0;
    for (;;) {
      const at = lower.indexOf(token, from);
      if (at === -1) break;
      ranges.push([at, at + token.length]);
      from = at + token.length;
    }
  }
  ranges.sort((a, b) => a[0] - b[0] || a[1] - b[1]);

  const merged: Range[] = [];
  for (const [start, end] of ranges) {
    const last = merged[merged.length - 1];
    if (last && start <= last[1]) last[1] = Math.max(last[1], end);
    else merged.push([start, end]);
  }
  return merged;
}

/** 条目内可高亮的一段文本（名称 / 描述 / 站点）。 */
interface Part {
  el: HTMLElement;
  text: string;
  marked: boolean;
}

/** 一个条目在过滤状态机里的全部状态。 */
interface RowState {
  li: HTMLElement;
  secId: string;
  haystack: string;
  parts: Part[];
  hit: boolean;
  marked: boolean;
}

export interface SearchOptions {
  /** 查询统计变化时回调（给滚动高亮显示） */
  onInfo?: (info: string) => void;
  /** 每次过滤完成后回调（重测布局） */
  onApplied?: () => void;
}

export function initSearch({ onInfo = () => {}, onApplied = () => {} }: SearchOptions = {}): void {
  const input = $<HTMLInputElement>("[data-search-input]");
  if (!input) {
    console.warn("[magpie] 缺少 [data-search-input]，搜索未启用");
    return;
  }

  const box = $<HTMLElement>("[data-search-box]");
  const clear = $<HTMLElement>("[data-search-clear]");
  const empty = $<HTMLElement>("[data-empty-state]");
  const emptyQuery = $<HTMLElement>("[data-empty-query]");
  const emptyClear = $<HTMLElement>("[data-empty-clear]");
  const status = $<HTMLElement>("[data-sr-status]");
  const mobileCount = $<HTMLElement>("[data-mobile-count]");
  const wrap = $<HTMLElement>("[data-list-wrap]");

  const sections = $$<HTMLElement>("section[data-sec]");
  const sectionById = new Map<string, HTMLElement>(
    sections.map((sec) => [sec.dataset.sec ?? "", sec])
  );
  const totalById = new Map<string, HTMLElement | null>(
    sections.map((sec) => [sec.dataset.sec ?? "", sec.querySelector<HTMLElement>("[data-total]")])
  );

  const titleById = new Map<string, { el: HTMLElement; text: string; marked: boolean }>();
  for (const [id, sec] of sectionById) {
    const h2 = sec.querySelector<HTMLElement>("h2");
    if (h2) titleById.set(id, { el: h2, text: h2.textContent ?? "", marked: false });
  }

  const railLinks = $$<HTMLAnchorElement>("[data-rail] a");
  const railById = new Map<string, HTMLAnchorElement>(
    railLinks.map((link) => [link.dataset.sec ?? "", link])
  );
  const railCount = new Map<HTMLAnchorElement, HTMLElement | null>(
    railLinks.map((link) => [link, link.querySelector<HTMLElement>("[data-rail-count]")])
  );
  for (const badge of railCount.values()) {
    if (badge) badge.dataset.all = badge.textContent ?? "";
  }

  const rowState: RowState[] = $$<HTMLElement>("[data-row]").map((el) => {
    const li = el.closest<HTMLElement>("li") ?? el;
    const sec = el.closest<HTMLElement>("[data-sec]");
    const keys = ["name", "desc", "site"];
    const parts: Part[] = [];
    for (const key of keys) {
      const part = el.querySelector<HTMLElement>(`[data-row-${key}]`);
      if (part) parts.push({ el: part, text: part.textContent ?? "", marked: false });
    }
    return {
      li,
      secId: sec?.dataset.sec ?? "",
      haystack: el.getAttribute("data-search") ?? "",
      parts,
      hit: true,
      marked: false
    };
  });

  let lastQuery: string | null = null;
  let frame = 0;
  let announceTimer: ReturnType<typeof setTimeout> | undefined;

  const paintInto = (el: HTMLElement, text: string, tokens: string[]): boolean => {
    const ranges = highlightRanges(text, tokens);
    if (ranges.length === 0) return false;
    const frag = document.createDocumentFragment();
    let at = 0;
    for (const [start, end] of ranges) {
      if (start > at) frag.append(text.slice(at, start));
      const mark = document.createElement("mark");
      mark.className = "mark-hit";
      mark.textContent = text.slice(start, end);
      frag.append(mark);
      at = end;
    }
    frag.append(text.slice(at));
    el.replaceChildren(frag);
    return true;
  };

  const paint = (part: Part, tokens: string[]): boolean => paintInto(part.el, part.text, tokens);

  const restore = (state: RowState): void => {
    if (!state.marked) return;
    for (const part of state.parts) {
      if (part.marked) {
        part.el.textContent = part.text;
        part.marked = false;
      }
    }
    state.marked = false;
  };

  const apply = (): void => {
    frame = 0;
    const raw = input.value.trim();
    const query = raw.toLowerCase();
    if (query === lastQuery) return;
    lastQuery = query;
    const tokens = tokenize(query);

    const counts = new Map<string, number>();
    let shownRows = 0;

    for (const state of rowState) {
      const hit = tokens.length === 0 || matches(state.haystack, tokens);
      if (hit !== state.hit) {
        state.li.hidden = !hit;
        state.hit = hit;
      }
      restore(state);
      if (!hit) continue;

      counts.set(state.secId, (counts.get(state.secId) ?? 0) + 1);
      shownRows += 1;

      if (tokens.length > 0) {
        for (const part of state.parts) {
          if (paint(part, tokens)) {
            part.marked = true;
            state.marked = true;
          }
        }
      }
    }

    let shownSections = 0;
    const filtering = raw !== "";
    for (const [id, sec] of sectionById) {
      const count = counts.get(id) ?? 0;
      /* 只有搜索时才隐藏不匹配的章节：空章节在未搜索时要留着，
         否则 SectionCard 里「这一节暂时空着」的提示永远不会出现。 */
      const hide = filtering && count === 0;
      if (sec.hidden !== hide) sec.hidden = hide;
      if (!hide) shownSections += 1;
      /* 命中来自章节名（如搜「语音」出来 Suno）时，把标题也标出来，给结果一个可解释的高亮 */
      const title = titleById.get(id);
      if (title) {
        if (title.marked) {
          title.el.textContent = title.text;
          title.marked = false;
        }
        if (!hide && tokens.length > 0 && matches(title.text.toLowerCase(), tokens)) {
          if (paintInto(title.el, title.text, tokens)) title.marked = true;
        }
      }
      const node = totalById.get(id);
      if (node) {
        const next = filtering ? String(count) : (node.getAttribute("data-total") ?? "");
        if (node.textContent !== next) node.textContent = next;
      }
    }

    for (const [id, link] of railById) {
      const count = counts.get(id) ?? 0;
      /* 命中 0 条的章节被隐藏：链接要一并退出 Tab 序列，pointer-events 管不到键盘。 */
      const disabled = filtering && count === 0;
      setState(link, "empty", disabled);
      if (disabled) {
        link.tabIndex = -1;
        link.setAttribute("aria-disabled", "true");
      } else {
        link.removeAttribute("tabindex");
        link.removeAttribute("aria-disabled");
      }
      const badge = railCount.get(link);
      if (badge) badge.textContent = filtering ? String(count) : (badge.dataset.all ?? "");
    }

    onInfo(raw ? `匹配 ${shownRows} 个条目 · ${shownSections} 个章节` : "");

    if (mobileCount) {
      /* 0 条结果交给空态卡片说，计数行不再重复报一次 */
      const showCount = filtering && shownRows > 0;
      mobileCount.hidden = !showCount;
      mobileCount.textContent = showCount ? `${shownRows} 条结果 · ${shownSections} 个章节` : "";
    }

    if (empty) empty.hidden = !(filtering && shownRows === 0);
    setState(wrap, "empty", filtering && shownSections === 0);
    if (filtering && shownRows === 0 && emptyQuery && emptyQuery.textContent !== raw) {
      emptyQuery.textContent = raw;
    }

    /* URL 反映状态：?q= 可分享、可刷新、可后退 */
    const url = new URL(location.href);
    if (raw) url.searchParams.set("q", raw);
    else url.searchParams.delete("q");
    if (url.href !== location.href) history.replaceState(null, "", url);

    clearTimeout(announceTimer);
    announceTimer = setTimeout(() => {
      if (!status) return;
      status.textContent = raw
        ? `匹配 ${shownRows} 个条目，${shownSections} 个章节${shownRows ? "" : "，按 Esc 清空搜索"}`
        : `显示全部 ${rowState.length} 个条目`;
    }, 320);

    /* 从列表深处开始搜索时，文档骤缩会把滚动位置夹到末尾；
       此时把视口拉回结果开头，而不是让用户看到页脚。 */
    if (filtering) {
      const main = document.getElementById("main");
      if (main) {
        const pad = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 76;
        const top = main.getBoundingClientRect().top + scrollY - pad;
        if (scrollY > top + 2) scrollTo(0, Math.max(0, top));
      }
    }

    onApplied();
  };

  const schedule = (): void => {
    if (!frame) frame = requestAnimationFrame(apply);
  };

  const syncInputUI = (): void => {
    if (clear) clear.hidden = input.value === "";
    setState(box, "value", input.value !== "");
  };

  const reset = (refocus = true): void => {
    input.value = "";
    lastQuery = null;
    syncInputUI();
    schedule();
    if (refocus) input.focus({ preventScroll: true });
  };

  let composing = false;
  input.addEventListener("compositionstart", () => {
    composing = true;
  });
  input.addEventListener("compositionend", () => {
    composing = false;
    schedule();
  });
  input.addEventListener("input", (event) => {
    syncInputUI();
    if (composing || (event as InputEvent).isComposing) return;
    schedule();
  });

  clear?.addEventListener("click", () => reset(true));
  /* 空态里的“清空搜索”按钮点完就消失了，焦点必须送回输入框 */
  emptyClear?.addEventListener("click", () => reset(true));

  /* 空态里的分类建议：写进输入框，复用现有 input 监听 */
  for (const button of $$<HTMLButtonElement>("[data-empty-suggest]")) {
    button.addEventListener("click", () => {
      input.value = button.dataset.emptySuggest ?? "";
      lastQuery = null;
      syncInputUI();
      schedule();
      input.focus({ preventScroll: true });
    });
  }

  const isEditable = (target: EventTarget | null): boolean =>
    target instanceof HTMLElement &&
    (target.isContentEditable || /^(input|textarea|select)$/i.test(target.tagName));

  addEventListener("keydown", (event) => {
    if (event.isComposing || event.key === "Process") return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;

    if (event.key === "/" && !isEditable(event.target)) {
      event.preventDefault();
      input.focus();
      return;
    }
    if (event.key === "Escape" && document.activeElement === input) {
      event.preventDefault();
      if (input.value !== "") reset(false);
      else input.blur();
    }
  });

  addEventListener("popstate", () => {
    const query = new URL(location.href).searchParams.get("q") ?? "";
    if (input.value === query) return;
    input.value = query;
    lastQuery = null;
    syncInputUI();
    schedule();
  });

  const initial = new URL(location.href).searchParams.get("q") ?? "";
  if (initial) input.value = initial;
  syncInputUI();
  schedule();
}
