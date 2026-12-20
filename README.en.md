<div align="center">

# STG Desk

**Read a lesson on the left, work through questions on the right, and pick up where you left off.**

[Download for Windows x64](https://github.com/wildcat430524/STG-Desk/releases/download/v0.3.29/STG-Desk-0.3.29-Windows.exe) · [Release notes](docs/releases/v0.3.29.md) · [Sample workspace](https://github.com/wildcat430524/STG-Desk/releases/download/v0.3.29/STG-Desk-0.3.29-EditorShowcase.zip) · [简体中文](README.md)

[![Latest release](https://img.shields.io/github/v/release/wildcat430524/STG-Desk?style=flat-square&label=Windows&color=B75132)](https://github.com/wildcat430524/STG-Desk/releases/latest)
[![Windows build](https://img.shields.io/github/actions/workflow/status/wildcat430524/STG-Desk/ci.yml?branch=main&style=flat-square&label=CI)](https://github.com/wildcat430524/STG-Desk/actions/workflows/ci.yml)
[![MIT license](https://img.shields.io/badge/license-MIT-357057?style=flat-square)](LICENSE)

</div>

STG Desk is a Windows app for studying from local files. Open a [StepsToGreat](https://github.com/wildcat430524/StepsToGreat) folder to practice alongside your notes and review earlier answers and feedback. You can also open an ordinary Markdown folder, find a file and edit it. Reading, writing and saving work offline.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/desk-en-night.png">
  <img alt="A Python lesson on variables beside a saved two-question exercise and a highlighted code answer" src="docs/screenshots/desk-en-lesson.png" width="100%">
</picture>

## Try a lesson

1. Download [STG-Desk-0.3.29-Windows.exe](https://github.com/wildcat430524/STG-Desk/releases/download/v0.3.29/STG-Desk-0.3.29-Windows.exe) and double-click it. No installer, Node.js or account is required.
2. Select **English** in the top bar. Choose **Try a sample lesson** to explore the built-in Python lesson in Chinese. For your own lessons, drag in the folder containing `我的学习`. Changing the interface language leaves your files in their original language.
3. Answer the first question, then choose **Next question**. To check earlier work, open **Answer history** and return to **This round**.
4. Press `Ctrl+S` or choose **Save this round**. After you see “Round saved”, open **Student answers** to read the saved text.

> **“Draft kept locally” means the app remembers your input on this computer.** Save to Markdown before switching devices, opening the folder in another tool or asking a tutor to read your work. Mastery comes from assessments recorded in the learning profile.

## Move around without losing your place

| To | Use |
| --- | --- |
| Go home | Choose **Home** at the top left or press `Alt+Home`. Focus mode and separate document windows also have a Home button in the title bar. |
| Resume | Choose **Continue learning** on the home screen or press `Esc`. You return to the same question, reading position or progress view. |
| Find a lesson or note | Press `Ctrl+K` and type part of the title or path. Use ↑ and ↓ to choose a result, then Enter to open it. |
| Navigate a long lesson | Choose a heading in **Contents**. **Jump to answer** puts the cursor in the current answer field. |
| Switch questions | Press `Alt+←` or `Alt+→` in the answer pane. Checkmarks show which questions you have filled in. |
| Review a previous round | Use the round menu to revisit the lesson and feedback. Switch back to the current round to continue writing. |
| Work in a small window | Switch between the lesson and answers, or choose **Focus answers**. Press `Esc` to leave focus mode. |

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/desk-en-home.png" alt="Home with the current Python lesson ready to resume"></td>
    <td width="50%"><img src="docs/screenshots/desk-en-search.png" alt="A search for variables finds the guide and its answer document"></td>
  </tr>
  <tr>
    <td>Home remembers the page you left.</td>
    <td>Search lessons, notes and recent folders with Ctrl+K.</td>
  </tr>
</table>

## Reading, review and backups

- **Reading settings** previews font size, line spacing and text width. Cancel or press `Esc` to revert. Warm and Classic both offer day and night modes. [Preview settings](docs/screenshots/desk-en-reading.png) · [See night mode](docs/screenshots/desk-en-night.png)
- **Blind retell** lets you explain a concept from memory. Save useful diagrams to **Mental models** and filter them by the current lesson.
- **History** lets you preview a backup before confirming a restore. For answers, open **Full document → History**. Save pending changes first.

| What | Where |
| --- | --- |
| Lessons, answers and learning profile | Markdown files in your original folder. Desk checks the version on disk before saving. |
| Backups | `.stg-desk/backups/` in the learning folder. The default is 20 versions per document, adjustable from 5 to 100. |
| Unsaved drafts and preferences | Local app data. Copying the learning folder alone leaves these behind. |

<details>
<summary><strong>Why is there no answer pane?</strong></summary>

Ordinary Markdown files open in the editor. For side-by-side practice, open a teaching guide with a matching answer document. Keep the standard Chinese folder and file names even if you write your lesson headings and learning profile in English.

```text
StepsToGreat/
└─ 我的学习/
   ├─ 00-学习档案.md
   └─ 学科/Python/01-Names and variables/
      ├─ 01_教学引导.md
      └─ 01_学生回答.md
```

See the [built-in example](demo/StepsToGreat). To try long code samples, tables and LaTeX, extract the [EditorShowcase ZIP](https://github.com/wildcat430524/STG-Desk/releases/download/v0.3.29/STG-Desk-0.3.29-EditorShowcase.zip) and open the extracted folder.

</details>

## Optional AI tutor

Version 0.3.29 connects to **DeepSeek Harness (DSH)** on your computer. Start the DSH desktop app, then click **Open DSH** in Desk. **Save & request feedback** saves your answers and prepares a message. Review it before sending. Requests to the tutor can include relevant lesson content.

- Close the floating window with **×** and the next **Open DSH** click brings back the sidebar with your draft. **Minimize** keeps the floating window ready to restore.
- Choose **More → Home** in the floating window to minimize it and bring the main workspace home.
- To continue in [dsh-stg](https://github.com/wildcat430524/dsh-stg), save first, then open the same folder. The tools share saved learning files. Each keeps its own drafts and chat history.

<details>
<summary><strong>Connection settings and related projects</strong></summary>

Desk looks for a local DSH desktop service. Set `STG_DSH_DESKTOP_URL` to override the local endpoint and `DSH_HOME` to specify the configuration directory. DSH manages accounts and models.

Start a new course with [StepsToGreat](https://github.com/wildcat430524/StepsToGreat), or use [Steps2Great-skill](https://github.com/wildcat430524/Steps2Great-skill) in a client that supports Agent Skills.

</details>

## Verify the download and build from source

The Windows executable is unsigned. Download [SHA256SUMS.txt](https://github.com/wildcat430524/STG-Desk/releases/download/v0.3.29/SHA256SUMS.txt) from the [release page](https://github.com/wildcat430524/STG-Desk/releases/tag/v0.3.29). Run this command in your download folder and compare the result with the entry for the same file.

```powershell
Get-FileHash -Algorithm SHA256 -LiteralPath .\STG-Desk-0.3.29-Windows.exe
```

<details>
<summary><strong>Run and test the source</strong></summary>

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
| `npm run test:desktop` | Build the UI and test imports, editing, saving and multiple windows with temporary files |
| `npx electron tests/study-desk-ui.cjs` | After building, check Home, keyboard navigation, drafts, layout and history |
| `npm run dist` | Build the portable Windows executable in `release/` |

See [src](src) for the UI, [electron](electron) for desktop windows and file access, and [lib](lib) for lesson parsing and saves. See also the [editor research](docs/editor-research.md) and [rendering notes](docs/editor-rendering-handoff.md).

</details>

[Report an issue](https://github.com/wildcat430524/STG-Desk/issues) or send a pull request. Project code is available under the [MIT license](LICENSE). See [third-party notices](THIRD-PARTY-NOTICES.md) for dependency licenses.
