# OG 分享图

`og.png`（1200×630）是站点社交卡片的视觉源文件；`public/og.png` 是它发布到站点的副本（Astro 原样复制 `public/`）。

## 为什么是静态图

图里**刻意不写条目数、章节数和更新日期**。这三个数字每次数据更新都会变，写进图片就意味着每次都要重新导出，否则分享卡片会显示过期信息（`og.png` 曾经停在「165 个 · 更新于 2026年11月28日」，而数据已经是 176 个）。它们现在只出现在 `og:title` / `og:description` 里，由构建从 `data/` 生成，不需要维护。

只有品牌、主张和域名可以上图——这些不随数据变化。

## 重新导出

改完 `og.html` 后用本机 Chrome 无头截图（不需要装任何依赖）：

```bash
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

"$CHROME" --headless --no-sandbox --disable-gpu --hide-scrollbars \
  --user-data-dir="$(mktemp -d)" --force-device-scale-factor=1 \
  --window-size=1200,630 --virtual-time-budget=1000 \
  --screenshot="$PWD/assets/og/og.png" "file://$PWD/assets/og/og.html"

cp assets/og/og.png public/og.png
```

导出后确认尺寸仍是 1200×630：

```bash
file assets/og/og.png   # PNG image data, 1200 x 630
```

`scripts/__tests__/og.test.ts` 会检查尺寸、体积，以及 `assets/og/og.png` 与 `public/og.png` 是否字节一致，防止漏掉最后一步。

## 注意

- 字体决定渲染结果：macOS 用 PingFang，Linux 需要 Noto Sans CJK，否则中文会掉字。跨系统导出前先确认字体。
- 尺寸变更要同步 `src/components/Head.astro` 里的 `og:image:width` / `og:image:height` 与 `src/layouts/Base.astro` 的 `og:image` 路径。
- 图片只放不随数据漂移的内容；新增文案前先想一遍「一个月后它还会是真的吗」。
