<div align="center">

# STG Desk

**在 Windows 上，左边读课，右边答题。离开一会儿，回来接着写。**

[下载 Windows x64 便携版](https://github.com/wildcat430524/STG-Desk/releases/download/v0.3.29/STG-Desk-0.3.29-Windows.exe) · [更新说明](docs/releases/v0.3.29.md) · [示例课件](https://github.com/wildcat430524/STG-Desk/releases/download/v0.3.29/STG-Desk-0.3.29-EditorShowcase.zip) · [English](README.en.md)

[![最新版本](https://img.shields.io/github/v/release/wildcat430524/STG-Desk?style=flat-square&label=Windows&color=B75132)](https://github.com/wildcat430524/STG-Desk/releases/latest)
[![构建状态](https://img.shields.io/github/actions/workflow/status/wildcat430524/STG-Desk/ci.yml?branch=main&style=flat-square&label=CI)](https://github.com/wildcat430524/STG-Desk/actions/workflows/ci.yml)
[![MIT 许可证](https://img.shields.io/badge/license-MIT-357057?style=flat-square)](LICENSE)

</div>

STG Desk 是一款本地学习工作台。打开 [StepsToGreat](https://github.com/wildcat430524/StepsToGreat) 学习文件夹，就能对照讲义做题、查看以前的回答和导师反馈。普通 Markdown 笔记也能直接打开、搜索文件和编辑。阅读、作答和保存都能离线使用。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/desk-zh-night.png">
  <img alt="Python 变量课。左侧是讲义和示例代码，右侧已完成两题并保存本轮答案。" src="docs/screenshots/desk-zh-lesson.png" width="100%">
</picture>

## 先试一节课

1. 下载 [STG-Desk-0.3.29-Windows.exe](https://github.com/wildcat430524/STG-Desk/releases/download/v0.3.29/STG-Desk-0.3.29-Windows.exe)，双击运行。无需安装 Node.js，也无需登录。
2. 点 **试读一节示例课**，打开内置的 Python 变量课。已有课程就点 **选择学习文件夹**，或把包含 `我的学习` 的文件夹拖进窗口。
3. 在右侧回答第一题，点 **下一题**。想看之前写过什么，切到 **作答记录**，再回到 **本轮作答**。
4. 按 `Ctrl+S` 或点 **保存本轮作答**。看到「本轮作答已保存」后，打开 **学生回答** 就能读到写入的内容。

> **「草稿已保留」表示这台电脑记住了输入。** 如果接下来要换设备、换工具或请导师读文件，先按 `Ctrl+S` 把修改写进 Markdown。保存答案后，掌握进度仍以学习档案中的评估记录为准。

## 中途离开，回来接着学

| 想做什么 | 怎么操作 |
| --- | --- |
| 回首页 | 点左上角 **首页** 或按 `Alt+Home`。专注模式和独立文档窗口的标题栏也有入口。 |
| 回到上一页 | 在首页点 **继续学习** 或按 `Esc`。刚才的题目、输入和阅读位置都会保留，查看进度时也能原路返回。 |
| 找一节课或一份笔记 | 按 `Ctrl+K`，输入课程名或文件路径中的关键词。用 ↑ ↓ 选择，按 Enter 打开。 |
| 跳到讲义中的某一节 | 点标题旁的 **目录**，选择小节。点 **跳到作答框** 可以直接开始输入。 |
| 在题目之间移动 | 在作答区按 `Alt+←` 或 `Alt+→`。题号旁的勾表示已经填写。 |
| 对照旧轮次 | 用轮次菜单打开之前的讲义和反馈。回到本轮后再继续作答。 |
| 小屏幕上专心写 | 在 **教学** 和 **本轮作答** 间切换，或点 **专注作答**。按 `Esc` 退出专注。 |

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/desk-zh-home.png" alt="首页可以继续上次的 Python 课或切换课程"></td>
    <td width="50%"><img src="docs/screenshots/desk-zh-search.png" alt="搜索变量，同时找到教学引导与学生回答"></td>
  </tr>
  <tr>
    <td>首页保留刚才打开的课程和页面。</td>
    <td>按 Ctrl+K，可以一起找课程、笔记和最近打开的文件夹。</td>
  </tr>
</table>

## 阅读、复习和备份

- **阅读设置** 可以预览字号、行距和正文宽度。点取消或按 `Esc` 恢复原来的排版。暖纸和经典两套主题都有日间、夜间模式。[查看设置](docs/screenshots/desk-zh-reading.png) · [查看夜间界面](docs/screenshots/desk-zh-night.png)
- **闭卷复述** 让你先合上讲义，用自己的话解释一个概念。遇到值得回看的图解，可以收藏到 **思维模型**，按课程查找。
- **历史版本** 可以先看原文，再确认恢复。回答文件的入口在 **完整文档 → 历史版本**。恢复前先保存当前修改。

| 内容 | 保存位置 |
| --- | --- |
| 讲义、回答和学习档案 | 原学习文件夹里的 Markdown 文件。保存前会检查磁盘版本。 |
| 历史版本 | 学习文件夹内的 `.stg-desk/backups/`。每份文档默认保留 20 个版本，可设为 5–100 个。 |
| 未保存的输入和界面偏好 | 本机应用数据目录。只复制学习文件夹时，这些内容不会跟着移动。 |

<details>
<summary><strong>为什么右侧没有作答区？</strong></summary>

普通 Markdown 文件可以直接阅读和编辑。要用分栏作答，打开配有学生回答文件的教学引导。一个最小的课程目录如下。

```text
StepsToGreat/
└─ 我的学习/
   ├─ 00-学习档案.md
   └─ 学科/Python/01-认识变量/
      ├─ 01_教学引导.md
      └─ 01_学生回答.md
```

同一课的两份文件放在一起，沿用配对文件名。英文课可以使用英文标题和交接内容，目录和文件名保持原样。参见 [内置示例](demo/StepsToGreat)。想试试长代码、表格和 LaTeX 公式，可以下载并解压 [EditorShowcase](https://github.com/wildcat430524/STG-Desk/releases/download/v0.3.29/STG-Desk-0.3.29-EditorShowcase.zip)，再选择解压后的文件夹。

</details>

## 可选的 AI 导师

v0.3.29 的导师入口连接本机 **DeepSeek Harness（DSH）**。需要反馈时，打开 DSH 桌面端，再点工作台右上角的 **打开 DSH**。点 **保存并请导师评估** 会先保存答案，再把请求放进输入框。检查内容后由你发送。使用导师服务时，相关课程内容会随请求提供给导师。

- 点小窗的 **×** 关闭后，再打开 DSH 会回到右侧栏，未发送的文字仍在。只想暂时收起小窗就点 **最小化**，下次会恢复小窗。
- 在小窗的 **更多 → 首页** 可以回到主窗口，小窗会最小化。
- 如果平时使用 [dsh-stg](https://github.com/wildcat430524/dsh-stg)，先保存，再用另一端打开同一份学习文件夹。两端可接着读写课程文件，对话和本地草稿各自保留。

<details>
<summary><strong>连接设置与相关项目</strong></summary>

Desk 会在本机查找 DSH 桌面服务。自定义环境可用 `STG_DSH_DESKTOP_URL` 指定本机服务地址，用 `DSH_HOME` 指定配置目录。模型和账号由 DSH 管理。

想从一门新课开始，可以用 [StepsToGreat](https://github.com/wildcat430524/StepsToGreat) 创建学习文件夹，也可以在支持 Agent Skills 的客户端使用 [Steps2Great-skill](https://github.com/wildcat430524/Steps2Great-skill)。

</details>

## 下载校验与开发

Windows 便携版未签名。可在 [发布页](https://github.com/wildcat430524/STG-Desk/releases/tag/v0.3.29) 下载 [SHA256SUMS.txt](https://github.com/wildcat430524/STG-Desk/releases/download/v0.3.29/SHA256SUMS.txt)，在下载目录运行下面的命令，对照同名文件的 SHA-256 值。

```powershell
Get-FileHash -Algorithm SHA256 -LiteralPath .\STG-Desk-0.3.29-Windows.exe
```

<details>
<summary><strong>从源码运行和测试</strong></summary>

推荐 Node.js 24，与 Windows CI 一致。

```powershell
git clone https://github.com/wildcat430524/STG-Desk.git
Set-Location STG-Desk
npm ci
npm start
```

| 命令 | 用途 |
| --- | --- |
| `npm test` | 运行单元测试 |
| `npm run test:desktop` | 构建界面，用临时工作区测试导入、编辑、保存和多窗口操作 |
| `npx electron tests/study-desk-ui.cjs` | 构建后验证首页往返、快捷键、草稿、排版和历史版本 |
| `npm run dist` | 在 `release/` 下生成 Windows 便携版 |

界面在 [src](src)，桌面窗口与文件访问在 [electron](electron)，课程解析与保存逻辑在 [lib](lib)。另见 [编辑器设计记录](docs/editor-research.md) 和 [渲染说明](docs/editor-rendering-handoff.md)。

</details>

欢迎[反馈问题](https://github.com/wildcat430524/STG-Desk/issues)或提交 Pull Request。项目代码采用 [MIT 许可证](LICENSE)，第三方组件见 [许可声明](THIRD-PARTY-NOTICES.md)。
