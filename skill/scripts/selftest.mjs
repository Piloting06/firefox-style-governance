#!/usr/bin/env node
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkRepository } from './check.mjs';
import { selectContext } from './context.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const root = mkdtempSync(join(tmpdir(), 'governance-selftest-'));
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const write = (path, text) => { mkdirSync(dirname(join(root, path)), { recursive: true }); writeFileSync(join(root, path), text); };
const read = (path) => readFileSync(join(root, path), 'utf8');
const config = () => JSON.parse(read('scripts/docs/context-rules.json'));
const problems = (base) => checkRepository(root, { base, config: config() }).errors;
const commit = (message) => { git('add', '-A'); git('commit', '-q', '-m', message); return git('rev-parse', 'HEAD'); };
const scaffold = (...args) => execFileSync(process.execPath, [join(HERE, 'scaffold.mjs'), '--root', root, ...args], { encoding: 'utf8' });
const expectProblem = (pattern, base) => assert.ok(problems(base).some((error) => pattern.test(error)), `缺少 ${pattern}：\n${problems(base).join('\n')}`);
const adr = (id, status, body = '原始判断。', extra = '') => [
  `# ADR-${id}: 采用示例决定`, '', `- **状态**: ${status}`, '- **日期**: 2026-01-01', '- **决策参与人**: 示例', extra,
  '## 1. 背景 (Context)', '', body, '', '## 2. 决策驱动因素 (Decision Drivers)', '', '- 约束', '',
  '## 3. 备选方案 (Considered Options)', '', '| 选项 | 优势 | 代价 |', '| --- | --- | --- |', '| 维持现状 | 无 | 有 |', '| 方案 A | 有 | 无 |', '',
  '## 4. 决策结果 (Decision Outcome)', '', '采用方案 A。', '', '## 5. 后果 (Consequences)', '',
  '- **正面收益 (Positive)**：好', '- **负面代价 (Negative)**：坏', '- **后续行动 (Follow-ups)**：看', '',
].join('\n');

let baseline;
const results = [];
function scenario(name, run) {
  try {
    run();
    results.push(`ok   ${name}`);
  } catch (error) {
    results.push(`FAIL ${name}\n     ${String(error.message).split('\n').join('\n     ')}`);
    process.exitCode = 1;
  } finally {
    git('reset', '-q', '--hard', baseline);
    git('clean', '-qfdx');
  }
}

try {
  git('init', '-q', '-b', 'main');
  git('config', 'user.email', 'selftest@example.invalid');
  git('config', 'user.name', 'selftest');
  write('README.md', '# 示例\n');
  commit('init');
  assert.match(scaffold(), /预览模式/);
  assert.match(scaffold('--write'), /创建 {2}AGENTS\.md/);
  write('docs/report.md', '# 报告\n');
  write('docs/adr/0001-adopt-example.md', adr('0001', 'Accepted', '原始判断，见 [报告](../report.md)。'));
  baseline = commit('scaffold');

  scenario('scaffold 后零问题', () => assert.deepEqual(problems(), []));
  scenario('scaffold 不覆盖已有文件', () => {
    write('AGENTS.md', '# 自定义\n');
    commit('custom');
    assert.match(scaffold('--write'), /保留 {2}AGENTS\.md/);
    assert.equal(read('AGENTS.md'), '# 自定义\n');
  });
  scenario('按路径选择上下文并列出未覆盖文件', () => {
    const result = selectContext(['src/app.ts', 'docs/a.md', 'other/x.txt'], config());
    assert.deepEqual(result.matchedRules, ['documentation', 'example-module']);
    assert.deepEqual(result.unmatched, ['other/x.txt']);
    assert.ok(result.documents.includes('docs/AGENTS.md') && result.adrConsiderations.length === 1);
  });
  scenario('只改 Markdown 时不建议代码检查', () => {
    const result = selectContext(['src/notes.md'], config());
    assert.ok(!result.checks.includes('<该模块的定向测试命令>'));
  });
  scenario('改写已采纳 ADR 被拒', () => {
    write('docs/adr/0001-adopt-example.md', adr('0001', 'Accepted', '事后修改的判断。'));
    expectProblem(/正文不可重写/);
  });
  scenario('--base 能发现已提交的改写', () => {
    write('docs/adr/0001-adopt-example.md', adr('0001', 'Accepted', '事后修改的判断。'));
    commit('rewrite');
    assert.deepEqual(problems(), []);
    expectProblem(/正文不可重写/, baseline);
  });
  scenario('Accepted 不可回退为 Proposed', () => {
    write('docs/adr/0001-adopt-example.md', adr('0001', 'Proposed', '原始判断，见 [报告](../report.md)。'));
    expectProblem(/只能保留或进入/);
  });
  scenario('替代须双向关联', () => {
    write('docs/adr/0001-adopt-example.md', adr('0001', 'Superseded by [ADR-0002](0002-replace-example.md)', '原始判断，见 [报告](../report.md)。'));
    write('docs/adr/0002-replace-example.md', adr('0002', 'Accepted'));
    expectProblem(/反向关联 ADR-0001/);
    write('docs/adr/0002-replace-example.md', adr('0002', 'Accepted', '原始判断。', '- **Supersedes**: [ADR-0001](0001-adopt-example.md)\n'));
    assert.deepEqual(problems(), []);
  });
  scenario('编号重复被拒', () => {
    write('docs/adr/0001-another-example.md', adr('0001', 'Proposed'));
    expectProblem(/编号 0001 .*重复/);
  });
  scenario('证据出树后可改为内容相同的固定 commit 链接', () => {
    git('rm', '-q', 'docs/report.md');
    const pinned = (sha) => adr('0001', 'Accepted', `原始判断，见 [报告](https://git.example.com/org/repo/blob/${sha}/docs/report.md)。`);
    write('docs/adr/0001-adopt-example.md', pinned(baseline));
    assert.deepEqual(problems(), []);
    write('docs/adr/0001-adopt-example.md', pinned('0'.repeat(40)));
    expectProblem(/正文不可重写/);
  });
  scenario('AGENTS 超过行数上限', () => {
    write('AGENTS.md', `${Array.from({ length: 61 }, (_, index) => `- 规则 ${index}`).join('\n')}\n`);
    expectProblem(/超过 60 行/);
  });
  scenario('本地产物进入 Git 被拒', () => {
    write('artifacts/run.log', 'log\n');
    git('add', '-f', 'artifacts/run.log');
    expectProblem(/本地产物不可进入 Git/);
  });
  scenario('断链与锚点', () => {
    write('docs/guide.md', '# 指南\n\n[缺失](missing.md) [锚点](status.md#不存在) [正常](status.md#正式运行)\n');
    const errors = problems();
    assert.equal(errors.length, 2, errors.join('\n'));
    expectProblem(/链接目标不存在 missing\.md/);
    expectProblem(/锚点不存在/);
  });
  scenario('拒绝行号引用，允许固定版本行号', () => {
    const pinned = `https://github.com/o/r/blob/${'a'.repeat(40)}/a.ts#L3`;
    write('docs/guide.md', `# 指南\n\n见 \`src/app.ts:42\` 与 [浮动](https://github.com/o/r/blob/main/a.ts#L3)，[固定](${pinned})，端口 \`127.0.0.1:5174\`。\n`);
    assert.equal(problems().length, 2, problems().join('\n'));
  });
  scenario('工具入口须引用 AGENTS.md', () => {
    write('CLAUDE.md', '# 另一套规则\n');
    expectProblem(/须引用 AGENTS\.md/);
  });
  scenario('npm 脚本须存在', () => {
    write('package.json', JSON.stringify({ scripts: { 'docs:check': 'node scripts/docs/check.mjs' } }));
    write('docs/guide.md', '# 指南\n\n运行 `npm run docs:check` 与 `npm run nope`。\n');
    assert.deepEqual(problems(), ['docs/guide.md: npm 脚本不存在 nope']);
  });
} finally {
  console.log(results.join('\n'));
  rmSync(root, { recursive: true, force: true, maxRetries: 3 });
}
const failed = results.filter((line) => line.startsWith('FAIL')).length;
console.log(`\n自检：${results.length - failed}/${results.length} 通过`);
