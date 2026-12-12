# 文章摘要与学习导航

## 数学公式开关（2026-10-07）

主题采用 `post.math.specific: true`。包含公式的文章在 front matter 设置布尔值 `math: true`；普通文章使用 `math: false`，不要写成字符串 `'false'`。现有 7 篇数学/物理文章启用，介绍文章关闭；原正文和公式语法不改。新建 post/draft 默认为 false，使用 note 模板写数学笔记时也需要主动改为 true，再用 `npm run preview` 检查公式。

构建 manifest 导出该开关，`npm run verify` 检查文章产物的 MathJax 脚本与开关一致。作者新增公式时仍须启用开关。自 2026-12-12 起，启用公式的笔记在打开时排完整篇，避免跳转后上文公式改变高度，也便于直接打印。图片和评论仍按需加载。

8 篇原文章各新增一条 description，只介绍原文讨论的主题；title/date/文件名/标签/正文及公式均保持原样。普通新文章模板提供可选的空 description，未填写时仍用主题和订阅生成器的正文回退。

学习导航在 `source/series/index.md`，用 Fluid 普通 page 渲染。导航菜单的“系列”入口指向 `/series/`，按连续与微分、积分与向量分析、级数、物理运动学、个人记录组织。首页从这份 Markdown 读取每个二级标题及紧随其后的文章列表，链接到相应章节，并统计组内文章。原文路由和 Giscus pathname 保持不变。

新增笔记后在已有组补上实际文章链接，必要时增加主题。运行 npm run verify 可验证所有内链和图片；从 .cache/site-manifest.json 读取实际 path，不重新计算日期或拼音 slug。导航页进入 sitemap，RSS 仍只列正式文章。

本地快照在忽略的 .cache/content-before.json；与修改后的实际 manifest/front matter/body 比对。全部原文、标题、日期、标签和路径需完全一致，系列页应有 8 条原文链接及 1 条首页链接。新页面进入 baseline.requiredPaths，独立健康巡检因此从22变23项。

回退系列页时一并移除菜单和 baseline 路径，健康目标计数回到22。摘要可独立撤销对应 front matter 行，不重命名原文或修改日期。上线与视觉验收记录见下方。

2026-10-04 验收：[PR #13](https://github.com/kisara174/kisara174.github.io/pull/13) Linux 构建通过，合并 5ed778b9f8ea7966b06f4f3f144387a82f2c2437。[Pages run](https://github.com/kisara174/kisara174.github.io/actions/runs/37211367193) 成功；本机实际健康检查23/23，[GitHub巡检](https://github.com/kisara174/kisara174.github.io/actions/runs/37211453317) 也是23/23，记录输出quiet，Issue #8保持关闭且没有新增通知。独立核对原8篇正文、title/date/tags/path一致、系列9条实际链接、RSS8条正确摘要；视觉验收仍待性能阶段完成。
