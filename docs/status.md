# 状态页（唯一当前状态）

> 最后核对：2026-11-07。来源：建仓提交与 selftest 运行输出。本页替换事实，不追加日志。

## 正式运行

| 组件 | 状态 | 来源 |
| --- | --- | --- |
| GitHub 私有仓库 `Piloting06/firefox-style-governance` | 已上线（main） | 建仓推送（2026-11-07），gh repo create 输出 |

## 内容与验证

| 内容 | 事实层级 | 证据 |
| --- | --- | --- |
| skill 原件（22 文件，含 charter.md） | 主线已实现 | 建仓提交，`skill/` 目录 |
| README 中文说明、AGENTS、docs 治理文件 | 主线已实现 | 建仓提交 |
| `selftest.mjs` | 已验证：16/16 全绿 | node v24.22.1，darwin arm64，2026-11-07 本机运行 |
| `check.mjs --root .` | 已验证：零问题 | node v24.22.1，2026-11-07 本机运行 |
| 场景二（charter 发给第三方 agent 并回读执行） | **未验证** | 尚未发生 |
| 非本机环境安装 skill（Linux/CI） | **未验证** | 仅本机 darwin arm64 验证过 |

## 待办

- 安装副本 `~/.zcode/skills/firefox-style-governance` 与本仓库的对账机制未建（源头在本仓库，副本为部署产物，目前手动同步）。
- 存量项目仓库未落地本规范（候选：xin_qing_ri_ji 692 行入口 → 活跃项目 → 参考库不投），负责人：待用户排期。
