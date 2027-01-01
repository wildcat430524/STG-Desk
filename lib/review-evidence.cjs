'use strict';
const crypto = require('node:crypto');
const path = require('node:path').posix;
const markdown = require('markdown-it')({html:true});
const {analyzeAnswerRecords} = require('./answer-records.cjs');
const {describeFile} = require('./learning.cjs');
const {ROUND_PATTERN,roundKey} = require('./stg.cjs');
const {reviewMarker} = require('./review-markers.mjs');
const digest = parts => crypto.createHash('sha256').update(JSON.stringify(parts)).digest('hex');
const questionRef = /(?:问题|题目|练习题|第(?=\s*\d+\s*题)|\b(?:Q|Question)\s*#?)\s*(\d+)/i;
const normalize = text => text.replace(/\r\n/g,'\n').trim();

// Keep tutor evidence separate from the student's prose, examples and code.
// Older worksheets have no annotations. Only use unambiguous, scoped feedback.
function verdict(text) {
  // Earlier mistakes, quoted examples and negations are not current results.
  text = text.replace(/[“「][^”」\n]*[”」]/g,'')
    .split(/[，。；！？,;!\n]|\.\s+/)
    .filter(s=>!/(?:上次|此前|之前|曾经|上一轮|上一次|last time|previously|earlier attempt)/i.test(s)
      || /(?:这次|本次|现在|本轮|this time|now)/i.test(s))
    .join(' ')
    .replace(/(?:不|没有|没|无需|未|无)(?:需要|需|借助|依赖|依靠|用到|使用|用|经|靠|有)?(?:任何|额外|过|导师的?)?提示|without (?:an? |any )?(?:hints?|help)|(?:没有|并非|不是|并未)(?:答错|回答错误)|(?:不需要|无需)订正|\bnot (?:incorrect|assisted)\b/gi,'');
  if (/❌|答错|未通过|回答错误|\bincorrect\b/i.test(text)) return 'incorrect';
  if (/(?:经|借助|依靠|需要|依赖|在)(?:了|老师的?|导师的?|一次|两次|一次小)?提示|提示(?:后|下|才)|导师代改|after (?:a )?hint|with (?:a )?(?:hint|help)|\bassisted\b/i.test(text)) return 'assisted';
  if (/⚠|部分掌握|待复评|需(?:要)?(?:订正|修订|复查)|\bpartial(?:ly)?\b|(?:未能?|没有|没能|不算|并非|不是)(?:独立|自行)(?:完成|答对|做对|通过)|\bnot independently (?:correct|passed)\b/i.test(text)) return 'partial';
  if (/(?:独立|自行)(?:完成并通过|答对|做对|通过)|\bindependently (?:correct|passed)\b/i.test(text)) return 'independent';
  return '';
}

// Use Markdown's source ranges so escaped pipes, inline code, column alignment
// and the header survive. A rubric is scoped by its surrounding question.
// A question-by-question table instead carries its own row addresses.
function readTable(tokens,start,lines,scope,byNumber) {
  const [from,to]=tokens[start].map;
  const rows=[];
  let i=start,header=[];
  for (;i<tokens.length && tokens[i].type!=='table_close';i++) {
    if (tokens[i].type!=='tr_open') continue;
    const line=tokens[i].map[0],isHead=tokens[i+1].type==='th_open';
    const cells=[];
    for (++i;i<tokens.length && tokens[i].type!=='tr_close';i++) {
      if (tokens[i].type==='inline') cells.push(tokens[i].content);
    }
    if (isHead) { header=cells; continue; }
    const first=(cells[0]||'').replace(/\*/g,'').trim();
    const numberCell=first.match(ROUND_PATTERN)?.[0]===first ? cells[1] : first;
    const n=numberCell?.match(questionRef)?.[1] || numberCell?.trim().match(/^(\d+)$/)?.[1];
    rows.push({line,n,first,explicit:questionRef.test(first)||numberCell!==first,text:cells.join(' · ')});
  }
  const groups=new Map();
  const heading=header[0]?.replace(/\*/g,'').trim();
  // Preserve numeric question rows even with custom headers. Numbered steps
  // in a rubric, however, are local to that rubric.
  const rubric=/维度|步骤|指标|评分项|考察点|考查点|检查项|\b(?:steps?|criteria|criterion|dimensions?)\b/i;
  const localNumbers=rubric.test(heading) ||
    (/^(?:序号|编号|#|no\.?)$/i.test(heading) && rubric.test(header[1]));
  const numbered=rows.some(row=>row.n && (row.explicit || !localNumbers)) ||
    /^(?:题号|题目?编号|问题编号|question\s*(?:no\.?|#|number)|q#)$/i.test(heading);
  if (!numbered) {
    if (scope.length===1) groups.set(scope[0],{lines:lines.slice(from,to),previous:[]});
  } else {
    for (const row of rows) {
      if (!row.n) continue;
      const targets=byNumber(row.n,row.first);
      if (targets.length!==1) continue;
      const card=targets[0];
      if (!groups.has(card)) groups.set(card,{lines:lines.slice(from,from+2),previous:[]});
      const group=groups.get(card);
      group.lines.push(lines[row.line]);
      group.previous.push(row.text);
    }
  }
  return {end:i,groups};
}

function applyFeedback(block, candidates, answerKey=false, tableOwner=null) {
  if (!candidates.length) return;
  const tokens = markdown.parse(block,{});
  const byNumber = (number,where='') => {
    const round=where.match(ROUND_PATTERN)?.[0];
    return candidates.filter(c => c.number === number && (!round || roundKey(round)===roundKey(c.round)));
  };
  const marked = new Map();
  const field=answerKey?'solution':'feedback';
  let lines;
  let scope = candidates;
  let body = '', prose = '';
  function attach(targets, text, evidence=text) {
    if (targets.length !== 1 || !text.trim()) return;
    const card = targets[0];
    card[field].push(text.trim());
    card.legacy?.[field].push(text.trim());
    if (answerKey) return;
    const result = verdict(evidence);
    if (result) card.result = result;
  }
  function flush() { attach(scope, body, prose); body = prose = ''; }
  for (let i=0;i<tokens.length;i++) {
    const token=tokens[i];
    if (token.type==='fence' || token.type==='code_block') {
      const fence='~'.repeat((token.content.match(/~+/g)||[]).reduce((n,s)=>Math.max(n,s.length+1),3));
      body+='\n'+fence+token.info+'\n'+token.content+'\n'+fence+'\n';
      continue;
    }
    if (token.type === 'html_block' && token.level === 0) {
      const match = token.content.trim().match(reviewMarker);
      if (match && !answerKey) {
        const selected = byNumber(match[1]);
        if (selected.length === 1) marked.set(selected[0], match[2]);
      }
      continue;
    }
    if (token.type === 'table_open') {
      flush();
      lines ??= block.split(/\r\n?|\n/);
      const tableScope=tableOwner && scope===candidates ? [tableOwner] : scope;
      const table=readTable(tokens,i,lines,tableScope,byNumber);
      for (const [card,group] of table.groups) {
        // Older schedules were keyed on flattened numbered rows and omitted
        // unnumbered rubrics. Keep that representation only for migration.
        card.legacy ??= {feedback:[...card.feedback],solution:[...card.solution]};
        card.legacy[field].push(...group.previous);
        card[field].push(group.lines.join('\n'));
        if (!answerKey) for (const row of group.previous) card.result=verdict(row)||card.result;
      }
      i=table.end;
      continue;
    }
    if (token.type !== 'inline' || token.level > 3 || !['paragraph_open','heading_open'].includes(tokens[i-1]?.type)) continue;
    if (i===1 && tokens[0].type==='heading_open' && !questionRef.test(token.content)) continue;
    const plain = token.children.map(child=>child.type==='text'?child.content:
      ['softbreak','hardbreak'].includes(child.type)?'\n':'').join('').split('\n');
    for (const [index,line] of token.content.split('\n').entries()) {
      const label = line.replace(/^[\s*#-]+/,'');
      if (/^[（(](?:整课.*导师填写|待填写|待补充)[）)]$|^(?:待填写|待补充)$/.test(label)) continue;
      if (!answerKey && /^(?:本轮小结|本轮总结|总体评价|总体反馈|全轮总结|round summary|overall feedback)(?:[:：*]|$)/i.test(label)) {
        flush();
        scope=[];
        continue;
      }
      if (!answerKey && /^\s*\*\*(?:导师(?:反馈|复评|评估)|Tutor (?:feedback|re-?assessment|assessment))/i.test(line)) {
        flush();
        for (const [card,result] of marked) card.result=result;
        marked.clear();
        scope=candidates;
      }
      const ref = label.match(questionRef);
      if (ref && (tokens[i-1].type==='heading_open' || ref.index===0 || label.match(ROUND_PATTERN)?.index===0)) {
        flush();
        const grouped=/^\s*(?:[、,，]|和|与|及)\s*(?:问题|题目|Question)?\s*\d/i.test(label.slice(ref.index+ref[0].length));
        scope = grouped?[]:byNumber(ref[1],label.slice(0,ref.index));
        if (scope.length===1 && marked.has(scope[0]) && scope[0].feedback.length) {
          scope[0].result=marked.get(scope[0]);
          marked.delete(scope[0]);
        }
      }
      body += line+'\n';
      prose += (plain[index]||'')+'\n';
    }
  }
  flush();
  for (const [card, result] of marked) card.result = result;
}

function worksheet(doc) {
  const {rounds,finalReview,answerKey} = analyzeAnswerRecords(doc.content,doc.tokens);
  const lesson = describeFile(doc.path).lesson || path.dirname(doc.path).split('/').at(-1);
  const cards = [];
  for (const q of doc.questions.questions) {
    const prompt = normalize(q.prompt);
    const title = q.title.trim();
    if (!prompt && !title.replace(questionRef,'').replace(/[\s:：·-]/g,'')) continue;
    // Parser IDs are character offsets. Editing an earlier answer shifts them.
    const id = digest([doc.path,roundKey(q.round),q.number,title,prompt]);
    cards.push({id,path:doc.path,lesson,title,prompt,round:q.round,number:q.number,start:q.start,end:q.end,
      answer:q.answer?.value?.trim() || '',result:'',feedback:[],solution:[]});
  }
  // A later, separate reassessment supersedes inline feedback on the attempt.
  for (const [i,c] of cards.entries()) {
    const tail = doc.content.slice(c.end, cards[i+1]?.start ?? doc.content.length);
    if (/^\s*\*\*(?:导师(?:反馈|评估|评语|复评|评价|点评|批注)|Tutor (?:feedback|assessment|re-?assessment|review))/i.test(tail)) {
      applyFeedback(tail.split(/\n#{1,6}\s/)[0], [c]);
    }
  }
  for (const r of rounds) {
    const group = cards.filter(c => c.start>=r.start && c.start<r.end);
    for (const s of r.mentorSections) {
      if (group.some(c=>c.start===s.start)) continue;
      const explicit = s.title.match(ROUND_PATTERN)?.[0];
      if (explicit && roundKey(explicit)!==roundKey(r.round)) continue;
      // A deeper feedback heading immediately under a question can own an
      // unnumbered table. A peer heading may summarize the entire round.
      const owner=group.find(c=>c.end===s.start);
      const level=owner && doc.content.slice(owner.start,owner.start+10).match(/^ {0,3}(#{1,6})\s/)?.[1].length;
      applyFeedback(s.content,group,false,level && s.level>level ? owner : null);
    }
  }
  if (finalReview) applyFeedback(finalReview.content,cards);
  if (answerKey) applyFeedback(answerKey.content,cards,true);
  return cards;
}

function pendingRows(profile) {
  const rows = [];
  const tokens = markdown.parse(profile.content,{});
  let active=false;
  for (const [i,token] of tokens.entries()) {
    if (token.type==='heading_open' && token.level===0 && (token.tag==='h1'||token.tag==='h2'||tokens[i+1]?.content.includes('⏳'))) {
      active=/⏳|待办|pending (?:reviews|tasks)/i.test(tokens[i+1]?.content);
    }
    if (!active || token.type!=='tr_open'||tokens[i+1]?.type!=='td_open') continue;
    const cells = [], links = [];
    for (let j=i+1; j<tokens.length&&tokens[j].type!=='tr_close';j++) {
      if (tokens[j].type!=='inline') continue;
      cells.push(tokens[j].content);
      for (const part of tokens[j].children || []) {
        if (part.type!=='link_open') continue;
        const href=part.attrGet('href');
        try { links.push(path.normalize(path.join(path.dirname(profile.path),decodeURIComponent(href.split(/[?#]/)[0])))); }
        catch { /* A malformed link cannot identify an answer. */ }
      }
    }
    if (!/复习|薄弱|复查|review/i.test(cells.join(' ')) || cells.some(s=>/^(?:✅|已完成|已解决|已通过|取消|done\b|completed\b)/i.test(s.trim()))) continue;
    rows.push({links,text:cells.join(' · '),line:token.map[0]+1});
  }
  return rows;
}

function linkPending(profile, cards) {
  const unresolved = [];
  if (!profile) return unresolved;
  for (const {links,text,line} of pendingRows(profile)) {
    const round = text.match(ROUND_PATTERN)?.[0], number = text.match(questionRef)?.[1];
    const selected = cards.filter(c => links.includes(c.path) && (!round||roundKey(c.round)===roundKey(round)) && (!number||c.number===number));
    if (new Set(links.filter(p=>/学生回答\.(?:md|markdown)$/i.test(p))).size===1 && selected.length===1) selected[0].pending = text;
    else unresolved.push({path:profile.path,line,text});
  }
  return unresolved;
}
module.exports = {worksheet,linkPending,digest};
