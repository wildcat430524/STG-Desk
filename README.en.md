<div align="center">

![STG Desk — Warm Paper Studio, Built for Deep Study](docs/assets/hero-en.png)

<h1>STG Desk</h1>

<p><strong>A step further, every step. A local-first Windows desktop workbench for <a href="https://github.com/wildcat430524/StepsToGreat">StepsToGreat</a> study folders.</strong></p>

<p>
  <a href="https://github.com/wildcat430524/STG-Desk/releases/latest"><img src="https://img.shields.io/github/v/release/wildcat430524/STG-Desk?style=flat-square&label=release&color=C6613F" alt="Latest release"></a>
  <a href="https://github.com/wildcat430524/STG-Desk/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/wildcat430524/STG-Desk/ci.yml?branch=main&style=flat-square&label=CI%20build" alt="CI build"></a>
  <a href="https://github.com/wildcat430524/STG-Desk/releases"><img src="https://img.shields.io/github/downloads/wildcat430524/STG-Desk/total?style=flat-square&color=357057" alt="Downloads"></a>
  <img src="https://img.shields.io/badge/platform-Windows-3B4452?style=flat-square" alt="Platform: Windows">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-625F57?style=flat-square" alt="License: MIT"></a>
</p>

<p>
  <strong><a href="https://github.com/wildcat430524/STG-Desk/releases/latest">Download for Windows (v0.3.27)</a></strong> ·
  <a href="#v0327-learning-and-review">New learning features</a> ·
  <a href="#feature-gallery">Screenshots</a> ·
  <a href="#30-second-quick-start">Quick Start</a> ·
  <a href="#dsh-integration">DSH Chat</a> ·
  <a href="#local-first-architecture">Architecture</a>
</p>

<p><a href="README.md">简体中文</a> | <strong>English</strong></p>

</div>

---

STG Desk gives your Markdown-driven self-study workflow a calm, tactile desktop studio: open any local **StepsToGreat** folder to jump straight to your active lesson, read publication-grade Markdown beside a focused question-by-question answer bay, track evaluations and overall mastery, and connect on-demand to **DeepSeek Harness (DSH)** for native AI tutoring.

> Reading, editing, math, answers and version recovery work offline with your original Markdown files. [Published releases](https://github.com/wildcat430524/STG-Desk/releases)

## v0.3.27 Learning and review

- Find lessons, documents and recent folders in the course picker. Return to your reading position and current draft after reviewing an earlier round.
- Ask about a selection, open a branch or request a hint. Saving a revision preserves earlier attempts and feedback. Review the assessment request in the tutor input before sending it.
- Step through diagrams, zoom, bookmark and practice recall. The tutor menu adds session search, pins, study filters and reversible local hiding.
- Warm Paper pairs terracotta orange buttons (`#D97757`) with semibold white labels and a deeper orange on hover. The page changes from ivory to a warm gray at night. Classic remains available.

[![Warm Paper lesson and answer panel](docs/screenshots/study-warm-day.png)](docs/screenshots/study-warm-day.png)

[View the same lesson in night mode](docs/screenshots/study-warm-night.png)

---

## Studio layout and motion

<p align="center">
  <img src="docs/assets/themes-showcase-en.png" alt="STG Desk Warm Paper and Classic Dual-Theme Showcase (Day and Night)">
</p>

<table>
  <tr>
    <td width="33%" valign="top">
      <strong>Ink &amp; Paper Single-Edge Studio</strong><br><br>
      Chrome sits on the canvas and content rests on a clean paper sheet with one edge per surface—removing nested double borders. Only <strong>Open DSH</strong> stays outlined in the quiet header, document tabs use 2px underlines, and switches use capsule pill tracks.
    </td>
    <td width="33%" valign="top">
      <strong>Warm Paper &amp; Classic × Night Compensation</strong><br><br>
      Preserves <strong>Warm Paper</strong> and <strong>Classic</strong> palettes across all four synced modes, adding night optical weight compensation (<code>380</code> body / <code>560</code> headings), warm apricot selection, and fixes for the dark editor divider and welcome headline.
    </td>
    <td width="33%" valign="top">
      <strong>Editorial Reader &amp; Unified Motion</strong><br><br>
      Clean headings without bottom rules, left-bar callout quotes, unified code-block frames, and ringed tables without vertical dividers—paired with unified <code>120 / 180 / 240ms</code> fade-rise transitions (no hover lift) and full <code>prefers-reduced-motion</code> support.
    </td>
  </tr>
</table>

---

## Feature Gallery

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/visual-editor.png" alt="WYSIWYG Markdown reading and editing"><br>
      <sub><strong>Direct WYSIWYG Reading & Editing.</strong> Click headings, checklists, tables, or math to edit in place while preserving untouched Markdown blocks byte-for-byte. Includes font/line/width settings and <code>Esc</code> focus mode.</sub>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/editor-code.png" alt="Unified code block header and 17-language highlighting"><br>
      <sub><strong>Unified Code Frames & 17 Languages.</strong> Java, Python, TypeScript, SQL, Rust, and more render with Warm Paper and Classic (Atom One Light/Dark) palettes—language picker and one-click copy never pollute your Markdown.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/editor-math.png" alt="KaTeX math rendering and matrices"><br>
      <sub><strong>Live KaTeX Math Cards & Validation.</strong> Renders inline <code>$...$</code> and display <code>$$...$$</code> equations, matrices, and aligned derivations with live insertion preview and double-click source editing.</sub>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/editor-structure.png" alt="Structured tables, checklists, and callouts"><br>
      <sub><strong>Clean Long-Form Structure.</strong> Full-width rounded tables, subtle row highlights, custom task checkboxes, strikethrough, and quiet tinted callouts—explore everything inside <code>demo/EditorShowcase</code>.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/answer-workspace.png" alt="Dual-ring answer composer with live code syntax highlighting"><br>
      <sub><strong>Focused Dual-Ring Answer Bay.</strong> Fuses the answer editor with language auto-detection, code-block insertion, and tabular character counts—sharing exact monospace font size and syntax parity with the lesson reader.</sub>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/theme-warm-dark.png" alt="Warm Charcoal night mode with docked DSH tutor"><br>
      <sub><strong>Warm Charcoal Night Mode × Docked DSH.</strong> Low-glare warm dark surfaces with delicate inner bevels let you read, write code answers, and consult DSH side-by-side without harsh visual clutter.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/teaching-window.png" alt="Detached teaching window"><br>
      <sub><strong>Detached Multi-Window Study.</strong> Click "Open window ↗" in the document bar to pop out the guide or answers across monitors while sharing one atomic write queue and synced theme state.</sub>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/language-switch.png" alt="Instant bilingual UI switch"><br>
      <sub><strong>Instant 中文 / English Switch.</strong> Updates labels, dialogs, detached docs, and floating DSH live without reloading or touching typed drafts and study content.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/overall-progress.png" alt="Overall progress and mastery table"><br>
      <sub><strong>Verifiable Learning Progress.</strong> Reads chapter handoffs, roadmaps, and mastery tables straight from your study profile and refreshes automatically when updated.</sub>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/history.png" alt="Automatic backup and version restore"><br>
      <sub><strong>Automatic Backup & Restore.</strong> Every save snapshots the prior file into <code>.stg-desk/backups/</code> (default 20 versions, 5–100 configurable) with full text preview before restoring.</sub>
    </td>
  </tr>
</table>

> All screenshots use bundled demo workspaces (`StepsToGreat`, `EditorShowcase`) and synthetic test drafts—no personal learner records or live API responses are included.

---

## 30-Second Quick Start

1. Download `STG-Desk-0.3.27-Windows.exe` from the [latest release](https://github.com/wildcat430524/STG-Desk/releases/latest) and run it directly (portable executable—no Node.js or Electron install needed).
2. Click **Choose learning folder** or drag your `StepsToGreat` directory straight into the window.
3. Click **Continue learning** to open the active lesson. Use the round menu or `R1 / R2 / R3` buttons at the top left to change rounds.
4. Write answers in the right panel and press `Ctrl+S` or click **Save this round**. Choose **Warm / Classic** and **Day / Night** in the bottom bar.

<p align="center">
  <img src="docs/screenshots/welcome.png" alt="Welcome screen: import a study folder or try bundled demo lessons" width="84%">
</p>

- **No study folder yet?** Click **Try the demo workspace →** right on the welcome screen for [StepsToGreat](demo/StepsToGreat), or download the [EditorShowcase ZIP](https://github.com/wildcat430524/STG-Desk/releases/download/v0.3.27/STG-Desk-0.3.27-EditorShowcase.zip) (Java 17+, Python, TypeScript, SQL, and LaTeX matrices).

<details>
<summary><strong>Study directory layout & document pairing</strong></summary>

```text
StepsToGreat/
├─ README.md
└─ 我的学习/
   ├─ 00-学习档案.md
   └─ 学科/
      └─ Python/
         └─ 01-认识变量/
            ├─ 01_教学引导.md
            ├─ 第1轮_教学引导.md   # Multi-round files surface as R1 / R2 quick pills
            └─ 01_学生回答.md
```

Teaching and student documents in the same lesson folder pair by filename prefix, and the learning profile's handoff status selects the active lesson.

</details>

---

## DSH Integration

When you want AI evaluation or discussion, launch **DeepSeek Harness Desktop** (foreground or tray-minimized) and click **Open DSH ↗** in the top-right corner:

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/dsh-floating.png" alt="Always-on-top floating DSH window"><br>
      <sub><strong>Docked Panel or Always-on-Top Floating Window.</strong> Pop DSH into a compact rounded floating window while preserving the active session, model, synced theme, and input draft.</sub>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/model-picker.png" alt="Provider-grouped model picker"><br>
      <sub><strong>Provider Search & Token-Saving Context Dedup.</strong> Search models with keyboard navigation and price badges; unchanged session documents collapse to compact single-line SHA-256 index entries across follow-up turns.</sub>
    </td>
  </tr>
</table>

> Your local DSH manages all accounts, quotas, and model catalogs—STG Desk never copies keys or credentials, and does not require installing `dsh-stg`.

<details>
<summary><strong>Multi-version DSH auto-discovery & environment overrides (0.1.x / 0.2.0 / 0.2.1 / 0.2.2+)</strong></summary>

Automatically discovers **DSH 0.1.x, 0.2.0 (default port `19387`), 0.2.1 / 0.2.2+ (ephemeral `--port 0` and tray-minimized hosts)**, and local `dsh web` servers. To override the local endpoint or config folder:

```powershell
$env:STG_DSH_DESKTOP_URL = 'http://127.0.0.1:19387'
$env:DSH_HOME = 'C:\YourDSHConfig'
& 'C:\YourAppFolder\STG-Desk-0.3.27-Windows.exe'
```

Only localhost HTTP addresses are accepted, and authorization stays inside the Electron main process.

</details>

---

## Local-First Architecture

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/architecture-en-dark.png">
    <source media="(prefers-color-scheme: light)" srcset="docs/assets/architecture-en-light.png">
    <img src="docs/assets/architecture-en-light.png" alt="STG Desk Local-First Architecture and Save Safety">
  </picture>
</p>

| Data | Location & Protection |
| :--- | :--- |
| Teaching, answers & profile | Saved directly to original folder Markdown after version check and atomic temp-file swap |
| History snapshots | `.stg-desk/backups/` inside the study folder (default 20 versions, 5–100 configurable) |
| Unsaved drafts | Auto-saved ~250 ms after typing pauses into system app settings; never overwrites disk files silently |
| Theme & UI language | Atomically persisted in `settings.json`, applied before first paint, and broadcast live across windows |
| DSH sessions & models | Managed locally by DeepSeek Harness |

---

## StepsToGreat Ecosystem

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/ecosystem-en-dark.png">
    <source media="(prefers-color-scheme: light)" srcset="docs/assets/ecosystem-en-light.png">
    <img src="docs/assets/ecosystem-en-light.png" alt="StepsToGreat Ecosystem Overview">
  </picture>
</p>

| Repository | Role | Best For |
| :--- | :--- | :--- |
| [StepsToGreat](https://github.com/wildcat430524/StepsToGreat/blob/main/README.en.md) | Open protocol & portable folder | Opening a local study folder in Codex, Claude, Cursor, etc. |
| [Steps2Great-skill](https://github.com/wildcat430524/Steps2Great-skill/blob/main/README.en.md) | Agent Skill (`npx skills add`) | One-command setup in Agent Skills clients or standalone export |
| **STG Desk** (this repo) | Windows desktop workbench | Warm Paper WYSIWYG reading, KaTeX math, focused answering & backups |
| [dsh-stg](https://github.com/wildcat430524/dsh-stg/blob/main/README.en.md) | DeepSeek Harness plugin | Native 3-pane workspace with highlight-to-ask tutor inside DSH |

---

## FAQ

<details>
<summary><strong>Can I use STG Desk without DSH?</strong></summary>

Yes—Warm Paper & Classic dual themes, WYSIWYG reading/editing, KaTeX math, code highlighting, question-by-question answering, and backup recovery all work completely offline. Only sending AI messages requires a running local DSH Desktop host.

</details>

<details>
<summary><strong>Which file formats are supported?</strong></summary>

UTF-8 Markdown / TXT up to 8 MB per file (including BOM and CRLF), plus workspace-local images (remote images disabled by default; raw HTML rendering disabled). PDF and DOCX are out of scope; Mermaid stays as code blocks.

</details>

<details>
<summary><strong>Why does Windows show an unsigned-app prompt?</strong></summary>

Portable builds are currently unsigned. Always download from this repository's [Releases](https://github.com/wildcat430524/STG-Desk/releases) and verify with the included `SHA256SUMS.txt`.

</details>

---

## Development, Build & Contributing

Requires **Node.js 22.12+** (CI uses Node.js 24).

```powershell
git clone https://github.com/wildcat430524/STG-Desk.git
cd STG-Desk
npm ci
npm start
```

<details>
<summary><strong>Expand test commands, build scripts, and source layout</strong></summary>

| Command | Purpose |
| :--- | :--- |
| `npm run dev` | Start Vite UI preview (browser lacks desktop file system access) |
| `npm run build` | Build frontend into `dist/` |
| `npm test` | Run parsing, navigation, save, draft, DSH protocol, and editor unit tests |
| `npm run test:desktop` | Build and run Electron desktop smoke suite (unset `ELECTRON_RUN_AS_NODE` first) |
| `npx electron tests/ui-system-ui.cjs` | Verify pane dragging, narrow switching, dark mode & DSH streaming |
| `npx electron tests/english-ui.cjs` | Verify bilingual UI switch, detached window sync & zero overflow |
| `npx electron tests/answer-code-ui.cjs` | Verify document and answer-box syntax/font parity |
| `npm run dist` | Package portable `release/STG-Desk-<version>-Windows.exe` |

```text
electron/          Desktop windows, IPC, theme sync, DSH control, detached docs
src/               Artifacts Studio layout, dual-theme CSS, Markdown reader, Tiptap editor
lib/               Navigation, parser, atomic saving, drafts, DSH context dedup service
tests/             Unit tests & Electron UI acceptance scripts
demo/              Demo workspaces (StepsToGreat, EditorShowcase)
docs/              Screenshots, visual assets, editor notes & release notes
.github/workflows/ Windows CI verification, build, and release workflows
```

Powered by **Tiptap / ProseMirror**, **markdown-it**, **KaTeX**, **DOMPurify**, and **highlight.js** (Atom One Light/Dark, BSD-3-Clause). See [editor research](docs/editor-research.md) and [rendering handoff](docs/editor-rendering-handoff.md).

</details>

Issues and pull requests are welcome! If STG Desk helps your learning, please consider leaving a ⭐ Star. [Report an issue](https://github.com/wildcat430524/STG-Desk/issues)

## License

New project code is licensed under [MIT](LICENSE). Third-party notices are listed in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md) and dependency LICENSE files.
