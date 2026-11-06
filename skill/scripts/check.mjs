#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, extname, isAbsolute, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { matchesPath, repositoryRoot } from './context.mjs';

export const DEFAULT_CHECK = {
  rootAgentsMaxLines: 60,
  moduleAgentsMaxLines: 80,
  adrDir: 'docs/adr',
  legacyAdrs: [],
  skipPaths: ['prototype/**', 'node_modules/**', '**/node_modules/**', 'vendor/**', 'third_party/**'],
  localArtifactPatterns: ['(?:^|/)(?:\\.?artifacts|test-results|playwright-report|coverage)(?:/|$)'],
  toolEntryFiles: ['CLAUDE.md', 'GEMINI.md'],
  forbidLineReferences: true,
};

const CODE_EXTENSIONS = 'ts|tsx|js|jsx|mjs|cjs|go|py|rs|java|kt|swift|c|cc|cpp|h|hpp|cs|rb|php|vue|svelte|sql|sh|md|json|ya?ml|toml|css|scss|html';
const PINNED_SOURCE = /\/(?:src\/commit|-\/blob|blob|raw)\/([a-f0-9]{40})\/([^?#]+)(?:#([^?]*))?$/;
const normal = (text) => text.replaceAll('\r\n', '\n');
const plain = (text) => text.replaceAll('**', '').replace(/^\s*[-*]\s+/, '').trim();
const lifecycleLine = (line) => /^(?:状态|Status|Supersedes|Superseded by|替代|取代|被替代)\s*[:：]/i.test(plain(line));
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const decode = (value) => { try { return decodeURIComponent(value); } catch { return undefined; } };

export function settings(config = {}) {
  const options = { ...DEFAULT_CHECK, ...(config.check ?? {}) };
  const artifacts = options.localArtifactPatterns.map((pattern) => new RegExp(pattern, 'i'));
  const adrDir = options.adrDir.replace(/\/+$/, '');
  return {
    ...options,
    adrDir,
    isArtifact: (file) => artifacts.some((pattern) => pattern.test(file.replaceAll('\\', '/'))),
    isSkipped: (file) => options.skipPaths.some((pattern) => matchesPath(file, pattern)),
    adrId: (file) => new RegExp(`^${escapeRegex(adrDir)}/(\\d{4})-`).exec(file)?.[1],
  };
}

export function withoutFences(text) {
  return normal(text).replace(/^\s*(`{3,}|~{3,})[^\n]*\n[\s\S]*?^\s*\1\s*$/gm, '');
}

export function markdownAnchors(text) {
  const anchors = new Set();
  const counts = new Map();
  for (const match of withoutFences(text).matchAll(/^ {0,3}#{1,6}\s+(.+?)\s*#*\s*$/gm)) {
    const slug = match[1].replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/<[^>]*>/g, '')
      .toLowerCase().replace(/[^\p{L}\p{N}\p{M}_\-\s]/gu, '').replace(/\s/g, '-');
    const count = counts.get(slug) ?? 0;
    counts.set(slug, count + 1);
    anchors.add(count ? `${slug}-${count}` : slug);
  }
  for (const match of text.matchAll(/\b(?:id|name)=["']([^"']+)["']/g)) anchors.add(match[1]);
  return anchors;
}

export function markdownLinks(text) {
  const source = withoutFences(text);
  return [...source.matchAll(/!?\[[^\]\n]*\]\(\s*(<[^>\n]+>|[^\s)]+)(?:\s+["'][^\n]*["'])?\s*\)/g),
    ...source.matchAll(/^\s*\[[^\]\n]+\]:\s*(<[^>\n]+>|\S+)/gm)].map((match) => match[1].replace(/^<|>$/g, ''));
}

export function linkProblems(file, text, root, { publishedFiles, isArtifact = () => false } = {}) {
  const errors = [];
  for (const link of markdownLinks(text)) {
    if (/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(link)) continue;
    const decoded = decode(link);
    if (decoded === undefined) { errors.push(`${file}: 无效链接编码 ${link}`); continue; }
    const [pathname, fragment] = decoded.split('#');
    const path = pathname ? resolve(root, dirname(file), pathname.split('?')[0]) : resolve(root, file);
    if (isAbsolute(pathname) || relative(root, path).startsWith('..')) {
      errors.push(`${file}: 本地链接越出仓库 ${link}`);
      continue;
    }
    if (!existsSync(path)) { errors.push(`${file}: 链接目标不存在 ${link}`); continue; }
    const target = relative(root, path).replaceAll('\\', '/');
    if (publishedFiles && (isArtifact(target) || !(target === '' || publishedFiles.has(target)
      || [...publishedFiles].some((candidate) => candidate.startsWith(`${target}/`))))) {
      errors.push(`${file}: 链接目标未纳入 Git 活文档或源码 ${link}`);
      continue;
    }
    if (fragment && extname(path).toLowerCase() === '.md' && !markdownAnchors(readFileSync(path, 'utf8')).has(fragment)) {
      errors.push(`${file}: 锚点不存在 ${link}`);
    }
  }
  return errors;
}

export function lineReferenceProblems(file, text) {
  const source = withoutFences(text);
  const errors = [...source.matchAll(new RegExp(`\`[\\w./-]+\\.(?:${CODE_EXTENSIONS}):\\d+(?::\\d+)?\``, 'g'))]
    .map((match) => `${file}: 引用了行号 ${match[0]}；改用文件、函数或类型名称`);
  for (const link of markdownLinks(text)) {
    if (/#L\d+/.test(link) && !/[a-f0-9]{40}/.test(link)) errors.push(`${file}: 行号链接未固定 commit ${link}`);
  }
  return errors;
}

export function commandProblems(file, text, commands) {
  return [...new Set([...text.matchAll(/\b(?:npm|pnpm|yarn)\s+run\s+([\w][\w:.-]*)/g)]
    .map((match) => match[1].replace(/[.:-]+$/, '')))]
    .filter((command) => !commands.has(command)).map((command) => `${file}: npm 脚本不存在 ${command}`);
}

export function adrStatus(text) {
  const line = normal(text).split('\n').find((item) => /^(?:状态|Status)\s*[:：]/i.test(plain(item)));
  return line ? plain(line).replace(/^(?:状态|Status)\s*[:：]\s*/i, '') : undefined;
}

export function restoreHistoricalSourceLinks(file, before, after, { root, baseline, publishedFiles, git }) {
  if (after === undefined) return after;
  const replacements = new Map();
  for (const source of markdownLinks(before)) {
    if (/^(?:[a-z][a-z\d+.-]*:|\/)/i.test(source)) continue;
    const [name, fragment = ''] = source.split('#');
    const decodedName = decode(name);
    if (!decodedName) continue;
    const path = relative(root, resolve(root, dirname(file), decodedName)).replaceAll('\\', '/');
    if (path.startsWith('..') || publishedFiles.has(path)) continue;
    for (const target of markdownLinks(after)) {
      const match = PINNED_SOURCE.exec(target);
      if (!match || decode(match[2]) !== path || decode(match[3] ?? '') !== decode(fragment)) continue;
      try {
        const original = git(['rev-parse', `${baseline}:${path}`]).trim();
        const archived = git(['rev-parse', `${match[1]}:${path}`]).trim();
        if (/^[a-f0-9]{40,64}$/.test(original) && original === archived) replacements.set(target, source);
      } catch { /* Missing historical objects cannot establish equivalent sources. */ }
    }
  }
  const replace = (target) => {
    const angled = target.startsWith('<');
    const replacement = replacements.get(target.replace(/^<|>$/g, ''));
    return replacement === undefined ? target : angled ? `<${replacement}>` : replacement;
  };
  return after.replace(/(!?\[[^\]\n]*\]\(\s*)(<[^>\n]+>|[^\s)]+)((?:\s+["'][^\n]*["'])?\s*\))/g,
    (_match, prefix, target, suffix) => `${prefix}${replace(target)}${suffix}`)
    .replace(/^(\s*\[[^\]\n]+\]:\s*)(<[^>\n]+>|\S+)/gm,
      (_match, prefix, target) => `${prefix}${replace(target)}`);
}

export function adrRevisionProblems(file, before, after, options = settings()) {
  const previousStatus = adrStatus(before) ?? '';
  const body = (text) => normal(text).split('\n').filter((line) => !lifecycleLine(line)).join('\n');
  if (options.legacyAdrs.includes(options.adrId(file))) {
    if (after === undefined || body(before) !== body(after)) return [`${file}: 历史 ADR 原文不可改写或删除；新增决策另取编号`];
    const nextStatus = adrStatus(after) ?? '';
    if (previousStatus === nextStatus || /^(?:Deprecated$|Superseded by \[?ADR-\d{4})/.test(nextStatus)) return [];
    return [`${file}: 历史 ADR 只可补 Deprecated / Superseded 生命周期状态，不追填批准历史`];
  }
  if (!/^(?:Accepted$|Rejected$|Deprecated$|Superseded by )/.test(previousStatus)) return [];
  if (after === undefined) return [`${file}: 已定案 ADR 不可删除`];
  const errors = body(before) === body(after) ? [] : [`${file}: 已定案 ADR 正文不可重写；请追加新 ADR`];
  if (previousStatus === 'Rejected') {
    if (adrStatus(after) !== 'Rejected') errors.push(`${file}: Rejected ADR 保留否决原因与状态，新提议另取编号`);
    return errors;
  }
  if (!/^(?:Accepted$|Deprecated$|Superseded by \[?ADR-\d{4})/.test(adrStatus(after) ?? '')) {
    errors.push(`${file}: Accepted ADR 只能保留或进入 Deprecated / Superseded 状态`);
  }
  if (previousStatus !== 'Accepted' && adrStatus(after) === 'Accepted') errors.push(`${file}: 已废弃或替代的 ADR 不可重新激活；应追加新决策`);
  return errors;
}

export function adrFormatProblems(file, text, options = settings()) {
  if (options.legacyAdrs.includes(options.adrId(file)) || /\/(?:0000-template|template|README)\.md$/.test(file)) return [];
  const id = new RegExp(`^${escapeRegex(options.adrDir)}/(\\d{4})-[a-z0-9]+(?:-[a-z0-9]+)*\\.md$`).exec(file)?.[1];
  if (!id || id === '0000') return [`${file}: ADR 文件名须为四位编号加英文动宾短语（kebab-case）`];
  const errors = [];
  if (!new RegExp(`^# ADR-${id}[:：]\\s*\\S`, 'm').test(text)) errors.push(`${file}: 标题须含匹配的 ADR-${id}`);
  const status = adrStatus(text);
  if (!/^(?:Proposed$|Accepted$|Rejected$|Deprecated$|Superseded by \[?ADR-\d{4}(?:\]|\b))/.test(status ?? '')) errors.push(`${file}: 缺少有效状态`);
  if (!/(?:日期|Date)\*?\*?\s*[:：]\s*\d{4}-\d{2}-\d{2}/i.test(text)) errors.push(`${file}: 缺少日期`);
  if (!/(?:决策参与人|参与人|Deciders|Participants)\*?\*?\s*[:：]\s*\S/i.test(text)) errors.push(`${file}: 缺少决策参与人`);
  const headings = [...text.matchAll(/^##\s+(.+)$/gm)].map((match) => match[1]);
  for (const [name, pattern] of [
    ['背景', /Context|背景/i], ['驱动因素', /Drivers|驱动/i], ['备选方案', /Considered Options|备选/i],
    ['决策结果', /Decision Outcome|决策结果/i], ['后果', /Consequences|后果/i],
  ]) {
    if (!headings.some((heading) => pattern.test(heading))) errors.push(`${file}: 缺少${name}章节`);
  }
  for (const [name, pattern] of [['正面收益', /Positive|正面/], ['负面代价', /Negative|Trade-offs|负面/], ['后续行动', /Follow-ups|后续|跟进项/]]) {
    if (!pattern.test(text)) errors.push(`${file}: 后果须包括${name}`);
  }
  const optionsSection = text.split(/^##\s+.*(?:Considered Options|备选).*$/mi)[1]?.split(/^##\s+/m)[0] ?? '';
  const optionItems = optionsSection.split('\n').filter((line) => /^(?:###\s+|[-*]\s+\*\*|\|[^|]+\|)/.test(line));
  const tableRows = optionItems.filter((line) => line.startsWith('|') && !/^\|\s*[-:]/.test(line));
  const count = optionItems.filter((line) => !line.startsWith('|')).length + Math.max(0, tableRows.length - 1);
  if (count < 2) errors.push(`${file}: 至少记录两个实际评估的备选方案`);
  return errors;
}

export function checkRepository(root, { base, config = {} } = {}) {
  const options = settings(config);
  const git = (args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  const list = (args) => git(args).split('\0').filter(Boolean);
  // The index is what can be committed: staged removals must not be reported
  // merely because an ignored local copy is intentionally retained.
  const tracked = list(['ls-files', '--cached', '-z']);
  const trackedFiles = new Set(tracked);
  const stagedDeleted = new Set(list(['diff', '--cached', '--name-only', '--diff-filter=D', '--no-renames', '-z']));
  const untracked = list(['ls-files', '--others', '--exclude-standard', '-z']).filter((file) => !stagedDeleted.has(file));
  const publishedFiles = new Set([...tracked, ...untracked]);
  const present = (file) => existsSync(resolve(root, file)) && statSync(resolve(root, file)).isFile();
  const errors = tracked.filter(options.isArtifact)
    .map((file) => `${file}: 本地产物不可进入 Git；移至忽略的 artifacts/，仓库只维护活文档与指针`);
  const files = [...publishedFiles].filter((file) => file.endsWith('.md') && !options.isSkipped(file)
    && !options.isArtifact(file) && present(file)).sort();

  const commands = new Set();
  for (const manifest of [...publishedFiles].filter((file) => basename(file) === 'package.json' && !options.isSkipped(file) && present(file))) {
    try {
      for (const name of Object.keys(JSON.parse(readFileSync(resolve(root, manifest), 'utf8')).scripts ?? {})) commands.add(name);
    } catch { errors.push(`${manifest}: 无法解析 JSON`); }
  }

  const ids = new Map();
  for (const file of files) {
    const text = readFileSync(resolve(root, file), 'utf8');
    errors.push(...linkProblems(file, text, root, { publishedFiles, isArtifact: options.isArtifact }));
    if (commands.size) errors.push(...commandProblems(file, text, commands));
    if (options.forbidLineReferences) errors.push(...lineReferenceProblems(file, text));
    const name = basename(file);
    if (name === 'AGENTS.md') {
      const limit = file === 'AGENTS.md' ? options.rootAgentsMaxLines : options.moduleAgentsMaxLines;
      if (text.trimEnd().split('\n').length > limit) errors.push(`${file}: 作用域入口超过 ${limit} 行，请提取到专项文档`);
    }
    if (options.toolEntryFiles.includes(name) && !/@AGENTS\.md|\]\([^)]*AGENTS\.md\)/.test(text)) {
      errors.push(`${file}: 工具专用入口须引用 AGENTS.md，不另写一套规则`);
    }
    if (file.startsWith(`${options.adrDir}/`)) {
      errors.push(...adrFormatProblems(file, text, options));
      const id = options.adrId(file);
      if (id && id !== '0000') {
        if (ids.has(id)) errors.push(`${file}: ADR 编号 ${id} 与 ${ids.get(id)} 重复`);
        ids.set(id, file);
      }
    }
  }

  for (const rule of config.rules ?? []) {
    if (commands.size) errors.push(...commandProblems(`context-rules.json#${rule.id}`, (rule.checks ?? []).join('\n'), commands));
  }
  if (config.rules) {
    for (const file of new Set([...(config.alwaysRead ?? ['AGENTS.md']), ...config.rules.flatMap((rule) => rule.documents ?? [])])) {
      if (!existsSync(resolve(root, file))) errors.push(`上下文规则引用不存在：${file}`);
      else if (!publishedFiles.has(file) || options.isArtifact(file)) errors.push(`上下文规则须指向 Git 中的活文档：${file}`);
    }
  }

  let baseline;
  if (base) {
    try { baseline = git(['merge-base', base, 'HEAD']).trim(); } catch { errors.push(`ADR 历史核对缺少有效基线：无法求 ${base} 与 HEAD 的共同祖先`); }
  } else {
    try { baseline = git(['rev-parse', '--verify', 'HEAD']).trim(); } catch { /* No commits yet: nothing historical to protect. */ }
  }
  if (baseline) {
    const priorFiles = git(['ls-tree', '-r', '--name-only', baseline, '--', options.adrDir]).trim().split('\n')
      .filter((path) => options.adrId(path) && options.adrId(path) !== '0000');
    const highest = Math.max(0, ...priorFiles.map((file) => Number(options.adrId(file))));
    for (const file of priorFiles) {
      const after = trackedFiles.has(file) && present(file) ? readFileSync(resolve(root, file), 'utf8') : undefined;
      const before = git(['show', `${baseline}:${file}`]);
      errors.push(...adrRevisionProblems(file, before,
        restoreHistoricalSourceLinks(file, before, after, { root, baseline, publishedFiles, git }), options));
    }
    for (const [id, file] of ids) if (!priorFiles.includes(file) && Number(id) <= highest) errors.push(`${file}: 新 ADR 编号须大于历史最大编号 ${highest}`);
  }
  for (const [id, file] of ids) {
    const status = adrStatus(readFileSync(resolve(root, file), 'utf8')) ?? '';
    if (!status.startsWith('Superseded by ')) continue;
    const target = /ADR-(\d{4})/.exec(status)?.[1];
    const targetFile = ids.get(target);
    if (!targetFile || target === id) errors.push(`${file}: 替代目标无效`);
    else {
      const reverse = normal(readFileSync(resolve(root, targetFile), 'utf8')).split('\n')
        .some((line) => /^(?:Supersedes|替代|取代)\s*[:：]/i.test(plain(line)) && line.includes(`ADR-${id}`));
      if (!reverse) errors.push(`${targetFile}: 须用 Supersedes/替代 元数据反向关联 ADR-${id}`);
    }
  }
  return { files: files.length, baseline, errors };
}

function parseArguments(args) {
  const options = {};
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === '--help' || arg === '-h') options.help = true;
    else if (['--base', '--root', '--config'].includes(arg)) {
      const value = args[++index];
      if (!value || value.startsWith('-')) throw new Error(`${arg} 需要一个值`);
      options[arg.slice(2)] = value;
    } else throw new Error(`未知参数：${arg}`);
  }
  return options;
}

function main() {
  const options = parseArguments(process.argv.slice(2));
  if (options.help) {
    console.log([
      'node check.mjs [--root <repo>] [--config <rules.json>] [--base <ref>]',
      '默认对比 HEAD 检查未提交的 ADR 改写；--base 另检查该 ref 与 HEAD 共同基线之后已提交的范围。',
      '检查 Git 可见活文档的链接／锚点、npm 脚本、行号引用、AGENTS 行数、工具入口和 ADR；拒绝进入 Git 的本地产物。',
    ].join('\n'));
    return;
  }
  const root = repositoryRoot(options.root ?? process.cwd());
  const configPath = resolve(root, options.config ?? 'scripts/docs/context-rules.json');
  const config = existsSync(configPath) ? JSON.parse(readFileSync(configPath, 'utf8')) : {};
  if (!existsSync(configPath)) console.log(`未找到 ${relative(root, configPath)}，使用默认检查设置，跳过上下文规则核对。`);
  const result = checkRepository(root, { base: options.base, config });
  for (const error of result.errors) console.error(error);
  console.log(`文档检查：${result.files} 份活文档；ADR 基线 ${result.baseline ?? '不可用'}；${result.errors.length} 个问题。`);
  if (result.errors.length) process.exitCode = 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { main(); } catch (error) { console.error(error.message); process.exitCode = 1; }
}
