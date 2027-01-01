import {i18n} from './i18n.js';
import {roundNumber} from './learning-flow.mjs';
import {renderStudyMarkdown} from './teaching-visual-desk.js';
import './review-book.css';

export function mountReviewBook({api, state, modal, closeModal, guarded, message, escape, renderMD, stageVariation, openSource}) {
  const $ = s=>document.querySelector(s);
  const label = (key,params)=>i18n.t(`recall.${key}`,params);
  const home = $('#home-reviews');
  let snapshot, root, filter, query, origin, revision=0, dispose=[], saveDraft, timer, draftWrite=Promise.resolve();
  let refreshTimer, dueTimer, invalid=false;
  const due = c=>c.enrolled && c.due<=Date.now();
  const weak = c=>c.weak;
  const source = c=>label('source',{lesson:c.lesson,round:c.round,n:c.number});
  const date = stamp=>new Date(stamp).toLocaleString(i18n.locale,{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
  const inRound = c=>c.path===origin?.path && (!origin.round || roundNumber(c.round)===origin.round);
  const location = c=>`<small title="${escape(c.path)}">${escape(source(c))}</small>`;
  const name = c=>c.title.replace(/^(?:问题|练习题|题目|Question)\s*\d+\s*[:：·—-]?\s*/i,'') || c.prompt.split('\n').find(l=>l.trim()) || c.title;
  function refreshHome() {
    if (!snapshot || root!==state.workspace?.root) {
      home.querySelector('small').textContent=label('loading');
      return;
    }
    const {items}=snapshot;
    const count=items.filter(due).length;
    const hint=label('counts',{due:count,weak:items.filter(weak).length});
    home.querySelector('small').textContent=hint;
    home.classList.toggle('is-due',count>0);
    const badge=$('#tree [data-recall=book] small');
    if(badge){
      badge.textContent=String(count);
      badge.classList.toggle('hidden',!count);
      badge.parentElement.title=hint;
    }
    clearTimeout(dueTimer);
    const now=Date.now();
    const next=items.reduce((at,c)=>c.enrolled&&c.due>now?Math.min(at,c.due):at,Infinity);
    if(Number.isFinite(next)) dueTimer=setTimeout(refreshHome,Math.min(86400000,next-now+50));
  }
  async function load() {
    const current=++revision;
    root=state.workspace.root;
    const data=await api.reviewList(root);
    if (current!==revision || state.workspace?.root!==root) return false;
    snapshot=data;
    invalid=false;
    refreshHome();
    return true;
  }
  function invalidate() {
    clearTimeout(refreshTimer);
    invalid=true;
    const current=++revision;
    if(root!==state.workspace?.root) snapshot=null;
    // Coalesce tutor writes. An open exercise keeps its original version for
    // the optimistic concurrency check at reveal/rating time.
    refreshTimer=setTimeout(async()=>{
      if(current!==revision || $('#review-sheet'))return;
      try { await load(); }
      catch (e) { home.querySelector('small').textContent=label('changed');message(e.message,true); }
    },450);
  }
  function cleanup(closing=false) {
    for (const stop of dispose.splice(0)) stop?.();
    clearTimeout(timer);
    saveDraft?.();
    saveDraft=null;
    if (closing && invalid) invalidate();
  }
  function show(title,html,actions,refresh) {
    cleanup();
    modal(title,`<div id="review-sheet">${html}</div>`,actions,'',{refresh});
    $('#modal-body').scrollTop=0;
    return $('#review-sheet');
  }
  function action(c,type,rating) {
    return api.reviewAction(root,{id:c.id,path:c.path,version:c.version,type,rating});
  }
  function run(task) {
    return guarded(async()=>{
      try { await task(); }
      catch(e) {
        if (!String(e.message).includes('REVIEW_CHANGED')) throw e;
        message(label('stale'),true);
        invalid=true;
        if ($('#review-sheet')) await open(origin);
      }
    });
  }
  function renderList(notice='') {
    const {items,unresolved,unreadable,duplicates}=snapshot;
    const filters={...(origin?{current:inRound}:{}),due,weak,book:c=>c.enrolled,all:()=>true};
    const tabs=Object.keys(filters).map(key=>`<button type="button" data-filter="${key}" aria-pressed="${key===filter}">${label(key)} <span>${items.filter(filters[key]).length}</span></button>`).join('');
    const pending=unresolved.length?`<details class="review-pending"><summary>${label('lookup')} (${unresolved.length})</summary>${unresolved.map((row,i)=>`<button data-pending="${i}">${escape(row.text)} · ${label('more')}</button>`).join('')}</details>`:'';
    const skipped = unreadable.length+duplicates;
    const sheet=show(label('open'),`
      <nav class="review-tabs">${tabs}</nav>
      <input type="search" id="review-query" value="${escape(query)}" placeholder="${label('filter')}" aria-label="${label('filter')}">
      <div class="review-notice" role="status">${escape(notice)}</div>
      <div id="review-list"></div>
      ${pending}
      ${skipped?`<p>${label('skipped',{n:skipped})}</p>`:''}
      <details class="review-help"><summary>${label('self')}</summary><p>${label('help')}</p></details>`,
      [{label:i18n.t('common.close'),action:closeModal}],()=>renderList(notice));
    const start=document.createElement('button');
    start.className='primary';
    start.id='review-start';
    start.textContent=label('start');
    $('#modal-actions').append(start);
    function paint() {
      const needle=query.trim().toLocaleLowerCase();
      const visible=items.filter(c=>filters[filter](c) && (!needle||[source(c),c.title,c.prompt,c.path].join(' ').toLocaleLowerCase().includes(needle)));
      visible.sort((a,b)=>Number(due(b))-Number(due(a))||Number(b.weak)-Number(a.weak)||Number(b.enrolled)-Number(a.enrolled)||a.due-b.due);
      start.hidden=!visible.length;
      start.disabled=!visible.length;
      start.onclick=()=>run(()=>practice(visible[0]));
      const next=items.filter(c=>c.enrolled).sort((a,b)=>a.due-b.due)[0];
      const empty=needle?label('none'):!items.length?label('empty'):filter==='weak'?label('noWeak'):filter==='current'?label('hint'):
        filter==='due' && next ? label('caught')+' · '+label('next',{date:date(next.due)}) : label('emptyBook');
      $('#review-list').innerHTML=visible.map(c=>{
        const reason=c.result?label('outcome',{status:label(c.result)}):c.pending?label('pending'):c.enrolled?label('manual'):'';
        const when=c.enrolled?(due(c)?label('now'):date(c.due)):'';
        const last=c.rating?label('last',{last:label(c.rating)}):'';
        return `<article class="review-row" data-result="${c.result}">
          <button data-practice="${c.id}">${location(c)}<strong>${escape(name(c))}</strong>
          <span><em>${reason}</em>${[last,when].filter(Boolean).map(escape).join(' · ')}</span></button>
          <button data-toggle="${c.id}">${label(c.enrolled?'remove':'add')}</button>
        </article>`;
      }).join('')||`<p class="review-empty">${empty}</p>`;
    }
    $('#review-query').oninput=e=>{query=e.target.value;paint();};
    sheet.onclick=e=>{
      const b=e.target.closest('button');
      if (!b) return;
      const d=b.dataset;
      run(async()=>{
        if (d.filter) {filter=d.filter;renderList();return;}
        if (d.pending!==undefined) {closeModal(); await openSource(unresolved[Number(d.pending)]);return;}
        const c=items.find(item=>item.id===(d.practice||d.toggle));
        if (!c) return;
        if (d.practice) {await practice(c);return;}
        const updated=await action(c,c.enrolled?'remove':'add');
        Object.assign(c,updated);
        refreshHome();
        if (sheet.isConnected) renderList();
      });
    };
    paint();
  }
  async function open(context=null) {
    origin=context;
    query='';
    clearTimeout(refreshTimer);
    if ((invalid || !snapshot || root!==state.workspace.root) && !await load()) return;
    filter=origin?'current':snapshot.items.some(due)?'due':snapshot.items.some(c=>c.enrolled)?'book':'all';
    renderList();
  }
  async function practice(c) {
    const key=':practice/'+c.id;
    const list=$('#review-sheet');
    await draftWrite;
    const draft=await api.draftGet(key);
    if (!list?.isConnected || root!==state.workspace?.root) return;
    let revealed=null, value=draft?.content || '', dirty=false;
    function paint() {
      const actions=[{label:label('list'),action:()=>renderList()}];
      if (!revealed) {
        actions.push({label:label('mix'),action:async()=>{
          await stageVariation(label('variation',{source:source(c),title:c.title,prompt:c.prompt}));
          closeModal();
        }});
      }
      const sheet=show(label('practice'),`
        <div class="review-context">${location(c)}</div>
        <h3>${escape(c.title)}</h3>
        <div class="markdown-body" id="review-task"></div>
        <label for="review-entry">${label('entry')}</label>
        <textarea id="review-entry" rows="4" spellcheck="false" placeholder="${label('placeholder')}" ${revealed?'readonly':''}>${escape(value)}</textarea>
        <small id="review-draft" role="status"></small>
        ${revealed ? `<div id="review-diff"><div><h4>${label('previous')}</h4>
          <pre></pre><small>${label('compare')}</small></div>
          <div><h4>${label('feedback')}</h4>
          <div class="markdown-body" id="review-feedback"></div>
          ${c.result?`<small>${label('outcome',{status:label(c.result)})}</small>`:''}
          </div></div>
          ${c.rating?`<p>${label('history',{last:label(c.rating),n:c.streak})}</p>`:''}
          <p class="review-policy">${label('self')}</p>`:''}`,actions,paint);
      const field=$('#review-entry');
      field.value=value;
      dispose.push(renderStudyMarkdown($('#review-task'),c.prompt,c.path,renderMD));
      if (!revealed) {
        const compare=document.createElement('button');
        compare.className='primary';
        compare.id='review-reveal';
        const updateLabel=()=>{compare.textContent=label(value.trim()?'reveal':'forgot');};
        updateLabel();
        compare.onclick=()=>run(async()=>{
          const evidence=await action(c,'reveal');
          if (!sheet.isConnected) return;
          revealed=evidence;
          paint();
        });
        $('#modal-actions').append(compare);
        saveDraft=()=>{
          if (!dirty || root!==state.workspace?.root) return;
          dirty=false;
          draftWrite=value?api.draftPut(key,{content:value,baseVersion:c.version}):api.draftRemove(key);
          draftWrite.then(()=>{if (sheet.isConnected&&!dirty) $('#review-draft').textContent=value?label('draft'):'';})
            .catch(e=>{dirty=true;message(e.message,true);});
        };
        field.oninput=()=>{
          value=field.value;
          dirty=true;
          updateLabel();
          $('#review-draft').textContent='';
          clearTimeout(timer);
          timer=setTimeout(saveDraft,300);
        };
        field.focus({preventScroll:true});
      } else {
        $('#review-diff pre').textContent=revealed.answer || '—';
        // Inline feedback may begin with the same heading as the comparison pane.
        const heading='**'+label('feedback')+'**\n';
        const comment=revealed.feedback.startsWith(heading) ? revealed.feedback.slice(heading.length) : revealed.feedback;
        const feedback=[comment,revealed.pending,revealed.solution&&'**'+label('solution')+'**\n\n'+revealed.solution].filter(Boolean).join('\n\n');
        if (feedback) dispose.push(renderStudyMarkdown($('#review-feedback'),feedback,c.path,renderMD));
        else $('#review-feedback').textContent=label('missing');
        const choices=value.trim()?['again','assisted','hard','good','easy']:['again'];
        const footer=$('#modal-actions');
        footer.insertAdjacentHTML('beforeend',`<div id="review-ratings" role="group" aria-label="${label('rate')}">
          ${choices.map(k=>`<button data-rate="${k}">${label(k)}</button>`).join('')}</div>`);
        $('#review-ratings').onclick=e=>{
          const rating=e.target.closest('[data-rate]')?.dataset.rate;
          if (!rating) return;
          run(async()=>{
            const updated=await action(c,'rate',rating);
            Object.assign(c,updated);
            refreshHome();
            if (root===state.workspace?.root) await api.draftRemove(key);
            if (sheet.isConnected) renderList(label('queued',{date:date(updated.due)}));
          });
        };
        $('#review-diff').scrollIntoView({block:'nearest'});
        $('[data-rate]').focus({preventScroll:true});
      }
    }
    paint();
  }
  home.onclick=()=>run(()=>open());
  function flush() {clearTimeout(timer);saveDraft?.();return draftWrite;}
  return {open,cleanup,invalidate,refreshHome,flush};
}
