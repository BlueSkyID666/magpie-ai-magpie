/** 浏览器端公共小工具：只做查询与状态读写，不含业务。 */

/** 查询单个节点。元素类型由调用方指定（默认 `Element`）。 */
export function $<E extends Element = Element>(
  selector: string,
  root: ParentNode = document
): E | null {
  return root.querySelector<E>(selector);
}

/** 查询全部节点。 */
export function $$<E extends Element = Element>(
  selector: string,
  root: ParentNode = document
): E[] {
  return [...root.querySelectorAll<E>(selector)];
}

/**
 * 用 data-* 表示布尔状态：有值即 "true"，无值即删除（配合 data-[x=true]）。
 */
export function setState(el: HTMLElement | null | undefined, name: string, on: boolean): void {
  if (!el) return;
  if (on) el.dataset[name] = "true";
  else delete el.dataset[name];
}

/** 把高频事件合并到每一帧执行。 */
export function rafThrottle<A extends unknown[]>(fn: (...args: A) => void): (...args: A) => void {
  let ticking = false;
  return (...args: A) => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      fn(...args);
    });
  };
}
