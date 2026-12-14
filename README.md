# MikeZheng.github.io

基于 [VitePress](https://vitepress.dev/) 搭建的个人技术博客与知识库，部署在 GitHub Pages。

## 本地开发

环境要求：Node.js 20+，npm。

```bash
npm ci
npm run docs:dev     # http://localhost:8080
```

常用命令：

| 命令 | 说明 |
| --- | --- |
| `npm run docs:dev` | 启动本地开发服务器 |
| `npm run docs:build` | 构建站点到 `.vitepress/dist` |
| `npm run docs:preview` | 预览构建产物 |
| `npm run docs:check` | 检查构建产物中的站内死链（需先构建） |
| `npm run docs:verify` | 构建并检查站内死链 |

## 目录结构

```text
.
├─ .vitepress/
│  ├─ config.mts            # 站点配置（导航、侧边栏、搜索、页脚等）
│  ├─ theme/                # 主题扩展与全局样式
│  └─ plugins/markdown/     # Markdown 插件
├─ utils/
│  ├─ auto-gen-sidebar.mjs  # 根据目录自动生成侧边栏
│  └─ check-dead-links.mjs  # 检查构建产物中的站内死链
├─ public/                  # 静态资源（logo、背景图等）
├─ index.md                 # 首页
└─ backend/、investment/ 等 # 各专题文档
```

## 编写文档

- 文档使用 Markdown 编写，图片放在文档同级目录下。
- 图片默认启用懒加载；如需指定显示尺寸，可在图片同一行后添加注释：`![alt](image.png) <!-- size=300x200 -->`。
- 侧边栏标题优先读取 frontmatter 的 `title`，其次读取正文第一个 Markdown 标题（一到六级），都没有时使用文件名或目录名。
- 目录中的 `index.md` 是该目录的首页；有 `index.md` 的目录在侧边栏中会变成可点击的分组，没有 `index.md` 的目录使用目录名作为分组标题。
- 在 `.vitepress/config.mts` 的 `SIDEBAR_DIRS` 中列出的目录会自动生成侧边栏：新增或删除 Markdown 文件后无需手工修改侧边栏，图片等非 Markdown 文件会被忽略。
- 首页、导航和侧边栏配置在 `.vitepress/config.mts` 中维护；如果要让新的顶级目录出现在侧边栏中，把目录路径加入 `SIDEBAR_DIRS`。
- 导航链接到带 `index.md` 的目录时，路径以 `/` 结尾（例如 `/network/dns/`），否则构建出的链接可能指向不存在的 `.html` 文件。
- 本地开发时，新增或删除页面后如果侧边栏没有立即刷新，重启 `npm run docs:dev` 即可。
- `README.md` 通过 `srcExclude` 排除，不会生成站点页面。

页面标题示例：

```md
---
title: 页面标题
---

# 页面标题

正文……
```

## 部署

- 推送到 `main` 分支后，`.github/workflows/deploy.yml` 会安装依赖、构建站点、检查站内死链并部署到 GitHub Pages。
- Pull Request 也会执行构建和死链检查，但不会部署。
- 构建或死链检查失败时不会发布新版本；部署前可在本地执行 `npm run docs:verify` 复现检查。
