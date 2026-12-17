# 593Reader 全平台电子书与漫画阅读器

593Reader 是一款本地优先、跨平台的现代电子书与漫画阅读器，专注纯净沉浸的阅读与离线多角色听书体验，**全部功能开箱即用**，并支持通过 GitHub Actions 按配置自动构建 **iOS (iPhone) / macOS / Windows / Android** 安装包（默认仅打包 iPhone 版本，详见 [BUILD_TARGETS.md](BUILD_TARGETS.md)）。

---

## 核心特性

### 1. 全格式解析引擎
- **电子书格式**：`EPUB`（保留原书 CSS 样式、内嵌图片、`toc.ncx` / `nav.xhtml` 真实目录与原地弹窗脚注）、`TXT`（自动识别 UTF-8 / GB18030 / UTF-16 编码与智能正则分章）、`MOBI` / `AZW` / `AZW3`、`Markdown (.md)`、`DOCX`、`HTML`、`RTF`。
- **PDF 专业阅读**：支持原版渲染、缩放、奇偶页裁边与 **PDF 文本重排**。
- **漫画模式**：支持 `CBZ` / `CBR`，提供单页/双页跨页拼接与日漫 RTL 翻页。

### 2. 沉浸式阅读与出版级排版
- **多章平滑连续滚动**：跳转到任意章节后，向上滑即可无缝看到上一章结尾，向下滑自动衔接下一章，顶部章节名与底部进度实时同步。
- **四种阅读模式**：双页排版（桌面/平板）、单页排版、连续滚动、**古籍竖排（`vertical-rl` + 雕版边框）**，内置简繁一键转换。
- **深度视觉定制**：
  - 10 套内置阅读主题（默认纸张、暖黄羊皮纸、纯白、青竹护眼、晴空淡蓝、陶土暖灰、墨水屏高对比、暗夜曜石、AMOLED 纯黑、午夜墨蓝）。
  - 5 种章节标题样式、4 种纸张纹理底纹（亚麻 / 羊皮纸 / 方格）、4 种脚注弹窗样式（Paper / Bubble / Sticky / Classic）。
  - **动态主题特效**：飘雪、雨滴、落叶、流星。
  - 6 种拟真翻页音效（`book` / `magazine` / `natural` / `quick` / `quiet` / `soft`）。
  - 支持导入本地 `.ttf / .otf / .woff2` 自定义字体。
- **简洁顺手的阅读交互**：顶部保留返回、当前章节名、独立「目录」按钮与「菜单」按钮；正文支持长按唤起操作条（复制、朗读、从此听、设为角色、高亮、搜索）；侧边菜单以「图标 + 操作名称」清晰呈现书签（支持添加与取消）、全文搜索（列表与正文双高亮）、排版、主题、听书、自动阅读、正则替换/高亮规则、章节编辑器与 AI 助手。

### 3. 多角色听书与 6 大朗读引擎
- **一键分析全书角色**：自动扫描整本小说提取对话人物，识别男声、大叔/霸总、少年、温柔女声、御姐、妇女、萝莉、小孩、老爷爷、老婆婆等角色类型并自动分配专属音色，朗读时按旁白与人物对话自动切换声线。
- **独立后台线程神经网络离线语音**：内置 12+ 角色音色与多情绪韵律，无需配置密钥即可离线使用；支持角色搜索、单独换声、试听、手动增删角色、调速、预合成缓存、定时关闭及底部迷你播放条（自动记忆阅读断点）。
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
| **iPhone / iPad（iOS，当前默认打包目标）** | `*-iOS-unsigned.ipa` | 使用 **TrollStore（巨魔）**、AltStore、Sideloadly 或爱思助手签名安装；支持从微信/文件「用其他应用打开」直接导入书架 |
| **macOS（Apple Silicon M1–M4）** | `*-arm64.dmg` | 拖入「应用程序」；若提示无法验证开发者，在终端运行 `xattr -cr /Applications/<应用名>.app` |
| **macOS（Intel 芯片）** | `*.dmg` | 同上 |
| **Windows（x64）** | `*-windows-setup.exe` | 双击安装向导完成安装 |
| **Android（安卓）** | `*-android.apk` | 直接安装 APK；支持从微信/文件管理器「用其他应用打开」导入电子书 |

---

## 本地开发与构建

环境要求：Node.js 20+（推荐 22）

```bash
# 安装依赖
npm install

# 查看当前打包平台开关配置
npm run build:targets

# 桌面端开发模式（Vite + Electron）
npm run dev

# 构建前端与 Electron 产物
npm run build

# 本地打包 iOS IPA（需本机已安装 Xcode）
npm run package:ios

# 本地打包 macOS Apple Silicon DMG
npm run package:mac
```

## GitHub Actions 自动打包

工作流文件位于 [.github/workflows/build-macos.yml](.github/workflows/build-macos.yml)，会读取 [build-targets.config.json](build-targets.config.json) 中的平台开关（默认仅构建 iPhone `.ipa`），仅在**推送 `v*` 标签**或手动触发 `workflow_dispatch` 时运行（普通 `main` 分支提交不会消耗打包额度）：

```bash
git tag v3.x.x
git push origin v3.x.x
```

标签打包完成后，构建产物会直接发布到对应的 GitHub Release 页面；如需按需开启 macOS、Windows 或 Android 打包，可参考 [BUILD_TARGETS.md](BUILD_TARGETS.md)。
