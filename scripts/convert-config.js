#!/usr/bin/env node
/* eslint-disable */
// AUTO-GENERATED SCRIPT: Converts config.json to TypeScript definition.
// Usage: node scripts/convert-config.js

const fs = require('fs');
const path = require('path');

// Resolve project root (one level up from scripts folder)
const projectRoot = path.resolve(__dirname, '..');

// Paths
const configPath = path.join(projectRoot, 'config.json');
const libDir = path.join(projectRoot, 'src', 'lib');
const oldRuntimePath = path.join(libDir, 'runtime.ts');
const newRuntimePath = path.join(libDir, 'runtime.ts');

// Delete the old runtime.ts file if it exists
if (fs.existsSync(oldRuntimePath)) {
  fs.unlinkSync(oldRuntimePath);
  console.log('旧的 runtime.ts 已删除');
}

// Read and parse config.json
let rawConfig;
try {
  rawConfig = fs.readFileSync(configPath, 'utf8');
} catch (err) {
  console.error(`无法读取 ${configPath}:`, err);
  process.exit(1);
}

let config;
try {
  config = JSON.parse(rawConfig);
} catch (err) {
  console.error('config.json 不是有效的 JSON:', err);
  process.exit(1);
}

// 片源不放在公开仓库里。构建时按下面顺序合并进来（后面的覆盖前面的）：
//   1. config.local.json（已被 .gitignore 忽略，本地 / Docker 用）
//   2. 环境变量 CKTV_SOURCES（Cloudflare Pages 用）：内容是 JSON，或 gzip 后再 base64 的 JSON，
//      结构和 config.json 一样，只需要写 api_site / adult_api_site
function mergeSources(extra, from) {
  if (!extra || typeof extra !== 'object') return;
  for (const key of ['api_site', 'adult_api_site', 'api_categories']) {
    if (extra[key] && typeof extra[key] === 'object') {
      config[key] = { ...(config[key] || {}), ...extra[key] };
    }
  }
  console.log(`已合并片源：${from}`);
}
const localPath = path.join(projectRoot, 'config.local.json');
if (fs.existsSync(localPath)) {
  try {
    mergeSources(
      JSON.parse(fs.readFileSync(localPath, 'utf8')),
      'config.local.json'
    );
  } catch (err) {
    console.error('config.local.json 不是有效的 JSON:', err);
    process.exit(1);
  }
}
const envSources = (process.env.CKTV_SOURCES || '').trim();
if (envSources) {
  try {
    const text = envSources.startsWith('{')
      ? envSources
      : require('zlib')
          .gunzipSync(Buffer.from(envSources, 'base64'))
          .toString('utf8');
    mergeSources(JSON.parse(text), '环境变量 CKTV_SOURCES');
  } catch (err) {
    console.error('CKTV_SOURCES 解析失败:', err);
    process.exit(1);
  }
}

// Prepare TypeScript file content
const tsContent =
  `// 该文件由 scripts/convert-config.js 自动生成，请勿手动修改\n` +
  `/* eslint-disable */\n\n` +
  `export const config = ${JSON.stringify(config, null, 2)} as const;\n\n` +
  `export type RuntimeConfig = typeof config;\n\n` +
  `export default config;\n`;

// Ensure lib directory exists
if (!fs.existsSync(libDir)) {
  fs.mkdirSync(libDir, { recursive: true });
}

// Write to runtime.ts
try {
  fs.writeFileSync(newRuntimePath, tsContent, 'utf8');
  console.log('已生成 src/lib/runtime.ts');
} catch (err) {
  console.error('写入 runtime.ts 失败:', err);
  process.exit(1);
}
