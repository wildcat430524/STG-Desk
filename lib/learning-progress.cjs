"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getLearningProgress = getLearningProgress;
const path = require("node:path");
const MarkdownIt = require("markdown-it");
const learning_cjs_1 = require("./learning.cjs");
const learning_core_cjs_1 = require("./learning-core.cjs");
// Token inspection only. Never render HTML or count examples in comments.
const md = new MarkdownIt({ html: true });
const normalize = (p) => String(p || '').replace(/\\/g, '/');
const plain = (s) => String(s || '')
    .replace(/[*`_]/g, '')
    .trim();
const concrete = (s) => !!plain(s) && !/[<>]|尚未记录|待填写|待补充/.test(plain(s)) && !/^[-—–]+$/.test(plain(s));
// Token parsing ignores examples inside code fences and blockquotes.
function inspect(tokens) {
    const headings = [], tables = [];
    let section = '';
    let row = null, table = null;
    for (let i = 0; i < tokens.length; i++) {
        const t = tokens[i];
        if (t.type === 'heading_open' && t.level === 0) {
            const h = { title: plain(tokens[i + 1].content), level: Number(t.tag.slice(1)) };
            headings.push(h);
            if (h.level <= 2)
                section = h.title;
        }
        if (t.type === 'table_open' && t.level === 0) {
            table = { section, rows: [] };
            tables.push(table);
        }
        if (!table)
            continue;
        if (t.type === 'tr_open')
            row = [];
        if (t.type === 'inline' && row)
            row.push(plain(t.content));
        if (t.type === 'tr_close' && row) {
            table.rows.push(row);
            row = null;
        }
        if (t.type === 'table_close')
            table = null;
    }
    return { headings, tables };
}
function tableUnits(table) {
    const [header, ...rows] = table.rows;
    if (!header)
        return [];
    const status = header.findIndex((h) => /^(?:状态|掌握状态|完成状态|Status|Mastery status|Completion status)$/i.test(h));
    const identity = header.findIndex((h) => /^(?:课次|课程|课名|章节|单元|知识点|Lesson|Course|Chapter|Unit|Knowledge point|Topic)$/i.test(h));
    if (status < 0 || identity < 0)
        return [];
    return rows
        .filter((r) => concrete(r[identity]))
        .map((r) => ({ name: r[identity], complete: (0, learning_core_cjs_1.completion)(r[status]) }));
}
function routeUnits(doc) {
    const units = new Map();
    for (const h of doc.headings) {
        const m = h.title.match(/^#?(\d+)\s+(.+?)(?:[（(](?:状态|Status)[：:]\s*(.+?)[）)])?$/i);
        if (!m || !concrete(m[2]))
            continue;
        units.set(m[1], { name: m[2], complete: (0, learning_core_cjs_1.completion)(m[3]) });
    }
    if (units.size)
        return [...units.values()];
    return doc.tables.flatMap(tableUnits);
}
async function read(workspace, file) {
    if (!file)
        return null;
    try {
        const doc = await workspace.read(file);
        return inspect(doc.tokens ?? md.parse(doc.content, {}));
    }
    catch {
        return null;
    }
}
function display(units, scope, unit) {
    const { mastered, total, unknown } = (0, learning_core_cjs_1.countProgress)(units);
    if (unknown === total)
        return '尚未记录';
    const pending = unknown ? `（${unknown} ${unit}待记录）` : '';
    return `${scope} · ${mastered} / ${total} ${unit}已掌握${pending}`;
}
async function getLearningProgress(workspace, options = {}) {
    const { guidePath, answerPath, routePath } = options;
    const learning = options.learning ?? (await (0, learning_cjs_1.getLearningState)(workspace));
    const selected = normalize(guidePath || answerPath);
    const current = selected &&
        [learning.guidePath, learning.answerPath].some((p) => p && path.posix.dirname(normalize(p)) === path.posix.dirname(selected));
    const [guide, answer] = await Promise.all([read(workspace, guidePath), read(workspace, answerPath)]);
    let round = null, status = null;
    for (const doc of [guide, answer]) {
        if (!doc)
            continue;
        for (const h of doc.headings) {
            const match = h.title.match(learning_core_cjs_1.ROUND_PATTERN);
            if (match)
                round = match[0];
        }
        for (const table of doc.tables)
            for (const row of table.rows) {
                if (/^(?:课程状态|本课状态|当前进度|当前状态|Course status|Lesson status|Current progress|Current status)$/i.test(row[0]) &&
                    concrete(row[1]))
                    status = row[1];
            }
    }
    if (current) {
        round = learning.round || round;
        status = learning.status || status;
    }
    const chapter = [round, status].filter(Boolean).join(' · ') || '尚未记录';
    const subject = selected.match(/(?:^|\/)学科\/([^/]+)\//)?.[1] || learning.subject;
    const route = await read(workspace, routePath);
    const units = route ? routeUnits(route) : [];
    if (units.length)
        return { chapter, overall: display(units, subject || '课程路线', '课') };
    const profile = await read(workspace, learning.profilePath);
    const mastery = profile?.tables.filter((t) => /掌握|\bmastery\b/i.test(t.section)) || [];
    // The profile can contain several subjects; explicitly label the aggregate scope.
    const recorded = mastery.flatMap(tableUnits);
    const knowledge = mastery.some((t) => t.rows[0]?.some((name) => /^(知识点|Knowledge point|Topic)$/i.test(name)));
    return { chapter, overall: display(recorded, '学习档案', knowledge ? '项' : '课') };
}
