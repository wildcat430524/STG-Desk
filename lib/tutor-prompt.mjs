function selectionExcerpt(selection, branch = false) {
    if (typeof selection !== 'string') return { text: '', truncated: false };
    const limit = branch ? 1200 : 2400;
    if (selection.length <= limit) return { text: selection, truncated: false };
    // Do not split a UTF-16 surrogate pair when shortening a quote.
    const end = /[\uD800-\uDBFF]/.test(selection[limit - 1]) ? limit - 1 : limit;
    return { text: selection.slice(0, end), truncated: true };
}

// These drafts stay editable. The learner chooses when to send them.
const requests = {
    start: [
        '有具体问题先解答。请先在对话里用另一个例子示范，给我能马上试的小任务，说明练什么、交什么、怎样算做到，再保存。若只练一件事且没有在学课，按单项练习发布正式第一轮，记录实际起点和单课路线，更新档案到待作答。',
        'Answer a specific question first. Show a different example and a task in chat before saving. Tell me what to share and how to check it. For a single task with no active lesson, publish formal Round 1 with a one-lesson route. Record the actual starting evidence and set the handoff to awaiting answer.',
    ],
    clarify: [
        '帮我理清我想在什么场景下独立做到什么。结合已有信息，每次只问一个影响起点的必要问题，等我回答，先不开课或改文件。',
        'Help me work out what I want to do independently and where I will use it. Ask one question at a time about what is still unclear. Wait for my reply without starting a lesson or editing files.',
    ],
    ask: [
        '请结合上下文解释下面这段话，用一个具体例子说明。仅答疑，不改学习记录。',
        'Explain this passage in context with an example. Leave my learning records unchanged.',
    ],
    branch: [
        '这是一条探索支线。请从引文出发，拆解背后的原理，最后说明它和主线的关系。不推进主线或写入学习档案。',
        'Explore the principles behind this passage and connect them back to the main lesson. Leave course progress and records unchanged.',
    ],
    hint: [
        '请只给这道题的下一步提示，先不要给出答案或评估，也不修改记录。',
        'Give me a hint for the next step, without revealing the answer, grading it or changing records.',
    ],
    assess: [
        '请重新读取本轮回答文件，按课程协议和任务标准正式评估所有适用维度，逐题追加证据与反馈。保留历次原答与反馈，不代答。分清实际看到的和我的自述。证据不足或未全部通过时留在本轮，说明还缺什么、下一次具体练哪一步。',
        'Read the saved answer file again. Formally assess each applicable dimension against the task criteria and course protocol. Append evidence and feedback per question. Preserve all prior attempts and feedback. Never answer for me. Distinguish what you observed from what I reported. If evidence is missing or any criterion is unmet, stay on this round and suggest one targeted retry.',
    ],
    review: [
        '请根据这一轮的原题、原答和反馈带我复习。知识点让我先回忆，实操让我换个条件再试一次。只在对话里练习，不改记录。',
        'Review this round’s questions, attempts and feedback with me. For a concept, let me recall it first. For a skill, let me try again with one changed condition. Practice in chat and leave records unchanged.',
    ],
    continue: [
        '请根据最近一次评估与学习档案安排下一步。还没做到的地方只改一个条件再练，缺证据就先补证据，不要直接跳到下一课。发布新一轮时，把同一道题写进分轮引导和作答区，在教学总入口加链接，更新档案的「当前轮次」。已有的题和原答请保留。',
        'Plan the next step using my latest assessment and learning record. For an unmet criterion, change one condition and let me retry that step. Ask for missing evidence before moving on. When publishing a new round, save the same task in the round guide and answer sheet, link it from the guide index and set Current round in my profile. Preserve previous work.',
    ],
};
export function tutorPrompt(intent, context = {}, locale = 'zh-CN') {
    const en = locale === 'en';
    const { goal, quote, lesson, round, guide, answer, profile, question } = context;
    const instruction = requests[intent][en ? 1 : 0];
    if (intent === 'clarify')
        return [goal?.trim(), instruction].filter(Boolean).join('\n\n');
    if (intent === 'start') {
        const protocol = en
            ? 'Follow the StepsToGreat teaching protocol and any course rules in this folder. Keep course material and student answers in separate Markdown files.'
            : '请遵循 StepsToGreat 教学协议和本目录的课程规则，教学引导与学生回答分别保存在对应的 Markdown 文件中。';
        return [String(goal || '').trim(), instruction, protocol].filter(Boolean).join('\n\n');
    }
    const fields = [
        [en ? 'Lesson' : '课程', lesson],
        [en ? 'Round' : '轮次', round],
        [en ? 'Question' : '题目', question],
        [en ? 'Source' : '原文', guide],
        [en ? 'Answers' : '作答', answer],
        [en ? 'Learning record' : '学习档案', profile],
    ]
        .filter(([, value]) => value)
        .map(([name, value]) => '- ' + name + ' · ' + value);
    const excerpt = selectionExcerpt(quote?.trim(), intent === 'branch');
    const note = excerpt.truncated
        ? en
            ? '(Excerpt only. See the source for the full passage.)'
            : '（选段较长，已附开头，完整内容见原文。）'
        : '';
    const cited = excerpt.text ? excerpt.text.replace(/\r\n?/g, '\n').replace(/^/gm, '> ') : '';
    return [instruction, fields.join('\n'), cited, note].filter(Boolean).join('\n\n');
}
