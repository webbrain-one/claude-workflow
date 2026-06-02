#!/usr/bin/env node
const { spawnSync } = require('child_process');
const { existsSync } = require('fs');
const path = require('path');

const hookFile = process.argv[2];

if (!hookFile) {
  console.error('Usage: node run-hook.cjs <hook-file.ts>');
  process.exit(1);
}

const hooksDir = __dirname;
const localTsx = path.join(
  hooksDir,
  'node_modules',
  '.bin',
  process.platform === 'win32' ? 'tsx.cmd' : 'tsx'
);
const hasLocalTsx = existsSync(localTsx);
const command = hasLocalTsx ? localTsx : 'npx';
const args = hasLocalTsx ? [hookFile] : ['tsx', hookFile];

const result = spawnSync(command, args, {
  cwd: hooksDir,
  env: process.env,
  stdio: 'inherit',
  shell: process.platform === 'win32',
});

if (result.error) {
  console.error(`Failed to run hook ${path.basename(hookFile)}: ${result.error.message}`);
  process.exit(1);
}

process.exit(result.status ?? 1);
