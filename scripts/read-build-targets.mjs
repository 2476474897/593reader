import fs from 'node:fs';
import path from 'node:path';

const configPath = path.resolve(process.cwd(), 'build-targets.config.json');

if (!fs.existsSync(configPath)) {
  console.error(`找不到打包配置文件: ${configPath}`);
  process.exit(1);
}

let parsed;
try {
  parsed = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
} catch (err) {
  console.error(`解析 build-targets.config.json 失败: ${err.message}`);
  process.exit(1);
}

const rawTargets = parsed?.targets;
if (!rawTargets || typeof rawTargets !== 'object') {
  console.error('build-targets.config.json 缺少 "targets" 对象');
  process.exit(1);
}

const requiredKeys = ['ios', 'macosArm64', 'macosX64', 'windows', 'android'];
for (const key of requiredKeys) {
  if (typeof rawTargets[key] !== 'boolean') {
    console.error(`配置项 "targets.${key}" 必须是布尔值 (true / false)`);
    process.exit(1);
  }
}

const ios = rawTargets.ios;
const macosArm64 = rawTargets.macosArm64;
const macosX64 = rawTargets.macosX64;
const windows = rawTargets.windows;
const android = rawTargets.android;

const macos = macosArm64 || macosX64;
const apple = ios || macos;
const any = apple || windows || android;

const outputs = {
  ios,
  macos_arm64: macosArm64,
  macos_x64: macosX64,
  macos,
  apple,
  windows,
  android,
  any,
};

console.log('=== 当前打包平台开关 (build-targets.config.json) ===');
console.log(`- iPhone (iOS IPA)          : ${ios ? '开启' : '关闭'}`);
console.log(`- macOS Apple Silicon (arm64): ${macosArm64 ? '开启' : '关闭'}`);
console.log(`- macOS Intel (x64)          : ${macosX64 ? '开启' : '关闭'}`);
console.log(`- Windows (NSIS EXE)         : ${windows ? '开启' : '关闭'}`);
console.log(`- Android (APK)              : ${android ? '开启' : '关闭'}`);
console.log(`- 聚合状态 => apple=${apple}, macos=${macos}, any=${any}`);

const useGithubOutput = process.argv.includes('--github-output');
if (useGithubOutput) {
  const ghOut = process.env.GITHUB_OUTPUT;
  if (!ghOut) {
    console.error('传入了 --github-output，但未检测到 GITHUB_OUTPUT 环境变量');
    process.exit(1);
  }
  const lines = Object.entries(outputs).map(([k, v]) => `${k}=${v}`);
  fs.appendFileSync(ghOut, `${lines.join('\n')}\n`, 'utf-8');
  console.log(`已写入 GITHUB_OUTPUT:\n${lines.join('\n')}`);
}
