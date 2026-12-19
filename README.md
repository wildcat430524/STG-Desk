<div align="center">

![STG Desk — 暖纸书房，专注双联：在一个桌面里读、写与思考](docs/assets/hero-zh.png)

<h1>STG Desk</h1>

<p><strong>在 Windows 上打开 <a href="https://github.com/wildcat430524/StepsToGreat">StepsToGreat</a> 文件夹，左边读课，右边答题，离线也能继续学。</strong></p>

<p>
  <a href="https://github.com/wildcat430524/STG-Desk/releases/latest"><img src="https://img.shields.io/github/v/release/wildcat430524/STG-Desk?style=flat-square&label=release&color=C6613F" alt="最新发布版本"></a>
  <a href="https://github.com/wildcat430524/STG-Desk/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/wildcat430524/STG-Desk/ci.yml?branch=main&style=flat-square&label=CI%20build" alt="构建状态"></a>
  <a href="https://github.com/wildcat430524/STG-Desk/releases"><img src="https://img.shields.io/github/downloads/wildcat430524/STG-Desk/total?style=flat-square&color=357057" alt="累计下载"></a>
  <img src="https://img.shields.io/badge/platform-Windows-3B4452?style=flat-square" alt="平台：Windows">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-625F57?style=flat-square" alt="许可证：MIT"></a>
</p>

<p>
  <strong><a href="https://github.com/wildcat430524/STG-Desk/releases/latest">下载 Windows 便携版</a></strong> ·
  <a href="#30-秒快速上手">快速开始</a> ·
  <a href="#v0327-学习与复习">新版亮点</a> ·
  <a href="#界面功能全景">界面截图</a> ·
  <a href="#dsh-原生协作">连接导师</a> ·
  <a href="#本地优先架构">数据保存</a> ·
  <a href="#stepstogreat-开源生态">四种入口怎么选</a>
</p>

<p><strong>简体中文</strong> | <a href="README.en.md">English</a></p>

</div>

---

第一次用？在欢迎页点 **「先试用演示工作区」**，打开一课，试着答一道题。已有课程就拖入学习文件夹，点 **「继续学习」**，从上次停下的地方接着学。

> 阅读、编辑、逐题保存和恢复旧版本都能离线完成。需要导师提示或评估时，再[连接本机 DeepSeek Harness（DSH）](#dsh-原生协作)，无需安装插件。

## v0.3.28 学习与复习

- **接着学英文课。** 打开原学习目录，Desk 会从英文交接表找到当前课和轮次。可回看在 dsh-stg 里保存的英文原答，在 Desk 追加修订后再换回去。切换前记得先保存。
- **回看原答。** 在「课程与文档」里找到课程，切到上一轮对照反馈，再回到本轮的阅读位置和作答草稿。
- **保留修改过程。** 在题目下改好答案再保存，新答案会追加到原答后面。要请导师批改，点「请导师评估」，检查输入框里的请求再发送。
- **读懂图解。** 放大教学图，按步骤查看讲解。收藏到「思维模型」后，下次可以先闭卷复述，再对照原图。
- **追问一句话。** 连接 DSH 后选中看不懂的段落，直接提问或另开支线。导师菜单支持搜索、置顶、按学习状态筛选和恢复已移出的会话。

详见 [0.3.28 功能与数据说明](docs/releases/v0.3.28.md)。

[![暖纸日间的教学图与作答区](docs/screenshots/study-warm-day.png)](docs/screenshots/study-warm-day.png)

[查看暖纸夜间界面](docs/screenshots/study-warm-night.png)

---

## 纸面布局与温和动效

<p align="center">
  <img src="docs/assets/themes-showcase-zh.png" alt="STG Desk 暖纸与经典双主题日夜四态展示">
</p>

从底栏选择暖纸或经典主题，日间和夜间模式会同步到独立窗口。阅读时可调整字号、行距和正文宽度。开启系统的「减少动态效果」后，界面会减少切换动画。

---

## 界面功能全景

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/visual-editor.png" alt="所见即所得 Markdown 阅读与编辑"><br>
      <sub><strong>所见即所得阅读与就地编辑。</strong>点击标题、列表、表格或公式即可直接编辑，未修改区块严格保留原始 Markdown；支持自定义字号、行距、阅读宽度与 <code>Esc</code> 专注阅读模式。</sub>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/editor-code.png" alt="统一代码块顶栏与 17 种语法高亮"><br>
      <sub><strong>统一代码块框与 17 种语法高亮。</strong>Java / Python / TS / SQL / Rust 等代码块配有暖纸与经典双套高亮（兼顾 Atom One Light/Dark），语言选择与一键复制绝不污染原文。</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/editor-math.png" alt="KaTeX 数学公式与矩阵渲染"><br>
      <sub><strong>KaTeX 数学公式卡片与实时校验。</strong>支持 <code>$...$</code> 行内公式与 <code>$$...$$</code> 独立推导块、矩阵与对齐环境，弹窗实时预览检查语法，双击已有公式就地修改源码。</sub>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/editor-structure.png" alt="表格、任务清单与结构化排版"><br>
      <sub><strong>结构化长文清晰呈现。</strong>全宽圆角数据表、柔和行悬停、任务清单、删除线与圆角引用块层次分明（可导入内置 <code>demo/EditorShowcase</code> 完整体验）。</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/answer-workspace.png" alt="双环高光作答输入槽与实时代码高亮"><br>
      <sub><strong>逐题作答。</strong>对照左边的例子，在右侧输入答案或插入代码块。切到下一题时保留当前草稿，也可以打开「专注作答」。</sub>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/theme-warm-dark.png" alt="暖炭夜间模式与 DSH 导师同屏协作"><br>
      <sub><strong>暖炭夜间模式 × DSH 同屏协作。</strong>低对比光晕护眼暗色表面配合柔和内高光，可同时对照阅读、写答案并向侧边 DSH 导师追问，单主焦点 CTA 清晰不干扰。</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/teaching-window.png" alt="独立文档窗口分屏学习"><br>
      <sub><strong>独立窗口自由分屏。</strong>在文档标题栏点击「开窗口 ↗」将教学引导或学生回答弹出独立窗口，多窗口共享保存队列、主题配色与版本校验。</sub>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/language-switch.png" alt="中英文界面实时切换"><br>
      <sub><strong>切换界面语言。</strong>在顶栏选择中文或 English，独立窗口与 DSH 小窗同步切换。课件原文和草稿保持不变。</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/overall-progress.png" alt="总体进度与掌握记录表"><br>
      <sub><strong>查看学习进度。</strong>课程路线和掌握记录来自学习档案，导师更新档案后会自动刷新。保存答案后仍需等导师评估。</sub>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/history.png" alt="自动备份与历史版本预览恢复"><br>
      <sub><strong>自动备份与可视化回滚。</strong>每次保存前自动在 <code>.stg-desk/backups/</code> 留存旧版（默认保留 20 个版本，可设 5–100），恢复前先预览完整原文。</sub>
    </td>
  </tr>
</table>

> 以上截图均采自仓库内置演示工作区（`StepsToGreat`、`EditorShowcase`）与测试草稿，不含任何真实学习记录或外部接口返回。

---

## 30 秒快速上手

1. 前往 [0.3.28 发布页](https://github.com/wildcat430524/STG-Desk/releases/tag/v0.3.28) 下载 `STG-Desk-0.3.28-Windows.exe`，双击直接运行（便携免安装，无需配置 Node.js 或 Electron）。
2. 点击 **「选择学习文件夹」** 或直接从资源管理器拖入你的 `StepsToGreat` 根目录。
3. 点击 **「继续学习」** 直达当前课，多轮章节可通过左上角的轮次菜单或 `R1 / R2 / R3` 切换。
4. 在右侧作答工作区填写答案，按 `Ctrl+S` 或点 **「保存本轮作答」** 写回 Markdown。底部可随时切换 **暖纸 / 经典** 与 **日间 / 夜间**。

<p align="center">
  <img src="docs/screenshots/welcome.png" alt="欢迎页：导入学习文件夹或体验内置演示工作区" width="84%">
</p>

- **初次体验、尚无课程目录？** 欢迎页直接点击 **「先试用演示工作区 →」** 体验内置 [StepsToGreat 演示](demo/StepsToGreat)，或下载 [复杂内容演示 ZIP](https://github.com/wildcat430524/STG-Desk/releases/download/v0.3.28/STG-Desk-0.3.28-EditorShowcase.zip) 导入 `EditorShowcase`（含 Java 17+ / Python / TS / SQL 与 LaTeX 矩阵）。

<details>
<summary><strong>查看标准学习目录与文档配对约定</strong></summary>

```text
StepsToGreat/
├─ README.md
└─ 我的学习/
   ├─ 00-学习档案.md
   └─ 学科/
      └─ Python/
         └─ 01-认识变量/
            ├─ 01_教学引导.md
            ├─ 第1轮_教学引导.md   # 多轮次自动识别为 R1 / R2 快捷切换
            └─ 01_学生回答.md
```

教学引导与学生回答使用相同前缀并放在同一课程目录下即可自动配对；当前课由学习档案的交接状态决定。

</details>

---

## DSH 原生协作

需要 AI 导师点评本轮答案时，启动本机 **DeepSeek Harness 桌面端**（前台运行或托盘驻留均可），在 STG Desk 右上角点击 **「打开 DSH ↗」** 即可连接：

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/dsh-floating.png" alt="DSH 置顶独立小窗"><br>
      <sub><strong>侧边停靠 & 置顶悬浮小窗。</strong>可随时切出为置顶圆角小窗，停靠面板与小窗共享同一段会话、模型选择、外观主题与输入草稿。</sub>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/model-picker.png" alt="按服务商分组的模型选择器"><br>
      <sub><strong>查找模型。</strong>按服务商浏览模型和价格，用键盘搜索切换。同一会话里，内容未变的课程文档用一行索引代替重复的正文。</sub>
    </td>
  </tr>
</table>

> 模型目录、账号与额度完全由本机 DSH 管理，STG Desk 不复制任何密钥或凭据；连接 DSH 也不要求额外安装 `dsh-stg` 插件。

<details>
<summary><strong>DSH 多版本自动发现与自定义环境变量（0.1.x / 0.2.0 / 0.2.1 / 0.2.2+）</strong></summary>

自动适配 **DSH 0.1.x、0.2.0（默认 `19387` 端口）、0.2.1 / 0.2.2+（随机本地端口 `--port 0` 与托盘驻留）** 以及本地 `dsh web` 会话。如需手动指定地址或配置目录：

```powershell
$env:STG_DSH_DESKTOP_URL = 'http://127.0.0.1:19387'
$env:DSH_HOME = 'C:\你的DSH配置目录'
& 'C:\你的软件目录\STG-Desk-0.3.28-Windows.exe'
```

仅允许连接本机 HTTP 地址，连接授权在 Electron 主进程读取。

</details>

---

## 本地优先架构

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/architecture-zh-dark.png">
    <source media="(prefers-color-scheme: light)" srcset="docs/assets/architecture-zh-light.png">
    <img src="docs/assets/architecture-zh-light.png" alt="STG Desk 本地优先架构与写入安全">
  </picture>
</p>

| 数据类型 | 保存位置与保护机制 |
| :--- | :--- |
| 教学引导、学生回答与档案 | 直接读写原学习目录 Markdown，保存前校验文件版本并经临时文件原子替换 |
| 历史版本快照 | 学习目录 `.stg-desk/backups/`（默认保留 20 个版本，可设 5–100）；外部修改可安全合并或留存备份 |
| 未保存输入草稿 | 停顿约 250ms 自动暂存至系统应用设置目录，独立窗口互不干扰，恢复时绝不盲目覆盖原盘文件 |
| 主题与语言偏好 | 原子持久化于应用设置目录 `settings.json`，启动即生效无白屏闪烁，多窗口实时广播同步 |
| DSH 对话与模型配置 | 由本机 DeepSeek Harness 原生管理 |

---

## StepsToGreat 开源生态

**只用 Desk 就能读课和作答。** 如果你已经在 DSH 里学过一课，在 Desk 打开同一目录就能回看答案。两款工作台还能读取同一份图解收藏。

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/ecosystem-zh-dark.png">
    <source media="(prefers-color-scheme: light)" srcset="docs/assets/ecosystem-zh-light.png">
    <img src="docs/assets/ecosystem-zh-light.png" alt="StepsToGreat 开源生态全景">
  </picture>
</p>

| 入口 | 使用场景 | 第一步 |
| :--- | :--- | :--- |
| [StepsToGreat](https://github.com/wildcat430524/StepsToGreat) | 用能读写本地文件的 AI 直接开课 | [下载 ZIP](https://github.com/wildcat430524/StepsToGreat/archive/refs/heads/main.zip)，解压后用 AI 打开整个文件夹 |
| [Steps2Great-skill](https://github.com/wildcat430524/Steps2Great-skill) | 在支持 Agent Skills 的客户端里随时请教导师 | 在学习目录运行 `npx skills add wildcat430524/Steps2Great-skill` |
| **[STG Desk](#30-秒快速上手)** | 在 Windows 上离线读课、做题和复习 | [下载便携版](https://github.com/wildcat430524/STG-Desk/releases/latest)，打开学习文件夹或先试用演示 |
| [dsh-stg](https://github.com/wildcat430524/dsh-stg) | 留在 DeepSeek Harness 里边读边问 | [下载插件包](https://github.com/wildcat430524/dsh-stg/releases/latest)，在 DSH 安装后进入「学习」 |

**换工具前先保存。** 用另一款工具打开同一学习目录，就能接着看 Markdown 里的课程、作答和已写入的反馈。复制文件夹不会带走未保存的草稿或 DSH 对话。

在 Desk 里选择包含「我的学习」的那一层，点「继续学习」。英文课件也沿用原来的中文路径名。若当前课不对，先检查 `我的学习/00-学习档案.md` 的交接状态里，教学文档和回答文档是否指向同一课。

---

## 常见问题

<details>
<summary><strong>没有安装 DSH 可以独立使用 STG Desk 吗？</strong></summary>

完全可以。暖纸/经典双主题、Markdown 所见即所得阅读编辑、公式与代码高亮、逐题作答保存和历史备份全部离线可用；仅发送 AI 消息时需要本机运行 DSH 桌面端。

</details>

<details>
<summary><strong>支持哪些文件格式？</strong></summary>

支持 UTF-8 Markdown 和 TXT（单文件上限 8 MB），可显示工作区内的图片，默认禁用远程图片和原始 HTML。常见的 Mermaid 流程图和时序图可转为教学图，无法识别的图保留源码。PDF 和 DOCX 请先转换为 Markdown。

</details>

<details>
<summary><strong>Windows 打开便携版时提示未签名怎么办？</strong></summary>

当前便携版尚未做商业代码签名，请务必从本仓库 [Releases](https://github.com/wildcat430524/STG-Desk/releases) 下载，并使用附件 `SHA256SUMS.txt` 校验文件哈希。

</details>

---

## 开发、构建与贡献

需要 **Node.js 22.12+**（CI 使用 Node.js 24）。

```powershell
git clone https://github.com/wildcat430524/STG-Desk.git
cd STG-Desk
npm ci
npm start
```

<details>
<summary><strong>展开查看测试命令、构建产物与源码目录结构</strong></summary>

| 命令 | 用途 |
| :--- | :--- |
| `npm run dev` | 启动 Vite 前端界面预览（浏览器模式不含桌面文件读写） |
| `npm run build` | 构建前端产物至 `dist/` |
| `npm test` | 运行解析、导航、保存、草稿、DSH 协议与高亮/公式单元测试 |
| `npm run test:desktop` | 构建并运行 Electron 桌面冒烟验收（需清除 `ELECTRON_RUN_AS_NODE`） |
| `npx electron tests/ui-system-ui.cjs` | 验证分栏拖动、窄屏切换、暗色模式与 DSH 流式渲染 |
| `npx electron tests/english-ui.cjs` | 验证中英文切换、多窗口同步与窄屏无溢出 |
| `npx electron tests/answer-code-ui.cjs` | 验证文档与作答框代码字体及语法高亮一致性 |
| `npm run dist` | 打包生成便携单文件 `release/STG-Desk-<版本号>-Windows.exe` |

```text
electron/          桌面主进程、IPC、主题同步、DSH 控制与独立文档窗口
src/               专注双联界面、双主题样式、Markdown 阅读器与 Tiptap 编辑器
lib/               课程导航、文档解析、原子保存、草稿与 DSH 增量上下文服务
tests/             单元测试与 Electron UI 验收脚本
demo/              演示课程（StepsToGreat、EditorShowcase）
docs/              截图、视觉资产、编辑器调研与版本发布说明
.github/workflows/ Windows CI 验证、构建与发布流程
```

编辑器基于 **Tiptap / ProseMirror**、**markdown-it**、**KaTeX**、**DOMPurify** 与 **highlight.js**（含 Atom One Light/Dark，BSD-3-Clause）。详见 [编辑器调研](docs/editor-research.md) 与 [渲染整合说明](docs/editor-rendering-handoff.md)。

</details>

欢迎提交 [Issue](https://github.com/wildcat430524/STG-Desk/issues) 或 Pull Request！如果 STG Desk 对你的学习有帮助，请点一颗 ⭐ Star 支持。

## 许可证

本项目新增代码采用 [MIT](LICENSE)。第三方组件许可见 [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md) 及依赖各自的 LICENSE。
