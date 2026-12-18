# 593Reader 本地测试与启动指南

本文档说明如何在本地启动并访问 **593Reader 完整网页版主应用** 与 **听书引擎专项在线测试台**，以及如何查看自动落盘的听书性能日志。

---

## 一、首次前置准备

如果是新拉取的环境，请先安装依赖并确保离线语音模型已下载到 `public/piper-wasm/`：

```bash
npm install
node scripts/fetch-neural-voices.mjs
```

---

## 二、方式一：开发模式启动（推荐）

只需一条命令，即可同时开启**主应用**与**听书测试台**，并自动启用本地日志落盘中间件：

```bash
npx vite --host 127.0.0.1 --port 5173 --strictPort
```

启动后可在浏览器访问以下两个页面：

| 页面 | 访问地址 | 用途说明 |
| :--- | :--- | :--- |
| **593Reader 网页版主应用** | http://127.0.0.1:5173/ | 完整书架（内置《红楼梦》《三国演义》等示例书）、阅读器、目录/菜单、统计、笔记、AI 助手与正式听书流程 |
| **听书引擎专项在线测试台** | http://127.0.0.1:5173/testHtml/tts-test.html | 内置《第一百零一章》测试正文，支持左右独立滚动、逐句角色/情绪标注、点击任意句「从此听」、实时耗时监控与自动日志写入 |

> **补充（桌面端 Electron 模式）**：如需同时启动桌面端窗口与网页服务，可运行 `npm run dev`（同样会在 `5173` 端口启动 Vite）。

---

## 三、方式二：生产包预览模式

如果需要测试打包编译后的 `dist/` 生产静态资源（模拟真实上线环境）：

```bash
npm run build:web && npx vite preview --host 127.0.0.1 --port 4173 --strictPort
```

启动后访问完整主应用：

- **593Reader 生产包主应用**：http://127.0.0.1:4173/

> **注意**：`vite preview` 仅服务 `dist/` 打包产物，不包含开发期的 `/testHtml/tts-test.html` 测试台与 `/__tts-log` 日志落盘接口。

---

## 四、测试日志落盘说明（`testHtml/tts-test-log/`）

在开发模式下访问 `http://127.0.0.1:5173/testHtml/tts-test.html` 进行朗读测试时，由 `testHtml/ttsTestLoggerPlugin.ts` 自动写入本地日志目录 `testHtml/tts-test-log/`（已在 `.gitignore` 中忽略，不会提交到 Git）：

- **`testHtml/tts-test-log/latest.log`**：当前测试会话的人类可读时间轴日志（含模型初始化、缓存命中、每句合成耗时、`rtf`、句间真实间隔 `gapMs`；若 `gapMs > 300ms` 或 `waitMs > 300ms` 会自动标出 `⚠️ STALL` 警示）。
- **`testHtml/tts-test-log/latest.jsonl`**：同一次测试的结构化 JSONL 明细，方便脚本统计耗时分布。
- **`testHtml/tts-test-log/session-YYYYMMDD-HHMMSS.log/.jsonl`**：每次打开测试台或点击「新建日志」都会按时间戳单独归档保存一份完整记录。

---

## 五、常用操作与排错

- **停止服务**：在运行命令的终端按 `Ctrl + C`。
- **端口被占用**：如果 `5173` 或 `4173` 端口已被占用，可把 `--port` 改为其他端口（例如 `npx vite --host 127.0.0.1 --port 5174`），再将浏览器地址中的端口号对应修改即可。
