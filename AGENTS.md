# AGENTS.md — firefox-style-governance

本仓库是「Firefox 式治理」规范的唯一源：`skill/` 是可安装原件，`docs/` 是仓库自身治理。开工前 `git status` 确认干净、看当前分支。

## 按任务读取

| 任务 | 先读 |
| --- | --- |
| 改规范正文（全局基本要求） | `skill/references/charter.md`（唯一原文，见红线） |
| 改方法细则 | 对应 `skill/references/*.md`，并核对 `SKILL.md` 的互引仍一致 |
| 改脚本 | `skill/scripts/*.mjs`，改完必跑 selftest（见下） |
| 写 README / 双语说明 | 面向开源读者与 agent；数字与状态不复制，写指针指向 `docs/status.md` |
| 更新运行状态 | `docs/status.md`，替换事实，不追加日志 |
| 架构取舍 | `docs/adr/`，追加式，编号接现有最大值 |

## 检查

```sh
node skill/scripts/selftest.mjs                            # 改脚本后必须全绿
node skill/scripts/check.mjs --root . --base origin/main   # 纯文档改动也跑
git diff --check
```

## 红线

- `charter.md` 原文的改动必须由用户逐字提供或确认后整体替换，禁止 agent 自行润色措辞。
- `skill/` 的目录结构是安装契约（拷贝即安装），不改名、不合并目录。
- 本仓库以 MIT 协议公开发布；任何项目的凭据、密钥、令牌、私人路径或未公开业务细节不得进入提交。
- 文档改动走短分支 + PR；main 不直接 push（建仓 bootstrap 提交除外）。
- 治理脚本只检查、给建议，不跑 CI、不部署、不写业务数据。
