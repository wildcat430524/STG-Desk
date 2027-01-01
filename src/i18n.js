// Application UI localization.
//
// One explicit dictionary for every piece of application chrome. Chinese is the
// default and English is opt-in. Nothing here touches document content, Markdown,
// file names, provider/model names or saved learning records: callers only ask
// for a key, so a translation can never rewrite user text.
//
// The module is deliberately DOM-free at import time so the dictionary, key
// parity, interpolation and preference logic can be unit tested in plain Node.

import tutors from '../lib/tutors.json' with {type:'json'};
export const DEFAULT_LOCALE = 'zh-CN';
export const LOCALES = ['zh-CN', 'en'];
export const STORAGE_KEY = 'stg-app-language';

// Keys are grouped by surface. {name} placeholders are interpolated by t().
// Keep zh/en in the same order so a missing translation is obvious in review.
export let TUTOR_NAME = tutors[globalThis.window?.stg?.tutorProvider]?.name || 'Codex';
export let MESSAGES = messagesForTutor(TUTOR_NAME);

export function setTutorProvider(provider) {
  const name = tutors[provider]?.name || 'Codex';
  if (name === TUTOR_NAME) return;
  TUTOR_NAME = name;
  MESSAGES = messagesForTutor(name);
  i18n.setLocale(i18n.locale, { persist: false, source: 'tutor' });
}

function messagesForTutor(TUTOR_NAME) {
  const legacyTutor = TUTOR_NAME === 'DSH';
  const local = !legacyTutor && TUTOR_NAME !== 'Codex';
  return {
  'tutor.chat': { zh: '仅对话', en: 'Chat only' },
  'tutor.edit': { zh: '请求写入课程', en: 'Request course edits' },
  'tutor.chatHint': { zh: '附上本课已保存的文档，请导师只在对话中回答。', en: 'Include saved lesson documents and request an answer in chat.' },
  'tutor.editHint': { zh: '将提供学习目录。文件操作由导师应用的权限设置控制。', en: 'Shares the folder path. The tutor app controls file access.' },
  'tutor.cli': { zh: '使用本机默认模型，发送时附上已保存的课件。', en: 'Uses the local default model and includes saved lesson documents when you send.' },
  'tutor.copy': { zh: '复制并打开', en: 'Copy & open' },
  'tutor.import': { zh: '粘贴回复', en: 'Paste reply' },
  'tutor.manual': { zh: `复制问题与已保存的课件，粘贴到${TUTOR_NAME==='豆包工作'?'豆包「工作」模式':TUTOR_NAME}发送。复制回复后回来点「粘贴回复」。`, en: `Paste the copied question and lesson into ${TUTOR_NAME==='豆包工作'?'Doubao Work':TUTOR_NAME}. Copy the answer, then choose Paste reply here.` },
  'tutor.desktop': { zh: `转到 ${TUTOR_NAME} 桌面端`, en: `Use ${TUTOR_NAME} desktop` },
  'tutor.prepare': { zh: '准备对话', en: 'Prepare chat' },
  'header.tutor': { zh: '导师', en: 'Tutor' },
  'header.chooseTutor': { zh: '选择导师', en: 'Choose tutor' },
  'header.tutorBusy': { zh: '请等连接、回复或会话切换结束后再更换导师', en: 'Wait for the connection, reply or chat switch to finish' },
  'codex.install': { zh: '安装说明', en: 'Install guide' },
  'codex.login': { zh: '登录 Codex', en: 'Sign in to Codex' },
  'codex.connecting': { zh: '正在连接…', en: 'Connecting…' },
  'codex.effort': { zh: '推理强度', en: 'Reasoning effort' },
  'codex.access': { zh: '本次回复的文件权限', en: 'File permissions for this reply' },
  'codex.read': { zh: '只读', en: 'Read only' },
  'codex.write': { zh: '可写入学习目录', en: 'Edit learning folder' },
  'codex.readHint': { zh: '本次只答疑，不修改学习文件', en: 'Answer without editing learning files' },
  'codex.writeHint': { zh: '允许 Codex 在本次回复中修改当前学习目录内的文件', en: 'Allow Codex to edit files in the learning folder for this reply' },
  'codex.context': { zh: '发送时附上当前课程的相关已保存文档', en: 'Includes relevant saved lesson documents when you send' },
  'codex.handoff': { zh: '发送消息后可在 Codex 桌面端继续此对话', en: 'Send a message to continue this chat in the Codex desktop app' },
  'app.title': { zh: 'STG Desk · 学习工作台', en: 'STG Desk · Learning Workspace' },
  'app.nativeSubtitle': { zh: '学习工作台', en: 'Learning Workspace' },
  'app.dshWindowTitle': { zh: `${TUTOR_NAME} · 当前会话`, en: `${TUTOR_NAME} · Current session` },
  'brand.tagline': { zh: '每一步，都更进一步', en: 'A step further, every step' },

  'language.label': { zh: '界面语言', en: 'Interface language' },
  'language.zh': { zh: '中文', en: '中文' },
  'language.en': { zh: 'English', en: 'English' },
  'theme.night': { zh: '夜间', en: 'Night' },
  'theme.day': { zh: '日间', en: 'Day' },
  'theme.toggleAria': { zh: '切换全局夜间模式', en: 'Toggle dark mode' },
  'theme.paletteLabel': { zh: '界面配色主题', en: 'Color theme' },
  'theme.paletteWarm': { zh: '暖纸', en: 'Warm' },
  'theme.paletteClassic': { zh: '经典', en: 'Classic' },
  'theme.paletteWarmTitle': { zh: '切换到暖纸配色主题', en: 'Switch to Warm paper theme' },
  'theme.paletteClassicTitle': { zh: '切换到原本经典配色主题', en: 'Switch to Classic original theme' },

  'common.cancel': { zh: '取消', en: 'Cancel' },
  'common.close': { zh: '关闭', en: 'Close' },
  'common.edit': { zh: '编辑', en: 'Edit' },
  'common.preview': { zh: '预览', en: 'Preview' },
  'common.insert': { zh: '插入', en: 'Insert' },
  'common.apply': { zh: '应用', en: 'Apply' },

  'header.import': { zh: '导入学习文件夹', en: 'Import learning folder' },
  'header.workspaceEyebrow': { zh: '当前工作区', en: 'Current workspace' },
  'header.noWorkspace': { zh: '尚未导入文件夹', en: 'No folder imported yet' },
  'header.workspaceMeta': { zh: '支持 StepsToGreat 与普通 Markdown', en: 'Works with StepsToGreat and plain Markdown' },
  'header.openDsh': { zh: `打开 ${TUTOR_NAME}`, en: `Open ${TUTOR_NAME}` },
  'header.openDshTitle': { zh: `打开 ${TUTOR_NAME} 对话`, en: `Open the ${TUTOR_NAME} chat` },
  'header.continue': { zh: '继续学习', en: 'Continue learning' },
  'header.chooseCourse': { zh: '课程与文档', en: 'Lessons & documents' },
  'header.browse': { zh: '切换课程或文档 (Ctrl+K)', en: 'Switch lesson or document (Ctrl+K)' },
  'header.home': { zh: '首页', en: 'Home' },
  'header.goHome': { zh: '回到首页 (Alt+Home)', en: 'Go home (Alt+Home)' },
  'home.closed': { zh: '主窗口已关闭。重新打开 STG Desk 即可进入首页。', en: 'The main window is closed. Reopen STG Desk to go home.' },
  'home.browse': { zh: '切换课程', en: 'Switch lesson' },
  'doc.contents': { zh: '目录', en: 'Contents' },
  'doc.contentsTitle': { zh: '跳至文档章节', en: 'Jump to a heading' },
  'doc.top': { zh: '回到文首', en: 'Back to top' },
  'doc.backToPage': { zh: '返回文档', en: 'Back to document' },
  'doc.returnToAnswer': { zh: '继续作答', en: 'Resume answers' },
  'header.localFirst': { zh: '本地优先', en: 'Local first' },
  'header.refreshTitle': { zh: '刷新当前文档和学习进度', en: 'Refresh the current document and progress' },
  'header.pages': { zh: '学习页面', en: 'Learning pages' },
  'header.pagesAria': { zh: '教学、回答和进度页面', en: 'Teaching, answers, and progress pages' },
  'header.emptyDocs': { zh: '导入后显示教学、回答和进度', en: 'Teaching, answers, and progress appear after import' },
  'header.workspaceStg': { zh: 'StepsToGreat 工作区', en: 'StepsToGreat workspace' },
  'header.workspacePlain': { zh: '学习文档工作区', en: 'Learning document workspace' },
  'header.noLesson': { zh: '尚未发布当前课程', en: 'No current lesson published yet' },
  'header.recent': { zh: '最近打开：{path}', en: 'Recently opened: {path}' },

  'breadcrumb.workspace': { zh: '工作台', en: 'Workspace' },
  'breadcrumb.welcome': { zh: '欢迎', en: 'Welcome' },

  'welcome.headline': { zh: '打开文件夹，', en: 'One folder,' },
  'welcome.headlineAccent': { zh: '从这里开始学习。', en: 'one clear learning desk.' },
  'welcome.chooseFolder': { zh: '选择学习文件夹', en: 'Choose learning folder' },
  'welcome.webPreview': { zh: '网页界面预览；本地文件功能请使用桌面应用。', en: 'Browser preview; use the desktop app for local files.' },
  'welcome.files': { zh: '把 StepsToGreat 或 Markdown 文件夹拖到这里，也可以从电脑中选择。', en: 'Drop a StepsToGreat or Markdown folder here, or choose one from your computer.' },
  'welcome.tryDemo': { zh: '试读一节示例课', en: 'Try a sample lesson' },
  'welcome.local': { zh: '直接读写本地文件，保存前自动备份。', en: 'Files stay on your computer. Each save keeps a backup.' },

  'kind.guide': { zh: '教学', en: 'Teaching' },
  'kind.answer': { zh: '回答', en: 'Answers' },
  'kind.route': { zh: '路线', en: 'Route' },
  'kind.profile': { zh: '档案', en: 'Profile' },
  'kind.rules': { zh: '规则', en: 'Rules' },
  'kind.material': { zh: '资料', en: 'Material' },
  'kind.document': { zh: '文档', en: 'Document' },
  // Document tabs use the full paired-document names (also used by lib/documents.cjs).
  'tree.guide': { zh: '教学引导', en: 'Teaching guide' },
  'tree.answer': { zh: '学生回答', en: 'Student answers' },
  // Fixed document-role labels assigned by lib/documents.cjs. A guide's own link
  // text is document content and is deliberately not mapped through these.
  'role.teachingGuide': { zh: '教学引导', en: 'Teaching guide' },
  'role.studentAnswers': { zh: '学生回答', en: 'Student answers' },
  'role.profile': { zh: '学习档案', en: 'Learning profile' },
  'role.rules': { zh: '学习规则', en: 'Learning rules' },
  'role.route': { zh: '课程路线', en: 'Course route' },
  'role.teachingRules': { zh: '教学规则', en: 'Teaching rules' },
  'role.usage': { zh: '使用说明', en: 'Usage notes' },
  'doc.typeGuide': { zh: 'TEACHING GUIDE', en: 'TEACHING GUIDE' },
  'doc.typeAnswer': { zh: 'YOUR ANSWERS', en: 'YOUR ANSWERS' },
  'doc.typeMarkdown': { zh: 'MARKDOWN', en: 'MARKDOWN' },
  'doc.kindBadge': { zh: '{label} · {type}', en: '{label} · {type}' },
  'doc.roundTitle': { zh: '第 {n} 轮 · 教学引导', en: 'Round {n} · Teaching guide' },
  'doc.indexTitle': { zh: '教学总入口', en: 'Lesson index' },
  'doc.focus': { zh: '专注', en: 'Focus' },
  'doc.exitFocus': { zh: '退出专注', en: 'Exit focus' },
  'doc.saved': { zh: '已保存', en: 'Saved' },
  'doc.unsaved': { zh: '待保存到文档', en: 'Unsaved changes' },
  'doc.save': { zh: '保存', en: 'Save' },
  'doc.changeBanner': { zh: '文件夹中的文档有更新。', en: 'A document in this folder changed.' },
  'doc.reload': { zh: '重新加载当前文档', en: 'Reload this document' },
  'doc.popout': { zh: '开窗口', en: 'Open window' },
  'doc.popoutTitle': { zh: '移到独立窗口，主应用切换到另一份文档', en: 'Open in its own window; the main app switches to the other document' },
  'doc.formula': { zh: '公式', en: 'Formula' },
  'doc.formulaTitle': { zh: '插入数学公式', en: 'Insert a math formula' },
  'doc.answerPanelAria': { zh: '学生作答工作区', en: 'Student answer workspace' },
  'doc.answerHeading': { zh: '作答工作区', en: 'Answer workspace' },
  'doc.answerFocus': { zh: '专注作答', en: 'Focus answers' },
  'doc.answerBack': { zh: '返回对照', en: 'Back to lesson' },
  'doc.answerFocusTitle': { zh: '放大作答区域，按 Esc 返回', en: 'Enlarge the answer area; press Esc to return' },
  'doc.answerDescMissing': { zh: '选择教学引导或学生回答文档。', en: 'Choose a teaching guide or student answer document.' },
  'doc.answerCount': { zh: '{round} · {n} 道题', en: '{round} · {n} questions' },
  'doc.answerCountOne': { zh: '{round} · {n} 道题', en: '{round} · {n} question' },
  'doc.currentRound': { zh: '本轮作答', en: 'This round' },
  'doc.answerRecordsTab': { zh: '作答记录', en: 'Answer history' },
  'doc.fullDocument': { zh: '完整文档', en: 'Full document' },
  'doc.answerTabsAria': { zh: '作答工作区内容', en: 'Answer workspace sections' },
  'doc.roundQuestions': { zh: '切换本轮题目', en: 'Switch questions in this round' },
  'doc.answerRecordsAria': { zh: '历史作答与导师反馈', en: 'Previous answers and tutor feedback' },
  'doc.editorAria': { zh: '学习文档，所见即所得编辑', en: 'Learning document, WYSIWYG editor' },
  'doc.readingAria': { zh: '切换教学与作答', en: 'Switch teaching and answers' },
  'doc.readingPane': { zh: '教学', en: 'Lesson' },
  'doc.answerPane': { zh: '本轮作答', en: 'Answers' },
  'doc.answerPanelResize': { zh: '调整教学与作答宽度', en: 'Resize teaching and answers' },
  'doc.dshPanelResize': { zh: `调整工作台与 ${TUTOR_NAME} 宽度`, en: `Resize workspace and ${TUTOR_NAME}` },
  'doc.separatorTitle': { zh: '拖动调整宽度；双击恢复默认；方向键微调', en: 'Drag to resize; double-click to reset; arrow keys to fine-tune' },
  'doc.separatorValue': { zh: '{leftLabel} {left}%，{rightLabel} {right}%', en: '{leftLabel} {left}%, {rightLabel} {right}%' },
  'doc.detachedBadge': { zh: '窗口中', en: 'In window' },
  'doc.detachedTitle': { zh: '已在独立窗口打开，关闭窗口后返回', en: 'Open in its own window; close it to return' },
  'doc.detachedOpened': { zh: '这份文档已在独立窗口中，关闭窗口后会返回这里。', en: 'This document is open in its own window; close that window to return here.' },
  'doc.progressChapter': { zh: '当前章节进度', en: 'Current chapter progress' },
  'doc.progressOverall': { zh: '总体进度', en: 'Overall progress' },
  'doc.models': { zh: '思维模型', en: 'Mental models' },
  'visual.pending': { zh: '图解生成中…', en: 'Drawing diagram…' },
  'visual.unavailable': { zh: '无法绘制图解', en: 'Diagram unavailable' },
  'visual.saveFailed': { zh: '收藏更新失败', en: 'Could not update bookmark' },
  'models.loadFailed': { zh: '模型库读取失败，请检查文件后刷新。', en: 'Could not read the model library. Check the file and refresh.' },
  'models.removeFailed': { zh: '移除失败，请重试。', en: 'Could not remove this model. Try again.' },
  'study.title': { zh: '你想学会什么？', en: 'What would you like to learn?' },
  'study.goal': { zh: '写下学习目标或具体问题', en: 'Enter a goal or a specific question' },
  'study.goalExample': { zh: '写下你想做的事或遇到的问题。比如，我想用英语接待客人，能听懂对方要改约，却不知道怎么确认新时间。', en: 'What are you trying to do? For example, I can tell when a guest wants to reschedule in English, but I get stuck confirming the new time.' },
  'study.start': { zh: '直接开始', en: 'Start learning' },
  'study.clarify': { zh: '帮我理清目标', en: 'Clarify my goal' },
  'study.hint': { zh: '先在右侧检查导师草稿。生成课件后，这里会显示教学引导和作答区。', en: 'Check the draft in the tutor panel. Your lesson and questions will appear here when the files are ready.' },
  'study.noFiles': { zh: '暂时没有课件', en: 'No lessons yet' },
  'study.ask': { zh: '问导师', en: 'Ask tutor' },
  'study.branch': { zh: '开支线深挖', en: 'Explore in new chat' },
  'study.hintOnly': { zh: '给点提示', en: 'Get a hint' },
  'study.undo': { zh: '撤回修改', en: 'Undo changes' },
  'study.keep': { zh: '留空会保留上次原答', en: 'An empty field keeps your last answer' },
  'study.assess': { zh: '请导师评估', en: 'Ask for feedback' },
  'study.saveAssess': { zh: '保存并请导师评估', en: 'Save & request feedback' },
  'study.stageHint': { zh: '请求只会填入导师输入框，检查后再发送。', en: 'Review the draft in the tutor panel before sending.' },
  'study.writeFirst': { zh: '先写下至少一道题的回答。', en: 'Answer at least one question first.' },
  'study.staged': { zh: '已填入导师输入框，检查后再发送。', en: 'Draft ready in the tutor panel. Review it before sending.' },
  'study.branchOffline': { zh: `请先连接 ${TUTOR_NAME} 并打开主线对话，再开支线。`, en: `Connect to ${TUTOR_NAME} and open the main chat before starting a branch.` },
  'study.sessionChanged': { zh: '会话已切换，请重新准备请求。', en: 'The session changed. Prepare the request again.' },
  'study.review': { zh: '请导师带我复习', en: 'Review with tutor' },
  'recall.open': { zh: '错题本', en: 'Review book' },
  'recall.home': { zh: '今日复习', en: 'Review today' },
  'recall.counts': { zh: '{due} 题到期，{weak} 题待巩固', en: '{due} due, {weak} to revisit' },
  'recall.loading': { zh: '正在核对作答记录…', en: 'Checking saved answers…' },
  'recall.current': { zh: '本轮', en: 'This round' },
  'recall.due': { zh: '已到期', en: 'Due' },
  'recall.weak': { zh: '薄弱题', en: 'Weak spots' },
  'recall.book': { zh: '复习计划', en: 'Scheduled' },
  'recall.all': { zh: '全部作答', en: 'All attempts' },
  'recall.empty': { zh: '这里还没有题目。完成作答并保存后，可以从「全部作答」选题。', en: 'Save an answer to start. Pick questions from All attempts.' },
  'recall.caught': { zh: '到期的题目都练完了', en: 'All caught up' },
  'recall.noWeak': { zh: '暂时没有需要重点复查的题。', en: 'No weak spots to revisit.' },
  'recall.next': { zh: '下次复习 · {date}', en: 'Next review · {date}' },
  'recall.now': { zh: '可以复习', en: 'Due now' },
  'recall.manual': { zh: '手动加入', en: 'Added by you' },
  'recall.source': { zh: '{lesson} · {round} · 第 {n} 题', en: '{lesson} · {round} · Q{n}' },
  'recall.unknown': { zh: '待核对', en: 'Unconfirmed' },
  'recall.independent': { zh: '独立通过', en: 'Passed independently' },
  'recall.assisted': { zh: '提示后完成', en: 'Needed a hint' },
  'recall.incorrect': { zh: '答错', en: 'Incorrect' },
  'recall.partial': { zh: '需订正', en: 'Needs revision' },
  'recall.unverified': { zh: '证据不足', en: 'Unverified' },
  'recall.pending': { zh: '档案待办', en: 'Pending in profile' },
  'recall.help': { zh: '导师反馈中明确答错、需订正或借助提示的题会自动加入。连续两次自评独立答对后，移出薄弱题，继续按计划复习。', en: 'Missed, partial and assisted answers join automatically. Two consecutive independent self-checks clear a weak spot and keep it on the schedule.' },
  'recall.add': { zh: '加入复习', en: 'Schedule' },
  'recall.remove': { zh: '移出计划', en: 'Unschedule' },
  'recall.practice': { zh: '闭卷重做', en: 'Try from memory' },
  'recall.start': { zh: '开始复习', en: 'Start review' },
  'recall.list': { zh: '返回题单', en: 'Back to list' },
  'recall.mix': { zh: '请导师换题', en: 'Ask for a variation' },
  'recall.variation': { zh: '请围绕下面这道题的关键能力，换个情境出一道需要重新判断的题。先只给新题，等我独立作答，别透露解法。之后对照我的作答指出薄弱点。这是复习练习，不改课程进度或原答。\n\n{source}\n{title}\n{prompt}', en: 'Give me one fresh problem that tests the same skill in a different situation. Ask only the new question and wait for my independent attempt before commenting on weaknesses. Leave course progress and answers unchanged.\n\n{source}\n{title}\n{prompt}' },
  'recall.self': { zh: '自评只调整复习日期，课程掌握状态由正式评估决定。', en: 'Self-ratings only schedule practice. Formal assessments determine mastery.' },
  'recall.entry': { zh: '这次的解法', en: 'Your attempt' },
  'recall.placeholder': { zh: '先独立写出思路，再展开上次的作答和反馈。', en: 'Try it yourself before comparing with the saved answer and feedback.' },
  'recall.reveal': { zh: '对照上次作答', en: 'Compare answers' },
  'recall.forgot': { zh: '没想起来', en: 'Couldn’t recall' },
  'recall.previous': { zh: '上次作答', en: 'Last saved answer' },
  'recall.feedback': { zh: '导师反馈', en: 'Tutor feedback' },
  'recall.missing': { zh: '这道题还没有能明确对应的导师反馈。', en: 'No tutor feedback could be matched to this question.' },
  'recall.rate': { zh: '这次完成得怎么样？', en: 'How did it go?' },
  'recall.again': { zh: '还不会', en: 'Again' },
  'recall.hard': { zh: '有困难', en: 'Hard' },
  'recall.good': { zh: '独立答对', en: 'Correct unaided' },
  'recall.easy': { zh: '独立且熟练', en: 'Easy unaided' },
  'recall.history': { zh: '上次自评「{last}」 · 连续独立答对 {n} 次', en: 'Last self-check · {last} · Independent streak {n}' },
  'recall.stale': { zh: '题面、原答或评估已变化，请重新打开错题本核对。', en: 'This question or its evidence has changed. Reopen the review book.' },
  'recall.lookup': { zh: '待定位的复习任务', en: 'Review tasks to locate' },
  'recall.more': { zh: '查看档案', en: 'Open profile' },
  'recall.skipped': { zh: '{n} 个文件或重复题目未能安全识别，已跳过。', en: 'Skipped {n} unreadable files or duplicate questions.' },
  'recall.forRound': { zh: '本轮复习', en: 'Practice this round' },
  'recall.filter': { zh: '搜索课程或题目', en: 'Search lessons or questions' },
  'recall.none': { zh: '没有匹配的题目。', en: 'No matching questions.' },
  'recall.hint': { zh: '本轮只显示已保存的作答，草稿仍保留在原处。', en: 'Only saved answers appear here. Your course draft stays in place.' },
  'recall.queued': { zh: '已安排下次复习 · {date}', en: 'Next review scheduled · {date}' },
  'recall.problem': { zh: '原题', en: 'Question' },
  'recall.draft': { zh: '已保留复习草稿', en: 'Practice draft saved' },
  'recall.changed': { zh: '重新读取', en: 'Reload' },
  'recall.emptyBook': { zh: '可以从「全部作答」选择想再练习的题。', en: 'Choose a question from All attempts to schedule a review.' },
  'recall.compare': { zh: '上次作答仅供对照，可能有误。', en: 'The previous answer may contain mistakes.' },
  'recall.outcome': { zh: '原题评估 · {status}', en: 'Original feedback · {status}' },
  'recall.last': { zh: '上次自评「{last}」', en: 'Last self-check · {last}' },
  'recall.solution': { zh: '参考答案与解析', en: 'Answer key' },
  'study.continue': { zh: '准备下一步学习', en: 'Plan next step' },
  'study.history': { zh: '复习', en: 'Review' },
  'study.back': { zh: '回到当前轮', en: 'Current round' },
  'study.roundMissing': { zh: '回答文档中暂时没有本轮记录。', en: 'No records for this round in the answer file.' },
  'study.historyOnly': { zh: '当前查看的是历史轮次。回到当前轮后可以继续作答。', en: 'This round is read-only. Return to the current round to edit your answers.' },
  'study.changed': { zh: '内容刚刚有更新，请确认后再准备评估。', en: 'The content changed. Check it before requesting feedback.' },
  'study.docHistory': { zh: '文档历史', en: 'Document history' },
  'study.saveHistory': { zh: '请先保存当前修改，再恢复历史版本。', en: 'Save your pending edits before restoring a version.' },
  'study.restored': { zh: '已恢复文档，恢复前的版本也已备份。', en: 'Document restored. The previous version was backed up.' },
  'doc.retell': { zh: '闭卷复述', en: 'Blind retell' },
  'doc.retellTitle': { zh: '合上原文，用自己的话复述并请导师对照纠偏', en: 'Close the lesson, retell in your own words, and compare mental models' },
  'doc.progressLearning': { zh: '已记录的学习进度', en: 'Recorded learning progress' },
  'doc.progressNoLesson': { zh: '尚未选择课程', en: 'No lesson selected yet' },
  'doc.progressEmpty': { zh: '暂无更多进度记录，导师更新文档后会自动刷新。', en: 'No further progress records yet; they refresh when the tutor updates the document.' },

  'visual.typeDraw': { zh: '概念模型', en: 'Mental model' },
  'visual.typeWalkthrough': { zh: '边讲边画', en: 'Walkthrough' },
  'visual.typeRetell': { zh: '复述诊断', en: 'Retell diagnosis' },
  'visual.typeSteps': { zh: '步骤图解', en: 'Steps' },
  'visual.typeBars': { zh: '对比图示', en: 'Comparison' },
  'visual.typeCompare': { zh: '对比矩阵', en: 'Compare' },
  'visual.aspect': { zh: '维度', en: 'Aspect' },
  'visual.save': { zh: '收藏', en: 'Save' },
  'visual.saved': { zh: '已收藏', en: 'Saved' },
  'visual.zoom': { zh: '放大', en: 'Zoom' },
  'visual.zoomTitle': { zh: '放大细看图解', en: 'Inspect diagram in lightbox' },
  'visual.zoomIn': { zh: '放大图解', en: 'Zoom in' },
  'visual.zoomOut': { zh: '缩小图解', en: 'Zoom out' },
  'visual.zoomReset': { zh: '恢复适应窗口', en: 'Reset zoom' },
  'visual.dblClickZoom': { zh: '双击放大细看', en: 'Double-click to zoom' },
  'visual.scrollHint': { zh: '↔ 滑动查看全景，或点「放大」', en: '↔ Scroll horizontally or click Zoom' },
  'visual.fit': { zh: '看全图', en: 'Fit diagram' },
  'visual.enlargeText': { zh: '放大文字', en: 'Enlarge text' },
  'visual.showAll': { zh: '显示全部', en: 'Show all' },
  'visual.connections': { zh: '点选节点，查看直接相连的路径', en: 'Select a node to see its connections' },
  'visual.prevStep': { zh: '上一步', en: 'Previous' },
  'visual.nextStep': { zh: '下一步', en: 'Next' },
  'visual.replay': { zh: '重看', en: 'Replay' },
  'visual.takeaway': { zh: '推一步', en: 'Takeaway' },
  'visual.remember': { zh: '记住这句', en: 'Remember' },
  'visual.verdictExact': { zh: '核心模型准确', en: 'Core model accurate' },
  'visual.verdictGap': { zh: '大方向对了，有一处漏环', en: 'Right direction, one missing link' },
  'visual.verdictMisconception': { zh: '发现一处认知偏差', en: 'Misconception spotted' },
  'visual.yourModel': { zh: '你讲的模型', en: 'Your model' },
  'visual.yourModelSub': { zh: '按原话还原', en: 'As you explained' },
  'visual.correctedModel': { zh: '修正后的模型', en: 'Corrected model' },
  'visual.correctedModelSub': { zh: '同结构修正', en: 'Corrected structure' },

  'models.eyebrow': { zh: '思维模型', en: 'Mental models' },
  'models.filterAria': { zh: '筛选思维模型', en: 'Filter mental models' },
  'models.filterAll': { zh: '全部（{n}）', en: 'All ({n})' },
  'models.filterCourse': { zh: '当前课程', en: 'Current lesson' },
  'models.searchPlaceholder': { zh: '搜索模型标题或规律…', en: 'Search model title or takeaway…' },
  'models.searchAria': { zh: '搜索思维模型', en: 'Search mental models' },
  'models.startRetell': { zh: '发起闭卷复述', en: 'Start blind retell' },
  'models.emptyTitle': { zh: '思维模型库还是空的', en: 'No mental models saved yet' },
  'models.emptyHint': { zh: `在教学引导或 ${TUTOR_NAME} 对话中看到有启发的概念图、边讲边画或复述修正图时，点击右上角「收藏」即可留在这里复习。`, en: `Click Save on any helpful diagram, walkthrough, or retell card in a teaching guide or ${TUTOR_NAME} chat to review it here.` },
  'models.noMatchTitle': { zh: '没有找到匹配的思维模型', en: 'No matching mental models' },
  'models.noMatchHint': { zh: '试试换一个关键词，或切回「全部」。', en: 'Try a different keyword or switch back to All.' },
  'models.zoom': { zh: '放大查看', en: 'Inspect' },
  'models.openSource': { zh: '回到原课', en: 'Open source' },
  'models.remove': { zh: '移出', en: 'Remove' },
  'models.confirmRemove': { zh: '确认移出', en: 'Confirm remove' },

  'retell.eyebrow': { zh: '闭卷复述 · 原文已暂时遮罩', en: 'Blind retell · source veiled' },
  'retell.title': { zh: '合上原文，用自己的话讲一遍', en: 'Close the notes and explain in your own words' },
  'retell.topicLabel': { zh: '这次要复述的概念或主题', en: 'Concept or topic to retell' },
  'retell.topicPlaceholder': { zh: '例如：Python 切片为什么是左闭右开', en: 'e.g. Why Python slices are half-open' },
  'retell.bodyLabel': { zh: '按自己的理解写下来（卡住的地方直接说明）', en: 'Write from memory (note where you get stuck)' },
  'retell.bodyPlaceholder': { zh: '别背原文——把它讲给刚学这节的朋友听…', en: 'Do not recite—explain it as if teaching a friend…' },
  'retell.peekToggle': { zh: '实在卡住了？展开偷看一眼原文片段', en: 'Stuck? Peek briefly at the lesson excerpt' },
  'retell.boundary': { zh: `仅把你的复述草稿放入 ${TUTOR_NAME} 输入框（不自动发送），用于双图对照自测，不会改动学习档案或掌握度。`, en: `Stages your draft into ${TUTOR_NAME} without auto-sending. Used only for visual self-check; never alters mastery or profile files.` },
  'retell.submitBranch': { zh: `新开 ${TUTOR_NAME} 会话对照`, en: `Stage in new ${TUTOR_NAME} session` },
  'retell.submitCurrent': { zh: `放入当前 ${TUTOR_NAME} 对话`, en: `Stage in current ${TUTOR_NAME} chat` },
  'retell.stagedToast': { zh: `闭卷复述已放入 ${TUTOR_NAME} 输入框，请检查后发送。`, en: `Blind retell staged in ${TUTOR_NAME} composer. Review before sending.` },
  'retell.draftTemplate': { zh: '以下是我合上原文后对「{topic}」的闭卷复述（自测诊断，不修改学习档案或推进课程）：\n\n{body}{source}\n\n请先按我讲的原话画出「你讲的模型」（标出错处或用虚线空框标出漏掉的关键环），再保持相近结构画出「修正后的模型」帮我对照纠偏。', en: 'Here is my blind retell of "{topic}" (self-check only; do not modify profile or mastery):\n\n{body}{source}\n\nPlease draw "Your model" faithfully first (marking errors or dashed gaps), then draw "Corrected model" in a matching layout so I can compare.' },
  'retell.sourceLine': { zh: '\n\n参考来源：{source}', en: '\n\nSource: {source}' },
  'doc.footerInfoAria': { zh: '文档信息与操作', en: 'Document information and actions' },
  'doc.fileInfoAria': { zh: '文件信息', en: 'File information' },
  'doc.charCount': { zh: '{n} 字符 · UTF-8 · Markdown', en: '{n} characters · UTF-8 · Markdown' },

  'answer.emptyTitle': { zh: '在这里专注作答', en: 'Answer in focus here' },
  'answer.emptyText': { zh: '教学引导关联同目录的学生回答。', en: 'A teaching guide is linked to the student answers in the same folder.' },
  'answer.fallback': { zh: '这份文档暂不支持按题作答，可以在这里编辑完整回答文档。', en: 'This document does not support per-question answering; edit the full answer document here.' },
  'answer.editFull': { zh: '编辑完整文档', en: 'Edit full document' },
  'answer.question': { zh: '问题 {n}', en: 'Question {n}' },
  'answer.currentQuestion': { zh: '当前问题', en: 'Current question' },
  'answer.prompt': { zh: '题干与示例', en: 'Prompt and example' },
  'answer.expand': { zh: '展开', en: 'Show' },
  'answer.collapse': { zh: '收起', en: 'Hide' },
  'answer.yourAnswer': { zh: '你的回答', en: 'Your answer' },
  'answer.placeholder': { zh: '写下解答、作品片段或练习记录…', en: 'Write your answer, a draft or practice notes…' },
  'answer.practiceHelp': { zh: '练习怎么记？', en: 'What can I share?' },
  'answer.practiceWork': { zh: '写作、设计或编程时，摘出你改过的部分，说说想达到什么效果。', en: 'For writing, design or code, share the part you changed and the effect you wanted.' },
  'answer.practiceProcess': { zh: '做实验或练操作时，写下起始条件、关键步骤和实际结果。', en: 'For experiments or procedures, record the starting conditions, key steps and actual result.' },
  'answer.practiceDialogue': { zh: '练对话时，写下当时的场景、对方的话和你的原话。', en: 'For conversation, describe the situation and quote both sides of the exchange.' },
  'answer.practicePerformance': { zh: '练乐器或动作时，记下从哪一拍、哪一秒开始不稳，再试一次有什么变化。', en: 'For music or movement, note the beat or second where you lost control and what changed on your next try.' },
  'answer.practiceFiles': { zh: '这里只保存文字。写下文件名不会自动附上图片或录音。', en: 'This field saves text. Naming a file does not attach the image or recording.' },
  'answer.insertCode': { zh: '插入代码块', en: 'Insert code block' },
  'answer.charCount': { zh: '{n} 字', en: '{n} characters' },
  'answer.orphanTitle': { zh: '题目变化前的输入', en: 'Input from before the questions changed' },
  'answer.orphanText': { zh: '已保留，请核对后复制到当前题目。', en: 'Kept for you; check it and copy it into the current question.' },
  'answer.discard': { zh: '移除此输入', en: 'Remove this input' },
  'answer.recordNote': { zh: '历史原答与导师反馈按文档原文显示。', en: 'Previous answers and tutor feedback are shown as written in the document.' },
  'answer.noRecords': { zh: '尚未识别到轮次记录，完整文档中的内容仍全部保留。', en: 'No round records found yet; everything in the full document is still kept.' },
  'answer.viewFull': { zh: '查看完整文档', en: 'View full document' },
  'answer.recordsFooter': { zh: '只展示已有记录，不自动生成评估或掌握结果。', en: 'Only existing records are shown; no evaluation or mastery result is generated.' },
  'answer.savedVersion': { zh: '已保存版本', en: 'Saved version' },
  'answer.history': { zh: '历史版本', en: 'History' },
  'answer.sourceAria': { zh: '完整回答文档 Markdown', en: 'Full answer document Markdown' },
  'answer.dirtyShort': { zh: '有修改 · 待保存', en: 'Edited · not saved yet' },
  'answer.saveSource': { zh: '保存回答文档', en: 'Save answer document' },
  'answer.saveSourceNote': { zh: '写入前校验版本并备份，原有轮次和评估完整保留。', en: 'The version is checked and backed up before writing; existing rounds and evaluations stay intact.' },
  'answer.docFooter': { zh: '完整回答文档已在这里展示，可直接编辑或查看历史版本。', en: 'The full answer document is shown here; edit it or view earlier versions.' },
  'answer.footerStatus': { zh: '点击保存，写入回答文档', en: 'Click Save to write the answer document' },
  'answer.submit': { zh: '保存本轮作答', en: 'Save this round' },
  'answer.submitTitle': { zh: '保存所有已填写的本轮答案。回答与学生文档同步，保存后可继续修改。专注作答时可按 Ctrl S 保存。', en: 'Save every answer filled in for this round. Answers sync with the student document and stay editable. Press Ctrl S while focused on answers to save.' },
  'answer.footerNote': { zh: '修改后保存会追加一次作答，保留原答。', en: 'Saving a revision adds a new attempt and keeps the original.' },
  'answer.completed': { zh: '已答 {i}/{n}', en: '{i}/{n} answered' },
  'answer.next': { zh: '下一题', en: 'Next question' },
  'answer.remaining': { zh: '去未答题', en: 'Unanswered' },
  'answer.toField': { zh: '跳到作答框', en: 'Jump to answer' },
  'answer.moveHint': { zh: '上一题 / 下一题 (Alt+← / →)', en: 'Previous / next question (Alt+← / →)' },
  'answer.draft': { zh: '草稿已保留', en: 'Draft kept locally' },
  'answer.blank': { zh: '在上方写下你的答案', en: 'Write your answer above' },
  'answer.complete': { zh: '本轮作答已保存', en: 'Round saved' },
  'answer.navLabel': { zh: '问题 {n}，{state}', en: 'Question {n}, {state}' },
  'answer.filled': { zh: '已填写', en: 'answered' },
  'answer.notFilled': { zh: '未填写', en: 'not answered' },
  'answer.statusDirty': { zh: '修改尚未保存', en: 'Unsaved changes' },
  'answer.statusSaved': { zh: '已保存，可继续作答', en: 'Saved · keep writing' },
  'answer.noDocument': { zh: '尚无配套学生文档', en: 'No student document yet' },
  'answer.roundHistory': { zh: '第{round}轮 · 历史作答', en: 'Round {round} · answer history' },

  'toast.savedChanges': { zh: '现有修改已保存。', en: 'Changes saved.' },
  'toast.saved': { zh: '已保存。', en: 'Saved.' },
  'toast.draftFailed': { zh: '输入保留失败，请点击保存', en: 'Could not keep your input; click Save' },
  'toast.importDesktop': { zh: '请使用桌面应用导入本地文件夹。', en: 'Use the desktop app to import a local folder.' },
  'toast.docsMissing': { zh: '文件夹已导入，但未找到文档。', en: 'Folder imported, but no documents were found.' },
  'toast.documentGone': { zh: '文档可能已移动或删除，请刷新当前文档。', en: 'The document may have moved or been deleted. Refresh the current document.' },
  'toast.warningPrefix': { zh: '文件监测提示：{message}', en: 'File watch notice: {message}' },
  'toast.answerRestored': { zh: '回答文档历史版本已恢复。', en: 'Answer document version restored.' },
  'toast.prefsSaved': { zh: '阅读与备份设置已保存。', en: 'Reading and backup settings saved.' },

  'status.local': { zh: '所有文档保存在你的电脑上', en: 'All documents are saved on your computer' },
  'drop.release': { zh: '松开以导入文件夹', en: 'Release to import the folder' },

  'modal.closeAria': { zh: '关闭', en: 'Close' },
  'modal.eyebrow': { zh: '文档工作台', en: 'Document workspace' },

  'formula.editTitle': { zh: '编辑公式', en: 'Edit formula' },
  'formula.insertTitle': { zh: '插入公式', en: 'Insert formula' },
  'formula.label': { zh: 'LaTeX 公式', en: 'LaTeX formula' },
  'formula.display': { zh: '显示方式', en: 'Display' },
  'formula.inline': { zh: '行内公式', en: 'Inline formula' },
  'formula.block': { zh: '独立公式块', en: 'Display block' },
  'formula.help': { zh: '例如：x^2 + y^2 = z^2、\\frac{a}{b}、\\sum_{i=1}^{n} i。已有公式可双击修改。', en: 'For example: x^2 + y^2 = z^2, \\frac{a}{b}, \\sum_{i=1}^{n} i. Double-click an existing formula to edit it.' },
  'formula.previewAria': { zh: '公式预览', en: 'Formula preview' },
  'formula.required': { zh: '请输入公式。', en: 'Enter a formula.' },
  'formula.multiline': { zh: '多行公式请选择独立公式块。', en: 'Choose a display block for a multi-line formula.' },
  'formula.eyebrow': { zh: '数学公式 · 实时预览', en: 'Math formula · live preview' },
  'formula.previewEmpty': { zh: '在上方输入公式', en: 'Enter a formula above' },
  'formula.empty': { zh: '公式内容为空', en: 'Formula is empty' },
  'formula.tooLong': { zh: '公式过长，已跳过渲染', en: 'Formula is too long and was not rendered' },
  'formula.unavailable': { zh: '公式渲染器不可用', en: 'Formula renderer is unavailable' },
  'formula.invalid': { zh: '公式语法有误', en: 'Invalid formula syntax' },
  'formula.editInlineTitle': { zh: '双击编辑公式', en: 'Double-click to edit formula' },
  'formula.editBlockTitle': { zh: '双击编辑公式块', en: 'Double-click to edit display formula' },

  'pref.title': { zh: '阅读与备份设置', en: 'Reading and backup settings' },
  'pref.eyebrow': { zh: '按你的阅读习惯', en: 'To your reading habits' },
  'pref.fontSize': { zh: '正文字号', en: 'Body text size' },
  'pref.lineHeight': { zh: '行距', en: 'Line height' },
  'pref.readingWidth': { zh: '阅读宽度', en: 'Reading width' },
  'pref.retention': { zh: '每份文档保留的备份数量', en: 'Backups kept per document' },
  'pref.save': { zh: '保存设置', en: 'Save settings' },
  'pref.defaults': { zh: '恢复默认值', en: 'Use defaults' },
  'pref.example': { zh: '一段文字，读起来是否轻松？', en: 'Does this feel comfortable to read?' },
  'pref.sample': { zh: '合上书，试着用自己的话讲一遍今天学到的内容。', en: 'Close the book and explain what you learned in your own words.' },
  'pref.range': { zh: '请输入 5 到 100 之间的整数。', en: 'Enter a whole number from 5 to 100.' },
  'pref.open': { zh: '阅读设置', en: 'Reading settings' },

  'history.title': { zh: '回答文档历史版本', en: 'Answer document history' },
  'history.note': { zh: '先预览再恢复。恢复时会自动备份当前版本。', en: 'Preview a version before restoring. The current file will be backed up.' },
  'history.empty': { zh: '尚无历史版本。', en: 'No earlier versions yet.' },
  'history.pick': { zh: '选择版本查看原文。', en: 'Choose a version to preview it.' },
  'history.restore': { zh: '恢复这个版本', en: 'Restore this version' },
  'history.eyebrow': { zh: '本地备份', en: 'Local backups' },
  'history.confirm': { zh: '确认恢复', en: 'Confirm restore' },
  'history.confirmText': { zh: '要用 {date} 的备份替换当前文档吗？', en: 'Replace this document with the backup from {date}?' },
  'history.first': { zh: '下次保存修改时，原文件会自动备份到这里。', en: 'The next time you save a change, the previous version will appear here.' },

  'course.title': { zh: '课程与文档', en: 'Lessons and documents' },
  'course.search': { zh: '搜索课程、文档或最近的文件夹', en: 'Search lessons, documents and recent folders' },
  'course.noMatch': { zh: '没有匹配的结果，试试其他关键词。', en: 'No matches. Try a different search.' },
  'course.recent': { zh: '最近打开的文件夹', en: 'Recent folders' },
  'course.empty': { zh: `当前没有已发布课程，请在 ${TUTOR_NAME} 中开始学习。`, en: `No published lessons yet. Start learning in ${TUTOR_NAME}.` },
  'course.related': { zh: '相关文档', en: 'Related documents' },
  'course.other': { zh: '文件夹中的文档', en: 'Documents in this folder' },
  'course.current': { zh: '当前', en: 'Current' },
  'course.keys': { zh: '↑ ↓ 选择，Enter 打开', en: '↑ ↓ to select, Enter to open' },
  'course.more': { zh: '显示更多结果', en: 'Show more results' },
  'models.reset': { zh: '查看全部模型', en: 'Show all models' },
  'course.eyebrow': { zh: '当前课程', en: 'Current lesson' },

  'round.switchTitle': { zh: '切换本章教学轮次', en: 'Switch teaching round' },
  'round.switchAria': { zh: '切换本章教学轮次，当前：{title}', en: 'Switch teaching round, current: {title}' },
  'round.menuAria': { zh: '本章教学轮次', en: 'Teaching rounds for this chapter' },
  'round.index': { zh: '教学总入口', en: 'Lesson index' },
  'round.item': { zh: '第 {n} 轮', en: 'Round {n}' },
  'round.group': { zh: '已留存轮次', en: 'Saved rounds' },
  'round.quickAria': { zh: '快捷切换教学轮次', en: 'Quick switch teaching round' },
  'round.inWindow': { zh: '窗口中', en: 'In window' },

  'progress.unrecorded': { zh: '尚未记录', en: 'Not recorded yet' },
  // lib/learning-progress.cjs keeps returning the document-derived Chinese
  // display string; the reader localizes the recognized shape only.
  'progress.masteredZh': { zh: '{scope} · {complete} / {total} {unit}已掌握', en: '{scope} · {complete} / {total} {unit} mastered' },
  'progress.pendingZh': { zh: '（{n} {unit}待记录）', en: '(untracked: {n} {unit})' },
  'progress.noteChapter': { zh: '学习档案中的当前轮次与状态。', en: 'The current round and status from the learning profile.' },
  'progress.noteOverall': { zh: '导师更新学习档案后，这里会同步最新进度。', en: 'Progress updates here when the tutor updates the learning profile.' },
  'progress.chapter': { zh: '当前章节', en: 'Current chapter' },
  'progress.recorded': { zh: '已记录的学习进度', en: 'Recorded learning progress' },
  'progress.pendingShort': { zh: '{n} {unit}待记录', en: '{n} {unit} unrecorded' },
  'progress.routeScope': { zh: '课程路线', en: 'Course route' },
  'progress.profileScope': { zh: '学习档案', en: 'Learning profile' },
  'progress.lessonUnit': { zh: '课', en: 'lessons' },
  'progress.itemUnit': { zh: '项', en: 'items' },

  'dsh.title': { zh: `${TUTOR_NAME} 导师`, en: `${TUTOR_NAME} Tutor` },
  'dsh.status.notConnected': { zh: '尚未连接', en: 'Not connected' },
  'dsh.detach': { zh: '独立小窗', en: 'Floating window' },
  'dsh.dock': { zh: '停靠回主窗口', en: 'Dock back into main window' },
  'dsh.pin': { zh: '置顶', en: 'Always on top' },
  'dsh.more': { zh: '更多', en: 'More' },
  'dsh.close': { zh: `收起 ${TUTOR_NAME}`, en: `Collapse ${TUTOR_NAME}` },
  'dsh.minimize': { zh: '最小化', en: 'Minimize' },
  'dsh.reconnect': { zh: '重新连接', en: 'Reconnect' },
  'dsh.newSession': { zh: '新会话', en: 'New session' },
  'dsh.openDesktop': local ? {zh:`打开 ${TUTOR_NAME}`,en:`Open ${TUTOR_NAME}`} : legacyTutor ? { zh: '打开 DSH 桌面应用', en: 'Open DSH desktop app' } : { zh: '在 Codex 中继续', en: 'Continue in Codex' },
  'dsh.sessionAria': { zh: `选择同步的 ${TUTOR_NAME} 会话`, en: `Choose the ${TUTOR_NAME} session to sync` },
  'dsh.currentSession': { zh: `当前 ${TUTOR_NAME} 会话`, en: `Current ${TUTOR_NAME} session` },
  'dsh.sessionTitle': { zh: `选择当前学习文件夹的 ${TUTOR_NAME} 会话`, en: `Choose a ${TUTOR_NAME} session for the current learning folder` },
  'dsh.sessionPlaceholder': { zh: '连接后选择同步会话', en: 'Choose a session after connecting' },
  'dsh.workspace': { zh: '工作区：{path}', en: 'Workspace: {path}' },
  'dsh.noWorkspace': { zh: '请先导入学习文件夹', en: 'Import a learning folder first' },
  'dsh.launch.docked': { zh: `打开 ${TUTOR_NAME}`, en: `Open ${TUTOR_NAME}` },
  'dsh.launch.connected': local ? {zh:TUTOR_NAME,en:TUTOR_NAME} : { zh: `${TUTOR_NAME} 已连接`, en: `${TUTOR_NAME} connected` },
  'dsh.launch.connect': local ? { zh:TUTOR_NAME, en:TUTOR_NAME } : { zh: `连接 ${TUTOR_NAME}`, en: `Connect ${TUTOR_NAME}` },
  'dsh.launch.floating': { zh: `显示 ${TUTOR_NAME} 小窗`, en: `Show ${TUTOR_NAME} window` },
  'dsh.placeholderDocked': { zh: '提问，或告诉导师你的学习目标…', en: 'Ask a question, or tell your tutor your learning goal…' },
  'dsh.placeholderFloating': { zh: '发消息，或继续当前对话…', en: 'Send a message, or continue this conversation…' },
  'dsh.modelPlaceholder': { zh: '连接后选择模型', en: 'Choose a model after connecting' },
  'dsh.modelAria': { zh: '切换模型', en: 'Switch model' },
  'dsh.send': { zh: '发送', en: 'Send' },
  'dsh.stop': { zh: '停止回复', en: 'Stop reply' },
  'dsh.sendTitle': { zh: '发送消息', en: 'Send message' },
  'dsh.inputAria': { zh: `发送给 ${TUTOR_NAME} 的消息`, en: `Message to ${TUTOR_NAME}` },
  'dsh.contextPrefix': { zh: '引用：{label}', en: 'Context: {label}' },
  'dsh.connectBar': local ? {zh:`准备本机 ${TUTOR_NAME} 对话`,en:`Prepare a local ${TUTOR_NAME} chat`} : legacyTutor ? { zh: '打开 DSH，与桌面端共用会话', en: 'Open DSH to share the session with the desktop app' } : { zh: '使用本机 Codex 账号', en: 'Use your local Codex account' },
  'dsh.connectNow': { zh: '连接', en: 'Connect' },
  'dsh.newConfirm': { zh: '开始新会话？已有对话与草稿会保留。', en: 'Start a new conversation? Your current chat and draft will be kept.' },
  'dsh.webOnly': { zh: `请使用桌面应用连接 ${TUTOR_NAME}`, en: `Use the desktop app to connect ${TUTOR_NAME}` },
  'dsh.jump': { zh: '回到最新 ↓', en: 'Back to latest ↓' },
  'dsh.jumpAria': { zh: '回到最新消息并继续跟随回复', en: 'Jump to the latest message and follow replies' },
  'dsh.roleYou': { zh: '你', en: 'You' },
  'dsh.roleError': { zh: '连接提示', en: 'Connection notice' },
  'dsh.roleAssistant': { zh: `${TUTOR_NAME}`, en: `${TUTOR_NAME}` },
  'dsh.copy': { zh: '复制', en: 'Copy' },
  'dsh.copyAria': { zh: '复制消息', en: 'Copy message' },
  'dsh.copied': { zh: '已复制 ✓', en: 'Copied ✓' },
  'dsh.copyFailed': { zh: '复制失败', en: 'Copy failed' },
  'dsh.copyCode': { zh: '复制代码', en: 'Copy code' },
  'dsh.copyCodeAria': { zh: '复制这段代码', en: 'Copy this code' },
  'dsh.codeFallback': { zh: '代码', en: 'Code' },
  'dsh.emptyTitle': { zh: '在这里继续学习', en: 'Continue learning here' },
  'dsh.emptyAsk': { zh: '可以询问当前课程，或告诉导师你的学习目标。', en: 'Ask about the current lesson, or tell your tutor your learning goal.' },
  'dsh.emptyImport': { zh: `先导入学习文件夹，${TUTOR_NAME} 会关联当前所需文档。`, en: `Import a learning folder and ${TUTOR_NAME} will attach the documents it needs.` },

  'picker.title': { zh: '选择模型', en: 'Choose a model' },
  'picker.count': { zh: '{n} 个可用', en: '{n} available' },
  'picker.countFiltered': { zh: '{shown} / {total}', en: '{shown} / {total}' },
  'picker.search': { zh: '搜索模型或服务商', en: 'Search models or providers' },
  'picker.listAria': { zh: '可用模型', en: 'Available models' },
  'picker.empty': { zh: '没有匹配的模型', en: 'No matching models' },
  'picker.emptyHint': { zh: '试试模型名称或服务商', en: 'Try a model or provider name' },
  'picker.footerSelect': { zh: '↑ ↓ 选择', en: '↑ ↓ select' },
  'picker.footerConfirm': { zh: '确认', en: 'confirm' },
  'picker.footerClose': { zh: '关闭', en: 'close' },
  'picker.switching': { zh: '正在切换模型…', en: 'Switching model…' },
  'picker.switchFailed': { zh: '切换失败，请重试', en: 'Switch failed; try again' },
  'picker.triggerFallback': { zh: '连接后选择模型', en: 'Choose a model after connecting' },
  'picker.triggerAria': { zh: '切换模型，当前：{model}', en: 'Switch model, current: {model}' },

  'editor.copyCode': { zh: '复制代码', en: 'Copy code' },
  'editor.copied': { zh: '已复制', en: 'Copied' },
  'editor.copyFailed': { zh: '复制失败', en: 'Copy failed' },
  'editor.codeLanguage': { zh: '代码语言', en: 'Code language' },
  'editor.codeTools': { zh: '代码块工具', en: 'Code block tools' },
  'editor.answerLanguageAria': { zh: '回答代码语言', en: 'Answer code language' },
  'editor.auto': { zh: '自动识别代码', en: 'Auto-detect code' },
  'editor.autoDetected': { zh: '自动 · {language}', en: 'Auto · {language}' },
  'editor.plainText': { zh: '纯文本', en: 'Plain text' },
  'editor.preserved': { zh: '保留的 Markdown 内容', en: 'Preserved Markdown' },
  'editor.preservedDoc': { zh: '文档标记', en: 'Document marker' },
  'editor.preservedMeta': { zh: '文档元数据', en: 'Document metadata' },
  'editor.preservedMath': { zh: '公式与特殊内容', en: 'Formula and special content' },
  'editor.formulaError': { zh: '公式错误：{error}', en: 'Formula error: {error}' },
  'doc.remoteImageAlt': { zh: '[远程图片未加载] {alt}', en: '[remote image not loaded] {alt}' },
  'drop.subtitle': { zh: 'StepsToGreat · Markdown 工作区', en: 'StepsToGreat · Markdown workspace' },

  };
}

const ATTR_KEYS = {
  'data-i18n-title': 'title',
  'data-i18n-placeholder': 'placeholder',
  'data-i18n-aria-label': 'aria-label',
  'data-i18n-alt': 'alt',
};

export function normalizeLocale(value) {
  return String(value || '').toLowerCase().startsWith('en') ? 'en' : DEFAULT_LOCALE;
}

export function interpolate(template, params) {
  if (params == null) return template;
  return String(template).replace(/\{(\w+)\}/g, (all, name) => (
    Object.hasOwn(params, name) ? String(params[name]) : all
  ));
}

export function translate(locale, key, params) {
  const entry = MESSAGES[key];
  if (!entry) return key;
  // Message entries use the short `zh`/`en` form; locales use BCP-47 tags.
  const column = normalizeLocale(locale) === 'en' ? 'en' : 'zh';
  return interpolate(entry[column] ?? entry.zh, params);
}

// lib/editor-formula.mjs is DOM-free and returns a stable Chinese diagnostic.
// Map only those exact diagnostics; KaTeX's own parse message stays verbatim,
// because it is generated text rather than application chrome.
const FORMULA_ERROR_KEYS = {
  '公式内容为空': 'formula.empty',
  '公式过长，已跳过渲染': 'formula.tooLong',
  '公式渲染器不可用': 'formula.unavailable',
  '公式语法有误': 'formula.invalid',
};

export function localizeFormulaError(error, translator) {
  const key = FORMULA_ERROR_KEYS[error];
  return key && translator ? translator(key) : error;
}


export function hasKey(key) {
  return Object.hasOwn(MESSAGES, key);
}

/** Explicit saved preference, or null when this window never stored one. */
export function readLocalePreference(storage, key = STORAGE_KEY) {
  try {
    const value = storage?.getItem?.(key);
    return value == null || value === '' ? null : normalizeLocale(value);
  } catch {
    return null;
  }
}

export function readStoredLocale(storage, key = STORAGE_KEY) {
  return readLocalePreference(storage, key) ?? DEFAULT_LOCALE;
}

export function createI18n(options = {}) {
  const win = options.window ?? (typeof window !== 'undefined' ? window : null);
  const doc = options.document ?? (typeof document !== 'undefined' ? document : null);
  const storage = options.storage ?? (() => { try { return win?.localStorage; } catch { return null; } })();
  const storageKey = options.storageKey ?? STORAGE_KEY;
  const subscribers = new Set();
  let locale = normalizeLocale(options.locale ?? readStoredLocale(storage, storageKey));

  function t(key, params, fallback) {
    if (!hasKey(key)) return fallback ?? key;
    return translate(locale, key, params);
  }

  function apply(root = doc) {
    if (!root?.querySelectorAll) return;
    for (const element of root.querySelectorAll('[data-i18n]')) {
      const key = element.getAttribute('data-i18n');
      if (!hasKey(key)) continue;
      const params = paramsOf(element);
      element.textContent = t(key, params);
    }
    for (const [attribute, target] of Object.entries(ATTR_KEYS)) {
      for (const element of root.querySelectorAll(`[${attribute}]`)) {
        const key = element.getAttribute(attribute);
        if (!hasKey(key)) continue;
        element.setAttribute(target, t(key, paramsOf(element)));
      }
    }
  }

  function paramsOf(element) {
    const raw = element.getAttribute('data-i18n-params');
    if (!raw) return undefined;
    try { return JSON.parse(raw); } catch { return undefined; }
  }

  function paint(source) {
    if (doc?.documentElement) {
      doc.documentElement.lang = locale;
      doc.documentElement.dataset.language = locale;
    }
    apply();
    for (const subscriber of [...subscribers]) {
      // `source` lets cross-window bridges distinguish a local user choice from
      // an already-shared remote update, so they never echo one back.
      try { subscriber(locale, { source }); } catch { /* one surface must not break the rest */ }
    }
  }

  function setLocale(next, { persist = true, announce = true, source = 'local' } = {}) {
    const normalized = normalizeLocale(next);
    if (persist) { try { storage?.setItem?.(storageKey, normalized); } catch { /* storage can be unavailable */ } }
    if (normalized === locale) { if (announce) paint(source); return locale; }
    locale = normalized;
    if (announce) {
      paint(source);
      try { win?.dispatchEvent?.(new win.CustomEvent('stg-language-changed', { detail: { locale, source } })); } catch { /* no DOM */ }
    }
    return locale;
  }

  function subscribe(listener) {
    subscribers.add(listener);
    return () => subscribers.delete(listener);
  }

  if (win?.addEventListener) {
    win.addEventListener('storage', event => {
      if (event.key !== storageKey || event.newValue == null) return;
      setLocale(event.newValue, { persist: false, source: 'storage' });
    });
    win.addEventListener('stg-language-changed', event => {
      if (event.detail?.locale) setLocale(event.detail.locale, { persist: false, announce: false, source: event.detail.source ?? 'event' });
    });
  }

  // Apply the restored preference to static markup as soon as this module loads.
  if (doc?.documentElement) { doc.documentElement.lang = locale; doc.documentElement.dataset.language = locale; }

  return {
    get locale() { return locale; },
    get t() { return t; },
    get apply() { return apply; },
    setLocale,
    subscribe,
    storageKey,
  };
}

// A single shared instance for the renderer. In Node tests importing this module
// is side-effect free; createI18n() is also exported for isolated testing.
export const i18n = createI18n();

export function kindLabel(kind) {
  return i18n.t(`kind.${kind}`);
}

// Fixed context-role labels emitted by lib/documents.cjs. These are application
// labels, not document text, so they can be translated; an unrecognized label
// (a guide's own link text, a file name) is returned unchanged.
const ROLE_KEYS = {
  '教学引导': 'role.teachingGuide',
  '学生回答': 'role.studentAnswers',
  '学习档案': 'role.profile',
  '学习规则': 'role.rules',
  '课程路线': 'role.route',
  '教学规则': 'role.teachingRules',
  '使用说明': 'role.usage',
};

export function localizeRoleLabel(label, translator) {
  const key = ROLE_KEYS[label];
  return key && translator ? translator(key) : label;
}
