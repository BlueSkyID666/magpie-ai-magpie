import test from "node:test";
import assert from "node:assert/strict";
import { highlightRanges, matches, tokenize } from "../../src/client/search.ts";

test("分词：按空白切分、去重、大小写归一", () => {
  assert.deepEqual(tokenize("  AI   工具 ai "), ["ai", "工具"]);
  assert.deepEqual(tokenize(""), []);
  assert.deepEqual(tokenize("   "), []);
});

test("多词 AND：顺序无关", () => {
  const haystack = "moonshot kimi 长上下文 agent 办公".toLowerCase();
  assert.equal(matches(haystack, tokenize("kimi agent")), true);
  assert.equal(matches(haystack, tokenize("agent kimi")), true);
  assert.equal(matches(haystack, tokenize("kimi 不存在")), false);
  /* 空 query（tokenize 为空）恒匹配：UI 层靠「输入为空隐藏结果」来利用这一语义 */
  assert.equal(matches(haystack, []), true);
});

test("高亮区间：多处命中、大小写不敏感", () => {
  assert.deepEqual(highlightRanges("OpenAI GPT openai", ["openai"]), [
    [0, 6],
    [11, 17]
  ]);
});

test("高亮区间：相邻与重叠会合并，不产生嵌套标记", () => {
  assert.deepEqual(highlightRanges("aaaa", ["aa"]), [[0, 4]]);
  assert.deepEqual(highlightRanges("abc", ["ab", "bc"]), [[0, 3]]);
  assert.deepEqual(highlightRanges("aa-aa", ["aa"]), [
    [0, 2],
    [3, 5]
  ]);
});

test("正则特殊字符按字面处理", () => {
  assert.deepEqual(highlightRanges("c++ 与 c#", ["c++"]), [[0, 3]]);
  assert.deepEqual(highlightRanges("a.b(c)", ["(c)"]), [[3, 6]]);
});

test("CJK 子串命中", () => {
  assert.deepEqual(highlightRanges("本地模型与推理", ["模型"]), [[2, 4]]);
});

test("没有命中时返回空数组", () => {
  assert.deepEqual(highlightRanges("abc", ["x"]), []);
  assert.deepEqual(highlightRanges("abc", []), []);
});
