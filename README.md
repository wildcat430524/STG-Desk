<div align="center">

# STG Desk

**左边读课，右边作答。卡在某一步，就选中那句话问 Codex。**

[**下载 Windows x64 便携版**](https://github.com/wildcat430524/STG-Desk/releases/download/v0.4.0/STG-Desk-0.4.0-Windows.exe) · [更新说明](docs/releases/v0.4.0.md) · [校验文件](https://github.com/wildcat430524/STG-Desk/releases/download/v0.4.0/SHA256SUMS.txt) · [English](README.en.md)

[![版本](https://img.shields.io/github/v/release/wildcat430524/STG-Desk?style=flat-square&color=B75132)](https://github.com/wildcat430524/STG-Desk/releases/latest)
[![构建状态](https://img.shields.io/github/actions/workflow/status/wildcat430524/STG-Desk/ci.yml?branch=main&style=flat-square&label=CI)](https://github.com/wildcat430524/STG-Desk/actions/workflows/ci.yml)
[![MIT 许可证](https://img.shields.io/badge/license-MIT-357057?style=flat-square)](LICENSE)

</div>

STG Desk 是一款 Windows 学习工作台。用它打开 [StepsToGreat](https://github.com/wildcat430524/StepsToGreat) 课程，就能对照讲义做题，翻看自己的原答和导师的反馈。普通 Markdown 笔记也能直接打开、搜索和编辑。**阅读、作答和保存都能离线完成。v0.4.0 默认用 Codex 提供可选的 AI 辅导。**

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/codex-zh-night.png">
  <img src="docs/screenshots/codex-zh-day.png" width="100%" alt="Python 变量课。左侧按步骤演示赋值，中间写出预测结果，右侧向 Codex 追问等号的含义。">
</picture>

<sub>在同一页弄懂 <code>x = x + 1</code>。截图来自 v0.4.0 桌面程序，课件与导师对话均为演示内容。<a href="docs/screenshots/codex-zh-day.png">日间</a> · <a href="docs/screenshots/codex-zh-night.png">夜间</a></sub>

## 先试一节课

1. 双击下载的 `STG-Desk-0.4.0-Windows.exe`。免安装，试读无需登录。
2. 在首页点 **试读一节示例课**，打开内置的 Python 变量课。已有课程就点 **选择学习文件夹**，选中包含 `我的学习` 的那一层。
3. 在右侧写下第一题的答案，切到下一题。按 `Ctrl+S` 或点 **保存本轮作答**，再打开 **学生回答**，就能看到刚写进 Markdown 的内容。
4. 卡住时点 **给点提示**。想让导师看完本轮答案再点评，点 **请导师评估**。两种操作都会先生成草稿，检查后再发送。

> **准备换设备或换工具？** 先确认界面显示「本轮作答已保存」。草稿留在当前电脑，保存后的答案才会随学习文件夹一起移动。掌握进度以学习档案中的评估记录为准。

## 在源码版切换导师

首页右上角点 **导师**，上课时点导师按钮旁的箭头。Desk 会记住选择。各导师共用课程目录，分别保存会话和草稿。切换不会发出问题。导师菜单已加入当前源码版，顶部下载链接仍指向 v0.4.0。

| 导师 | 如何提问 |
| --- | --- |
| Codex | 使用下文的模型、推理强度和文件权限设置。 |
| Antigravity（反重力） | 用已登录的 [Antigravity CLI](https://antigravity.google/docs/cli/headless/) 直接对话。也可以从「更多」转到桌面应用。 |
| ZCode | 使用 Windows 客户端内置的命令行和默认模型。也可以从「更多」转到桌面应用。 |
| Claude Code | 使用本机 [Claude Code](https://code.claude.com/docs/en/headless) 的登录状态、服务商设置和默认模型。 |
| 豆包工作 | 点 **复制并打开**，在豆包中选 **工作**，粘贴后发送。复制回答，回到原对话点 **粘贴回复**。 |
| DSH | 保留原桌面端入口。 |

**发送前请确认内容和权限。** 上述四个新增导师使用本机独立会话。发送或复制时，会附上本课相关的已保存文档和本次对话的近期消息。手动转交会把这些内容放入系统剪贴板。Desk 在本机保存问题和回复，命令行和桌面应用也可能保留记录。点击「粘贴回复」才会读取剪贴板文本，请先确认复制的是导师回复。

「仅对话」会要求导师不改文件，命令行在临时目录运行。「请求写入课程」会提供学习目录，发送前备份相关文档。文件权限由各应用控制，写入后请核对作答记录。无法登录或额度不足时，Desk 会保留草稿。转到桌面端后，点「更多 → 重新连接」可重新检测命令行。

自定义位置可用绝对路径指定 `STG_AGY_BIN`、`STG_ZCODE_BIN`（指向 `zcode.cjs`，不要选图形客户端）、`STG_CLAUDE_BIN` 或 `STG_DOUBAO_DESKTOP`。启动时可设 `STG_TUTOR_PROVIDER` 为 `codex`、`antigravity`、`zcode`、`claude`、`doubao` 或 `dsh`。

## 用 Codex 辅导这一课

打开课程后点右上角 **打开 Codex**。Desk 会查找本机的 Codex 并使用它的登录状态。如果出现 **登录 Codex**，请在浏览器里完成登录。模型和推理强度取自当前账号可用的选项。

| 你想做什么 | 在哪里操作 | 默认文件权限 |
| --- | --- | --- |
| 问清一段话 | 选中原文追问，或另开支线，回来继续主线 | 只读 |
| 自己先做一遍 | 在题目下点 **给点提示**，或用 **闭卷复述** 检查理解 | 只读 |
| 请导师批改 | 点 **保存并请导师评估**，已保存时点 **请导师评估**。发送后可在 **作答记录** 看写回的反馈 | 可写入学习目录 |
| 从零开始学 | 打开空文件夹，写下学习目标。点 **帮我理清目标** 先聊一聊，或点 **直接开始** 准备第一课 | 理清目标只读，直接开始可写 |

**发送前看一眼权限。** 「可写入学习目录」允许 Codex 在这一轮修改整个学习文件夹。只想在聊天里听解释，就切回「只读」。发送写入请求前，Desk 会备份当前关联的讲义、回答、学习档案和课程路线。其他文件请自行备份。

<table>
  <tr>
    <td width="50%"><a href="docs/screenshots/codex-zh-feedback.png"><img src="docs/screenshots/codex-zh-feedback.png" alt="输入框中待发送的评估请求，上方可切换文件权限"></a></td>
    <td width="50%"><a href="docs/screenshots/codex-zh-home.png"><img src="docs/screenshots/codex-zh-home.png" alt="首页可继续 Python 课，或选择另一个学习文件夹"></a></td>
  </tr>
  <tr>
    <td>评估请求先放进输入框。可以改要求、改权限，也可以暂时不发。</td>
    <td>按 <code>Alt+Home</code> 回首页，再点「继续学习」回到刚才那道题。</td>
  </tr>
</table>

### 对话、账号与隐私

- 用 Codex 或 DSH 时，侧栏都可以弹成 **独立小窗**。点 **×** 关闭小窗后，再从主窗口打开导师，草稿会出现在右侧栏。想继续用小窗就点 **最小化**，下次打开时会恢复小窗。
- 点 **更多** 切换会话或新建对话。要中断生成，点 **停止回复**。已有消息的对话可选 **更多 → 在 Codex 中继续**，需要桌面端支持 [Codex 会话链接](https://learn.chatgpt.com/docs/reference/commands#deep-links)。回到 Desk 后点 **重新连接**。
- Desk 通过本机 [Codex App Server](https://developers.openai.com/codex/app-server/) 通信。**只读模式也会发送课程内容。** 点击发送后，Codex 会收到问题和本课相关的已保存文档，可能包括讲义、作答、学习档案和课程规则。请使用可信的学习文件夹，发送前移走不应分享的内容。
- Codex 管理登录和对话。Desk 在本机单独保存会话标识、输入草稿和偏好，不保存 Codex 登录凭据。模型请求会计入当前账号用量。请使用自己的账号，遵守用量限制。
- 根据 [OpenAI 的认证说明](https://learn.chatgpt.com/docs/app-server#auth-endpoints)，本地或开源应用可以继续使用这种认证，商业或托管服务不得使用。STG Desk 是独立开源项目。

<details>
<summary><strong>找不到 Codex、会话被占用，或想继续用原来的 DSH？</strong></summary>

- 如果提示 **未找到 Codex**，安装 [Codex CLI](https://developers.openai.com/codex/cli/) 后重新打开 Desk。若使用自定义安装位置，将环境变量 `STG_CODEX_BIN` 设为 `codex.exe` 的绝对路径。
- 如果**会话正在其他窗口使用**，可先查看记录，等原窗口释放会话后重新连接，或在当前文件夹开一个新会话。
- **从 v0.3.x 升级**时可以直接沿用课程目录和 Markdown 文件。Codex 与 DSH 的会话和草稿分别保存。下载版 v0.4.0 需退出程序，设置 `STG_TUTOR_PROVIDER=dsh` 再重新启动。在有导师菜单的版本中，环境变量优先于上次选择。
- 如果你用的是默认打开 DSH 的 v0.3.29，可查看 [该版操作说明](https://github.com/wildcat430524/STG-Desk/blob/v0.3.29/README.md) 或 [下载程序和示例课件](https://github.com/wildcat430524/STG-Desk/releases/tag/v0.3.29)。

</details>

## 查找、复习与恢复

| 操作 | 方法 |
| --- | --- |
| 回首页再继续 | 点左上角 **首页** 或按 `Alt+Home`。专注模式和独立文档窗口可点标题栏的 **首页**，导师小窗可选 **更多 → 首页**。点 **继续学习** 回到刚才的题目和草稿。 |
| 找课程和笔记 | `Ctrl+K` 搜索，↑ ↓ 移动，Enter 打开。文档标题旁的 **目录** 可跳到小节。 |
| 调整阅读排版 | 在 **阅读设置** 里预览字号、行距和正文宽度。按 `Esc` 可以放弃这次调整。 |
| 切换题目 | 在作答区按 `Alt+←` 或 `Alt+→`。想只看一道题，点 **专注作答**，按 `Esc` 返回。 |
| 回看思路 | 在 **作答记录** 对照原答与反馈。用轮次菜单复习旧题，回到本轮继续写。 |
| 复习图解 | 放大图解，逐步查看。收藏到 **思维模型** 后，可以合上讲义先复述。 |
| 恢复旧版 | 在 **完整文档 → 历史版本** 预览答案再恢复。备份在 `.stg-desk/backups/`，每份文档默认保留 20 版，可调为 5–100 版。 |

<details>
<summary><strong>为什么打开笔记后没有作答区？</strong></summary>

普通 Markdown 和 TXT 文件可以直接读写。分栏作答需要一份教学引导和配套的学生回答。中英文课程都沿用下面的文件名。

```text
StepsToGreat/
└─ 我的学习/
   ├─ 00-学习档案.md
   └─ 学科/Python/01-认识变量/
      ├─ 01_教学引导.md
      └─ 01_学生回答.md
```

参考 [内置示例课](demo/StepsToGreat)。想试试长代码、表格和 LaTeX 公式，可以解压 [EditorShowcase 示例包](https://github.com/wildcat430524/STG-Desk/releases/download/v0.4.0/STG-Desk-0.4.0-EditorShowcase.zip)，再选择解压后的文件夹。

还可以用 [StepsToGreat](https://github.com/wildcat430524/StepsToGreat) 建课，在支持技能的客户端使用 [Steps2Great-skill](https://github.com/wildcat430524/Steps2Great-skill)，或在 DeepSeek Harness 中用 [dsh-stg](https://github.com/wildcat430524/dsh-stg) 继续学。换工具前先保存。

</details>

## 下载校验与开发

Windows 便携版未签名。请从 [GitHub 发布页](https://github.com/wildcat430524/STG-Desk/releases/tag/v0.4.0) 获取程序和 `SHA256SUMS.txt`。在下载目录运行以下命令，核对同名文件的 SHA-256 值。

```powershell
Get-FileHash -Algorithm SHA256 -LiteralPath .\STG-Desk-0.4.0-Windows.exe
```

<details>
<summary><strong>从源码运行、测试和打包</strong></summary>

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
| `npm run test:desktop` | 在临时工作区测试导入、编辑、保存和多窗口操作 |
| `npm run test:learning` | 用模拟导师验证作答、评估草稿、支线与复习 |
| `npm run test:codex` | 模拟 Codex 接口，验证登录、模型、推理强度、停止回复、浮窗和会话接续 |
| `npm run test:codex:live` | 用临时课件发送两次真实请求，验证答疑和评估写回。**会消耗额度** |
| `npm run dist` | 在 `release/` 生成 Windows 便携版 |

界面在 [src](src)，窗口和文件访问在 [electron](electron)，课程解析、备份和 Codex 通信在 [lib](lib)。另见 [编辑器设计](docs/editor-research.md) 和 [渲染说明](docs/editor-rendering-handoff.md)。

</details>

欢迎[报告问题](https://github.com/wildcat430524/STG-Desk/issues)。请注明 Desk 版本与复现步骤，分享截图前遮掉账号、路径和课程隐私。

[MIT 许可证](LICENSE) · [第三方组件声明](THIRD-PARTY-NOTICES.md)
