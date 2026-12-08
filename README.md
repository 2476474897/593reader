# Reeden 全平台电子书与漫画阅读器

一款本地优先、跨平台的现代电子书与漫画阅读器，深度复刻 [reeden.app](https://reeden.app/) 的阅读体验与界面美学，**默认解锁全部免费与终身版 Pro 功能**，并通过 GitHub Actions 自动构建 **macOS / Windows / iOS (iPhone) / Android** 四端安装包。

---

## 核心特性

### 1. 全格式解析引擎
- **电子书格式**：`EPUB`（保留原书 CSS 样式、内嵌图片、`toc.ncx` / `nav.xhtml` 真实目录与原地弹窗脚注）、`TXT`（自动识别 UTF-8 / GB18030 / UTF-16 编码与智能正则分章）、`MOBI` / `AZW` / `AZW3`、`Markdown (.md)`、`DOCX`、`HTML`、`RTF`。
- **PDF 专业阅读**：支持原版渲染、缩放、奇偶页裁边与 **PDF 文本重排（Pro）**。
- **漫画模式**：支持 `CBZ` / `CBR`，提供单页/双页跨页拼接与日漫 RTL 翻页。

### 2. 沉浸式阅读与出版级排版
- **多章平滑连续滚动**：跳转到任意章节后，向上滑即可无缝看到上一章结尾，向下滑自动衔接下一章，顶部章节名与底部进度实时同步。
- **四种阅读模式**：双页排版（桌面/平板 Pro）、单页排版、连续滚动、**古籍竖排（`vertical-rl` + 雕版边框）**，内置简繁一键转换。
- **深度视觉定制**：
  - 10 套内置阅读主题（默认纸张、暖黄羊皮纸、纯白、青竹护眼、晴空淡蓝、陶土暖灰、墨水屏高对比、暗夜曜石、AMOLED 纯黑、午夜墨蓝）。
  - 5 种章节标题样式、4 种纸张纹理底纹（亚麻 / 羊皮纸 / 方格）、4 种脚注弹窗样式（Paper / Bubble / Sticky / Classic）。
  - **动态主题特效（Pro）**：飘雪、雨滴、落叶、流星。
  - 6 种拟真翻页音效（`book` / `magazine` / `natural` / `quick` / `quiet` / `soft`）。
  - 支持导入本地 `.ttf / .otf / .woff2` 自定义字体。
- **简洁统一的阅读菜单**：顶部仅保留返回、当前章节与「菜单」按钮，点开侧边栏以「图标 + 操作名称」清晰呈现书签（支持添加与取消）、目录（点击高亮预览 → 点击「前往」跳转并关闭）、全文搜索（列表与正文双高亮）、排版、主题、听书、自动阅读、正则替换/高亮规则、章节编辑器与 AI 助手。

### 3. 多角色听书与 6 大朗读引擎
- **一键分析全书角色**：自动扫描整本小说提取所有对话人物，识别男声、大叔/霸总、少年、温柔女声、御姐、妇女、萝莉、小孩、老爷爷、老婆婆等角色类型并自动分配专属音色，朗读时按旁白与人物对话自动切换声线。
- **内置 12 种默认离线音色**：无需配置任何密钥即可离线使用，支持角色单独换声、试听、手动增删角色、调速与定时关闭。
- **支持 6 种外部朗读引擎**：内置离线语音、微软 Azure Speech Neural TTS、火山引擎（豆包语音）、阿里云智能语音（NLS）、AWS Polly、OpenAI / DeepSeek / 自定义 HTTP TTS。

### 4. 在线书库与自定义书源
- 内置 **Open Library（互联网档案馆）**、**Standard Ebooks（OPDS）**、**Project Gutenberg** 等公开开放书库，支持按格式筛选（`EPUB / TXT / PDF / MOBI`）并一键下载到书架。
- 支持 **自定义书源管理**（添加 / 修改 / 删除 OPDS、API 或网页搜索模板，支持一键测速/连通性测试）及电子书直链一键下载。

### 5. 多端同步与 `.zip` 完整备份恢复
- **一键 `.zip` 完整备份与还原**：将全部电子书原文件、阅读进度、书架分类与标签、排版主题、AI/TTS 配置与统计数据打包为一个 `.zip`；在 Mac / Windows / iPhone / 安卓任意设备导入即可自动恢复。
- 同时支持 **iCloud Drive**、**WebDAV（坚果云 / Nextcloud / 群晖等）** 与本地同步文件夹。

### 6. 书库管理、AI 助手、真实统计与 MCP 服务
- **书库管理**：5 种书架视图（网格、紧凑、列表、卡片、书脊）、无限标签与分类、PIN 锁私密书架、批量清理与一键去重、内置几何/古籍风格 SVG 封面生成器。
- **真实阅读统计**：100% 基于真实阅读行为累计时长、翻页数、每日/年度目标、16 周阅读热力图、24 小时时段分布、四档阅读成就徽章与年度报告海报。
- **AI 阅读助手（BYO API Key）**：内置 OpenAI、Claude、DeepSeek、Gemini、Kimi、Ollama 一键预设，支持章节无剧透总结、人物关系分析、划词翻译/解释与金句 PNG 分享卡片导出。
- **本地 MCP Server（桌面端）**：支持一键启停 `http://127.0.0.1:28890/mcp`，供外部 AI 客户端查询本地书库、笔记与统计。

---

## 安装包下载与安装说明

前往仓库右侧的 **Releases** 页面下载对应平台安装包：

| 平台 | 文件名 | 安装说明 |
| :--- | :--- | :--- |
| **macOS（Apple Silicon M1–M4）** | `Reeden-2.0.0-arm64.dmg` | 拖入「应用程序」；若提示无法验证开发者，在终端运行 `xattr -cr /Applications/Reeden.app` |
| **macOS（Intel 芯片）** | `Reeden-2.0.0.dmg` | 同上 |
| **Windows（x64）** | `Reeden-2.0.0-windows-setup.exe` | 双击安装向导完成安装 |
| **iPhone / iPad（iOS）** | `Reeden-2.0.0-iOS-unsigned.ipa` | 使用 **TrollStore（巨魔）**、AltStore、Sideloadly 或爱思助手签名安装；支持从微信/文件「用其他应用打开」直接导入书架 |
| **Android（安卓）** | `Reeden-2.0.0-android.apk` | 直接安装 APK；支持从微信/文件管理器「用其他应用打开」导入电子书 |

---

## 本地开发与构建

环境要求：Node.js 20+（推荐 22）

```bash
# 安装依赖
npm install

# 桌面端开发模式（Vite + Electron）
npm run dev

# 构建前端与 Electron 产物
npm run build

# 本地打包 macOS Apple Silicon DMG
npm run package:mac
```

## GitHub Actions 四端自动打包

工作流文件位于 [.github/workflows/build-macos.yml](.github/workflows/build-macos.yml)，仅在**推送 `v*` 标签**或手动触发 `workflow_dispatch` 时运行（普通 `main` 分支提交不会消耗打包额度）：

```bash
git tag v3.x.x
git push origin v3.x.x
```

运行完成后，会自动并行打包 macOS（arm64 + x64）、Windows（x64）、iOS（`.ipa`）与 Android（`.apk`）并汇总发布到同一个 GitHub Release 页面。
