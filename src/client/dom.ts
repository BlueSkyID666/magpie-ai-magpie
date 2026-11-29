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

/**
 * 把高频事件合并到每一帧执行：一帧内的多次调用只执行一次，且以最后一次的实参为准。
 * 返回值带 cancel()，用于取消还在排队、尚未执行的那次调用。
 */
export function rafThrottle<A extends unknown[]>(
  fn: (...args: A) => void
): ((...args: A) => void) & { cancel(): void } {
  /* frame 同时当「排队中」标志用：rAF id 非 0，执行完置 0 */
  let frame = 0;
  let pending = [] as unknown as A;
  const throttled = (...args: A): void => {
    pending = args;
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      fn(...pending);
    });
  };
  throttled.cancel = (): void => {
    if (!frame) return;
    cancelAnimationFrame(frame);
    frame = 0;
  };
  return throttled;
}
