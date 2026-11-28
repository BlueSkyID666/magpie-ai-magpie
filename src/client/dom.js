/** 浏览器端公共小工具：只做查询与状态读写，不含业务。 */

/** @param {string} selector @param {ParentNode} [root] @returns {Element | null} */
export const $ = (selector, root = document) => root.querySelector(selector);

/** @param {string} selector @param {ParentNode} [root] @returns {Element[]} */
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

/**
 * 用 data-* 表示布尔状态：有值即 "true"，无值即删除（配合 data-[x=true]）。
 * @param {HTMLElement | null | undefined} el
 * @param {string} name
 * @param {boolean} on
 */
export function setState(el, name, on) {
  if (!el) return;
  if (on) el.dataset[name] = "true";
  else delete el.dataset[name];
}

/**
 * 把高频事件合并到每一帧执行。
 * @template {(...args: any[]) => void} F
 * @param {F} fn
 * @returns {(...args: Parameters<F>) => void}
 */
export function rafThrottle(fn) {
  let ticking = false;
  return (...args) => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      fn(...args);
    });
  };
}
