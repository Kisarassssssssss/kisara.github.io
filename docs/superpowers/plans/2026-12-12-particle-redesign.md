# Kisara 粒子首页与阅读布局实施清单

> 按 executing-plans 逐项验证。设计和验收由主维护者把关。

**目标**　让个人品牌、学习系列和笔记阅读共用一套蓝白视觉。

**架构**　保留 Hexo 8.1.1、Fluid 1.9.9、现有生成器和 Mac 发布工具。站内 EJS 通过官方视图注册接口接入，正文与索引继续由 Hexo 生成，动画渐进增强。

**技术**　Node 24.21.0、EJS、CSS、Canvas、原生浏览器交互。

**设计**　[已确认的设计与验收标准](../specs/2026-12-12-particle-design.md)

## 全局范围

保留 8 篇文章源文件、地址、Giscus pathname、公式开关、RSS、sitemap、搜索、系列和旧图片。使用隔离分支，保留历史 main。依赖包、生成目录和测量缓存不提交。

## 1. 构建与内容

- [x] 核对远端 source、Node 版本与独立工作树。运行 `npm ci`、`npm run verify`，基线 101 项通过，8 篇文章 0 错误。保留忽略目录下的原生成页。
- [x] 用 `tests/check-site.test.mjs` 确认失效的目录锚点和首页文章入口能够被 `tools/check-site.mjs` 报告。先运行 `node --test tests/check-site.test.mjs` 确认失败，再补校验。
- [x] 在 `scripts/website-layout.js` 注册 `themes/kisara` 下的 EJS。依据 `page.posts`、`page.content`、`page.path` 输出正文与真实链接，复用上游搜索索引、公式、评论。运行 `npm run build` 和 `npm run check:site`。

## 2. 品牌与首页

- [x] 在 `source/css/custom.css`、`source/js/waves.js` 实现蓝白层次、粒子波与暂停控件。通过滚动位置驱动波形，检查触屏、滚轮及减少动态效果。脚本缺失时保留静态视觉。
- [x] 设置 `_config.fluid.yml` 新图标、分享图和浅色默认值。更新 `docs/maintenance/baseline.json` 的分享图，验证分享图路径、比例与原资源可访问性。
- [x] 检查首页文章、系列、归档、标签、搜索及辅助页。核对窄屏换行、键盘交互和深色模式。

## 3. 阅读与交付

- [x] 在 `themes/kisara/post.ejs`、`source/js/reading.js` 生成标题、目录及进度。检查手机折叠、桌面定位、无章节短文、长公式与表格、评论和前后篇。
- [x] 核对生成正文和索引。通过 `npm run verify`，在浏览器对照桌面和手机，检查静态回退、主题切换和打印。更新 `README.md` 及相关维护记录。
- [x] [PR #22](https://github.com/kisara174/kisara174.github.io/pull/22) 构建通过并合并到 source。[Pages 发布](https://github.com/kisara174/kisara174.github.io/actions/runs/48987533265)成功，已核对线上视觉并同步 Mac。巡检 22 项通过，既有的源站证书预警由 [Issue #8](https://github.com/kisara174/kisara174.github.io/issues/8) 跟踪。
