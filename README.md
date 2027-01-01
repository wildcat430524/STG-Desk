<div align="center">

# STG Desk

**对照讲义做题，选中不懂的那句话提问，再回到原题看自己的答案和导师反馈。**

[**下载 Windows x64 便携版 v0.4.5**](https://github.com/wildcat430524/STG-Desk/releases/download/v0.4.5/STG-Desk-0.4.5-Windows.exe) · [选择导师](#选择导师) · [更新说明](docs/releases/v0.4.5.md) · [校验文件](https://github.com/wildcat430524/STG-Desk/releases/download/v0.4.5/SHA256SUMS.txt) · [English](README.en.md)

[![版本](https://img.shields.io/github/v/release/wildcat430524/STG-Desk?style=flat-square&color=B75132)](https://github.com/wildcat430524/STG-Desk/releases/latest)
[![构建状态](https://img.shields.io/github/actions/workflow/status/wildcat430524/STG-Desk/ci.yml?branch=main&style=flat-square&label=CI)](https://github.com/wildcat430524/STG-Desk/actions/workflows/ci.yml)
[![MIT 许可证](https://img.shields.io/badge/license-MIT-357057?style=flat-square)](LICENSE)

</div>

STG Desk 把讲义、作答区和导师对话放在同一个窗口。打开本地 [StepsToGreat](https://github.com/wildcat430524/StepsToGreat) 课程就能开始学习，也可以直接阅读、搜索和编辑 Markdown 笔记。**阅读、作答和保存都能离线完成。**

- **v0.4.5** 在「错题本」里先闭卷重做，再对照原答和导师的表格评语。自评后，首页的「今日复习」会提醒你哪些题到了复习时间。
- **[选择导师](#选择导师)** 可以切换 Codex、Antigravity（反重力）、ZCode、豆包工作、Claude Code 和 DSH。豆包工作需要手动复制和粘贴。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/codex-zh-night.png">
  <img src="docs/screenshots/codex-zh-day.png" width="100%" alt="Python 变量课。左侧按步骤演示赋值，中间写出预测结果，右侧向 Codex 追问等号的含义。">
</picture>

<sub>在同一页弄懂 <code>x = x + 1</code>。截图来自 v0.4.0 桌面程序，课件与导师对话均为演示内容。<a href="docs/screenshots/codex-zh-day.png">日间</a> · <a href="docs/screenshots/codex-zh-night.png">夜间</a></sub>

## 先试一节课

1. 双击下载的 `STG-Desk-0.4.5-Windows.exe`。免安装，试读无需登录。
2. 在首页点 **试读一节示例课**，打开内置的 Python 变量课。已有课程就点 **选择学习文件夹**，选中包含 `我的学习` 的那一层。
3. 在右侧写下第一题的答案，切到下一题。按 `Ctrl+S` 或点 **保存本轮作答**，再打开 **学生回答**，就能看到刚写进 Markdown 的内容。
4. 卡住时点 **给点提示**。想让导师看完本轮答案再点评，点 **请导师评估**。两种操作都会先生成草稿，检查后再发送。

> **准备换设备或换工具？** 先确认界面显示「本轮作答已保存」。草稿留在当前电脑，保存后的答案才会随学习文件夹一起移动。掌握进度以学习档案中的评估记录为准。

## 选择导师

在首页右上角点 **导师**。已经打开课程时，点导师名称旁的下拉箭头。Desk 会记住选择。切换后课程和作答区留在原处，每位导师都有自己的对话和草稿。**切换导师不会发送消息。**

![六导师版首页，右上角的导师菜单已展开，可选择 Codex、Antigravity、ZCode、豆包工作、Claude Code 或 DSH](docs/screenshots/tutors-zh.png)

| 导师 | 使用前准备 | 在哪里收发 |
| --- | --- | --- |
| Codex | 在本机登录 Codex，可在 Desk 里选模型和推理强度 | Desk 侧栏或小窗 |
| Antigravity（反重力） | 安装并登录 [Antigravity CLI](https://antigravity.google/docs/cli/headless/)（`agy`） | 在 Desk 直接对话，也可转到桌面端 |
| ZCode | 登录带有内置命令行的 [ZCode Windows 客户端](https://zcode.z.ai/cn/docs/install) | 在 Desk 直接对话，也可转到桌面端 |
| 豆包工作 | 打开并登录豆包桌面端 | 在豆包「工作」模式发送，把回复粘回 Desk |
| Claude Code | 先在本机确认 [Claude Code](https://code.claude.com/docs/en/headless) 可以正常回答 | 在 Desk 直接对话，沿用本机服务商和默认模型 |
| DSH | 打开 DSH 桌面端 | 在 Desk 中连接并同步桌面会话 |

**怎么用豆包工作？** 在 Desk 写好问题，点 **复制并打开**。在豆包切到 **工作**，粘贴、检查后发送。复制豆包的回答，回到 Desk 原来的对话，点 **粘贴回复**。Antigravity 和 ZCode 只有桌面端可用时，也可以这样收发。

<details>
<summary><strong>找不到应用、想切回直连，或要指定安装路径？</strong></summary>

- Antigravity 和 ZCode 都可以在 **更多** 中转到桌面端。想恢复直连，点 **更多 → 重新连接**。如果命令行提示登录失败或额度不足，请先在对应工具里检查账号，草稿会留在 Desk。
- 自定义安装位置时，给下列环境变量设置绝对路径，完全退出 Desk 后重新打开。

| 程序 | 环境变量 | 指向 |
| --- | --- | --- |
| Codex | `STG_CODEX_BIN` | `codex.exe` |
| Antigravity | `STG_AGY_BIN` | `agy.exe` |
| ZCode | `STG_ZCODE_BIN` | 客户端目录下的 `resources\glm\zcode.cjs` |
| Claude Code | `STG_CLAUDE_BIN` | `claude.exe` 或 `cli.js` |
| 豆包 | `STG_DOUBAO_DESKTOP` | `Doubao.exe` |

- 需要指定启动导师时，可把 `STG_TUTOR_PROVIDER` 设为 `codex`、`antigravity`、`zcode`、`doubao`、`claude` 或 `dsh`。这个设置优先于上次选择，清除后即可沿用菜单里的选择。

</details>

## 提问与批改

| 你想做什么 | 操作 |
| --- | --- |
| 看懂一句话 | 选中原文点 **问导师**。想沿着新问题多问几轮，可以另开支线。 |
| 自己先试试 | 在题目下点 **给点提示**，或用 **闭卷复述** 检查理解。 |
| 请导师批改 | 点 **保存并请导师评估**，已保存时点 **请导师评估**。检查草稿和写入权限，发送后到 **作答记录** 查看写回的反馈。 |
| 从零开始学 | 打开空文件夹，写下学习目标。点 **帮我理清目标** 先聊一聊，或点 **直接开始** 准备第一课。 |

**练一项技能时，可以直接说想做成什么。** 比如「我能按谱弹，遇到休止符会抢拍，带我练四小节」。在作答区点 **练习怎么记？** 看作品、对话和操作记录的写法。作答框保存文字，写文件名不会自动附上录音。没有听到演奏时，导师只能核对可见的节拍标记，演奏稳定性留待核实。

**发送前检查文件权限。** 点「给点提示」时，导师默认只在对话里回答。点「请导师评估」或「直接开始」时，Desk 会预选写入。如果只想听建议，可以在发送前改回「只读」或「仅对话」。

- **Codex** 的「只读」限制文件写入。「可写入学习目录」允许它在这一轮修改整个学习文件夹。
- **Antigravity、ZCode、Claude Code、豆包工作** 的「仅对话」会要求导师不改文件，直连时命令行在临时目录运行。「请求写入课程」会提供学习目录路径，实际权限由对应应用控制。
- 向以上导师请求写入前，Desk 会备份本课关联的讲义、回答、学习档案和课程路线。其他文件请另行备份。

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

### 对话与隐私

- **侧栏和小窗**共用当前草稿。点 **×** 关闭小窗，再从主窗口打开导师，草稿会回到右侧栏。想保留小窗就点 **最小化**。
- **发送或复制前**，请确认可以分享本课已保存的讲义、回答、学习档案和课程规则。只读模式也会附上课程内容。手动转交会把这些内容放入系统剪贴板，点 **粘贴回复** 时请先确认剪贴板里是导师的回答。
- **Antigravity、ZCode、Claude Code 和豆包工作** 的提问和回复保存在这台电脑上，后续提问会附上近期对话。各应用也可能保留记录。直连请求会使用对应账号的额度。

<details>
<summary><strong>Codex 登录、会话接续与旧版使用说明</strong></summary>

打开课程后点右上角 **打开 Codex**。如果出现 **登录 Codex**，请在浏览器里完成登录。模型和推理强度取自当前账号可用的选项。

- 点 **更多** 切换会话或新建对话。要中断生成，点 **停止回复**。已有消息的对话可选 **更多 → 在 Codex 中继续**，需要桌面端支持 [Codex 会话链接](https://learn.chatgpt.com/docs/reference/commands#deep-links)。回到 Desk 后点 **重新连接**。
- Desk 通过本机 [Codex App Server](https://developers.openai.com/codex/app-server/) 通信。请只打开可信的课程目录。
- Codex 管理登录和对话。Desk 在本机单独保存会话标识、输入草稿和偏好，不保存 Codex 登录凭据。模型请求会计入当前账号用量。请使用自己的账号，遵守用量限制。
- 根据 [OpenAI 的认证说明](https://learn.chatgpt.com/docs/app-server#auth-endpoints)，本地或开源应用可以继续使用这种认证，商业或托管服务不得使用。STG Desk 是独立开源项目。
- 如果提示 **未找到 Codex**，安装 [Codex CLI](https://developers.openai.com/codex/cli/) 后重新打开 Desk。若使用自定义安装位置，将环境变量 `STG_CODEX_BIN` 设为 `codex.exe` 的绝对路径。
- 如果**会话正在其他窗口使用**，可先查看记录，等原窗口释放会话后重新连接，或在当前文件夹开一个新会话。
- 升级后可沿用原有课程目录和 Markdown 文件。想继续用 DSH，在导师菜单里选它即可。如果设置过 `STG_TUTOR_PROVIDER`，启动时会优先使用该变量指定的导师。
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
| 闭卷重做 | 打开 **错题本**，选择到期题或薄弱题。自评只调整下次复习时间，保留原答和正式评估。 |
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

参考 [内置示例课](demo/StepsToGreat)。想试试长代码、表格和 LaTeX 公式，可以解压 [EditorShowcase 示例包](https://github.com/wildcat430524/STG-Desk/releases/download/v0.4.5/STG-Desk-0.4.5-EditorShowcase.zip)，再选择解压后的文件夹。

还可以用 [StepsToGreat](https://github.com/wildcat430524/StepsToGreat) 建课，在支持技能的客户端使用 [Steps2Great-skill](https://github.com/wildcat430524/Steps2Great-skill)，或在 DeepSeek Harness 中用 [dsh-stg](https://github.com/wildcat430524/dsh-stg) 继续学。换工具前先保存。

</details>

## 在 Desk 里更新

**从 v0.4.0 或更早的版本升级**　先手动下载并打开一次 v0.4.5 便携版。下次有新版时，就可以在 Desk 里更新了。

点击标题栏右侧的下载图标，查看版本和更新说明。Desk 打开后会定期检查 GitHub 正式版，发现新版时在图标旁显示「更新」。检查和下载不会向 GitHub 发送课程、作答或聊天记录。

点 **下载更新** 后可继续学习。文件通过 SHA-256 校验后，可以稍后再装。先保存作答，关闭独立文档窗口，等导师回复结束，再点 **安装并重启**。Windows x64 版保留原启动路径，解压版会切换为便携程序。上一个程序备份在同目录的 `.stg-previous` 文件中。源码运行时可打开下载目录手动更新。

## 下载校验

Windows 便携版未签名。请从 [GitHub 发布页](https://github.com/wildcat430524/STG-Desk/releases/tag/v0.4.5) 获取程序和 `SHA256SUMS.txt`。在下载目录运行以下命令，核对同名文件的 SHA-256 值。

```powershell
Get-FileHash -Algorithm SHA256 -LiteralPath .\STG-Desk-0.4.5-Windows.exe
```

## 从源码运行

推荐 Node.js 24，与 Windows CI 一致。

```powershell
git clone https://github.com/wildcat430524/STG-Desk.git
Set-Location STG-Desk
npm ci
npm start
```

<details>
<summary><strong>测试和打包</strong></summary>

| 命令 | 用途 |
| --- | --- |
| `npm test` | 运行单元测试 |
| `npm run test:desktop` | 在临时工作区测试导入、编辑、保存和多窗口操作 |
| `npm run test:learning` | 用模拟导师验证作答、评估草稿、支线与复习 |
| `npx electron tests/local-tutor-ui.cjs` | 先运行 `npm run build`。默认模拟导师回复、手动转交和草稿恢复。设置 `STG_LIVE_ZCODE=1` 后会用示例课件向 ZCode 发送真实请求，**会消耗额度**。 |
| `npm run test:codex` | 模拟 Codex 接口，验证登录、模型、推理强度、停止回复、浮窗和会话接续 |
| `npm run test:codex:live` | 用临时课件发送两次真实请求，验证答疑和评估写回。**会消耗额度** |
| `npm run dist` | 在 `release/` 生成 Windows 便携版 |

界面在 [src](src)，窗口和文件访问在 [electron](electron)，课程解析、备份和导师接入在 [lib](lib)。另见 [编辑器设计](docs/editor-research.md) 和 [渲染说明](docs/editor-rendering-handoff.md)。

</details>

欢迎[报告问题](https://github.com/wildcat430524/STG-Desk/issues)。请注明 Desk 版本与复现步骤，分享截图前遮掉账号、路径和课程隐私。

[MIT 许可证](LICENSE) · [第三方组件声明](THIRD-PARTY-NOTICES.md)
