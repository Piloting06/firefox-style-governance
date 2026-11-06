#!/usr/bin/env node
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { repositoryRoot } from './context.mjs';

const SKILL = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ADR_ITEMS = [
  ['templates/adr-README.md', 'docs/adr/README.md'],
  ['templates/adr-0000-template.md', 'docs/adr/0000-template.md'],
];
const ITEMS = [
  ['templates/AGENTS.root.md', 'AGENTS.md'],
  ['templates/CLAUDE.md', 'CLAUDE.md'],
  ['templates/docs-AGENTS.md', 'docs/AGENTS.md'],
  ['templates/docs-README.md', 'docs/README.md'],
  ['templates/status.md', 'docs/status.md'],
  ['templates/scope.md', 'docs/scope.md'],
  ['templates/context-rules.json', 'scripts/docs/context-rules.json'],
  ['scripts/context.mjs', 'scripts/docs/context.mjs'],
  ['scripts/check.mjs', 'scripts/docs/check.mjs'],
];
const OTHER_ADR_DIRS = ['doc/adr', 'adr', 'docs/decisions', 'docs/architecture/decisions', 'architecture/decisions'];
const IGNORED = ['artifacts/', '.artifacts/'];
const SCRIPTS = { 'context:show': 'node scripts/docs/context.mjs', 'docs:check': 'node scripts/docs/check.mjs' };

function parseArguments(args) {
  const options = { write: false };
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === '--write') options.write = true;
    else if (arg === '--root') {
      options.root = args[++index];
      if (!options.root || options.root.startsWith('-')) throw new Error('--root 需要一个路径');
    } else if (arg === '--help' || arg === '-h') options.help = true;
    else throw new Error(`未知参数：${arg}`);
  }
  return options;
}

export function planScaffold(root) {
  const lines = [];
  const actions = [];
  const read = (path) => readFileSync(resolve(root, path), 'utf8');
  const otherAdrDir = OTHER_ADR_DIRS.find((dir) => existsSync(resolve(root, dir)));
  const items = otherAdrDir ? ITEMS : [...ITEMS, ...ADR_ITEMS];
  for (const [source, target] of items) {
    if (!existsSync(resolve(root, target))) {
      actions.push({ type: 'copy', source, target });
      lines.push(`创建  ${target}`);
      continue;
    }
    lines.push(`保留  ${target}（已存在，需要时人工合并）`);
    if (target === 'AGENTS.md') {
      const count = read(target).trimEnd().split('\n').length;
      if (count > 60) lines.push(`      根 AGENTS.md 有 ${count} 行，超过 60 行：按 retrofit-playbook 拆分`);
    }
    if (target === 'CLAUDE.md' && !/@AGENTS\.md|\]\([^)]*AGENTS\.md\)/.test(read(target))) {
      lines.push('      CLAUDE.md 未引用 AGENTS.md：把规则迁入 AGENTS 后改为单行 @AGENTS.md');
    }
  }
  if (otherAdrDir) lines.push(`注意  已有 ADR 目录 ${otherAdrDir}：在 check.adrDir 中设置为该目录，不另建 docs/adr`);
  const adrDir = resolve(root, otherAdrDir ?? 'docs/adr');
  if (existsSync(adrDir)) {
    const ids = readdirSync(adrDir).map((name) => /^(\d{4})-/.exec(name)?.[1]).filter((id) => id && id !== '0000');
    if (ids.length) lines.push(`注意  现有 ADR ${ids.join('、')}：不符合新模板的编号登记到 check.legacyAdrs，正文不改`);
  }
  const gitignore = existsSync(resolve(root, '.gitignore')) ? read('.gitignore').split(/\r?\n/).map((line) => line.trim()) : [];
  const missingIgnores = IGNORED.filter((entry) => !gitignore.includes(entry) && !gitignore.includes(`/${entry}`));
  if (missingIgnores.length) {
    actions.push({ type: 'ignore', entries: missingIgnores });
    lines.push(`追加  .gitignore：${missingIgnores.join(' ')}`);
  }
  if (existsSync(resolve(root, 'package.json'))) {
    const scripts = JSON.parse(read('package.json')).scripts ?? {};
    const missing = Object.entries(SCRIPTS).filter(([name]) => !scripts[name]);
    if (missing.length) lines.push(`建议  package.json 加入 scripts：${missing.map(([name, command]) => `"${name}": "${command}"`).join(', ')}（脚本不会自动改）`);
  }
  return { lines, actions };
}

export function applyScaffold(root, actions) {
  for (const action of actions) {
    if (action.type === 'copy') {
      const target = resolve(root, action.target);
      if (existsSync(target)) continue;
      mkdirSync(dirname(target), { recursive: true });
      copyFileSync(resolve(SKILL, action.source), target);
    } else if (action.type === 'ignore') {
      const path = resolve(root, '.gitignore');
      const existing = existsSync(path) ? readFileSync(path, 'utf8') : '';
      const prefix = existing && !existing.endsWith('\n') ? '\n' : '';
      appendFileSync(path, `${prefix}\n# 本地产物：日志、截图、报告只留本机\n${action.entries.join('\n')}\n`);
    }
  }
}

function main() {
  const options = parseArguments(process.argv.slice(2));
  if (options.help) {
    console.log('node scaffold.mjs [--root <repo>] [--write]\n默认只预览；--write 才创建缺失文件并追加 .gitignore，已存在的文件从不覆盖。');
    return;
  }
  const root = repositoryRoot(options.root ?? process.cwd());
  const { lines, actions } = planScaffold(root);
  console.log(`仓库：${root}\n${lines.join('\n')}`);
  if (!options.write) {
    console.log('\n预览模式，未写入。确认后加 --write。');
    return;
  }
  applyScaffold(root, actions);
  console.log(`\n已写入 ${actions.length} 项。下一步：按模块编辑 scripts/docs/context-rules.json，填写 AGENTS.md 中的占位符，然后运行 node scripts/docs/check.mjs。`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { main(); } catch (error) { console.error(error.message); process.exitCode = 1; }
}
