'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');
const {Workspace} = require('./workspace.cjs');
const {updateSettings} = require('./settings-store.cjs');
const {answerPathFor,findProfile} = require('./learning.cjs');
const {tokenize,parseQuestions} = require('./stg.cjs');
const {schedule} = require('./review-schedule.cjs');
const {worksheet,linkPending,digest} = require('./review-evidence.cjs');

const ratings = new Set(['again','assisted','hard','good','easy']);
async function readBook(file) {
  let raw;
  try { raw = await fs.readFile(file,'utf8'); }
  catch (error) {
    if (error.code === 'ENOENT') return {format:1, entries:{}};
    throw error;
  }
  const book = JSON.parse(raw);
  if (book?.format!==1 || !book.entries || typeof book.entries!=='object'||Array.isArray(book.entries))
    throw Error('Invalid review data');
  return book;
}
function answerFile(p) {
  return typeof p==='string' && answerPathFor(p)===p && !/(?:^|\/)(?:tests|模板|示例|docs|research|tools|[._][^/]*)(?:\/|$)/.test(p);
}
function collectFiles(nodes, files=[]) {
  for (const n of nodes) {
    if (n.children) collectFiles(n.children,files);
    else if (n.readable && answerFile(n.path)) files.push(n.path);
  }
  return files;
}
async function readProfile(workspace,tree) {
  const p=await findProfile(workspace,[],tree);
  return p ? {path:p,content:await workspace.readText(p)} : null;
}
function fromSource(p,content) {
  const tokens=tokenize(content);
  return worksheet({path:p,content,tokens,questions:parseQuestions(content,tokens)});
}
function evidenceKey(c,parts=c) { return digest([c.answer,parts.feedback,parts.solution,c.result,c.pending]); }
function practiceState(c,recorded,ref) {
  if (!recorded) return {};
  // An older entry can be read without rewriting the book. Its next explicit
  // update uses the full table, so subsequent edits invalidate it as usual.
  return recorded.ref===ref || (c.legacy && recorded.ref===evidenceKey(c,c.legacy)) ? recorded : {};
}
function present(c,book) {
  const ref = evidenceKey(c);
  const recorded = book.entries[c.id];
  // A new assessment or revised answer invalidates the old practice interval.
  const state = practiceState(c,recorded,ref);
  const flagged = !!c.pending || ['incorrect','partial','assisted'].includes(c.result);
  const enrolled = state.enrolled ?? (flagged || recorded?.enrolled === true);
  const {id,path,lesson,round,number,title,prompt,result} = c;
  return {id,path,lesson,round,number,title,prompt,result,enrolled,flagged,pending:!!c.pending,
    version:digest([ref,recorded]), due:state.due || 0, rating:state.rating || '',
    count:state.count||0, streak:state.streak||0, lapses:state.lapses||0,
    weak:enrolled && (flagged || !!state.lapses || !!state.help || state.rating==='hard') && (state.streak||0)<2};
}

function createReviewBook(active,directory,now=Date.now) {
  // Refreshes also fire for edits outside the answer sheets. Cache only this
  // workspace, cap the retained input, and always re-read before a user action.
  const maxCachedBytes = 16 * 1024 * 1024;
  let cacheRoot, cache = new Map(), generation = 0;
  function scope(root) {
    if (!root || root!==active.root) throw Error('Workspace changed');
    // Do not follow an import into another workspace halfway through a read.
    const workspace=new Workspace();
    workspace.root=root;
    return {workspace,file:path.join(directory,digest([root])+'.json')};
  }
  async function list(root) {
    const {workspace,file}=scope(root);
    const current=++generation;
    if (cacheRoot!==root) {
      cacheRoot=root;
      cache.clear();
    }
    const nextCache=new Map();
    let cachedBytes=0;
    const [tree,book]=await Promise.all([workspace.tree(),readBook(file)]);
    const profile=await readProfile(workspace,tree);
    const cards=[], unreadable=[];
    for (const p of collectFiles(tree.children)) {
      if (root!==active.root) throw Error('Workspace changed');
      const saved=cache.get(p);
      let result;
      try { result=await workspace.readTextIfChanged(p,saved?.signature); }
      catch { unreadable.push(p); continue; }
      const {content,signature,size}=result;
      const sheet=content===null?saved.sheet:fromSource(p,content);
      if (cachedBytes+size<=maxCachedBytes) {
        cachedBytes+=size;
        nextCache.set(p,{signature,sheet});
      }
      // Pending tasks belong to the current profile, never to the cached sheet.
      for(const c of sheet) cards.push({...c});
    }
    if (root!==active.root) throw Error('Workspace changed');
    if(current===generation)cache=nextCache;
    const unresolved=linkPending(profile,cards);
    const seen=new Set(), duplicate=new Set();
    for (const c of cards) {
      if (seen.has(c.id)) duplicate.add(c.id);
      seen.add(c.id);
    }
    const items=cards.filter(c=>!duplicate.has(c.id) && (c.answer || c.result || c.pending)).map(c=>present(c,book));
    return {items,unresolved,unreadable,duplicates:duplicate.size};
  }
  async function action(root, request) {
    const {workspace,file}=scope(root);
    const {path:p,id,version,type,rating}=request;
    if (!answerFile(p)||!['reveal','rate','add','remove'].includes(type)||
        (type==='rate'&&!ratings.has(rating))) throw Error('Invalid review action');
    async function current(book) {
      const [content,profile]=await Promise.all([workspace.readText(p),readProfile(workspace)]);
      const cards=fromSource(p,content);
      linkPending(profile,cards);
      const found=cards.filter(c=>c.id===id);
      if (active.root!==root||found.length!==1||present(found[0],book).version!==version)
        throw Error('REVIEW_CHANGED');
      return found[0];
    }
    if (type==='reveal') {
      const c=await current(await readBook(file));
      return {answer:c.answer,feedback:c.feedback.join('\n\n'),solution:c.solution.join('\n\n'),pending:c.pending || ''};
    }
    let result;
    await updateSettings(file,async book=>{
      const c=await current(book);
      const prev=book.entries[c.id];
      const ref=evidenceKey(c);
      const state=practiceState(c,prev,ref);
      const next={...state,ref,enrolled:type!=='remove'};
      if (type==='rate') {
        Object.assign(next,schedule(state,rating,now()),{rating,help:!!state.help||rating==='assisted'||rating==='hard'});
      }
      book.entries[c.id]=next;
      result=present(c,book);
      return book;
    },readBook);
    return result;
  }
  return {list,action};
}
module.exports={createReviewBook};
