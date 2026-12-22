# firefox-style-governance

简体中文 | [English](README.en.md)

**Firefox 式「结构优于提示词」AI 工程治理规范与零依赖体检工具。**

<sub>A zero-dependency, structure-over-prompts governance toolkit and Agent Skill inspired by Firefox's repository conventions.</sub>

[![CI](https://github.com/Piloting06/firefox-style-governance/actions/workflows/ci.yml/badge.svg)](https://github.com/Piloting06/firefox-style-governance/actions/workflows/ci.yml)
![Node](https://img.shields.io/badge/node-18%2B%20zero--deps-0f172a?style=flat-square)
![License](https://img.shields.io/badge/license-MIT-0f172a?style=flat-square)

> 别写提示词，去建它该住的地方。（Don't write prompts. Build the place they belong.）

方法源自 Firefox 仓库的 Agent 配置实践（短小的根 `AGENTS.md`、模块级短地图、懒加载 Skill、按 diff 触发的评审指南），落地时补上了追加式 ADR 生命周期与交付事实分层。原理与出处见 [skill/references/principles.md](skill/references/principles.md)。

它解决三类反复出现的问题：

1. **巨型提示词**：所有规则塞进一个常驻文件，越长越没人读，过期的指令被 agent 自信地照做；
2. **文档腐烂**：版本号、状态、操作步骤复制多处，彼此矛盾，没人知道哪份是真的；
3. **交付虚报**：「已合并」说成「已上线」，「mock 可用」说成「功能完成」。

## 三种用法

### 场景一：安装为 Agent Skill（Claude Code / Codex / ZCode / Cursor 等）

```sh
git clone https://github.com/Piloting06/firefox-style-governance.git
cd firefox-style-governance
cp -R skill ~/.claude/skills/firefox-style-governance   # 拷贝即安装，不依赖仓库其余部分
node ~/.claude/skills/firefox-style-governance/scripts/selftest.mjs   # 自检，需 Node 18+，零第三方依赖
```

安装后按需触发：改造仓库规范、判断一条规则该放哪、写/改 ADR、更新状态页、写 PR 说明时读 `SKILL.md` 与对应 reference。

### 场景二：布置为「全局基本要求」（发给任何 agent）

把 [skill/references/charter.md](skill/references/charter.md) 的全文原样发给对方，并要求它：

1. 立即写入自己的持久机制（`~/.claude/CLAUDE.md`、`~/.codex/AGENTS.md`、记忆系统等价物；没有持久机制就在每次会话开始时重读原文）；
2. 只存核心红线与触发条件，细节回读原文——这本身就是该方法的第一原则。

### 场景三：改造一个具体仓库

```sh
node skill/scripts/scaffold.mjs --root <目标仓库>             # 预览要补的骨架，默认不写入
node skill/scripts/scaffold.mjs --root <目标仓库> --write     # 只创建缺失文件，从不覆盖
node skill/scripts/context.mjs --root <目标仓库> --files <改动文件...>   # 按 diff 选择该读的上下文
node skill/scripts/check.mjs  --root <目标仓库> --base origin/main      # 结构体检
```

完整改造流程（预检→盘点→设计→写入口→归并→装工具→写 ADR→独立复核→验证）见 [skill/references/retrofit-playbook.md](skill/references/retrofit-playbook.md)。

## 目录导览

| 路径 | 内容 |
| --- | --- |
| `skill/SKILL.md` | 方法主入口：归位七问、信息唯一归属表、默认红线、工具命令 |
| `skill/references/charter.md` | **全局基本要求原文（唯一归属）**，对外分发的提示词就是它 |
| `skill/references/principles.md` | 五条原则：作用域/指针/工具/懒加载/触发器，附 Firefox 出处 |
| `skill/references/retrofit-playbook.md` | 改造手册与常见坑 |
| `skill/references/delivery-facts.md` | 交付事实分层细则：六层事实、PR、状态页、Issue、发布纪律 |
| `skill/references/adr.md` | 追加式 ADR：何时写、格式、生命周期、冻结规则 |
| `skill/scripts/` | scaffold / context / check / selftest，零依赖 Node 18+ |
| `skill/templates/` | 起步模板：AGENTS、docs、ADR、PR 描述、context-rules 等 |
| `docs/status.md` | 本仓库唯一状态页（实现/验证/上线/待办） |
| `docs/scope.md` | 已批准决定，每条带日期与来源 |
| `docs/adr/` | 本仓库自身的架构决定（追加式） |
| `AGENTS.md` | 本仓库的 agent 短地图（进入仓库先读它） |

## 核心规则速查

完整原文在 [charter.md](skill/references/charter.md)，此处只留触发条件：

- **先归位再写**：往提示词/文档加内容前按序自问——能用代码表达吗 → 只某目录需要吗 → 已有活文档在维护吗（只写指针）→ 本质是「请小心做X」吗（做成工具）→ 长流程偶尔用吗（放指南/Skill）→ 该由改动路径带出吗 → 都不是才写提示。
- **信息唯一归属**：全局红线→根 `AGENTS.md`（≤60 行）；模块地图→`<module>/AGENTS.md`（≤80 行）；当前状态→`docs/status.md`（替换事实，不追加日志）；批准规则→`docs/scope.md`（带日期与决定人）；架构取舍→`docs/adr/`；改动摘要→PR；原始日志截图→不入库的 `artifacts/`。
- **防腐写法**：引用名称不引用行号；版本号/价格/运行状态不复制，指向唯一来源；链接存在 ≠ 已读正文 ≠ 能力已启用。
- **交付事实分层**：规则已批准 ≠ 主线已实现 ≠ 已合并 ≠ 已上线 ≠ 已验证 ≠ 已验收，六层各给证据，没做的如实写「未验证」；mock/演示可用 ≠ 正式可用；Issue 关闭 ≠ 功能完成。
- **ADR 追加式**：Accepted 后正文冻结；推翻决定用新编号 + `Superseded`/`Supersedes` 双向链接，不改写旧文。
- **优先级**：用户当前指令 > 本规范 > 仓库既有规则 > agent 默认习惯；冲突处在回复里点明。

## 维护约定

- `skill/references/charter.md` 是全局基本要求的唯一原文；改动须经明确审核后整体替换。
- 本仓库采用 [MIT License](LICENSE) 开源；凭据、密钥、私人路径或未公开业务数据严禁进入提交。
- 行数、自检结果、发布状态等运行事实只在 [docs/status.md](docs/status.md) 维护，本页不复制数字。
