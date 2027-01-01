"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.roundLabel = exports.roundKey = exports.REVISION_HEADING = exports.TAIL_PATTERN = exports.MENTOR_HEADING = exports.QUESTION_PATTERN = exports.ROUND_PATTERN = void 0;
exports.tokenize = tokenize;
exports.parseQuestions = parseQuestions;
exports.appendQuestionAttempts = appendQuestionAttempts;
exports.appendAnswers = appendAnswers;
// Both workbenches use this parser. Token maps refer to offsets in the original source.
const MarkdownIt = require("markdown-it");
const learning_core_cjs_1 = require("./learning-core.cjs");
Object.defineProperty(exports, "ROUND_PATTERN", { enumerable: true, get: function () { return learning_core_cjs_1.ROUND_PATTERN; } });
Object.defineProperty(exports, "QUESTION_PATTERN", { enumerable: true, get: function () { return learning_core_cjs_1.QUESTION_PATTERN; } });
Object.defineProperty(exports, "MENTOR_HEADING", { enumerable: true, get: function () { return learning_core_cjs_1.MENTOR_HEADING; } });
Object.defineProperty(exports, "TAIL_PATTERN", { enumerable: true, get: function () { return learning_core_cjs_1.TAIL_PATTERN; } });
Object.defineProperty(exports, "REVISION_HEADING", { enumerable: true, get: function () { return learning_core_cjs_1.REVISION_HEADING; } });
Object.defineProperty(exports, "roundKey", { enumerable: true, get: function () { return learning_core_cjs_1.roundKey; } });
Object.defineProperty(exports, "roundLabel", { enumerable: true, get: function () { return learning_core_cjs_1.roundLabel; } });
const md = new MarkdownIt({ html: true });
const ANSWER_MARKER = /^ {0,3}\*\*(?:(?:学生作答|(?:我的|你的|学生)?(?:回答|代码))[^*\n]*|(?:我的|你的|学生)?答案[：:]?|Student answer\s*·[^*\n]*|(?:My|Your|Student) (?:answer|code)\s*:?)\*\*[：:]?/im;
const isDivider = (token) => token.type === 'heading_open' && token.markup === '-';
function readQuestionBody(source, from, to) {
    const section = source.slice(from, to), lines = [0];
    for (const match of section.matchAll(/\n/g))
        lines.push(match.index + 1);
    const tokens = md.parse(section, {});
    let latest = null;
    let slot = null;
    let markerAt = section.length, end = section.length;
    for (let i = 0; i < tokens.length; i++) {
        const token = tokens[i];
        if (token.level !== 0 || !token.map)
            continue;
        const start = lines[token.map[0]];
        const inlineEnd = lines[tokens[i + 1]?.map?.[1] ?? token.map[1]] ?? section.length;
        // A trailing unpublished round can be an unterminated HTML comment.
        // Never append the student's input inside it.
        if (token.type === 'html_block' &&
            token.content.trimStart().startsWith('<!--') &&
            !token.content.includes('-->') &&
            i === tokens.length - 1) {
            end = start;
            break;
        }
        if (slot && ['hr', 'html_block', 'heading_open'].includes(token.type)) {
            slot.end ??= isDivider(token) ? inlineEnd : start;
        }
        if (token.type !== 'paragraph_open' && !isDivider(token))
            continue;
        // A prompt and an answer marker can occupy a single Markdown paragraph.
        // Look only at top-level prose, never at marker examples inside code.
        const inline = section.slice(start, inlineEnd);
        const feedback = inline.search(/^ {0,3}\*\*(?:导师(?:反馈|评估|评价|评语|点评|批注)|本轮评估|评估结果|复评结果|Tutor (?:feedback|assessment|re-?assessment|review)\b)[^*\n]*\*\*/im);
        if (feedback >= 0)
            end = start + feedback;
        const marker = (feedback >= 0 ? inline.slice(0, feedback) : inline).match(ANSWER_MARKER);
        if (!marker || marker.index === undefined) {
            if (feedback >= 0)
                break;
            continue;
        }
        markerAt = Math.min(markerAt, start + marker.index);
        if (slot)
            slot.end ??= start + marker.index;
        if (/^\s*\*\*(?:学生作答|Student answer)\s*·/i.test(marker[0])) {
            const fence = tokens[i + 3];
            if (fence?.type !== 'fence' || !fence.map || fence.level !== 0 || fence.info.trim() !== 'text')
                continue;
            const raw = section.slice(lines[fence.map[0]], lines[fence.map[1]] ?? section.length);
            const closing = new RegExp('^ {0,3}' + fence.markup[0] + '{' + fence.markup.length + ',}[ \\t]*(?:\\r?\\n)?$', 'm');
            const body = raw.slice(raw.indexOf('\n') + 1), close = body.search(closing);
            if (close < 0)
                continue;
            latest = {
                value: body
                    .slice(0, close)
                    .replace(/\r?\n$/, '')
                    .replace(/\r\n/g, '\n'),
                start: from + start + marker.index,
                end: from + (lines[fence.map[1]] ?? section.length),
                kind: 'saved',
            };
        }
        else {
            slot = { start: start + marker.index + marker[0].length };
            if (token.type === 'heading_open')
                slot.end = Math.min(end, inlineEnd);
        }
        if (feedback >= 0)
            break;
    }
    if (!latest && slot) {
        const value = section.slice(slot.start, slot.end ?? end).trim();
        const bodyTokens = md.parse(value, {}), singleFence = bodyTokens.length === 1 && bodyTokens[0].type === 'fence';
        const decoded = (singleFence ? bodyTokens[0].content.replace(/\n$/, '') : value).replace(/\r\n/g, '\n');
        const placeholder = /^(?:\s*\/\/\s*在这里写出完整代码\s*|\s*（(?:在这里填写|待填写)）\s*|<(?:保留空作答位置|Leave blank;)[^>]*>)$/i.test(decoded);
        latest = { value: placeholder ? '' : decoded, kind: 'legacy' };
    }
    const last = tokens.at(-1);
    let incompleteFence = false;
    if (last?.type === 'fence' && last.map && end === section.length) {
        const [first, after] = last.map;
        const closing = section.slice(lines[after - 1], lines[after] ?? section.length).trim();
        incompleteFence = after <= first + 1 || !closing.startsWith(last.markup) || !/^(?:`+|~+)$/.test(closing);
    }
    return {
        answer: latest || { value: '', kind: 'empty' },
        prompt: section
            .slice(0, Math.min(markerAt, end))
            .replace(/\r?\n---\s*$/, '')
            .trim(),
        end: from + end,
        incompleteFence,
    };
}
// Markdown token maps exclude headings inside comments, fenced code and quotes.
function tokenize(source) {
    return md.parse(source, {});
}
function parseQuestions(source, tokens = tokenize(source)) {
    const offsets = [0];
    for (const match of source.matchAll(/\n/g))
        offsets.push(match.index + 1);
    const headings = [];
    let listSection = false, sectionLevel = 0;
    for (let i = 0; i < tokens.length; i++) {
        const t = tokens[i];
        // STG uses "---" directly after a response as a separator. Markdown-it
        // interprets it as a Setext heading, which must not swallow that response.
        const headingText = t.type === 'heading_open' ? tokens[i + 1].content : '';
        const setext = isDivider(t) &&
            (ANSWER_MARKER.test(headingText) ||
                ![learning_core_cjs_1.ROUND_PATTERN, learning_core_cjs_1.QUESTION_PATTERN, learning_core_cjs_1.MENTOR_HEADING, learning_core_cjs_1.TAIL_PATTERN].some((pattern) => headingText.search(pattern) === 0));
        if (t.type === 'heading_open' && t.level === 0 && t.map && !setext) {
            const title = tokens[i + 1].content;
            const level = Number(t.tag.slice(1));
            if (level <= sectionLevel)
                listSection = false;
            if (/本轮题目|本轮练习/.test(title)) {
                listSection = true;
                sectionLevel = level;
            }
            headings.push({ title, start: offsets[t.map[0]], body: offsets[t.map[1]] ?? source.length, level });
        }
        else if ((t.type === 'paragraph_open' || setext) && t.level === 0 && t.map) {
            const raw = source.slice(offsets[t.map[0]], offsets[t.map[1]] ?? source.length);
            const q = raw.match(/^\*\*((?:问题|题目|练习题|Question\s+)\s*\d+[^*]*)\*\*[：:]?[ \t]*([^\r\n]*)/i);
            if (q)
                headings.push({
                    title: q[1],
                    prefix: q[2],
                    start: offsets[t.map[0]],
                    body: offsets[t.map[0] + 1] ?? source.length,
                    level: 6,
                });
        }
        else if (listSection && t.type === 'list_item_open' && t.level === 1 && t.map) {
            const raw = source.slice(offsets[t.map[0]], offsets[t.map[1]] ?? source.length);
            const q = raw.match(/^\s*(\d+)[.)]\s+(.*)/);
            if (q)
                headings.push({
                    title: `问题 ${q[1]}`,
                    prefix: q[2],
                    start: offsets[t.map[0]],
                    body: offsets[t.map[0] + 1] ?? source.length,
                    level: 6,
                });
        }
    }
    let round = '当前轮';
    const questions = [];
    let assessmentLevel = null;
    // Revisions filed under their own heading are history. Keep the section if it
    // has an answer field or introduces a question that was not asked before.
    const questionNumbers = (list) => list.flatMap((h) => Array.from(h.title.matchAll(/(?:问题|题目|练习题|Question)\s*(\d+)/gi), (m) => m[1]));
    const isRevisionRecord = (index) => {
        const h = headings[index];
        // "问题 2 修订" is a record only when this round already asked 问题 2.
        // "问题 3：修订一封邮件" keeps its colon and stays a question.
        const own = h.title.replace(/^(?:(?:问题|题目|练习题)\s*\d+\s*的?|Question\s*\d+)\s*(?=\S)/i, '');
        if (!learning_core_cjs_1.REVISION_HEADING.test(own))
            return false;
        const opensRound = (title) => learning_core_cjs_1.ROUND_PATTERN.test(title) && !learning_core_cjs_1.MENTOR_HEADING.test(title) && !learning_core_cjs_1.REVISION_HEADING.test(title);
        const from = own === h.title ? 0 : Math.max(0, headings.slice(0, index).map((other) => opensRound(other.title)).lastIndexOf(true));
        const after = headings.slice(index + 1).findIndex((other) => other.level <= h.level);
        const next = after < 0 ? headings.length : index + 1 + after;
        const asked = new Set(questionNumbers(headings.slice(from, index)));
        return (!ANSWER_MARKER.test(source.slice(h.body, headings[next]?.start ?? source.length)) &&
            questionNumbers(headings.slice(index, next)).every((number) => asked.has(number)));
    };
    for (let i = 0; i < headings.length; i++) {
        const h = headings[i];
        // Final result and answer-key sections belong to the tutor, including all
        // nested question headings. Round assessments are skipped until a peer section.
        // In "问题 1：解析函数", 解析 is part of the prompt, not a tutor section.
        const prefix = h.title.split(/[：:]/, 1)[0];
        const sectionTitle = learning_core_cjs_1.QUESTION_PATTERN.test(prefix) ? prefix : h.title;
        if (learning_core_cjs_1.TAIL_PATTERN.test(sectionTitle))
            break;
        if (assessmentLevel !== null) {
            if (h.level > assessmentLevel)
                continue;
            assessmentLevel = null;
        }
        if (learning_core_cjs_1.MENTOR_HEADING.test(sectionTitle) || isRevisionRecord(i)) {
            assessmentLevel = h.level;
            continue;
        }
        const r = learning_core_cjs_1.ROUND_PATTERN.exec(h.title);
        const q = learning_core_cjs_1.QUESTION_PATTERN.exec(h.title);
        if (r && (!q || r.index <= q.index))
            round = (0, learning_core_cjs_1.roundLabel)(r[0]);
        if (!q)
            continue;
        let end = source.length;
        for (let j = i + 1; j < headings.length; j++) {
            const next = headings[j];
            if (next.level <= h.level ||
                learning_core_cjs_1.QUESTION_PATTERN.test(next.title) ||
                learning_core_cjs_1.MENTOR_HEADING.test(next.title) ||
                learning_core_cjs_1.TAIL_PATTERN.test(next.title) ||
                isRevisionRecord(j)) {
                end = next.start;
                break;
            }
        }
        const body = readQuestionBody(source, h.body, end);
        const prompt = [h.prefix, body.prompt].filter(Boolean).join('\n');
        questions.push({
            id: String(h.start),
            number: q[1],
            title: h.title,
            round,
            prompt,
            start: h.start,
            end: body.end,
            answer: body.answer,
            ...(body.incompleteFence ? { incompleteFence: true } : {}),
        });
    }
    const latest = questions.at(-1)?.round;
    const latestKey = (0, learning_core_cjs_1.roundKey)(latest);
    return {
        questions,
        current: questions.filter((q) => (0, learning_core_cjs_1.roundKey)(q.round) === latestKey),
        round: latest || '当前轮',
    };
}
// Both Save and Submit use questions resolved against the exact source being
// edited. A blank field or an unchanged prefill never erases a prior attempt.
function appendQuestionAttempts(source, attempts, date = new Date()) {
    const updates = [];
    const nl = source.includes('\r\n') ? '\r\n' : '\n';
    for (const [q, value] of attempts) {
        const normalized = value.replace(/\r\n?/g, '\n');
        if (!(0, learning_core_cjs_1.changedAnswer)(normalized, q.answer.value))
            continue;
        if (q.incompleteFence)
            throw new Error('题目中的代码块尚未闭合，请先在完整文档中补齐。');
        let length = 3;
        for (const ticks of normalized.matchAll(/`+/g))
            length = Math.max(length, ticks[0].length + 1);
        const fence = '`'.repeat(length);
        const english = /^(?:Feynman round\s*·\s*)?Question\s+\d+/i.test(q.title);
        const time = date.toLocaleString(english ? 'en-GB' : 'zh-CN', { hour12: false });
        const label = english ? 'Student answer' : '学生作答';
        const section = source.slice(q.start, q.end);
        const trailing = section.match(/\r?\n[ \t]*---\s*$/);
        const position = trailing ? q.end - trailing[0].length : q.end;
        const insert = `\n\n**${label} · ${time}**\n\n${fence}text\n${normalized}\n${fence}\n\n`.replace(/\n/g, nl);
        updates.push({ position, insert });
    }
    updates.sort((a, b) => b.position - a.position);
    for (const u of updates)
        source = source.slice(0, u.position) + u.insert + source.slice(u.position);
    return source;
}
function appendAnswers(source, answers, date = new Date()) {
    const parsed = parseQuestions(source);
    if (!parsed.current.length || parsed.current.length > 3)
        throw new Error('无法识别 1–3 题的当前轮，请在源文档中作答。');
    const allowed = new Map(parsed.current.map((q) => [q.id, q]));
    const attempts = new Map();
    for (const [id, value] of Object.entries(answers)) {
        const question = allowed.get(id);
        if (!question || typeof value !== 'string' || !value.trim())
            throw new Error('题目已变化或答案为空，请重新加载。');
        attempts.set(question, value);
    }
    if (!attempts.size)
        throw new Error('请先填写至少一道题。');
    return appendQuestionAttempts(source, attempts, date);
}
