#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const unique = (values) => [...new Set(values)];
const normalize = (path) => path.replaceAll('\\', '/').replace(/^\.\//, '');

export function matchesPath(path, pattern) {
  const escaped = pattern.split('**').map((part) => part.split('*')
    .map((literal) => literal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[^/]*')).join('.*');
  return new RegExp(`^${escaped}$`).test(normalize(path));
}

export function selectContext(paths, config) {
  const files = unique(paths.map(normalize)).sort();
  const matchingFiles = (rule) => files.filter((file) => (rule.paths ?? []).some((pattern) => matchesPath(file, pattern))
    && !(rule.excludePaths ?? []).some((pattern) => matchesPath(file, pattern)));
  const rules = (config.rules ?? []).filter((rule) => matchingFiles(rule).length);
  const checkRules = rules.filter((rule) => !rule.codeOnly || matchingFiles(rule).some((file) => !file.endsWith('.md')));
  const covered = new Set(rules.flatMap(matchingFiles));
  return {
    files,
    matchedRules: rules.map((rule) => rule.id),
    documents: unique([...(config.alwaysRead ?? ['AGENTS.md']), ...rules.flatMap((rule) => rule.documents ?? [])]),
    checks: unique(checkRules.flatMap((rule) => rule.checks ?? [])),
    adrConsiderations: unique(checkRules.flatMap((rule) => rule.adr ? [rule.adr] : [])),
    unmatched: files.filter((file) => !covered.has(file)),
    execution: '仅输出建议；不执行检查、CI、写入或部署。',
  };
}

export function repositoryRoot(start, run = execFileSync) {
  return run('git', ['rev-parse', '--show-toplevel'], { cwd: start, encoding: 'utf8', windowsHide: true }).trim();
}

export function changedPaths(root, base, run = execFileSync) {
  const git = (args) => run('git', args, { cwd: root, encoding: 'utf8', windowsHide: true }).split('\0').filter(Boolean);
  return unique([
    ...(base ? git(['diff', '--name-only', '-z', `${base}...HEAD`, '--']) : []),
    ...git(['diff', '--name-only', '-z', '--']),
    ...git(['diff', '--cached', '--name-only', '-z', '--']),
    ...git(['ls-files', '--others', '--exclude-standard', '-z']),
  ]);
}

export function parseArguments(args) {
  const options = { files: [], json: false };
  const value = (flag, index) => {
    const next = args[index + 1];
    if (!next || next.startsWith('-')) throw new Error(`${flag} 需要一个值`);
    return next;
  };
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === '--json') options.json = true;
    else if (arg === '--base') options.base = value(arg, index++);
    else if (arg === '--root') options.root = value(arg, index++);
    else if (arg === '--config') options.config = value(arg, index++);
    else if (arg === '--files') {
      const start = options.files.length;
      while (args[index + 1] && !args[index + 1].startsWith('--')) options.files.push(args[++index]);
      if (options.files.length === start) throw new Error('--files 需要至少一个仓库相对路径');
    } else if (arg === '--help' || arg === '-h') options.help = true;
    else throw new Error(`未知参数：${arg}`);
  }
  return options;
}

export function loadConfig(root, configPath) {
  const path = resolve(root, configPath ?? 'scripts/docs/context-rules.json');
  if (!existsSync(path)) throw new Error(`找不到上下文规则 ${path}；先运行 scaffold.mjs 或用 --config 指定`);
  return JSON.parse(readFileSync(path, 'utf8'));
}

function main() {
  const options = parseArguments(process.argv.slice(2));
  if (options.help) {
    console.log([
      'node context.mjs [--root <repo>] [--config <rules.json>] [--base <ref>] [--files <path> ...] [--json]',
      '默认读取暂存、未暂存及未跟踪文件；--base 另加入 base...HEAD；--files 显式选择路径。',
      '规则默认位于 <repo>/scripts/docs/context-rules.json。',
    ].join('\n'));
    return;
  }
  const root = repositoryRoot(options.root ?? process.cwd());
  const result = selectContext(options.files.length ? options.files : changedPaths(root, options.base), loadConfig(root, options.config));
  if (options.json) {
    console.log(JSON.stringify(result, null, 2));
    return;
  }
  console.log(`变更文件：${result.files.length}；匹配：${result.matchedRules.join('、') || '无专属规则'}`);
  for (const [name, values] of [
    ['按需阅读', result.documents], ['建议验证', result.checks], ['ADR 候选', result.adrConsiderations],
    ['未被任何规则覆盖（考虑补规则）', result.unmatched],
  ]) {
    if (values.length) console.log(`\n${name}\n${values.map((item) => `- ${item}`).join('\n')}`);
  }
  console.log(`\n${result.execution}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { main(); } catch (error) { console.error(error.message); process.exitCode = 1; }
}
