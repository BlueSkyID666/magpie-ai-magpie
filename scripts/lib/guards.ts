/**
 * 运行时形状守卫：把 `unknown` 收窄到可安全索引的对象。
 *
 * 校验的输入来自磁盘上的 JSON，静态类型在这里不可信；这两个函数既是运行时
 * 判断，也是 TS 的类型谓词，后面的代码因此不必再写断言。
 */

/** 非 null、非数组的对象。 */
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * 非空（trim 后）字符串。
 *
 * 注意语义：以 trim 判空意味着纯空白字符串（如 " "）会被拒绝。当前数据
 * 契约里不存在合法的空白值，这是刻意的收紧；若未来出现需要保留空白的
 * 字段，应另加谓词而非放松本函数。
 */
export function isText(value: unknown): value is string {
  return typeof value === "string" && value.trim() !== "";
}
