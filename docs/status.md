# 状态页（唯一当前状态）

> 最后核对：2026-12-22。来源：本地分支自检与结构体检输出。本页替换事实，不追加日志。

## 正式运行

| 组件 | 状态 | 来源 |
| --- | --- | --- |
| GitHub 仓库 `Piloting06/firefox-style-governance` | 已上线（待确认切换 Public） | `gh repo list` 实测（当前仍为 Private，等待所有者确认发布） |

## 内容与验证

| 内容 | 事实层级 | 证据 |
| --- | --- | --- |
| skill 原件（含 `charter.md`、references、templates、scripts） | 主线已实现 | `skill/` 目录 |
| 开源分发补充（MIT `LICENSE`、`README.en.md`、`.github/workflows/ci.yml`、`ADR-0002`） | 分支已实现（`feat/open-source-release`） | 待合并至 `main` |
| `selftest.mjs` | 已验证：16/16 全绿 | 本地运行 `node skill/scripts/selftest.mjs` |
| `check.mjs --root . --base origin/main` | 已验证：0 个问题 | 本地运行 `node skill/scripts/check.mjs --root . --base origin/main` |
| GitHub Actions Linux CI 验证 | **未验证** | 需推送分支并触发 workflow 后确认 |
| 场景二（charter 发给第三方 agent 并回读执行） | **未验证** | 尚未在外部独立环境实测 |

## 待办

- 用户确认后合并 `feat/open-source-release` 至 `main`，并将 GitHub 仓库可见性切换为 Public。
- 触发首次 GitHub Actions CI，确认 Linux 环境 `selftest.mjs` 与 `check.mjs` 全绿后更新本页事实层级。
- 视需要为 `check.mjs` 增加「本地已安装 skill 副本与主仓对账」模式。
