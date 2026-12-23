'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { parseQuestions } = require('./stg.cjs');

const study = '我的学习';
const profile = study + '/00-学习档案.md';
const subjects = study + '/学科';
const marker = '<!--stg-lesson';
const packs = ['编程', '语言', '文科', '理科', '考试', '创作', '操作', '表现', '沟通', '探究'];

// Only the stock, empty workspace can use the first-lesson publisher. Inspect
// the same small files again just before committing, including edited rules.
function inspect(root) {
  function regular(name, directory = false) {
    const file = path.join(root, name);
    const stat = fs.lstatSync(file);
    if (directory ? !stat.isDirectory() : !stat.isFile() || stat.size > 65536) throw Error(name);
    return file;
  }
  const read = name => fs.readFileSync(regular(name), 'utf8');
  for (const dir of [study, '模板', '学科包', '协议']) regular(dir, true);
  if (fs.readdirSync(regular(subjects, true)).length) return null;
  const blank = read(profile);
  if (blank !== read('模板/学习档案模板.md') || !blank.includes('| **当前轮次** |  |')) return null;
  const docs = { [profile]: blank };
  for (const rules of ['我的规则.md', '我的规则.en.md']) {
    const file = study + '/' + rules;
    docs[file] = read(file);
    if (docs[file] !== read('模板/' + rules)) return null;
  }
  const index = read('学科包/README.md');
  const section = read('协议/02_新课模板.md').match(/\*\*单项练习\*\*[\s\S]*?(?=\r?\n\r?\n需求已明确)/);
  if (!section || !packs.every(p => index.includes('](./' + p + '.md)'))) return null;
  return { docs, section: section[0], index };
}

function prepareLesson(root, text, documents) {
  const { tutorPrompt } = require('./tutor-prompt.mjs');
  const suffix = '\n\n' + tutorPrompt('start');
  if (!text.endsWith(suffix) || !text.slice(0, -suffix.length).trim()) return null;
  let snapshot;
  try { snapshot = inspect(root); } catch { return null; }
  if (!snapshot || !Object.entries(snapshot.docs).every(([file, content]) =>
    documents.some(d => d.path === file && d.content === content && (file !== profile || d.access === '读写')))) return null;
  const guidance = [
    'STG Desk 本次可代为发布单项课。已核对空白档案、空学科目录和默认规则。下附协议原文及选包表。',
    '先区分需求。整门课程、目标不明、只问问题或不愿保存时，不用下述单项课格式、不加注释。系统学习按协议 01 和 05 先在对话中摸底，一次给一个小任务，等原答再整理记录。摸底阶段不发布第一轮、不预填路线。档案的教学文档与回答文档只放已有文件的链接，未有文档的栏留空。',
    '仅当目标是一件明确可练的事且学生要建课时，按以下两步教学。Desk 会把这两段合并校验并生成五份文档，无需自己写文件、重复查目录模板、运行校验或宣称已保存。',
    '第一步：在读文件之前就用第一条对话消息（commentary）给出示范和能马上动手的题。直接从学生卡住之处示范，讲清原因、易错处和核对方法。另用不同材料出独立题，给足条件，不透露本题答案。保留必要的图表、公式或代码。',
    '在示范之后用独占一行的「### 你来试试」引出完整题面，不另加题号、轮次或文件说明。另起一行用「**交什么**」写清最少提交内容。到这里学生已经能动手，不用预告流程。',
    '第二步：只读取命中的学科包，核对题面。最终回复直接写三行贴合本题的可观察自查标准，分别以 ① ② ③ 开头，不复述已给出的例题和任务。若出题必须先查资料，或先前未给完整题面，则把示范、题面和提交要求按上述格式放在三行标准之前。',
    '仅发布时，在最终回复的最末单独一行附以下隐藏注释，填好全部字段。学科名和课名只用中英文、数字和短横线。起点只用已有依据并注明未测处。变式写明将来独立复验改哪个条件。',
    '<!--stg-lesson {"subject":"学科名","title":"课名","pack":"主包名","goal":"具体目标","baseline":"已知起点及未测处","transfer":"变式条件"} -->',
    snapshot.section, snapshot.index,
  ].join('\n');
  return {
    guidance,
    finish(early, final) {
      if (!final?.includes(marker)) {
        // A placement task can use the very same headings. Only the explicit
        // publication record distinguishes it from a formal worksheet.
        return false;
      }
      publish(root, snapshot, joinLesson(early, final));
      return true;
    },
  };
}

// A partial streamed comment is private too. Never replay a write on resume.
function lessonText(text) {
  const start = text.indexOf(marker);
  if (start >= 0) return text.slice(0, start).trimEnd();
  const tail = text.slice(text.lastIndexOf('\n') + 1);
  return tail && marker.startsWith(tail) ? text.slice(0, -tail.length) : text;
}

function joinLesson(early, final) {
  if (early && !final.includes('### 你来试试') && /^\s*[-*]?\s*①/m.test(final)) {
    return early.trimEnd() + '\n\n' + final.trimStart();
  }
  return final;
}

function parseLesson(raw) {
  const text = raw.replace(/\r\n?/g, '\n').trim();
  const found = text.match(/\n[ \t]*<!--stg-lesson\s+(\{[^\n]+\})\s*-->$/);
  if (!found || text.indexOf(marker) !== text.lastIndexOf(marker)) throw Error('课程信息不完整');
  const data = JSON.parse(found[1]);
  for (const key of ['subject', 'title', 'pack', 'goal', 'baseline', 'transfer']) {
    const value = data?.[key];
    if (typeof value !== 'string' || !value.trim() || value.length > 300 || /[\r\n|<>]/.test(value)) throw Error(key);
  }
  for (const name of [data.subject, data.title]) {
    if (!/^[\p{L}\p{N}][\p{L}\p{N}-]{0,47}$/u.test(name) || /^(?:con|prn|aux|nul|com[0-9¹²³]|lpt[0-9¹²³])$/i.test(name)) throw Error('课名无效');
  }
  if (!packs.includes(data.pack)) throw Error('学科包无效');
  const body = text.slice(0, found.index).trim();
  const parts = body.split(/^### 你来试试[ \t]*$/m);
  if (parts.length !== 2 || !parts[0].trim()) throw Error('缺少示范或练习');
  const example = parts[0].trim();
  const task = parts[1].trim();
  const lines = task.split('\n');
  const submit = lines.findIndex(line => /^\s*\*\*交什么[：:]?\*\*/.test(line));
  const first = lines.findIndex(line => /^\s*[-*]?\s*①/.test(line));
  const introduced = lines.slice(submit, first).join('\n').replace(/^\s*\*\*交什么[：:]?\*\*\s*[：:]?/, '').trim();
  const checks = lines.slice(first).filter(line => line.trim()).map((line, index) => {
    const match = line.match(/^\s*[-*]?\s*([①②③])[ \t]*(.+)$/);
    if (!match || match[1] !== '①②③'[index] || !match[2].trim()) throw Error('三维标准无效');
    return match[2].trim();
  });
  if (submit < 1 || first <= submit || !introduced || checks.length !== 3 ||
      /\*\*(?:我的回答|导师反馈|My answer|Tutor feedback)\*\*|<!--\s*s2g-goal-view:/i.test(task)) throw Error('题面或提交要求无效');
  return { ...data, example, task, checks };
}

function renderLesson(blank, lesson) {
  const { subject, title, pack, goal, baseline, transfer, example, task, checks } = lesson;
  const folder = '01-' + title;
  const link = '学科/' + subject + '/' + folder + '/';
  const guide = '[教学引导](' + link + '01_教学引导.md)';
  const answer = '[学生回答](' + link + '01_学生回答.md)';
  const course = subject + ' #1';
  const advance = '三项均通过后换条件独立复验，通过才确认掌握。';
  const date = new Date();
  const today = new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const fields = {
    学习开始日期: today, 当前学科: subject, 使用的学科包: '学科包/' + pack + '.md',
    先前基础: baseline, 目标: goal, 每天可投入: '未说明', 其他在学学科: '—', 当前课次: course + ' ' + title,
    最近完成: '—', 教学文档: guide, 回答文档: answer, 当前轮次: '第一轮', 当前进度: '待作答',
    接手后的第一步: '等学生提交第一轮，重读原答后按题面逐项反馈。', 推进条件: advance,
  };
  const missing = new Set(Object.keys(fields));
  let indexed = false, tracked = false;
  const updated = blank.split(/\r?\n/).map(line => {
    const key = line.match(/^\| \*\*([^*]+)\*\* \|/)?.[1];
    if (Object.hasOwn(fields, key)) {
      missing.delete(key);
      return '| **' + key + '** | ' + fields[key] + ' |';
    }
    if (line.startsWith('| `<知识点>` | ⏳')) {
      tracked = true;
      return '| ' + title + ' | ⏳ 待作答 | — | ' + answer + ' |';
    }
    if (line.startsWith('| `<Python #1>` |')) {
      indexed = true;
      return '| ' + course + ' | ' + title + ' | ' + guide + ' | ' + answer + ' | ⏳ 待作答 |';
    }
    return line;
  }).join(blank.includes('\r\n') ? '\r\n' : '\n');
  if (missing.size || !tracked || !indexed) throw Error('档案格式不兼容');
  const route = [
    '# ' + subject + ' · 单项练习路线', '目标：' + goal, '起点：' + baseline,
    '本课只练[' + title + '](' + folder + '/01_教学引导.md)。主包：[' + pack + '](../../../学科包/' + pack + '.md)。',
    '## 独立完成标准', checks.map((v, i) => '- ' + '①②③'[i] + ' ' + v).join('\n'),
    advance + '独立变式：' + transfer + ' 示范与提示不计作独立证据。',
  ];
  const heading = '# ' + subject + ' · ' + title + '｜';
  const panel = [
    '<!-- s2g-goal-view:start -->', '### 小目标｜' + goal, '',
    ...checks.map(v => '- [ ] ' + v), '', '> **当前一步**｜提交第一轮练习。',
    '', '*已独立验证 **0/1**，本轮待作答。*', '<!-- s2g-goal-view:end -->',
  ].join('\n');
  const question = '## 第一轮\n\n### 问题 1：' + title + '\n\n' + task;
  const pending = '\n（整课所有轮次通过后由导师填写）';
  const files = {
    '00-课程路线.md': route,
    [folder + '/01_教学引导.md']: [heading + '教学引导', panel, '## 分轮教学文档', '- [第一轮：' + title + '](第1轮_教学引导.md)'],
    [folder + '/第1轮_教学引导.md']: [heading + '第一轮', '## 示范', example, question],
    [folder + '/01_学生回答.md']: [heading + '学生回答', panel, question, '**我的回答**\n', '---',
      '## 最终复评结果' + pending, '---', '## 正确答案与解析' + pending],
  };
  const answerText = files[folder + '/01_学生回答.md'].join('\n\n') + '\n';
  const { questions, round } = parseQuestions(answerText);
  const q = questions[0];
  if (questions.length !== 1 || round !== '第一轮' || q.incompleteFence || q.answer.value ||
      !q.prompt.includes(task)) throw Error('题面未能完整载入作答区');
  return { updated, folder, files };
}

function publish(root, snapshot, raw) {
  const lesson = parseLesson(raw);
  const { updated, folder, files } = renderLesson(snapshot.docs[profile], lesson);
  const dir = path.join(root, study);
  const destination = path.join(root, subjects, lesson.subject);
  const target = path.join(root, profile);
  const check = () => {
    if (JSON.stringify(inspect(root)) !== JSON.stringify(snapshot) ||
        !fs.lstatSync(path.join(root, '学科包', lesson.pack + '.md')).isFile()) throw Error('学习目录已变化');
  };
  check();
  // Stage off the course tree. Publish the complete subject first and the
  // handoff last, with no asynchronous gap between revalidation and rename.
  const stage = fs.mkdtempSync(path.join(dir, '.stg-lesson-'));
  const staging = path.join(stage, lesson.subject);
  const temp = path.join(stage, '00-学习档案.md');
  let moved = false;
  try {
    fs.mkdirSync(staging);
    fs.mkdirSync(path.join(staging, folder));
    for (const [name, lines] of Object.entries(files)) {
      fs.writeFileSync(path.join(staging, name), lines.join('\n\n') + '\n', { flag: 'wx' });
    }
    fs.writeFileSync(temp, updated, { flag: 'wx' });
    check();
    fs.renameSync(staging, destination);
    moved = true;
    fs.renameSync(temp, target);
  } catch (error) {
    if (moved) fs.renameSync(destination, staging);
    fs.rmSync(stage, { recursive: true, force: true });
    throw error;
  }
  // The two renames already committed the lesson. A leftover empty staging
  // directory should never cause a second attempt to publish the same work.
  try { fs.rmdirSync(stage); }
  catch (error) { console.warn('First lesson temporary folder:', error.message); }
}

module.exports = { prepareLesson, lessonText, joinLesson, parseLesson };
