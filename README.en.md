<div align="center">

# STG Desk

**Read a lesson, write your answer and ask Codex about the line that tripped you up.**

[**Download for Windows x64**](https://github.com/wildcat430524/STG-Desk/releases/download/v0.4.0/STG-Desk-0.4.0-Windows.exe) · [Release notes](docs/releases/v0.4.0.md) · [Checksums](https://github.com/wildcat430524/STG-Desk/releases/download/v0.4.0/SHA256SUMS.txt) · [简体中文](README.md)

[![Release](https://img.shields.io/github/v/release/wildcat430524/STG-Desk?style=flat-square&color=B75132)](https://github.com/wildcat430524/STG-Desk/releases/latest)
[![Build](https://img.shields.io/github/actions/workflow/status/wildcat430524/STG-Desk/ci.yml?branch=main&style=flat-square&label=CI)](https://github.com/wildcat430524/STG-Desk/actions/workflows/ci.yml)
[![MIT license](https://img.shields.io/badge/license-MIT-357057?style=flat-square)](LICENSE)

</div>

STG Desk is a Windows app for studying from a local folder. Open a [StepsToGreat](https://github.com/wildcat430524/StepsToGreat) course to work through exercises alongside the lesson and revisit your answers and feedback. You can also search and edit ordinary Markdown notes. **Reading, writing and saving work offline. Version 0.4.0 uses Codex as the default tutor when you want help.**

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/codex-en-night.png">
  <img src="docs/screenshots/codex-en-day.png" width="100%" alt="A Python lesson on the left, a prediction in the answer pane and a question about assignment in the Codex sidebar.">
</picture>

<sub>Working through <code>x = x + 1</code> in STG Desk v0.4.0. The screenshot uses a sample lesson and a simulated conversation. <a href="docs/screenshots/codex-en-day.png">Day</a> · <a href="docs/screenshots/codex-en-night.png">Night</a></sub>

## Try a lesson

1. Double-click `STG-Desk-0.4.0-Windows.exe`. The portable app needs no installation or sign-in to try a lesson.
2. Select **Try a sample lesson** for the built-in Python exercise. If you have a course, select **Choose learning folder** and open the folder that contains `我的学习`. Switching the interface language keeps the original lesson text.
3. Answer the first question on the right and move to the next one. Press `Ctrl+S` or select **Save this round**, then open **Student answers** to see what was written to Markdown.
4. If you get stuck, select **Get a hint**. For comments on your work, select **Ask for feedback**. Both actions prepare a draft you can review before sending.

> **Moving to another computer or app?** Check for “Round saved” first. Drafts stay on this computer. Saved answers travel with the course folder. Mastery changes when an assessment is recorded in the learning profile.

## Choose a tutor in a source build

Use **Tutor** on Home or the arrow beside the tutor button in a lesson. The current source build keeps chats and drafts separate for each tutor and folder. The public download above is still v0.4.0.

| Tutor | How it works |
| --- | --- |
| Codex | See the model, reasoning and file controls below. |
| Antigravity | Uses [Antigravity CLI](https://antigravity.google/docs/cli/headless/). The desktop app is also available from **More**. |
| ZCode | Uses the CLI bundled with the Windows desktop app. To switch to a manual transfer, use **More**. |
| Claude Code | Uses your local [Claude Code](https://code.claude.com/docs/en/headless) account, provider and default model. |
| 豆包工作 (Doubao Work) | Choose **Copy & open**, select Work in Doubao, paste and send. Copy the answer and choose **Paste reply** in the original Desk chat. |
| DSH | The existing desktop integration remains available. |

The four new integrations include relevant saved documents and recent messages when you send or copy a request. Desk stores questions and replies locally. The tutor apps may keep their own records. Manual transfer puts the request on the system clipboard. **Paste reply** reads the current clipboard text, so check that you have copied the right reply.

**Chat only** asks the tutor to leave files unchanged and runs the CLI in a temporary directory. **Request course edits** shares the folder path and backs up related documents first. Each tutor app controls its own permissions. Check the saved file after an assessment. Failed requests preserve your draft. **More → Reconnect** checks for the CLI again after a manual transfer.

Use absolute paths for custom installations via `STG_AGY_BIN`, `STG_ZCODE_BIN` (the bundled `zcode.cjs`), `STG_CLAUDE_BIN` or `STG_DOUBAO_DESKTOP`. Valid `STG_TUTOR_PROVIDER` values are `codex`, `antigravity`, `zcode`, `claude`, `doubao` and `dsh`.

## Study with Codex

Open a lesson and select **Open Codex** in the top right. Desk looks for Codex on this computer and uses its sign-in. If prompted, select **Sign in to Codex** and finish in your browser. The model and reasoning effort menus reflect the options your account supports.

| Goal | What to do | Default file access |
| --- | --- | --- |
| Understand a passage | Select the text and ask about it, or start a branch and come back to the main chat later. | Read only |
| Try it yourself | Select **Get a hint** under a question, or use **Blind retell** to check your understanding. | Read only |
| Get feedback | Select **Save & request feedback**, or **Ask for feedback** if already saved. After sending, check **Answer history** for feedback written to the file. | Edit learning folder |
| Start a new subject | Open an empty folder and enter your goal. Choose **Clarify my goal** to talk it through or **Start learning** to prepare the first lesson. | Clarifying is read-only. Starting a lesson enables editing. |

**Check file access before sending.** “Edit learning folder” allows Codex to change files throughout the learning folder for that turn. Choose “Read only” to keep the explanation in chat. Before a writable request, Desk backs up the current guide, answer sheet, profile and course plan when available. Back up other files separately.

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

### Chats, sign-in and privacy

- **Switch between the sidebar and a floating window.** Close the floating window with **×** and reopen Codex or DSH from the main window. Your draft will be in the right sidebar. To keep the floating window, **minimize** it. Opening the tutor again restores it.
- **Manage chats.** Use **More** to switch chats in this folder or start a new one. You can stop a reply in progress. After sending a message, use **More → Continue in Codex** to open it in a desktop app that handles [Codex chat links](https://learn.chatgpt.com/docs/reference/commands#deep-links). Select **Reconnect** when you return to Desk.
- Desk communicates with the local [Codex App Server](https://developers.openai.com/codex/app-server/). **Read-only requests still share lesson content.** When you send a message, Codex receives your question and relevant saved documents, which may include the guide, answers, profile and course rules. Use a trusted folder and remove anything you do not want to share.
- Codex manages your sign-in and chat history. Desk stores conversation IDs, drafts and preferences locally. It does not store Codex credentials. Requests count toward your account usage. Use your own account and respect usage limits.
- [OpenAI’s authentication guidance](https://learn.chatgpt.com/docs/app-server#auth-endpoints) allows local or open-source apps to continue using this method and prohibits its use for commercial or hosted services. STG Desk is an independent open-source project.

<details>
<summary><strong>Troubleshooting and upgrading from v0.3.x</strong></summary>

- If Desk cannot find Codex, install the [Codex CLI](https://developers.openai.com/codex/cli/) and reopen Desk. For a custom installation, set `STG_CODEX_BIN` to the absolute path of `codex.exe`.
- If a chat is in use elsewhere, you can read it, reconnect after the other window releases it or start a new chat in this folder.
- Keep your existing course folders and Markdown files. Codex and DSH have separate conversations and drafts. In the v0.4.0 download, quit Desk and set `STG_TUTOR_PROVIDER=dsh` before reopening it. In builds with the menu, this variable overrides your saved choice.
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

See the [built-in sample](demo/StepsToGreat). To try longer code samples, tables and LaTeX, download [EditorShowcase](https://github.com/wildcat430524/STG-Desk/releases/download/v0.4.0/STG-Desk-0.4.0-EditorShowcase.zip), extract it and open the folder.

You can create courses with [StepsToGreat](https://github.com/wildcat430524/StepsToGreat), use [Steps2Great-skill](https://github.com/wildcat430524/Steps2Great-skill) in a compatible client or continue in DeepSeek Harness with [dsh-stg](https://github.com/wildcat430524/dsh-stg). Save before switching apps.

</details>

## Verify the download and build from source

The Windows executable is unsigned. Get it and `SHA256SUMS.txt` from the [GitHub release](https://github.com/wildcat430524/STG-Desk/releases/tag/v0.4.0). In the download folder, compare the output below with the checksum for the same file.

```powershell
Get-FileHash -Algorithm SHA256 -LiteralPath .\STG-Desk-0.4.0-Windows.exe
```

<details>
<summary><strong>Run, test and package STG Desk</strong></summary>

Use Node.js 24 to match Windows CI.

```powershell
git clone https://github.com/wildcat430524/STG-Desk.git
Set-Location STG-Desk
npm ci
npm start
```

| Command | Purpose |
| --- | --- |
| `npm test` | Run the unit tests |
| `npm run test:desktop` | Test importing, editing, saving and multiple windows in a temporary workspace |
| `npm run test:learning` | Test answers, feedback drafts, branches and review with a simulated tutor |
| `npm run test:codex` | Simulate sign-in, model and effort selection, interruption, floating windows and desktop handoff |
| `npm run test:codex:live` | Send two real requests using a temporary lesson to test questions and saved feedback. **Uses account quota** |
| `npm run dist` | Build the Windows portable executable in `release/` |

See [src](src) for the UI, [electron](electron) for windows and file access, and [lib](lib) for lesson parsing, backups and Codex communication. The [editor research](docs/editor-research.md) and [rendering notes](docs/editor-rendering-handoff.md) cover the editor.

</details>

[Report an issue](https://github.com/wildcat430524/STG-Desk/issues) with the Desk version and steps to reproduce it. Hide account details, private paths and course data before sharing screenshots.

[MIT license](LICENSE) · [Third-party notices](THIRD-PARTY-NOTICES.md)
