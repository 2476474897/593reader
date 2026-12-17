# 打包平台开关配置说明

本仓库的 GitHub Actions 自动打包流程已改为由根目录配置文件统一控制。目前默认**只打包 iPhone（iOS IPA）版本**，其他平台（macOS、Windows、Android）默认关闭，可随时通过修改配置文件按需开启或关闭。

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

## 3. 常见切换示例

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

## 4. 本地校验与触发自动打包流程

1. **修改开关**：编辑根目录 `build-targets.config.json`，将需要打包的平台设为 `true`，不需要的设为 `false`。
2. **本地检查配置是否合法**：
   ```bash
   npm run build:targets
   ```
   该命令会调用 [scripts/read-build-targets.mjs](./scripts/read-build-targets.mjs) 校验 JSON 格式和布尔值，并打印各平台开关状态。
3. **提交并打新版本标签推送**：
   ```bash
   git add build-targets.config.json
   git commit -m "构建：更新打包平台开关配置"
   git tag v3.6.9
   git push origin main v3.6.9
   ```
   推送 `v*` 标签后，GitHub Actions（[.github/workflows/build-macos.yml](./.github/workflows/build-macos.yml)）会先运行 `config` 任务读取开关，仅执行开启的平台编译，并在完成后自动发布包含对应安装包的 GitHub Release（也可在 GitHub Actions 页面通过 `workflow_dispatch` 手动触发构建产物）。

---

## 5. 注意事项

- **仅开 iPhone 时加速打包**：当 `macosArm64` 和 `macosX64` 都为 `false` 时，`build-apple` 会自动跳过 Electron 主进程编译和 macOS DMG 打包，仅编译前端资源与 iOS IPA，大幅缩短构建耗时。
- **全部关闭时的保护机制**：如果 5 个开关全部设为 `false`（`any=false`），所有平台打包 Job 以及 `publish-release` 都会自动跳过，不会创建空的 Release。
- **配置生效时机**：GitHub Actions 在运行每次构建时都会检出对应分支或 Tag 的 `build-targets.config.json`，因此修改配置后请务必先 `git commit` 并推送新的 `v*` 标签（或从最新 `main` 手动触发）。
