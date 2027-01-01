"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.REVISION_HEADING = exports.TAIL_PATTERN = exports.MENTOR_HEADING = exports.QUESTION_PATTERN = exports.ROUND_PATTERN = void 0;
exports.roundLabel = roundLabel;
exports.roundToken = roundToken;
exports.roundKey = roundKey;
exports.roundNumber = roundNumber;
exports.lessonRef = lessonRef;
exports.lessonPosition = lessonPosition;
exports.selectionExcerpt = selectionExcerpt;
exports.evidenceText = evidenceText;
exports.handoffSection = handoffSection;
exports.tableRows = tableRows;
exports.fieldName = fieldName;
exports.readFields = readFields;
exports.completion = completion;
exports.countProgress = countProgress;
exports.progressRatio = progressRatio;
exports.changedAnswer = changedAnswer;
exports.ROUND_PATTERN = /第\s*[一二三四五六七八九十\d]+\s*轮|费曼(?:诊断)?轮|摸底轮|^(?:Round\s+\d+|Feynman round|Placement round)\b/i;
exports.QUESTION_PATTERN = /(?:问题|题目|练习题|^(?:Feynman round\s*·\s*)?Question\s+)\s*(\d+)/i;
exports.MENTOR_HEADING = /评估|解析|复评|导师(?:反馈|评价|评语|批注|点评|讲解|建议)|^(?:反馈|点评|评语)|^(?:(?:Tutor|Round\s+\d+)\s*(?:[·:—-]\s*)?)?(?:Assessment|Re-?assessment|Feedback|Review)\b/i;
exports.TAIL_PATTERN = /最终复评|正确答案|^(?:Final Re-?assessment|Correct Answers?|Answer Key)\b/i;
// A record of earlier answers being revised, such as "第一轮修订（问题 1、问题 2）".
// A question whose own title mentions revising is still a question.
exports.REVISION_HEADING = /^(?:(?:第\s*[一二三四五六七八九十\d]+\s*轮|Round\s+\d+)\s*[·:：—-]?\s*)?(?:(?:学生|我的|student|my)\s*)?(?:(?:修订|订正|改正|修改)(?:稿|版|记录|答案|作答|内容)?|revisions?|revised answers?)\s*(?:$|[（(：:·—-])/i;
// Keep the original language and numbering in draft labels. Compare by key only.
function roundLabel(token) {
    return token.replace(/\s+/g, /^[a-z]/i.test(token) ? ' ' : '');
}
function roundToken(value) {
    const text = String(value ?? '').trim();
    return roundLabel(text.match(exports.ROUND_PATTERN)?.[0] ?? '');
}
function roundKey(value) {
    const token = roundToken(value);
    const english = token.match(/^Round (\d+)$/i);
    if (english)
        return '第' + Number(english[1]) + '轮';
    if (/^Feynman round$/i.test(token))
        return '费曼轮';
    if (/^Placement round$/i.test(token))
        return '摸底轮';
    const digits = token.match(/^第(.+)轮$/)?.[1];
    if (!digits)
        return token;
    const digit = (s) => '一二三四五六七八九'.indexOf(s) + 1;
    const [tens, ones] = digits.split('十');
    const n = /^\d+$/.test(digits) ? Number(digits)
        : ones === undefined ? digit(tens) : (tens ? digit(tens) : 1) * 10 + (ones ? digit(ones) : 0);
    return n > 0 ? '第' + n + '轮' : token;
}
function roundNumber(value) {
    const number = roundKey(value).match(/^第(\d+)轮$/);
    return number ? Number(number[1]) : null;
}
function lessonRef(value) {
    const text = (value ?? '').replace(/[`*]/g, '').trim();
    const match = /#\s*(\d+)/.exec(text);
    if (!match)
        return undefined;
    const subject = text.slice(0, match.index).replace(/[|\s]+/g, '');
    return { subject: subject || undefined, num: Number(match[1]) };
}
// An unqualified handoff is a legacy single-subject profile. A qualified one
// must never compare the learner's position against another subject's lessons.
function lessonPosition(current, lesson) {
    if (current.subject && current.subject !== lesson.subject)
        return 'other';
    return lesson.num < current.num ? 'earlier' : lesson.num === current.num ? 'current' : 'later';
}
function selectionExcerpt(selection, branch = false) {
    if (typeof selection !== 'string')
        return { text: '', truncated: false };
    const limit = branch ? 1200 : 2400;
    if (selection.length <= limit)
        return { text: selection, truncated: false };
    // UTF-16 slice boundaries may split a supplementary character.
    const end = /[\uD800-\uDBFF]/.test(selection[limit - 1]) ? limit - 1 : limit;
    return { text: selection.slice(0, end), truncated: true };
}
// Keep line positions while excluding examples and saved student prose. A run
// shorter than the opening delimiter, or made of the other character, is data.
function evidenceText(source) {
    let fence = '', comment = false;
    return source.split(/\r?\n/).map(line => {
        if (comment || (!fence && /^ {0,3}<!--/.test(line))) {
            comment = !line.includes('-->');
            return '';
        }
        const run = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
        if (fence) {
            if (run && run[1].startsWith(fence) && !run[2].trim())
                fence = '';
            return '';
        }
        if (!run)
            return line;
        fence = run[1];
        return '';
    }).join('\n');
}
// Supply visible lines only. Desktop readers also remove HTML and indented code
// with markdown-it, while the standalone CLI needs no Markdown dependency.
function handoffSection(visible) {
    const lines = visible.split(/\r?\n/);
    let start = -1, level = 0;
    for (let i = 0; i < lines.length; i++) {
        const match = lines[i].match(/^ {0,3}(#{1,6})[ \t]*(.+?)[ \t]*#*[ \t]*$/);
        if (!match)
            continue;
        if (start >= 0) {
            if (match[1].length <= level)
                return lines.slice(start, i).join('\n');
        }
        else if (/🚦|当前交接|^(?:Current handoff|Handoff status)\b/i.test(match[2])) {
            start = i + 1;
            level = match[1].length;
        }
    }
    return start < 0 ? null : lines.slice(start).join('\n');
}
function tableRows(block) {
    const rows = [];
    for (const line of block.split(/\r?\n/)) {
        if (!/^ {0,3}\|/.test(line))
            continue;
        const cells = [];
        let current = '';
        const text = line.trimEnd();
        for (let i = text.indexOf('|') + 1; i < text.length; i++) {
            const char = text[i];
            if (char === '\\' && text[i + 1] === '|') {
                current += '|';
                i++;
            }
            else if (char === '|') {
                cells.push(current.trim());
                current = '';
            }
            else
                current += char;
        }
        if (current)
            cells.push(current.trim());
        if (cells.length && !cells.every(cell => /^:?-+:?$/.test(cell)))
            rows.push(cells);
    }
    return rows;
}
const fieldNames = new Map(Object.entries({
    'current subject': '当前学科', subject: '学科', goal: '目标', 'protocol version': '协议版本',
    'current lesson': '当前课次', 'current course': '当前课次', lesson: '课次', course: '课程',
    'current round': '当前轮次', round: '轮次', 'current status': '当前状态', 'current progress': '当前进度',
    'teaching guide': '教学文档', 'study guide': '教学文档', 'teaching document': '教学文档',
    'answer document': '回答文档', 'student answers': '回答文档', 'student answer': '回答文档', 'answer sheet': '回答文档',
    topic: '知识点', unit: '知识点', 'knowledge point': '知识点', status: '状态',
    'mastery status': '掌握状态', 'completion status': '完成状态',
    assessed: '评估日期', 'assessment date': '评估日期', notes: '备注',
    item: '事项', 'evidence entry': '证据入口',
}));
function fieldName(raw) {
    const label = raw.replace(/[`*_]/g, '').trim().replace(/[：:]+$/, '').trim().replace(/\s+/g, ' ');
    // Unknown English labels include multi-word verdict columns.
    return fieldNames.get(label.toLowerCase()) ?? (/[a-z]/i.test(label) ? label : label.replace(/\s/g, ''));
}
// Older profile templates had no dedicated round row. Only accept an entire
// active-status phrase. A previous or proposed round is not current.
function activeRoundInStatus(status) {
    const text = (status ?? '').replace(/[*`]/g, '').trim();
    // A handoff may summarize passed rounds before naming the open one.
    const parts = text.split(/[；;]/).map(part => part.trim());
    while (parts.length > 1 && /^(?:第\s*[一二三四五六七八九十\d]+\s*轮|Round\s+\d+)/i.test(parts[0])
        && !/未通过|不通过|待|⚠|❌/.test(parts[0]) && /通过$|\bpassed$/i.test(parts[0]))
        parts.shift();
    const active = parts.join('；');
    const match = active.match(/^(?:正式)?(第\s*[一二三四五六七八九十\d]+\s*轮|Round\s+\d+)\s*(?:(?:独立变式)?已发布|published)?[\s,，:：·—-]*(?:待作答|等待(?:学生)?作答|已作答|待修订|待评估|awaiting (?:answer|revision|assessment))(?:[。.]?$|[，,；;])/i);
    if (match && /第\s*[一二三四五六七八九十\d]+\s*轮|\bRound\s+\d+\b|下一轮|next round|已通过|已结束|completed/i.test(active.slice(match[0].length)))
        return null;
    return match ? roundLabel(match[1]) : null;
}
function readFields(section, cleanRound = (value) => value || null) {
    const rows = tableRows(section).filter(row => row.length > 1)
        .map(([name, ...cells]) => ({ name: fieldName(name), text: cells.join('|').trim() }))
        .filter(row => !/其他|并行|下(?:一|个)|上(?:一|个)|建议/.test(row.name));
    function field(...aliases) {
        for (const alias of aliases) {
            const row = rows.find(r => r.name === alias);
            if (row)
                return row.text;
        }
        // Annotated Chinese fields occur in older profiles. English names must be exact.
        for (const alias of aliases) {
            const row = rows.find(r => r.name.startsWith(alias + '（') || r.name.startsWith(alias + '('));
            if (row)
                return row.text;
        }
        return null;
    }
    const status = field('当前进度', '当前状态', '状态', '进展');
    const round = cleanRound(field('当前轮次', '轮次', '当前轮')) ?? activeRoundInStatus(status);
    return {
        subject: field('当前学科', '当前科目', '学科'),
        lesson: field('当前课次', '当前课程', '课次', '课程'),
        round,
        guide: field('教学文档', '教学引导', '教学引导文档'),
        answer: field('回答文档', '学生回答', '学生回答文档', '作答文档'),
        status,
    };
}
// A saved answer is never a verdict. Unknown remains different from assessed.
function completion(raw) {
    const status = (raw ?? '').replace(/[`*_]/g, '').trim();
    if (!status || /[<>]|尚未记录|待填写|待补充/.test(status))
        return null;
    if (/^✅\s*掌握(?:$|[\s，。；（(·])/.test(status))
        return true;
    const value = status.replace(/^[\s✅⚠️⏳🟢🔴🟡]+/u, '');
    if (/^(?:已掌握|已完成|全部通过|mastered|completed|all passed)(?:$|[\s，。；,.;:（(·])/i.test(value))
        return true;
    if (/^(?:未掌握|未完成|未评估|待评估|未开始|进行中|部分掌握|待作答|尚未作答|暂停|挂起|待复评)/.test(value))
        return false;
    if (/^(?:not mastered|partially mastered|not started|in progress|not assessed|awaiting (?:review|answers?)|paused)\b/i.test(value))
        return false;
    return null;
}
function countProgress(units) {
    let mastered = 0, unknown = 0;
    for (const unit of units) {
        if (unit.complete === true)
            mastered++;
        if (unit.complete === null)
            unknown++;
    }
    return { mastered, unknown, total: units.length };
}
function progressRatio(mastered, total) {
    if (!Number.isSafeInteger(mastered) || !Number.isSafeInteger(total)
        || total < 1 || mastered < 0 || mastered > total) {
        throw new Error('Progress requires integer counts: 0 <= mastered <= total, total >= 1.');
    }
    return mastered / total;
}
function changedAnswer(value, saved) {
    const text = value.replace(/\r\n?/g, '\n').trim();
    return text.length > 0 && text !== saved.replace(/\r\n?/g, '\n').trim();
}
