# 改造手册：把仓库重置为作用域结构

适用于新仓库立规范，或把已有的巨型 `AGENTS.md`、交接文档、进度文档拆成作用域结构。目标不是少写，而是让每段内容只有一个家。

## 0. 预检

- `git status`、当前分支、远端和未提交改动；沿用他人未提交的整理，不覆盖。
- 拉取最新主线，先处理开放 PR。规则要基于今天的主线，不能基于昨天的状态页。
  - 教训：Fubuki 待合并的清单仍要求“关闭员工入口”，但线上 API 已报告开启。合并前先修正当前指令，保留原始核对证据。
- 确认主仓库、合并权限和受保护分支。文档改动同样走短分支和 PR。

## 1. 盘点

```sh
git ls-files '*AGENTS.md' '*CLAUDE.md' 'docs/**' '*.md'   # 再加 wc -l 或等价命令看行数
```

把每一段归入一类：全局红线／模块陷阱／当前状态／已批准规则／术语／操作步骤／架构理由／历史证据／供应商文档副本／已过期。

**同时建一份规则清单**：凡是“必须、禁止、只有…才…、权限、开关、不得”的句子都单独列出来。精简之后逐条核对去向，这是防止丢规则的唯一可靠方法。

## 2. 设计目标布局

```text
AGENTS.md                 # 全局红线 + 按任务读取 + 模块路由表（≤60 行）
CLAUDE.md                 # 只有 @AGENTS.md
CONTEXT.md                # 业务术语（可选）
<module>/AGENTS.md        # 职责地图 + 局部陷阱 + 指南指针（≤80 行）
docs/
  AGENTS.md               # 信息归属表与文档维护规则
  README.md               # 按问题选入口：Current / Rules / How / Why / Reference
  status.md               # 唯一当前状态
  scope.md                # 已批准规则与待决边界
  <topic>.md              # 专项指南，每份一个作用域
  references/<vendor>/README.md   # 官方活文档指针，按业务分节
  adr/README.md, adr/0000-template.md, adr/NNNN-*.md
scripts/docs/
  context-rules.json, context.mjs, check.mjs
```

模块怎么划：按“谁在这里改代码、需要哪些独有知识”划，通常对应顶层应用、服务、契约、基础设施、工具和文档。不要按文件类型划。

## 3. 写入口

- 用 `templates/` 起步：`AGENTS.root.md`、`AGENTS.module.md`、`docs-AGENTS.md`、`status.md`、`scope.md`。
- 根入口只保留三块：开工前检查、按任务读取（指针）、全局红线，外加模块路由表。
- 模块入口：一张“位置 → 职责”表，加 3–7 条局部陷阱，最后给出该读哪份指南、该跑哪些检查。
- 供应商（企微、支付、云服务等）单独建指针页：每个业务一节，先列官方链接，再列项目指南和代码入口。不保存网页副本或日期快照。

## 4. 归并内容

- 状态只留在 `status.md`。指南里的版本号、开关快照、测试成绩全部换成指向状态页的链接。
- 规则只留在 `scope.md` 和它引用的规则文档。每条写明日期和决定人（例如“2026-10-21 用户确认……”）；已被替代的规则保留替代说明。
- 步骤只留在一份专项指南；命令以源码入口（`package.json`、Makefile、脚本 usage）为准，不复制参数清单。
- 过期内容直接删除，Git 历史可以追溯。不另建 `history/` 或 `archive/` 目录。

## 5. 证据与历史出树

- 一次性报告、截图、日志、下载正文、任务交接移出 Git，放进被忽略的 `artifacts/` 或 `.artifacts/`。仓库只保留活文档和测试所需的最小合成夹具。
- 已采纳 ADR 中指向这些文件的相对链接，可以改成**同仓库、内容相同的固定 commit 链接**。`check.mjs` 会核对 Git 对象一致；ADR 正文的其他部分不能动。
- 把会被误提交的目录加进 `.gitignore`，并在 `check.localArtifactPatterns` 中登记，防止被强制加回 Git。
- 教训：Fubuki 曾把验证报告、任务单和截图提交进 `docs/evidence/`、`docs/tasks/`，后来一次删除了约 22 万行。验证摘要应写在 PR 里。

## 6. 装工具

```sh
node <skill>/scripts/scaffold.mjs --root . --write
```

- 在 `package.json` 中加入 `"context:show": "node scripts/docs/context.mjs"`、`"docs:check": "node scripts/docs/check.mjs"`；不用 npm 的项目改用 Makefile 或任务脚本。
- 按模块编辑 `context-rules.json`。凡是高风险共享文件（权限、资金、迁移、发布配置）都要被至少一条规则覆盖。
  - 教训：Fubuki 第一版路径规则漏掉了共享的资金入口文件，是独立复核时才发现的。
- 仓库已有测试框架时，为上下文规则补几条“路径 → 预期文档”的断言。

## 7. 写 ADR

重置本身就是一个架构决定。按 [adr](adr.md) 追加两份记录：“采用作用域文档与按需上下文”和“采用追加式 ADR 生命周期”，编号接在现有最大编号之后。旧 ADR 原样保留，在配置 `check.legacyAdrs` 中登记为历史格式例外，不补写当年并不存在的备选方案或评审人。

## 8. 独立复核

请另一个审阅者（子 Agent 或同事）只做两件事：

1. 拿第 1 步的规则清单，逐条找到新位置，或确认它是有意删除并说明原因；
2. 用一组代表性路径运行 `context.mjs`，确认每个高风险模块都会带出正确的文档和检查。

Fubuki 的这一步找回了一条漏掉的权限规则（“转化者查看本人佣金”）和一个漏选的共享入口。

## 9. 验证与 PR

```sh
node scripts/docs/check.mjs --base origin/main
git diff --check
node scripts/docs/context.mjs --files <代表性路径...>
```

PR 写明：新布局、内容去向表、入口行数前后对比（Fubuki 为根 35 行、7 个模块各约 20 行，入口总量减少约 76%）、检查结果，以及“未部署、未运行应用 CI”等未验证项。

## 常见坑

| 坑 | 做法 |
| --- | --- |
| 只压缩不建边界：入口一时变短，几周后又长回来 | 先定作用域和归属表，再搬内容；入口行数由 `check.mjs` 卡住 |
| 精简时丢失规则 | 规则清单逐条核对，加上独立复核 |
| 为了格式统一重写旧 ADR | 新编号追加，旧文冻结，在 `legacyAdrs` 中登记例外 |
| 同一事实写在多处 | 只在唯一来源维护，其余位置写指针 |
| 为每篇短指南新建 Skill | 只有长期重复、需要脚本辅助的流程才做 Skill；其余保留为指南 |
| 上下文工具顺带执行检查或部署 | 工具只输出建议；执行仍由人或 Agent 按授权决定 |
| 链接到本地忽略文件 | `check.mjs` 会拒绝；改链接到 Git 中的活文档或固定 commit |
| 采用外部规范后批量改写所有注释 | 只同步与当前行为相关的注释，无关旧注释不动 |

## 检查配置

`context-rules.json` 的可选 `check` 字段（缺省值见 `scripts/check.mjs` 中的 `DEFAULT_CHECK`）：

| 字段 | 含义 |
| --- | --- |
| `rootAgentsMaxLines` / `moduleAgentsMaxLines` | 根与模块 `AGENTS.md` 行数上限，默认 60／80 |
| `adrDir` | ADR 目录，默认 `docs/adr` |
| `legacyAdrs` | 历史格式例外编号，如 `["0001","0002"]`；只能补 Deprecated／Superseded 状态，正文不可改 |
| `skipPaths` | 不检查的 glob，如 `prototype/**`、`vendor/**` |
| `localArtifactPatterns` | 不得进入 Git 的路径正则（字符串） |
| `toolEntryFiles` | 必须引用 `AGENTS.md` 的工具入口文件名，默认 `["CLAUDE.md","GEMINI.md"]` |
| `forbidLineReferences` | 是否拒绝「文件名加冒号加行号」式行内引用、“第 N 行”、未固定版本的 `#L42` 链接，默认 `true` |

规则项字段：`id`、`paths`（glob）、`excludePaths`、`documents`、`checks`、`adr`（ADR 提示文字）、`codeOnly`（只有 `.md` 变化时不建议代码检查）。顶层 `alwaysRead` 默认为 `["AGENTS.md"]`。
