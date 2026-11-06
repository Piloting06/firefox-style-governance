---
name: firefox-style-governance
description: Firefox 式「结构优于提示词」项目治理：根与模块 AGENTS 短地图、指针化单一来源文档、按 diff 选择上下文、追加式 ADR、唯一状态页，以及“批准≠合并≠上线≠验收”的如实交付。Use when 新建或重构仓库的 AGENTS.md/CLAUDE.md/docs，拆分巨型提示词，判断一条规则或信息该放哪里，写或改 ADR，更新状态页、PR 说明、Issue 勾选或发布记录，或把这套规范推广到其他项目。Not for 与文档结构无关的业务编码、库 API 查询或普通代码审阅。
---

# Firefox 式项目治理

> 别写提示词，去建它该住的地方。（Don't write prompts. Build the place they belong.）

这套方法来自 Firefox 仓库的 Agent 配置（73 行根 `AGENTS.md`、模块级短地图、懒加载 Skill、按 diff 触发的评审指南），在 Fubuki 项目落地后又补上了 ADR 生命周期与交付事实分层。原理与出处见 [principles](references/principles.md)；作为全局基本要求的原文存档见 [charter](references/charter.md)（2026-11-02 起生效，含四级优先级链与固定四项汇报）。

## 先选模式

| 用户诉求 | 模式 | 读取 |
| --- | --- | --- |
| 给新仓库立规范，或拆掉现有巨型 AGENTS／docs | 改造 | [retrofit-playbook](references/retrofit-playbook.md)，用 `scripts/scaffold.mjs` 补骨架 |
| 新增一条规则、说明、命令或状态，不确定放哪 | 归位 | 本页「它该住在哪」 |
| 记录架构取舍、替代旧决定 | ADR | [adr](references/adr.md) |
| 写 PR、勾选／关闭 Issue、更新状态页、登记发布 | 交付 | [delivery-facts](references/delivery-facts.md) |
| 解释这套方法或评估是否适用 | 原理 | [principles](references/principles.md) |

开工前先看 `git status`、当前分支和远端，保留他人未提交的改动。仓库已有治理规则时以仓库为准，本 Skill 只提供默认值；冲突处在回复里点明。

## 它该住在哪

往任何提示词文件加段落之前，按顺序问：

1. **能靠代码表达吗？** 命名、类型、拆函数、测试能说清就改代码，不写说明。
2. **只在某个目录工作时才需要？** 写进该目录的 `AGENTS.md`（作用域）。
3. **已有活文档、源码或官方文档维护？** 只写一行指针，不复制正文。
4. **本质是“请小心做 X”？** 做成脚本、检查或工具；文档只留示例命令。
5. **长流程且偶尔才用？** 放专项指南或 Skill，按需加载。
6. **应由改动路径自动带出？** 写进 `context-rules.json` 触发规则。
7. **代码读不出的坑或红线？** 这才写成一句提示，放在最近的作用域。

| 信息 | 唯一归属 |
| --- | --- |
| 全局红线与模块路由 | 根 `AGENTS.md`，不超过 60 行 |
| 模块职责地图与局部陷阱 | `<module>/AGENTS.md`，不超过 80 行 |
| 工具专用入口 | `CLAUDE.md` 等只写 `@AGENTS.md` |
| 当前实现、运行版本、开关、未验收、负责人 | `docs/status.md`，替换事实，不追加日志 |
| 已批准的业务规则（带日期与决定人） | `docs/scope.md` 及其引用的规则文档 |
| 业务术语 | `CONTEXT.md` |
| 可重复操作步骤 | 唯一专项指南，命令指向源码入口 |
| 架构取舍理由 | `docs/adr/`，追加式 |
| 局部非显然的原因与不变量 | 紧邻代码的短注释 |
| 本次改动与验证摘要 | 对应 PR |
| 原始日志、截图、下载、临时调研 | Git 忽略的 `artifacts/`，不进仓库 |
| 供应商协议、价格、参数 | 官方活文档指针页 |

## 防腐写法

- **引用名称，不引用位置**：写文件、函数、类型、配置名；历史证据用固定 commit 链接；不写行号或“上面那个函数”。
- 版本号、价格、参数、运行状态不复制进指南，指向唯一来源。
- 地图只说去哪读，不替代源码；模块入口按职责列目录，一行一个。
- 默认不加注释。只写设计原因、不变量、权限／事务边界、外部协议约束；兼容代码写明适用条件和可移除条件。不批量删除或改写无关的旧注释。
- 链接存在不等于已读正文，更不等于能力已启用。
- 入口超过行数上限时提取专题，不要继续加长。
- 每个 Skill 的描述都是常驻成本：只对少数人有用的流程放仓库外，不放进代码树。

## 交付事实分层

规则已批准、主线已实现、PR 已合并、已上线（哪个版本）、已验证（环境与命令）、已验收（真实使用者）是六个不同事实，各自给来源；没做的写“未验证”。mock 演示不等于正式可用；配置已保存、能力已核验、业务已接通是三件事；Issue 关闭不代表功能完成。细则、PR 模板、Issue 收口和发布纪律见 [delivery-facts](references/delivery-facts.md)。

## 默认红线（项目可加严）

- 一个任务对应一条短分支和一个可审查的小 PR；main 不直接 push、不强推。
- 失败、跳过、未运行分别记录；不删测试、不放宽断言，不借用其他版本的通过结果。
- 已采纳的 ADR、历史证据和视觉原件不改写；不给历史补造评审或备选方案。
- 密码、动态码、密钥由用户本人输入；不进聊天、日志、Git 或 PR。
- 业务、资金、权限规则未决时问用户：代码现状不等于批准。用户的决定连同日期写进 scope。
- 治理工具只给建议、只做检查，不跑 CI、不部署、不写业务数据。

## 工具

脚本无第三方依赖，需要 Node 18+。`<skill>` 指本目录。

```sh
node <skill>/scripts/scaffold.mjs --root <repo>            # 预览要补的骨架（默认不写）
node <skill>/scripts/scaffold.mjs --root <repo> --write    # 只创建缺失文件，从不覆盖
node <skill>/scripts/context.mjs --root <repo> --base origin/main
node <skill>/scripts/check.mjs --root <repo> --base origin/main
node <skill>/scripts/selftest.mjs                          # 修改脚本后自检
```

scaffold 会把 `context.mjs`、`check.mjs` 和 `context-rules.json` 复制到仓库的 `scripts/docs/`。之后由仓库自己维护这些副本，并接入 `context:show`、`docs:check` 两个命令（或 Makefile 目标）。检查配置写在 `context-rules.json` 的 `check` 字段，字段说明见 [retrofit-playbook](references/retrofit-playbook.md#检查配置)。

## 完成标准

- `check.mjs` 零问题，`git diff --check` 通过；用代表性路径演示一次 `context.mjs` 的选择结果。
- 回复说明：内容搬到了哪里、入口行数前后对比、执行过的检查，以及“未验证”项。纯文档改动不跑应用构建或部署。
