# 打包平台开关配置与本地打包指南

本仓库同时支持 **Mac 本地一键打包 iPhone IPA**（不依赖 GitHub）以及 **GitHub Actions 按开关自动打包发布**。目前默认**只打包 iPhone（iOS IPA）版本**，其他平台（macOS、Windows、Android）默认关闭，可随时通过修改配置文件按需开启或关闭。

---

## 1. 配置文件位置与默认配置

配置文件位于仓库根目录：[build-targets.config.json](./build-targets.config.json)

当前默认配置如下（仅打包 iPhone 版本）：

```json
{
  "targets": {
    "ios": true,
    "macosArm64": false,
    "macosX64": false,
    "windows": false,
    "android": false
  }
}
```

---

## 2. 开关字段说明

| 字段名 | 对应平台 | 默认状态 | 生成产物 | 触发的 CI Job |
| :--- | :--- | :--- | :--- | :--- |
| `targets.ios` | iPhone（iOS） | `true`（开启） | `Reeden-2.0.0-iOS-unsigned.ipa` | `build-apple` |
| `targets.macosArm64` | macOS（Apple Silicon M 系列） | `false`（关闭） | `Reeden-*-arm64.dmg` | `build-apple` |
| `targets.macosX64` | macOS（Intel 芯片） | `false`（关闭） | `Reeden-*-x64.dmg` | `build-apple` |
| `targets.windows` | Windows（64 位安装版） | `false`（关闭） | `Reeden-*-windows-setup.exe` | `build-windows` |
| `targets.android` | Android（APK） | `false`（关闭） | `Reeden-2.0.0-android.apk` | `build-android` |

---

## 3. Mac 本地一键打包 iPhone IPA（完全脱离 GitHub）

在 macOS 电脑上可直接生成与 GitHub Actions 完全一致的 `release/Reeden-2.0.0-iOS-unsigned.ipa`：

### 一次性环境准备
1. 从 Mac 的 **App Store** 免费安装完整版 **Xcode**，安装完成后打开一次 Xcode，同意许可协议并下载 **iOS Platform SDK**。
2. 切换开发者工具路径并安装 CocoaPods：
   ```bash
   sudo xcode-select -s /Applications/Xcode.app/Contents/Developer
   brew install cocoapods
   ```

### 本地执行打包
在项目根目录运行：
```bash
npm run package:ios
```
脚本（[scripts/package-ios.mjs](./scripts/package-ios.mjs)）会自动完成环境自检、`npm run build:web`、Capacitor iOS 同步、`pod install`、`xcodebuild` 编译以及 IPA 打包，最终输出到：
`release/Reeden-2.0.0-iOS-unsigned.ipa`

---

## 4. 常见开关切换示例（GitHub Actions）

### 仅打包 iPhone 版本（当前默认）
```json
{
  "targets": {
    "ios": true,
    "macosArm64": false,
    "macosX64": false,
    "windows": false,
    "android": false
  }
}
```

### 仅打包手机双端（iPhone + Android）
```json
{
  "targets": {
    "ios": true,
    "macosArm64": false,
    "macosX64": false,
    "windows": false,
    "android": true
  }
}
```

### 恢复全平台打包（macOS + Windows + iOS + Android）
```json
{
  "targets": {
    "ios": true,
    "macosArm64": true,
    "macosX64": true,
    "windows": true,
    "android": true
  }
}
```

---

## 5. 本地校验与触发 GitHub 自动发布

1. **本地检查配置是否合法**：
   ```bash
   npm run build:targets
   ```
   该命令会调用 [scripts/read-build-targets.mjs](./scripts/read-build-targets.mjs) 校验 JSON 格式和布尔值，并打印各平台开关状态。
2. **提交并打新版本标签推送**：
   ```bash
   git add build-targets.config.json
   git commit -m "构建：更新打包平台开关配置"
   git tag v3.6.9
   git push origin main v3.6.9
   ```

---

## 6. GitHub Actions 零存储占用说明与注意事项

- **Tag 发布不占用 0.5 GB Actions Storage**：推送 `v*` 标签触发 [.github/workflows/build-macos.yml](./.github/workflows/build-macos.yml) 时，各平台构建产物直接上传到 **GitHub Release**（Release 附件不计入 Actions Storage 额度），跳过 `upload-artifact` 中转步骤，Actions 存储占用为 **0 MB**。
- **如何清理历史超额占用**：如果账号此前已占满 0.5 GB Actions Storage，只需到 GitHub 仓库的 **Actions** 页面，点开旧构建记录删除底部的 **Artifacts**（不会影响已发布的 Releases），即可立即恢复免费额度。
- **手动调试构建**：在 GitHub Actions 页面手动触发 `workflow_dispatch` 时才会上传临时 Artifact，且自动设置 `retention-days: 1`（1 天后自动过期清理）。
- **仅开 iPhone 时加速打包**：当 `macosArm64` 和 `macosX64` 都为 `false` 时，`build-apple` 会自动跳过 Electron 主进程编译和 macOS DMG 打包，仅编译前端资源与 iOS IPA。
- **全部关闭时的保护机制**：如果 5 个开关全部设为 `false`（`any=false`），所有平台打包 Job 都会自动跳过。
