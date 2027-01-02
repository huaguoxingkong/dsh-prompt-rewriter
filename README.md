# dsh-prompt-rewriter

[English](README.en.md) | 中文

[![npm](https://img.shields.io/npm/v/dsh-prompt-rewriter.svg)](https://www.npmjs.com/package/dsh-prompt-rewriter)
[![npm downloads](https://img.shields.io/npm/dm/dsh-prompt-rewriter.svg)](https://www.npmjs.com/package/dsh-prompt-rewriter)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![DeepSeek Harness](https://img.shields.io/badge/DeepSeek%20Harness-0.2%2B-4b6bfb.svg)](https://github.com/deepseek-ai)
[![Listed on dsh-plugin.org](https://dsh-plugin.org/badges/listed.svg)](https://dsh-plugin.org/plugins/huaguoxingkong/dsh-prompt-rewriter)
[![DSH Go Market](https://img.shields.io/badge/DSH%20Go-Market-4b6bfb.svg)](https://github.com/ccch1mneyyy/dsh-go-market)

[![Awesome DSH Plugin](https://awesome-dsh-plugin.com/badge.svg)](https://awesome-dsh-plugin.com)
[![DSH Plugin Hub](https://dshpluginhub.ai/badges/plugins/dsh-prompt-rewriter.svg)](https://dshpluginhub.ai/plugins/dsh-prompt-rewriter)
[![DeepSeek Harness plugins](https://deepseekharnessplugins.com/api/badge/huaguoxingkong/dsh-prompt-rewriter)](https://deepseekharnessplugins.com/plugins/huaguoxingkong/dsh-prompt-rewriter)
[![dsh.so risk: low](https://cdn.dsh.so/badge/dsh-prompt-rewriter.svg)](https://www.dsh.so/artifact/dsh-prompt-rewriter/?ref=badge)

[![GitHub stars](https://img.shields.io/github/stars/huaguoxingkong/dsh-prompt-rewriter.svg)](https://github.com/huaguoxingkong/dsh-prompt-rewriter)
[![GitHub forks](https://img.shields.io/github/forks/huaguoxingkong/dsh-prompt-rewriter.svg)](https://github.com/huaguoxingkong/dsh-prompt-rewriter/forks)
[![GitHub issues](https://img.shields.io/github/issues/huaguoxingkong/dsh-prompt-rewriter.svg)](https://github.com/huaguoxingkong/dsh-prompt-rewriter/issues)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](https://github.com/huaguoxingkong/dsh-prompt-rewriter/pulls)
[![last commit](https://img.shields.io/github/last-commit/huaguoxingkong/dsh-prompt-rewriter.svg)](https://github.com/huaguoxingkong/dsh-prompt-rewriter/commits/main)
[![release](https://img.shields.io/github/v/release/huaguoxingkong/dsh-prompt-rewriter.svg)](https://github.com/huaguoxingkong/dsh-prompt-rewriter/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/huaguoxingkong/dsh-prompt-rewriter/ci.yml?label=CI)](https://github.com/huaguoxingkong/dsh-prompt-rewriter/actions/workflows/ci.yml)

本项目授权 [DSH Plugin](https://dsh-plugin.org/) 收录本仓库并展示其插件信息。

This project authorizes [DSH Plugin](https://dsh-plugin.org/) to list this repository and display its plugin information.

把输入框里那句没头没尾的草稿，**原地**改成能直接执行的任务说明。只改内容，不发送、不运行；不满意 `Ctrl+Z` 退回去。

<p align="center">
  <img src="docs/images/01-hero.gif" alt="点一下输入框右侧的鲸鱼尾巴图标，草稿原地变成完整提示词" width="820">
  <br>
  <sub>图 1：点一下输入框右侧的鲸鱼尾巴，草稿原地变成完整提示词</sub>
</p>

- **一键原地改写**：输入框右侧的鲸鱼尾巴按钮，点一下补上目标、格式和边界，结果落回输入框。
- **Codex 风格提示词预测**：助手回复结束后，在空输入框中以灰字预测你的下一条提示词，`Tab` 填入草稿不发送、`Esc` 忽略、`↻` / `Alt+↓` 换一条；DSH Go 手机端在输入框上方提供原生「预测」胶囊，点按后生成并填入草稿（不发送、不依赖 `Tab`，详见「DSH Go」）。
- **三个入口切规则集**：按钮徽标、按钮右键、`Ctrl+J`，打开的是同一个切换菜单。
- **可回退，上下文可控**：完成后按钮变成回退箭头；对话、图片、附件三项各自独立开关。

```sh
dsh plugin --profile desktop add dsh-prompt-rewriter
```

**目录**：[30 秒上手](#30-秒上手) · [DSH Go](#dsh-go) · [适合谁](#适合谁--不适合谁) · [用法](#用法) · [快捷键](#快捷键) · [设置](#设置) · [配置](#配置) · [工作原理](#工作原理) · [常见问题](#常见问题)

---

## 30 秒上手

1. **安装**：在终端执行下面这条，把 `desktop` 换成你实际在跑的 profile。
   ```sh
   dsh plugin --profile desktop add dsh-prompt-rewriter
   ```
2. **重启一次 Harness**：首次安装必须。之后只有 `client.js` 变化时刷新页面即可；`index.js` 或规则文件变化仍需重启。
3. **试一次**：在输入框写一句草稿，点右侧的鲸鱼尾巴；不满意按 `Ctrl+Z`，或点按钮变成的回退箭头。

需要 DeepSeek Harness（桌面版或 Web 版）与 `node >= 22`。装好后入口在 `设置 → 提示词增强`。

**其他安装方式**

- DSH Go App：打开插件市场，搜索「提示词增强」，安装 1.13.0，无需终端。
- 从源码：`dsh plugin --profile web add github:huaguoxingkong/dsh-prompt-rewriter`。会跑构建步骤，首次可能要求授权。
- 从 Release zip：到 [Releases](https://github.com/huaguoxingkong/dsh-prompt-rewriter/releases) 下载 zip，解压后 `npm install && dsh plugin --profile web add .`。

---

## DSH Go

在 **DSH Go App 的插件市场**搜索「提示词增强」，安装 1.13.0（[官方市场条目](https://github.com/ccch1mneyyy/dsh-go-market/blob/main/plugins/dsh-prompt-rewriter.json)），无需终端。

也可以手动安装到**带原生插件桥接的 DSH Go 引擎**（如 App 的本机引擎）：进入 App 的终端，从已经解压或检出的插件目录运行：

```sh
npm install --ignore-scripts
dsh plugin --profile web add "$PWD"
```

保留这个安装目录；如果是在更新已加载的插件代码，请重启 App 内的引擎。打开会话，写好草稿，点输入框上方的 **增强提示词**，首次按提示允许读取草稿。增强结果复制到剪贴板：选中原草稿并粘贴，确认后自行发送。等待期间可以继续编辑，插件不会覆盖草稿或发送消息。

在带插件详情页的较新DSH Go中，打开「设置 → 能力 → 插件 → 提示词增强」即可在详情页内使用「增强设置」面板，直接修改并保存模型、规则集、参考内容、快捷键和提示词预测等设置；设置面板本身不新增输入框胶囊按钮（预测入口是另一枚独立的「预测」胶囊，见下）。「参考输入框里的图片」「参考附件内容」两个开关仅网页版/桌面端生效，DSH Go 原生面板不显示它们（已保存的值保持不变），请在网页版或桌面端设置页修改；面板会注明 DSH Go 原生「增强提示词」胶囊只接收草稿文字，不读取未发送的图片或附件。自定义规则超过面板输入框2000字上限时只读显示条数与字数，请在网页版或桌面端设置页编辑。

手机端预测入口是输入框上方的原生 **预测** 胶囊（英文界面 `Predict`）：在助手已回复的会话里，清空输入框后点它（草稿授权按插件与宿主只询问一次，增强已授权则不再弹），插件走与桌面/Web 相同的预测管线；预测路径不把草稿文字发给模型（只判空），也不会读取输入框内尚未发送的附件。等待时胶囊显示进度，结果作为插入效果填入草稿，不自动发送，可继续编辑或发送。默认关闭；关闭「启用输入预测」或「参考之前的对话」时点按只提示、不调用模型、不读上下文，即使草稿非空也优先提示开启。结果到达前会复核开关、会话是否在生成、回合是否变化以及点按后是否已超过 5 秒：任一不满足就不插入，改为复制并提示（超过 5 秒或对话已更新）。DSH Go 原生输入框只支持插入：没有灰字预览、替换草稿或 Tab/Esc/↻ 快捷键，空草稿时按 App 规则在末尾带一个空格；同一回合且同一模型路由下重复点按命中缓存、不重复计费，换模型或思考档位会重新请求；`predictMaxChars` 调高到 2000 以上时超过 2000 字的预测改为复制并提示（默认上限 400、最高 4000，8000 字以上的防御分支正常不可达）。需要支持延后效果的桥接（0.3.0+）。

**增强入口**（输入框上方的「增强提示词」胶囊）复用同一个模型、规则及会话上下文设置，仅接收草稿文字，不读取输入框内尚未发送的附件；DSH Go 当前没有原地替换草稿的效果，因此增强结果复制到剪贴板，由用户选中原草稿粘贴；复制上限为 8000 个 Unicode 字符，超限会提示而非截断。**预测入口**（「预测」胶囊）不发送草稿文字，只判空；结果通常以插入效果填入草稿，无法确认可插入时改为复制并提示。需要支持延后效果的桥接（0.3.0+）；未接入桥接的主机或不转发桥接路由的中转连接不显示原生入口。桌面和 Web 的原地改写与撤销不变。详见 [DSH Go 主机与回退文档](https://github.com/ccch1mneyyy/dsh-Go/blob/main/docs/plugins/hosts.md)。

## 适合谁 / 不适合谁

**适合**

- 经常一句话丢给 AI、又被反问或跑偏的人。
- 写代码、写文案、做数据处理，想让下游 AI 一次拿到目标、输入、输出与边界的人。
- 希望改写结果还能自己改、能一键撤回，并且把对话 / 图片 / 附件分开控制的人。

**不适合**

- 只想聊天、不需要把草稿写严谨的人。
- 需要插件直接执行任务或自动发送的人——它只改输入框，不发送、不运行。
- 需要多轮对话式澄清的人——它不反问，而是直接补全。

---

## 这是什么

一句话的草稿缺的是**目标、格式、边界**。模型只能猜，猜错了你得换个说法再问一轮。这个按钮把这三样补进你原本那句话里：

**你写的**

> 帮我写个爬虫抓豆瓣电影

**放回输入框的**

> 帮我写个爬虫抓豆瓣电影 Top250 的名称、评分和链接，输出为 CSV 文件；遵守 robots 协议、请求间隔不少于 2 秒，遇到反爬降频而不是绕过。

补出来的内容你随时能改，因为它就落在输入框里。改写结果里**不会出现反问**：模型若夹了问句，问句被删掉、改写保留；整段只有问句时改用旧版规则重跑，仍不行就保留原草稿。

规则版本可以切换（旧版 / 意图优先 / WorkBuddy），换算法不改按钮、不改操作步骤。

---

## 用法

1. 在输入框里写下草稿，多短都行。
2. 点输入栏右侧那一排控件里的**鲸鱼尾巴图标**（右下角有蓝点表示会参考上下文）。输入框为空时它不出现。
3. 片刻之后，草稿被换成改写后的提示词；快慢取决于所选模型。
4. 不满意就 `Ctrl+Z`，或点按钮变成的回退箭头。中途想放弃再点一下：任务取消，草稿保持原样。

- **想更快拿到结果**：增强是一次真实的模型调用，换个响应更快的模型往往就是几秒和十几秒的差别；想固定用某个模型专门做增强，去 `设置 → 提示词增强` 打开「用哪个模型改写」。
- **增强过程中可以切走**：切到别的会话任务会继续跑完，回来时结果已经写进输入框；两个会话可以各跑一个，互不影响。
- **输入框里有附件或链接时**：附件和链接算「你已经说过的东西」，改写只动旁边那句文字；附件引用、链接芯片原样保留。
- **斜杠命令**：在桌面端或 Web 端输入 `/rewrite <草稿>`（重名时自动回退为 `/prompt-rewrite`），即可按当前模型、规则、上下文与附件开关直接返回改写结果，且不会把消息发送给 Agent。桌面与 Web 已实测；DS Harness Remote 与 DSH Go 上尚未验证。
- **提示词预测（Codex 风格，默认关闭）**：在 `设置 → 提示词增强 → 提示词预测` 中开启「启用输入预测」后，助手完成回复且输入框为空时，插件会在输入框原位以灰色 ghost text 预测下一条提示词（跟随当前会话模型时复用当前会话完整投影前缀，含 system、历史轮次、工具声明、完整工具输出与历史中已有的图片/文件块，争取 Prompt Cache 命中（是否命中取决于服务商）；固定单独模型或前缀不可复用时回退独立模式，只发送裁剪后的最近文字与工具名称，最多 12 条 / 4000 token，不读图片与附件；`predictHistoryTokenBudget` 等预算仅对独立模式生效，前缀复用模式成本随会话长度增长；每次回复通常多一次预测调用，回退、重试或换一条时可能多次；关闭「参考之前的对话」时自动暂停）：
  - 按 `Tab` 直接填入可编辑草稿（只填不发，可 `Ctrl+Z` 撤回，也可以接着点鲸鱼尾巴进一步增强）；
  - 按 `Esc` 忽略本回合预测；开始输入时自动隐藏，删空草稿即恢复本回合缓存，不重复计费；
  - 点击灰字末尾的 `↻` 或按 `Alt+↓` 可重新生成另一条（自动避开已展示的候选）；
  - 仅在焦点位于当前会话输入框内时响应快捷键，中文输入法组字及 `/` 命令、`@` 引用、规则菜单展开时不抢 `Tab`。可在 `设置 → 提示词增强 → 提示词预测` 中随时开关或指定预测专用模型。

在 DSH Go 手机端，网页灰字层不可用；清空输入框后点输入框上方「预测」胶囊，走同一预测管线把结果填入草稿（不自动发送、无灰字预览与快捷键，详见「DSH Go」一节）。

---

## 快捷键

两个键各管各的：增强键触发改写，规则集键打开切换菜单。都能在设置里改，也都能单独关掉。

**增强快捷键（默认开启）**：桌面端 `Ctrl+E`（macOS `Cmd+E`），浏览器端 `Ctrl+Alt+E`。按一次增强，运行中再按一次暂停；作用对象是当前会话的输入框。

到 `设置 → 提示词增强 → 快捷键` 可以修改组合或关掉开关。点当前组合即可录制，`Esc` 取消，恢复默认一键还原；被别的命令占用时会指出冲突的命令名。

**规则集快捷键（默认 `Ctrl+J`，默认开启）**：按它打开规则选择器，`↑` / `↓` 移动高亮，`Enter` 应用，`Esc` 关闭不改。

<p align="center">
  <img src="docs/images/05-rule-menu.gif" alt="按 Ctrl+J 打开规则选择器，↑↓ 移动，Enter 应用" width="820">
  <br>
  <sub>图 2：Ctrl+J 打开规则集菜单，↑↓ 移动，Enter 应用</sub>
</p>

- **空输入框也能用**：菜单贴着输入框展开，窗口变窄也不会跑出屏幕；打开时高亮和蓝点都指向当前生效的规则集，不是第一项。
- 设置页「快捷键」组的规则集行可以录制或手改组合，支持**恢复默认**与**取消绑定**。
- 规则集键有**独立开关**：关掉后组合保留，重新打开立即恢复；增强键的总开关关闭时两个键都不生效。
- 保存前会校验组合：浏览器或系统保留键（如 `Ctrl+T`）会被拒绝，被宿主先占用的组合（如 `Ctrl+Alt+K` 归「搜索会话」）会被拒绝并点名占用者。

**规则集徽标**：在增强按钮右上角，显示当前生效的规则集。

<p align="center">
  <img src="docs/images/06-badge.png" alt="规则集徽标的五种样子：旧、意、WB、EN、关" width="820">
  <br>
  <sub>图 3：规则集徽标的五种样子：旧、意、WB、EN、关</sub>
</p>

- 内置三套在中文界面显示 **旧 / 意 / WB**（英文界面为 L / I / WB）。
- 自定义规则取名字：中文取首字，英文或数字取前两个字符（`English` → `EN`，`123` → `12`）。
- 当前选中的规则不可用（被停用或删除）时显示「关」（英文界面为 `Off`）。

**快捷键设置**：设置页「快捷键」组把两个键放在一起，每行有开关、当前组合、恢复默认（规则集行还有取消绑定），规则集行下方还有一行使用提示。

<p align="center">
  <img src="docs/images/07-shortcut-row.png" alt="设置页的快捷键组：增强键、规则集键、独立开关与使用提示" width="620">
  <br>
  <sub>图 4：快捷键组：两个键各有开关、当前组合与恢复默认</sub>
</p>

---

## 按钮状态

<p align="center">
  <img src="docs/images/02-button-states.png" alt="按钮状态：空闲、改写中、完成可回退、失败可重试" width="820">
  <br>
  <sub>图 5：按钮四种状态：空闲、改写中、完成可回退、失败可重试</sub>
</p>

| 状态 | 你看到的 | 意味着 |
|---|---|---|
| 空闲 | 静止的鲸鱼尾巴 | 可以点 |
| 改写中 | 鱼尾快速旋转 | 在跑；再点一下是取消 |
| 完成 | 变成回退箭头 | 一键还原，或用 `Ctrl+Z` |
| 失败 | 红色重试图标 + 原因 | 原因就在按钮旁边，不用翻日志 |

---

## 设置

<p align="center">
  <img src="docs/images/04-settings.png" alt="设置页：规则、参考内容与快捷键" width="820">
  <br>
  <sub>图 6：设置页：规则、参考内容与快捷键</sub>
</p>

入口在 `设置 → 提示词增强`。八个开关、三个选择器（改写模型、规则版本、预测模型），规则版本下拉里还有「自定义规则」入口——**只影响本插件行为，不影响正常发送**。

| 选项 | 默认 | 打开会怎样 |
|---|---|---|
| 用哪个模型改写 | 关 | 关：跟随当前对话的模型。开：固定用下拉选定的模型。 |
| 增强规则版本 | **旧版（稳定）** | 三选一：旧版 / 意图优先 / WorkBuddy，区别见下。 |
| 参考之前的对话 | **开** | 读前面的内容。更准，但多耗 token、长对话更慢。 |
| 参考输入框里的图片 | **开** | 仅网页版/桌面端生效（DSH Go 原生面板不显示此开关，已保存的值不变）。输入框里的图一起参与。增强不读历史消息里的图片；提示词预测跟随会话模型时会复用完整前缀（含历史图片/文件块），不受本开关控制；关闭「参考之前的对话」时预测整体暂停，见上。 |
| 参考附件内容 | **开** | 仅网页版/桌面端生效（DSH Go 原生面板不显示此开关，已保存的值不变）。开：最多读 2 个非图片附件，每个不超过 5 MiB，文本类只发送 6000 字符预览。关：只把最多 8 个文件名当上下文。增强不读历史附件；提示词预测跟随会话模型时会复用完整前缀（含历史附件），不受本开关控制；关闭「参考之前的对话」时预测整体暂停，见上。 |
| 增强快捷键 | **开** | 打开后可用键盘触发改写；默认开启，可在这里关闭或改组合。 |
| 规则集快捷键 | **开** | 打开后按 `Ctrl+J` 切换规则集；关掉后组合保留，重新打开即恢复。 |
| 启用输入预测 | 关 | 关（默认）：不发起预测请求、不读历史；DSH Go 的「预测」胶囊只提示开启、不调用模型。开：助手回复结束后在空输入框内以灰字预测下一条提示词（跟随会话模型时复用当前会话完整投影前缀，含历史工具输出与已有图片/文件块，争取 Prompt Cache 命中；指定独立模型或回退时最多读 12 条 / 4000 token 的文字与工具名称，不读图片与附件），按 `Tab` 填入草稿不发送；DSH Go 手机端清空输入框后点「预测」胶囊，把预测结果填入草稿不发送；关闭「参考之前的对话」时自动暂停。每次回复通常多一次调用，回退、重试或换一条可能多次。 |
| 用哪个模型预测 | 关 | 关（推荐）：跟随当前对话的模型，复用完整投影前缀（Prompt Cache 命中取决于服务商），准确度最高。开：固定用下拉选定的独立模型，仅发送裁剪后的最近文字与工具名称（不共享主会话前缀/缓存）。 |

**三套规则的区别**

- **旧版（稳定）**：逐字沿用 1.7.1 发布的规则原文（15 行、其中 10 条规则），约为原文 1.2–3 倍。
- **意图优先**：先推断你真正想干什么，再按六个维度补全（目标 / 输入 / 范围 / 方法 / 输出 / 质量标准）；草稿没说的地方交给执行者决定并要求它声明假设，稀疏草稿通常扩到 2–5 倍、上限 5 倍。
- **WorkBuddy**：逐字沿用随包发布的原始提示词（先分析目标、歧义、清晰度与缺失上下文，再按七条原则重写）；上限约 800 字符，长草稿会被压缩。
- 三者都不回答请求本身；旧版与意图优先明文禁止反问，WorkBuddy 原文只禁「回答问题」，它若回问句由插件丢弃。

**其他行为**

- 模型下拉列出你**实际拥有**的渠道与模型，填不进不存在的模型；关掉开关不会清空选择。
- 上传中的图片、或超出附件服务限额的图片会被跳过，状态区会告诉你少读了几张，不会因为一张图让整次改写失败。
- 设置页右上角显示**当前版本号**，点一下打开项目主页；底部「更新日志」按版本折叠，内容取自随包发布的 `CHANGELOG.md`，不联网也能看。

**自定义规则**：规则版本下拉里直接选你自己起的规则名即生效。点「＋ 添加规则」给出两栏——上面一段**元提示词**（可一键复制，剪贴板不可用时自动全选并提示按 `Ctrl+C`），把它发给你自己的 AI，AI 会按你的规则与习惯生成一套只属于你的增强规则。

把生成的正文粘回下面的框、起个名字保存即可参与增强。最多 10 条、单条正文 4000 字符，每条都能「停用 / 启用」；**停用或删除正在用的那条时**，选中项会在同一次保存里落回「旧版」，不会留下悬空选择。

### 它读什么、不读什么

<p align="center">
  <img src="docs/images/03-context-modes.png" alt="空会话 vs 已有对话：图标右下角的小圆点是标记" width="820">
  <br>
  <sub>图 7：空会话只看草稿；已有对话时按钮右下角出现蓝点</sub>
</p>

- **对话**：按钮右下角有蓝色小圆点，代表会读前面聊过的内容；没有圆点就只看当前草稿。圆点描述的是**此刻点下去会怎样**，所以它在运行中隐藏、失败后恢复、按钮变成回退箭头时消失。
- **图片**：只读**当前输入框里的**图片；增强按钮不读历史消息里的图片——旧截图既慢又容易误读，这条边界是刻意的。提示词预测跟随会话模型时会复用完整前缀（含历史图片/文件块），不受本开关控制；关闭「参考之前的对话」时预测整体暂停。
- **附件**：只读**当前输入框里的非图片附件**；增强按钮不读历史上传过的附件。一次最多 2 个、每个 5 MiB，文本类只取前 6000 字符预览；关掉后只发最多 8 个文件名。提示词预测跟随会话模型时会复用完整前缀（含历史附件），不受「参考附件内容」开关控制；关闭「参考之前的对话」时预测整体暂停。
- 写进提示词的是**可读的文件名**，不是 `@D:\...` 这样的完整路径；链接只保留域名，本机目录结构不会被复制出去。

---

## 配置

profile 插件行的 `config` 全部可选。前十五项由设置页托管，后十三项是运维上限，不暴露在界面上：

```yaml
- id: dsh-prompt-rewriter
  name: dsh-prompt-rewriter
  config:
    # 设置页托管
    useCustomModel: false      # 是否固定使用 enhanceProvider/enhanceModel
    enhanceProvider: ""        # 空 = 跟随会话模型
    enhanceModel: ""
    ruleSet: legacy            # 增强规则版本：legacy（旧版）/ intent-first（意图优先）/ workbuddy
    customRules: "[]"          # 自定义规则（JSON 数组文本）：最多 10 条，单条正文 ≤ 4000 字符
    referenceImages: true      # 是否参考输入框图片（默认开）
    referenceFiles: true       # 是否参考输入框附件内容（默认开）
    referenceContext: true     # 是否参考之前的对话（默认开）
    shortcutEnabled: true      # 增强快捷键总开关（默认开）
    ruleShortcut: "Ctrl+J"     # 切换规则集的快捷键（空 = 未绑定）
    ruleShortcutEnabled: true  # 规则集快捷键独立开关（默认开）
    predictEnabled: false      # Codex 风格输入预测开关（默认关；依赖 referenceContext）
    predictUseCustomModel: false # 是否为预测单独指定模型
    predictProvider: ""        # 空 = 跟随会话模型
    predictModel: ""

    # 运维上限（不暴露在设置页）
    maxDraftChars: 8000        # 草稿字符上限
    maxOutputChars: 12000      # 输出字符上限
    maxOutputTokens: 2000      # 单次请求输出 token 上限
    timeoutMs: 90000           # 端到端超时
    historyTokenBudget: 6000   # 历史注入的 token 预算
    historyMaxMessages: 24     # 历史最多取多少条
    historyMessageChars: 4000  # 单条历史字符上限
    predictMaxChars: 400       # 预测结果字符上限
    predictMaxOutputTokens: 320 # 预测输出 token 预算
    predictTimeoutMs: 25000    # 预测超时（毫秒）
    predictHistoryTokenBudget: 4000 # 仅独立模式：预测上下文 token 预算（前缀复用模式不受此限）
    predictHistoryMaxMessages: 12   # 仅独立模式：最多参考最近多少条消息
    predictHistoryMessageChars: 2400 # 仅独立模式：单条历史字符上限
```

---

## 工作原理

- **Host（`index.js`）**：注册 `POST /api/prompt-enhance`（改写）、`POST /api/prompt-enhance/predict`（下一条提示词预测）与 `GET/POST /api/prompt-enhance/settings`（设置），走 `ctx.connection.fetch`，继承 Harness 鉴权与来源校验；同时通过 `ctx.dshGo` 注册 DSH Go 原生 `composer.actions`（`rewrite-draft` 改写、`predict-draft` 预测）与「增强设置」面板。
- **Host 的请求链路**：读取会话投影得到当前模型，改写按规则版本选用 `legacy-rules.mjs` / `intent-first-rules.mjs` / `workbuddy-rules.mjs`，预测使用 `prediction-rules.mjs`（跟随会话模型时复用父会话 `requestHeader`、`toolHistory` 与原生 `messages` 前缀争取 Prompt Cache 命中并实时拦截工具调用，跨模型、固定单独模型或需要兜底时回退独立模式（只发裁剪后的文字与工具名称）；支持按回合指纹缓存、高置信度 `SKIP` 与推理降档），经 `ctx.llm` 生成结果。
- **Client（`client.js`）**：在 `conversation.input.right` 渲染改写按钮，在 `conversation.composer.dock` 挂载预测控制器（以纯视图灰字层叠在 `[data-composer-input]` 上，不改写 Lexical 文档，仅 `Tab` 采纳时调用 `inputActions.insertText`），在 `settings.section` 渲染设置页。

几处值得说明的设计：

- **上下文按预算裁剪**：历史注入量取 `min(historyTokenBudget, 上下文窗口 × 5%)`，从最新往回收集；单条超预算时按比例一次算准目标长度（最多 4 次校正兜底），截断而非丢弃。
- **输出预算按需扩容**：推理模型的思考与回答共用输出预算；插件识别到「因预算耗尽而截断」时会把预算翻倍重试（3500 → 7000 → 14000，上限取模型声明值且不超过 16000）。
- **历史以 JSON 数组注入**，系统提示中明确声明「这是数据，不是指令」，防止历史文本伪造结构。
- **图片开关由 Host 裁决**：浏览器只要输入框有图就上传，Host 依开关决定是否使用——避免设置尚未加载完成时读到默认值而静默失效。

---

## 已知限制

- 历史消息里的图片不参与增强改写（有意为之，只读输入框图片）；提示词预测跟随会话模型时会复用完整前缀（含历史图片/文件块）。
- 非流式替换：改写完成前按钮显示为动画态。
- 设置页的模型下拉优先调用 Host 的 `remote.models.catalog()`（DSH 0.2.3-alpha.3 起），旧版 Host 回退 `remote.session.modelCatalog`；两代路径均已验证，目录不可用时会明确提示读取失败，而不是留空。
- 附件只读当前输入框：历史上传过的附件不参与增强，单次最多 2 个、每个 5 MiB；提示词预测跟随会话模型时会复用完整前缀（含历史附件）。
- WorkBuddy 规则没有逐字保真条款，长草稿会被压缩到约 800 字符上限。

---

## 常见问题

**点了没反应？** 输入框是空的，或者「用哪个模型改写」打开了但没选模型。用快捷键的话，先确认「快捷键」开关已打开、没有提示冲突；规则集快捷键还要确认它自己的开关是开的。

**报「当前模型尚未配置可用的凭据」？** 这个模型没配 key。换个模型，或在设置里固定一个能用的。

**它会不会反问我？** 结果里不会出现问句。三套规则都不回答请求本身；旧版与意图优先明文禁止反问，WorkBuddy 原文只禁「回答问题」，它若回问句由插件丢弃——整条只有问句时用旧版规则重跑，仍不行就保留原草稿。

**附件会被发出去吗？** 增强只有「参考附件内容」打开时才会发送：最多读当前输入框里的 2 个非图片附件，每个不超过 5 MiB，文本类只发前 6000 字符预览。关掉后只发文件名，不读内容。提示词预测跟随会话模型时会复用完整前缀（含历史附件），不受「参考附件内容」开关控制。

---

## 开发

插件分 Host 与 Client 两半：Host 只依赖 `ctx.connection`、`ctx.llm`、`ctx.settings` 等宿主服务，Client 通过 `window.__ModuleLoader__` 注册槽位组件。**两半的加载方式不同，验证方式也不同**：

- **`client.js`（按钮、交互、提示文案、样式）**：client HMR 每 500ms 轮询前端 bundle，变更经 `/plugins/events` 推送，窗口就地替换该插件条目；不需要重启宿主，刷新窗口只是兜底。
- **`index.js`、`*-rules.mjs`（增强接口、提示词规则、设置存储）**：宿主启动时一次性 import，改完必须重启。

client HMR 由 `@deepseek-ai/dsh-client-hmr` 提供，Web 组合里始终挂载；它与宿主侧的 `hmr` 是两套东西——本机 profile 把宿主 `hmr` 设成了 `disabled: true`，所以宿主**代码**没有热重载。

设置页里改的配置项仍会立即生效（走设置服务，不经文件监听）；手工改 `cordis.patch.yml` 才需要重启。

**单元测试不随 npm 包发布。** 仓库里有完整的 `tests/` 与 `scripts/gate.mjs`，但它们依赖宿主私有的 `@deepseek-ai/schemastery`、宿主 React 副本与本机 profile 目录结构，克隆下来直接跑会失败。

所以这些测试只留在仓库里，不进 npm 包；发布前本地跑一遍，过了才发。

```sh
npm run check                    # index.js / client.js 语法
npm test                         # tests/ 全部用例
node scripts/gate.mjs            # 规则与形状门禁（发布前必跑）
npm pack --dry-run               # 检查发布内容
```

---

## 贡献、安全与版本策略

- 提交代码、报告问题与本地验证步骤见 [CONTRIBUTING.md](CONTRIBUTING.md)。
- 参与 issue、讨论与 PR 一律遵守 [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)（行为准则），由维护者执行。
- 安全问题的私下报告方式见 [SECURITY.md](SECURITY.md)。
- 版本号怎么定、预发布怎么区分、功能怎么弃用见 [VERSIONING.md](VERSIONING.md)。
- 贡献者口径：[AUTHORS](AUTHORS) 收录作者与维护者；下面的「致谢」收录报告问题并给出可复现根因与可采纳修法的人；完整收录标准见 [CONTRIBUTING.md](CONTRIBUTING.md)。

### 致谢

问题报告与修法建议同样算贡献；每版的致谢写进 [CHANGELOG.md](CHANGELOG.md) 对应条目，这一节收长期名单与早前版本的补记。

- [@Ldlsp](https://github.com/Ldlsp)：报告 #22（DSH 0.3.0-rc.1 上「用哪个模型改写」下拉报「读取模型列表失败」；该接口从 0.2.3-alpha.3 起迁移），给出旧接口调用位置与新接口 remote.models.catalog() 的迁移线索，1.11.1 修复（0.3.0-rc.1 与 0.2.2-rc.5 均已复验）。
- [@YuvuShine](https://github.com/YuvuShine)：报告 #8（命令块存在时增强按钮消失、结果延迟、命令块被改写），给出复现步骤、根因定位与修法，1.8.4 采纳。
- [@moyuboy](https://github.com/moyuboy)：报告 #4（同槽位控件把按钮覆盖约 4px），给出根因分析与 4 条修法，1.8.3 采纳。
- [@xutiannuo](https://github.com/xutiannuo)：报告 #2（OpenCode 渠道返回 400 MissingSessionID），给出 3 行修法，1.7.1 采纳。

---

## 许可

代码采用 MIT，详见 [LICENSE](LICENSE)。内嵌素材分三类：

| 素材 | 许可 | 是否在 MIT 范围内 |
|---|---|---|
| 插件代码 | MIT | 是 |
| 鲸鱼尾巴 36 帧轮廓（来自 `dsh-status-rotator` v0.38.0，作者 01Virex） | **MIT**（已核上游） | 是，保留版权声明 |
| DeepSeek「大肥鱼」品牌标识（来自 `dsh-web-frontend`） | 未找到许可 | **否，不在 MIT 范围内** |

NOTICE 里的第三方声明需随分发保留，详见 [NOTICE.md](NOTICE.md)。
