import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf-8'));
const version = pkg.version || '2.0.0';
const env = { ...process.env, LANG: 'en_US.UTF-8', LC_ALL: 'en_US.UTF-8' };

function run(cmd, args, opts = {}) {
  console.log(`\n▶ ${cmd} ${args.join(' ')}`);
  execFileSync(cmd, args, {
    stdio: 'inherit',
    cwd: opts.cwd || rootDir,
    env,
  });
}

function checkEnvironment() {
  if (process.platform !== 'darwin') {
    console.error('❌ 本地打包 iOS IPA 必须在 macOS 上运行。');
    process.exit(1);
  }

  const xcVer = spawnSync('xcodebuild', ['-version'], { encoding: 'utf-8', env });
  if (xcVer.status !== 0) {
    console.error('❌ 未检测到完整版 Xcode（当前 xcodebuild 不可用）：');
    console.error((xcVer.stderr || xcVer.stdout || '').trim());
    console.error('\n请按以下步骤完成一次性环境配置：');
    console.error('1. 在 Mac 的 App Store 免费下载安装「Xcode」；');
    console.error('2. 打开 Xcode 一次，同意许可协议并勾选安装 iOS Platform SDK；');
    console.error('3. 在终端执行：sudo xcode-select -s /Applications/Xcode.app/Contents/Developer');
    console.error('4. 完成后重新运行：npm run package:ios');
    process.exit(1);
  }

  const sdks = spawnSync('xcodebuild', ['-showsdks'], { encoding: 'utf-8', env });
  if (!/iphoneos/i.test(sdks.stdout || '')) {
    console.error('❌ 检测到 Xcode，但尚未安装 iOS (iphoneos) SDK。');
    console.error('请打开 Xcode → Settings → Components / Platforms 下载 iOS SDK 后再试。');
    process.exit(1);
  }

  const podVer = spawnSync('pod', ['--version'], { encoding: 'utf-8', env });
  if (podVer.status !== 0) {
    console.error('❌ 未检测到 CocoaPods，请先运行：brew install cocoapods');
    process.exit(1);
  }

  console.log(`✅ 环境检测通过：${(xcVer.stdout || '').split('\n')[0]} | CocoaPods ${(podVer.stdout || '').trim()}`);
}

checkEnvironment();

// 1. Build web assets & neural voice models
run('npm', ['run', 'build:web']);

// 2. Prepare / sync Capacitor iOS project
const iosDir = path.join(rootDir, 'ios');
if (!fs.existsSync(iosDir)) {
  run('npx', ['cap', 'add', 'ios']);
}
run('npx', ['cap', 'sync', 'ios']);
run('node', ['scripts/patch-ios-plist.mjs']);

const iosAppDir = path.join(iosDir, 'App');
const podfilePath = path.join(iosAppDir, 'Podfile');
const workspacePath = path.join(iosAppDir, 'App.xcworkspace');
if (fs.existsSync(podfilePath) && !fs.existsSync(workspacePath)) {
  run('pod', ['install'], { cwd: iosAppDir });
}

const iconSrc = path.join(rootDir, 'build', 'icon.png');
const iconDstDir = path.join(iosAppDir, 'App', 'Assets.xcassets', 'AppIcon.appiconset');
if (fs.existsSync(iconSrc) && fs.existsSync(iconDstDir)) {
  fs.copyFileSync(iconSrc, path.join(iconDstDir, 'AppIcon-512@2x.png'));
}

// 3. Build unsigned iOS Release .app
const iosBuildDir = path.join(rootDir, 'ios-build');
const xcodeArgs = fs.existsSync(workspacePath)
  ? ['-workspace', 'ios/App/App.xcworkspace']
  : ['-project', 'ios/App/App.xcodeproj'];

run('xcodebuild', [
  ...xcodeArgs,
  '-scheme',
  'App',
  '-configuration',
  'Release',
  '-sdk',
  'iphoneos',
  '-destination',
  'generic/platform=iOS',
  'CODE_SIGNING_ALLOWED=NO',
  'CODE_SIGNING_REQUIRED=NO',
  'CODE_SIGNING_IDENTITY=',
  `CONFIGURATION_BUILD_DIR=${iosBuildDir}`,
  'build',
]);

// 4. Package Payload/App.app into release/Reeden-<version>-iOS-unsigned.ipa
const appBundle = path.join(iosBuildDir, 'App.app');
if (!fs.existsSync(appBundle)) {
  console.error(`❌ 未找到构建产物: ${appBundle}`);
  process.exit(1);
}

const releaseDir = path.join(rootDir, 'release');
const payloadDir = path.join(rootDir, 'Payload');
const ipaName = `Reeden-${version}-iOS-unsigned.ipa`;
const ipaPath = path.join(releaseDir, ipaName);

fs.mkdirSync(releaseDir, { recursive: true });
fs.rmSync(payloadDir, { recursive: true, force: true });
fs.mkdirSync(payloadDir, { recursive: true });
fs.rmSync(ipaPath, { force: true });

run('cp', ['-R', appBundle, path.join(payloadDir, 'App.app')]);
run('zip', ['-qr', ipaPath, 'Payload']);
fs.rmSync(payloadDir, { recursive: true, force: true });

const sizeMb = (fs.statSync(ipaPath).size / (1024 * 1024)).toFixed(2);
console.log(`\n🎉 本地 iOS IPA 打包完成：${ipaPath} (${sizeMb} MB)`);
