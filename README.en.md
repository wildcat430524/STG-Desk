<div align="center">

# STG Desk

**Read the lesson alongside your work. Ask about a line, then revisit your answer with the tutor’s feedback.**

[**Download v0.4.5 for Windows x64**](https://github.com/wildcat430524/STG-Desk/releases/download/v0.4.5/STG-Desk-0.4.5-Windows.exe) · [Choose a tutor](#choose-a-tutor) · [Release notes](docs/releases/v0.4.5.md) · [Checksums](https://github.com/wildcat430524/STG-Desk/releases/download/v0.4.5/SHA256SUMS.txt) · [简体中文](README.md)

[![Release](https://img.shields.io/github/v/release/wildcat430524/STG-Desk?style=flat-square&color=B75132)](https://github.com/wildcat430524/STG-Desk/releases/latest)
[![Build](https://img.shields.io/github/actions/workflow/status/wildcat430524/STG-Desk/ci.yml?branch=main&style=flat-square&label=CI)](https://github.com/wildcat430524/STG-Desk/actions/workflows/ci.yml)
[![MIT license](https://img.shields.io/badge/license-MIT-357057?style=flat-square)](LICENSE)

</div>

STG Desk puts the lesson, your answers and a tutor chat in one window. Open a local [StepsToGreat](https://github.com/wildcat430524/StepsToGreat) course or use it to read, search and edit Markdown notes. **Reading, writing and saving work offline.**

- **v0.4.5** Try a question from memory in **Review book**, then compare your answer with the original and the tutor’s feedback tables. Rate your attempt and check **Review today** for what’s due.
- **[Choose a tutor](#choose-a-tutor)** lets you switch between Codex, Antigravity, ZCode, Doubao Work, Claude Code and DSH. Doubao Work uses copy and paste.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/codex-en-night.png">
  <img src="docs/screenshots/codex-en-day.png" width="100%" alt="A Python lesson on the left, a prediction in the answer pane and a question about assignment in the Codex sidebar.">
</picture>

<sub>Working through <code>x = x + 1</code> in STG Desk v0.4.0. The screenshot uses a sample lesson and a simulated conversation. <a href="docs/screenshots/codex-en-day.png">Day</a> · <a href="docs/screenshots/codex-en-night.png">Night</a></sub>

## Try a lesson

1. Double-click `STG-Desk-0.4.5-Windows.exe`. The portable app needs no installation or sign-in to try a lesson.
2. Select **Try a sample lesson** for the built-in Python exercise. If you have a course, select **Choose learning folder** and open the folder that contains `我的学习`. Switching the interface language keeps the original lesson text.
3. Answer the first question on the right and move to the next one. Press `Ctrl+S` or select **Save this round**, then open **Student answers** to see what was written to Markdown.
4. If you get stuck, select **Get a hint**. For comments on your work, select **Ask for feedback**. Both actions prepare a draft you can review before sending.

> **Moving to another computer or app?** Check for “Round saved” first. Drafts stay on this computer. Saved answers travel with the course folder. Mastery changes when an assessment is recorded in the learning profile.

## Choose a tutor

Select **Tutor** at the top right of Home or the arrow beside the tutor’s name in a lesson. Desk remembers your choice. Your lesson and answer pane stay open, and each tutor keeps separate chats and drafts. **Switching tutors sends no messages.**

![STG Desk Home with the six choices visible in the Tutor menu at the top right](docs/screenshots/tutors-en.png)

| Tutor | Before you start | Where you chat |
| --- | --- | --- |
| Codex | Sign in to Codex on this computer. Pick a model and reasoning effort in Desk. | The Desk sidebar or floating window |
| Antigravity | Install [Antigravity CLI](https://antigravity.google/docs/cli/headless/) (`agy`) and sign in. | Directly in Desk or by manual transfer to the desktop app |
| ZCode | Sign in to a [ZCode Windows app](https://zcode.z.ai/en/docs/install) that includes the CLI. | Directly in Desk or by manual transfer to the desktop app |
| 豆包工作 (Doubao Work) | Sign in to the Doubao desktop app. | Send in Work mode, then paste the reply into Desk |
| Claude Code | Check that [Claude Code](https://code.claude.com/docs/en/headless) can answer from your terminal. | Directly in Desk with your configured provider and default model |
| DSH | Open the DSH desktop app. | Connect in Desk to sync the desktop session |

**Using Doubao Work?** Write your question in Desk and select **Copy & open**. Switch to **Work** in Doubao, paste the request, review it and send. Copy the answer, return to the original chat in Desk and select **Paste reply**. You can use the same steps for Antigravity and ZCode when only the desktop app is available.

<details>
<summary><strong>App detection, reconnecting and custom installation paths</strong></summary>

- For Antigravity and ZCode, use **More** to switch to the desktop app. Select **More → Reconnect** to check for the CLI again. If a request fails because of sign-in or quota, Desk keeps your draft while you check the account in the tutor app.
- For custom installations, set the appropriate environment variable to an absolute path. Quit and reopen Desk.

| App | Variable | Target |
| --- | --- | --- |
| Codex | `STG_CODEX_BIN` | `codex.exe` |
| Antigravity | `STG_AGY_BIN` | `agy.exe` |
| ZCode | `STG_ZCODE_BIN` | `resources\glm\zcode.cjs` in the app directory |
| Claude Code | `STG_CLAUDE_BIN` | `claude.exe` or `cli.js` |
| Doubao | `STG_DOUBAO_DESKTOP` | `Doubao.exe` |

- To select a tutor at startup, set `STG_TUTOR_PROVIDER` to `codex`, `antigravity`, `zcode`, `doubao`, `claude` or `dsh`. Unset the variable to use the last choice you made in Desk.

</details>

## Ask questions and get feedback

| Goal | What to do |
| --- | --- |
| Understand a passage | Select the text and choose **Ask tutor**. Start a branch if you want to explore a related question. |
| Try it yourself | Select **Get a hint** under the question or use **Blind retell** to test your understanding. |
| Get feedback | Select **Save & request feedback**, or **Ask for feedback** if already saved. Check the draft and file access before sending. Look in **Answer history** for feedback saved to the file. |
| Start a new subject | Open an empty folder and enter your goal. Choose **Clarify my goal** to talk it through or **Start learning** to prepare the first lesson. |

**Name a skill you want to practice.** Try “I can read music, but I rush after a rest. Help me practice four bars.” Choose **What can I share?** above your answer for examples of practice notes. This field saves text. A filename does not attach a recording. The tutor can check your written count and leave timing unverified until audio is available.

**Check file access before sending.** **Get a hint** defaults to chat. **Ask for feedback** and **Start learning** enable editing by default. Choose **Read only** or **Chat only** if you only want suggestions.

- **Codex** offers **Read only** and **Edit learning folder**. The latter allows changes anywhere in the learning folder for that turn.
- For **Antigravity, ZCode, Claude Code and Doubao Work**, **Chat only** asks the tutor to leave files unchanged. Direct CLI requests run in a temporary directory in this mode. **Request course edits** shares the folder path. Each app controls its own file permissions.
- Before requesting edits from these tutors, Desk backs up the current guide, answer sheet, profile and course plan when available. Back up other files separately. **Check the file to confirm the tutor saved its feedback.**

<table>
  <tr>
    <td width="50%"><a href="docs/screenshots/codex-en-feedback.png"><img src="docs/screenshots/codex-en-feedback.png" alt="A draft feedback request with the file access selector above it"></a></td>
    <td width="50%"><a href="docs/screenshots/codex-en-home.png"><img src="docs/screenshots/codex-en-home.png" alt="Home lets you resume the Python lesson or open another folder"></a></td>
  </tr>
  <tr>
    <td>Edit the request, change file access or leave the draft for later.</td>
    <td>Press <code>Alt+Home</code>, then choose Continue learning to return to the same question.</td>
  </tr>
</table>

### Chats and privacy

- **Sidebar and floating window** share the same draft. Close the floating window with **×** and reopen the tutor to return to the sidebar. To keep the floating window, **minimize** it.
- **Before sending or copying**, check that you can share the saved guide, answers, profile and course rules. Read-only requests also include lesson content. Manual transfer puts the request on the system clipboard. Check the clipboard before choosing **Paste reply**.
- For **Antigravity, ZCode, Claude Code and Doubao Work**, Desk saves questions and replies locally and includes recent messages with follow-up questions. The apps may keep their own records. Direct requests count toward your account usage.

<details>
<summary><strong>Codex sign-in, chat handoff and earlier versions</strong></summary>

Open a lesson and select **Open Codex** in the top right. If prompted, select **Sign in to Codex** and finish in your browser. The model and reasoning effort menus reflect your account’s options.

- **Manage chats.** Use **More** to switch chats in this folder or start a new one. You can stop a reply in progress. After sending a message, use **More → Continue in Codex** to open it in a desktop app that handles [Codex chat links](https://learn.chatgpt.com/docs/reference/commands#deep-links). Select **Reconnect** when you return to Desk.
- Desk communicates with the local [Codex App Server](https://developers.openai.com/codex/app-server/). Only open course folders you trust.
- Codex manages your sign-in and chat history. Desk stores conversation IDs, drafts and preferences locally. It does not store Codex credentials. Requests count toward your account usage. Use your own account and respect usage limits.
- [OpenAI’s authentication guidance](https://learn.chatgpt.com/docs/app-server#auth-endpoints) allows local or open-source apps to continue using this method and prohibits its use for commercial or hosted services. STG Desk is an independent open-source project.
- If Desk cannot find Codex, install the [Codex CLI](https://developers.openai.com/codex/cli/) and reopen Desk. For a custom installation, set `STG_CODEX_BIN` to the absolute path of `codex.exe`.
- If a chat is in use elsewhere, you can read it, reconnect after the other window releases it or start a new chat in this folder.
- Keep your course folders and Markdown files when you upgrade. Choose DSH in the tutor menu to use it again. A configured `STG_TUTOR_PROVIDER` overrides the saved menu choice.
- If you use v0.3.29, which opens DSH by default, see the [v0.3.29 guide](https://github.com/wildcat430524/STG-Desk/blob/v0.3.29/README.en.md) or [download the app and sample workspace](https://github.com/wildcat430524/STG-Desk/releases/tag/v0.3.29).

</details>

## Find, review and restore

| Action | How |
| --- | --- |
| Go Home and resume | Select **Home** at the top left or press `Alt+Home`. Use the title bar in focus mode or a separate document window, or choose **More → Home** in the floating tutor. Select **Continue learning** to return to your question and draft. |
| Find a course or note | Press `Ctrl+K`, use ↑ ↓ and press Enter. Use **Contents** to jump to a heading. |
| Adjust the layout | Preview font size, line spacing and text width in **Reading settings**. Press `Esc` to discard the changes. |
| Switch questions | Press `Alt+←` or `Alt+→` in the answer pane. Choose **Focus answers** for a single question, then press `Esc` to return. |
| Revisit an attempt | Compare your original work and feedback in **Answer history**. Review earlier rounds and return to the current one to keep writing. |
| Practice from memory | Open **Review book** and choose a due question or a weak spot. Self-ratings adjust your next review date and leave your original answers and formal assessments intact. |
| Review a diagram | Zoom in and step through the explanation. Save the diagram to **Mental models** and try explaining it from memory. |
| Restore an answer | Preview a version under **Full document → History**. Desk keeps 20 versions per document in `.stg-desk/backups/` by default, adjustable from 5 to 100. |

<details>
<summary><strong>Why is there no answer pane for my note?</strong></summary>

You can read and edit regular Markdown and TXT files. The answer pane needs a teaching guide paired with an answer sheet. English and Chinese lessons use the same Chinese file names.

```text
StepsToGreat/
└─ 我的学习/
   ├─ 00-学习档案.md
   └─ 学科/Python/01-认识变量/
      ├─ 01_教学引导.md
      └─ 01_学生回答.md
```

See the [built-in sample](demo/StepsToGreat). To try longer code samples, tables and LaTeX, download [EditorShowcase](https://github.com/wildcat430524/STG-Desk/releases/download/v0.4.5/STG-Desk-0.4.5-EditorShowcase.zip), extract it and open the folder.

You can create courses with [StepsToGreat](https://github.com/wildcat430524/StepsToGreat), use [Steps2Great-skill](https://github.com/wildcat430524/Steps2Great-skill) in a compatible client or continue in DeepSeek Harness with [dsh-stg](https://github.com/wildcat430524/dsh-stg). Save before switching apps.

</details>

## Update in Desk

**Coming from v0.4.0 or earlier?** Download and open the v0.4.5 portable app once. Future updates are available in Desk.

Use the download icon on the right of the title bar to see versions and release notes. Desk periodically checks GitHub for stable releases and labels the icon **Update** when one is available. Checks and downloads send no lessons, answers or chat history to GitHub.

Choose **Download update** to keep studying during the download. You can install later once SHA-256 verification finishes. Save your work, close detached documents and wait for tutor replies to finish, then choose **Install and restart**. The Windows x64 build keeps the same launch path and backs up the previous executable beside it with a `.stg-previous` suffix. An unpacked copy switches to the portable app. Source builds can open the download folder for a manual update.

## Verify the download

The Windows executable is unsigned. Get it and `SHA256SUMS.txt` from the [GitHub release](https://github.com/wildcat430524/STG-Desk/releases/tag/v0.4.5). In the download folder, compare the output below with the checksum for the same file.

```powershell
Get-FileHash -Algorithm SHA256 -LiteralPath .\STG-Desk-0.4.5-Windows.exe
```

## Run from source

Use Node.js 24 to match Windows CI.

```powershell
git clone https://github.com/wildcat430524/STG-Desk.git
Set-Location STG-Desk
npm ci
npm start
```

<details>
<summary><strong>Test and package Desk</strong></summary>

| Command | Purpose |
| --- | --- |
| `npm test` | Run the unit tests |
| `npm run test:desktop` | Test importing, editing, saving and multiple windows in a temporary workspace |
| `npm run test:learning` | Test answers, feedback drafts, branches and review with a simulated tutor |
| `npx electron tests/local-tutor-ui.cjs` | After `npm run build`, simulate tutor replies, manual transfer and draft recovery. Set `STG_LIVE_ZCODE=1` to send a real sample question to ZCode. **Uses account quota when enabled.** |
| `npm run test:codex` | Simulate sign-in, model and effort selection, interruption, floating windows and desktop handoff |
| `npm run test:codex:live` | Send two real requests using a temporary lesson to test questions and saved feedback. **Uses account quota** |
| `npm run dist` | Build the Windows portable executable in `release/` |

See [src](src) for the UI, [electron](electron) for windows and file access, and [lib](lib) for lesson parsing, backups and tutor integrations. The [editor research](docs/editor-research.md) and [rendering notes](docs/editor-rendering-handoff.md) cover the editor.

</details>

[Report an issue](https://github.com/wildcat430524/STG-Desk/issues) with the Desk version and steps to reproduce it. Hide account details, private paths and course data before sharing screenshots.

[MIT license](LICENSE) · [Third-party notices](THIRD-PARTY-NOTICES.md)
