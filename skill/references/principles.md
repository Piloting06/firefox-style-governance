# 原理：结构优于提示词

核心判断：问题不在于提示词写得好不好，而在于是否把所有信息塞进一个常驻文件。指令总量可以不变，但要像“提取函数”那样，让每段内容都有明确的作用域、加载时机和维护者。

## 五条原则

| 原则 | Firefox 做法 | 落地要点 |
| --- | --- | --- |
| **作用域优于大一统**（Scope > Prompts） | 根 `AGENTS.md` 约 73 行，只放通用规则，并点名几个核心子目录；进入 `js/`、`layout/`、`gfx/wr/` 等目录时才读该目录的 `AGENTS.md`，各约 30–120 行 | 根文件放全局红线和路由表；每个工作区放一张短地图。改错字不必加载垃圾回收原理 |
| **指针优于长文**（Pointers > Prose） | `layout/AGENTS.md` 大部分内容是“先读某份文档”；`js/AGENTS.md` 按 解析器→运行时→编译器→GC 的流转，每个目录写一行职责；`CLAUDE.md` 只有 `@AGENTS.md` | 当“地图”而不是“疆域”。活文档由改代码的人同步维护，复制进提示词会过期 |
| **工具优于规劝**（Tools > Prompts） | 不写“谨慎搜索、限定路径”的长段，而是提供 `searchfox-cli` 加四条示例命令，并说明“找不到就直接问” | 一句话只是请模型守规矩；一个工具让正确的做法变得容易。检查脚本、上下文选择器都属于这一类 |
| **懒加载优于常驻**（Lazy > Always） | `.agents/skills/` 下有二十多个 Skill；会话开始只加载描述，正文按需读取。其 README 指出每条描述都有常驻成本，不是人人需要的 Skill 应放到外部插件 | Skill 描述就是函数签名：写清 Use when / Not for；必要时用 `allowed-tools` 限定可执行命令 |
| **触发器优于记忆**（Triggers > Memory） | 用 `review-context.toml` 让 diff 决定加载哪份评审指南，例如同时改 `.webidl` 与 `.cpp/.h` 时加载 Web 标准实现指南 | 用 `context-rules.json` 把路径映射到阅读材料、建议检查和 ADR 提示，不靠人记得该读什么 |

（Firefox 部分数字和文件名来自用户提供的视频总结，以及 Fubuki 引用的[固定版本根 AGENTS](https://github.com/mozilla-firefox/firefox/blob/f536a878f58f97cdf167149b25a95848519a2199/AGENTS.md)。需要引用确切内容时，先打开固定版本核对。）

## 防腐

提示词和注释一样，没有编译器或测试告诉你它已经过期。过期的命令会被 Agent 自信地照做。

- **引用名称，不引用位置**：写 `nsFlexContainerFrame::Reflow` 这样的名称，不写 `line 4312`；需要精确定位时用带 commit SHA 的固定链接。文字往往比它描述的代码活得更久。
- 用工具检查能机械判断的部分：链接、锚点、脚本名、入口行数、ADR 格式与不可变性。事实真伪仍靠人工核对。
- 状态只有一个家。同一个版本号写在三处，三处都会腐烂。

## 什么时候才该写提示词

只写代码告诉不了你的东西：

- **陷阱**：例如 WebRender 提醒“默认截图不显示真实渲染输出，不能凭它判断渲染 bug 已修复”。
- **红线**：例如“未经用户明确批准，不向 Phabricator 提交补丁”。
- **语义边界**：例如“配置已保存不等于能力已验证”“mock 成功不代表 API 已实现”。

## 人机共用的上手路径

1. 读根 `AGENTS.md`，掌握全局规则；
2. 进入模块读 `<module>/AGENTS.md`，拿到架构地图；
3. 浏览 Skill 描述，了解日常工作流。

几百行就能摸清大仓库的脉络。新人和 Agent 走同一条路，两套文档只会互相矛盾。

## 不要照搬的部分

Searchfox、Mach、Treeherder、Phabricator 和发布列车只属于 Firefox。移植的是原则，不是工具链：用项目现有的搜索、构建、评审和发布方式，按影响验证，不为了“像 Firefox”而新增等待或门禁。

## 延伸阅读（固定版本）

- [Firefox 根 AGENTS](https://github.com/mozilla-firefox/firefox/blob/f536a878f58f97cdf167149b25a95848519a2199/AGENTS.md) · [SpiderMonkey](https://github.com/mozilla-firefox/firefox/blob/f536a878f58f97cdf167149b25a95848519a2199/js/AGENTS.md) · [Layout](https://github.com/mozilla-firefox/firefox/blob/f536a878f58f97cdf167149b25a95848519a2199/layout/AGENTS.md) · [Newtab](https://github.com/mozilla-firefox/firefox/blob/f536a878f58f97cdf167149b25a95848519a2199/browser/extensions/newtab/AGENTS.md)
- [前端评审建议](https://firefox-source-docs.mozilla.org/browser/FrontendCodeReviewBestPractices.html) · [AI 编码责任](https://firefox-source-docs.mozilla.org/contributing/ai-coding.html)：AI 生成的内容同样要理解、自审和验证，不能把生成结果或审阅结论当作正确性证明。
