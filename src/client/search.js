import { $, $$, setState } from "./dom.js";

/**
 * 搜索：分词 → 全命中 → 高亮 → 回写计数/空态/URL。
 * 纯函数（tokenize / matches / highlightRanges）不碰 DOM，可直接单测。
 */

/** 按空白切词并去重；大小写不敏感。 */
export function tokenize(query) {
  return [...new Set(String(query).toLowerCase().split(/\s+/).filter(Boolean))];
}

/** 全部命中才算命中（AND）。 */
export function matches(haystack, tokens) {
  return tokens.every((token) => haystack.includes(token));
}

/**
 * 把文本里所有命中位置合成若干不重叠区间。
 * @param {string} text
 * @param {string[]} tokens
 * @returns {Array<[number, number]>}
 */
export function highlightRanges(text, tokens) {
  const lower = text.toLowerCase();
  const ranges = [];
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

  const merged = [];
  for (const [start, end] of ranges) {
    const last = merged[merged.length - 1];
    if (last && start <= last[1]) last[1] = Math.max(last[1], end);
    else merged.push([start, end]);
  }
  return merged;
}

/**
 * @param {object} options
 * @param {(info: string) => void} [options.onInfo]    查询统计变化时回调（给滚动高亮显示）
 * @param {() => void} [options.onApplied]             每次过滤完成后回调（重测布局）
 */
export function initSearch({ onInfo = () => {}, onApplied = () => {} } = {}) {
  const input = /** @type {HTMLInputElement | null} */ ($("[data-search-input]"));
  if (!input) {
    console.warn("[magpie] 缺少 [data-search-input]，搜索未启用");
    return;
  }

  const box = $("[data-search-box]");
  const clear = /** @type {HTMLElement | null} */ ($("[data-search-clear]"));
  const empty = /** @type {HTMLElement | null} */ ($("[data-empty-state]"));
  const emptyQuery = $("[data-empty-query]");
  const emptyClear = /** @type {HTMLElement | null} */ ($("[data-empty-clear]"));
  const status = $("[data-sr-status]");
  const wrap = $("[data-list-wrap]");

  const sections = $$("section[data-sec]");
  const sectionById = new Map(sections.map((sec) => [sec.dataset.sec ?? "", sec]));
  const totalById = new Map(
    sections.map((sec) => [sec.dataset.sec ?? "", sec.querySelector("[data-total]")])
  );

  const railLinks = $$("[data-rail] a");
  const railById = new Map(railLinks.map((link) => [link.dataset.sec ?? "", link]));
  const railCount = new Map(
    railLinks.map((link) => [link, link.querySelector("[data-rail-count]")])
  );
  for (const badge of railCount.values()) {
    if (badge) badge.dataset.all = badge.textContent ?? "";
  }

  const rowState = $$("[data-row]").map((el) => {
    const li = /** @type {HTMLElement} */ (el.closest("li") ?? el);
    const sec = el.closest("[data-sec]");
    const parts = ["name", "desc", "site"]
      .map((key) => {
        const part = el.querySelector(`[data-row-${key}]`);
        return part
          ? { el: /** @type {HTMLElement} */ (part), text: part.textContent ?? "", marked: false }
          : null;
      })
      .filter((part) => part !== null);
    return {
      li,
      secId: sec ? (sec.dataset.sec ?? "") : "",
      haystack: el.getAttribute("data-search") ?? "",
      parts,
      hit: true,
      marked: false
    };
  });

  let lastQuery = null;
  let frame = 0;
  let announceTimer;

  /** @param {{ el: HTMLElement, text: string }} part @param {string[]} tokens */
  const paint = (part, tokens) => {
    const ranges = highlightRanges(part.text, tokens);
    if (ranges.length === 0) return false;
    const frag = document.createDocumentFragment();
    let at = 0;
    for (const [start, end] of ranges) {
      if (start > at) frag.append(part.text.slice(at, start));
      const mark = document.createElement("mark");
      mark.className = "mark-hit";
      mark.textContent = part.text.slice(start, end);
      frag.append(mark);
      at = end;
    }
    frag.append(part.text.slice(at));
    part.el.replaceChildren(frag);
    return true;
  };

  /** @param {(typeof rowState)[number]} state */
  const restore = (state) => {
    if (!state.marked) return;
    for (const part of state.parts) {
      if (part.marked) {
        part.el.textContent = part.text;
        part.marked = false;
      }
    }
    state.marked = false;
  };

  const apply = () => {
    frame = 0;
    const raw = input.value.trim();
    const query = raw.toLowerCase();
    if (query === lastQuery) return;
    lastQuery = query;
    const tokens = tokenize(query);

    const counts = new Map();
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
    for (const [id, sec] of sectionById) {
      const count = counts.get(id) ?? 0;
      if (sec.hidden !== (count === 0)) sec.hidden = count === 0;
      if (count > 0) shownSections += 1;
      const node = totalById.get(id);
      if (node) {
        const next = raw ? String(count) : (node.getAttribute("data-total") ?? "");
        if (node.textContent !== next) node.textContent = next;
      }
    }

    for (const [id, link] of railById) {
      const count = counts.get(id) ?? 0;
      setState(link, "empty", count === 0);
      const badge = railCount.get(link);
      if (badge) badge.textContent = raw ? String(count) : (badge.dataset.all ?? "");
      const title = link.querySelector("[data-rail-title]");
      if (title) {
        const suffix = raw
          ? `${count} 个匹配`
          : `${link.getAttribute("data-total") ?? count} 个条目`;
        link.setAttribute("aria-label", `${title.textContent ?? ""}，${suffix}`);
      }
    }

    onInfo(raw ? `匹配 ${shownRows} 个条目 · ${shownSections} 个章节` : "");

    if (empty) empty.hidden = shownRows !== 0;
    setState(wrap, "empty", shownSections === 0);
    if (shownRows === 0 && emptyQuery && emptyQuery.textContent !== raw) {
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

    onApplied();
  };

  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(apply);
  };

  const syncInputUI = () => {
    if (clear) clear.hidden = input.value === "";
    setState(box, "value", input.value !== "");
  };

  /** @param {boolean} [refocus] */
  const reset = (refocus = true) => {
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
    if (composing || event.isComposing) return;
    schedule();
  });

  clear?.addEventListener("click", () => reset(true));
  /* 空态里的“清空搜索”按钮点完就消失了，焦点必须送回输入框 */
  emptyClear?.addEventListener("click", () => reset(true));

  /** @param {EventTarget | null} target */
  const isEditable = (target) =>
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
