import {createVisualEditor} from './visual-editor';
import katex from 'katex';
import {editorIcon} from './editor-icons';
import {formulaBody,isDisplaySource,wrapFormula,renderFormula} from './editor-formula.mjs';
import {copyText} from './editor-rich.js';
import {mountAnswerEditor} from './answer-editor';
import {mountFocusMode} from './focus-mode';
import {renderProgressSummary} from './progress-view';
import {renderMentalModelsPage,openBlindRetellDialog} from './mental-models-view';
import {mountReviewBook} from './review-book';
import {tutorPrompt,roundNumber,createReadingPosition,mountQuoteActions} from './learning-flow.mjs';
import {renderStudyMarkdown} from './teaching-visual-desk.js';
import {recordInquiry} from './inquiry-map.js';
import {mountRoundNavigation} from './round-navigation';
import {mountModalFocus,mountRovingGroup,onEscape,isComposing} from './ui-interactions';
import {mountContents,mountLessonPicker,mountHomeShortcut} from './study-navigation';
import {i18n, localizeFormulaError} from './i18n.js';
import './progress-view.css';
import './workbench.css';

export function mountWorkbench({api,renderer,renderMD,resolveLink,escape,icon,highlight,registry,documentOnly=false}) {
  const $=s=>document.querySelector(s);
  const t=(key,params,fallback)=>i18n.t(key,params,fallback);
  const reading=createReadingPosition($('#editor'));
  let disposeProgress=null;
  const answerViews=new Map();
  function studyMarkdown(container,source,path){
    answerViews.get(container)?.();
    answerViews.set(container,renderStudyMarkdown(container,source,path,renderMD));
  }
  function closeProgress(){
    disposeProgress?.();
    disposeProgress=null;
    $('#progress-content').replaceChildren();
  }
  const translateFormulaError=error=>localizeFormulaError(error,t);
  const state={workspace:null,doc:null,description:null,answer:null,answerCache:null,answerTab:'current',answerEditing:false,answerSource:'',answerBaseContent:'',answerBaseVersion:null,answerRecords:null,parsedAnswerSource:null,documentWindow:null,dirty:false,answers:{},orphans:[],loading:false,busy:false,documents:[],learning:null,preferences:{fontSize:16,lineHeight:1.9,readingWidth:820,backupRetention:20}};
  let visual,sourceContent=null,draftTimer,draftWrites=Promise.resolve(),loadEpoch=0,page='document',progress={},models=[],detachedWindows=[],windowEvents=[],handlingWindowEvents=false,returningPaths=new Set(),modalRefresh=null;
  $('.workspace-actions').insertAdjacentHTML('afterbegin',`<button id="continue-learning" class="continue-learning hidden">${t('header.continue')} <span aria-hidden="true">→</span></button>`);
  $('#workspace-meta').insertAdjacentHTML('afterend','<small id="current-learning"></small>');
  $('.header-actions').insertAdjacentHTML('afterbegin',`<button id="preferences" class="header-button"><span data-i18n="pref.open">阅读设置</span></button>`);
  $('.doc-actions').insertAdjacentHTML('afterbegin','<span id="draft-status"></span>');
  $('.doc-actions').insertAdjacentHTML('beforeend',`<button id="document-popout" class="hidden" data-i18n-aria-label="doc.popout" data-i18n-title="doc.popoutTitle" title="${escape(t('doc.popoutTitle'))}"><span data-i18n="doc.popout">${escape(t('doc.popout'))}</span></button>`);
  $('.doc-actions').insertAdjacentHTML('beforeend',`<button id="insert-formula" data-i18n-aria-label="doc.formula" data-i18n-title="doc.formulaTitle" title="${escape(t('doc.formulaTitle'))}">${editorIcon('math')}<span data-i18n="doc.formula">${escape(t('doc.formula'))}</span></button>`);
  if(!documentOnly)$('.doc-actions').insertAdjacentHTML('beforeend',`<button id="blind-retell" data-i18n-aria-label="doc.retell" data-i18n-title="doc.retellTitle" title="${escape(t('doc.retellTitle'))}">${icon('<path d="M12 5a7 7 0 0 0-7 7c0 3 2 5 4 6v2h6v-2c2-1 4-3 4-6a7 7 0 0 0-7-7Z"/><path d="M9 22h6"/>',14)}<span data-i18n="doc.retell">${escape(t('doc.retell'))}</span></button>`);
  $('.doc-actions').insertAdjacentHTML('beforeend',`<button id="doc-history" data-i18n-title="study.docHistory" data-i18n-aria-label="study.docHistory" aria-label="${t('study.docHistory')}" title="${t('study.docHistory')}">${icon('<path d="M3 12a9 9 0 1 1 3 6.7M3 5v7h7M12 7v5l3 2"/>',16)}</button>`);
  $('#app').insertAdjacentHTML('afterend',`<div id="modal" class="modal-overlay hidden" role="dialog" aria-modal="true"><section class="modal-card"><header><div><span id="modal-eyebrow" class="eyebrow"></span><h2 id="modal-title"></h2></div><button id="modal-close" data-i18n-aria-label="modal.closeAria" aria-label="${escape(t('modal.closeAria'))}">×</button></header><div id="modal-body"></div><footer id="modal-actions"></footer></section></div>`);
  const modalFocus=mountModalFocus($('#modal'),()=>closeModal());
  const reviews=!documentOnly&&api?.reviewList?mountReviewBook({
    api,state,modal,closeModal,guarded,message,escape,renderMD,
    stageVariation:async text=>{
      if(homeView)await resumeWorkspace();
      await stageRequest(text,{intent:'variation'});
    },
    openSource:async row=>{
      if(homeView)await resumeWorkspace();
      await selectFile(row.path,{line:row.line});
    },
  }):null;
  mountRovingGroup($('#tree'));
  mountRovingGroup($('.answer-tabs'));
  mountRovingGroup($('#answer-question-nav'));
  const smallIcons={preferences:'<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="2" fill="white"/><circle cx="15" cy="17" r="2" fill="white"/>',save:'<path d="M5 3h12l4 4v14H3V3Z"/><path d="M7 3v6h10V3M7 21v-8h10v8"/>'};
  for(const [id,path] of Object.entries(smallIcons)){const button=$('#'+id);button.insertAdjacentHTML('afterbegin',icon(path,14)+' ');}
  $('#import>span').innerHTML=icon('<path d="M12 5v14M5 12h14"/>',17);
  const symbols={
    guide:'<path d="M3 5h5c3 0 4 2 4 3v13c0-2-2-3-5-3H3zm18 0h-5c-3 0-4 2-4 3v13c0-2 2-3 5-3h4Z"/>',
    answer:'<path d="M12 4H4v16h16v-8M10 14l1-4 8-8 3 3-8 8Z"/>',
    chapter:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
    overall:'<path d="M4 20V10m8 10V4m8 16v-7M2 20h20"/>',
    models:'<path d="m3 7 9-5 9 5-9 5zm0 5 9 5 9-5M3 17l9 5 9-5"/>',
    file:'<path d="M14 3H5v18h14V8Z"/><path d="M14 3v5h5M8 13h8M8 17h6"/>',
    folder:'<path d="M3 7V5h7l2 2h9v13H3Z"/>'
  };
  $('.document-title-wrap').insertAdjacentHTML('afterbegin',`
    <button id="contents-button" popovertarget="contents-menu" aria-haspopup="menu" aria-expanded="false" aria-controls="contents-menu" data-i18n-title="doc.contentsTitle" data-i18n-aria-label="doc.contentsTitle">
      ${icon('<path d="M9 5h12M9 12h12M9 19h12M3 5h1M3 12h1M3 19h1"/>',17)}<span data-i18n="doc.contents"></span>
    </button><div id="contents-menu" popover="auto" role="menu" data-i18n-aria-label="doc.contents"></div>`);
  mountContents({editor:$('#editor'),trigger:$('#contents-button'),menu:$('#contents-menu')});
  $('#choose-course').title=t('header.browse');
  $('#choose-course').setAttribute('data-i18n-title','header.browse');
  $('#browse-workspace').onclick=()=>state.workspace||recentFolders().length?guarded(chooseCourse):guarded(()=>importFolder());
  document.addEventListener('keydown',event=>{
    if(documentOnly||isComposing(event)||event.defaultPrevented||event.altKey||event.shiftKey)return;
    if(!(event.ctrlKey||event.metaKey)||event.key.toLowerCase()!=='k')return;
    if(document.querySelector('dialog[open],#modal:not(.hidden),:popover-open')||event.target.closest?.('#dsh-host'))return;
    event.preventDefault();guarded(chooseCourse);
  });

  mountFocusMode($('#document-focus'));
  let activeQuestionKey=null,activeSheet='',draftRevision=0,storedRevision=-1;
  const retellDrafts=new Map();
  let answerEditors=[];
  const answerLanguages=new Map();
  const setAnswerFocused=enabled=>{
    document.body.classList.toggle('answer-focused',enabled);
    $('#answer-focus').setAttribute('aria-pressed',String(enabled));
    $('#answer-focus').textContent=enabled?t('doc.answerBack'):t('doc.answerFocus');
  };
  $('#answer-focus').addEventListener('click',()=>setAnswerFocused(!document.body.classList.contains('answer-focused')));
  $('#document-focus').addEventListener('click',()=>setAnswerFocused(false));
  onEscape(()=>document.body.classList.contains('answer-focused'),()=>{setAnswerFocused(false);$('#answer-focus').focus({preventScroll:true});},100);

  function message(text,error=false){const box=$('#toast');box.textContent=text;box.className=`toast ${error?'error':''}`;clearTimeout(message.timer);message.timer=setTimeout(()=>box.classList.add('hidden'),5000);}
  async function guarded(task){if(state.busy)return;state.busy=true;document.documentElement.dataset.busy='true';try{await task();}catch(e){message(cleanError(e),true);}finally{state.busy=false;document.documentElement.dataset.busy='false';drainWindowEvents();}}
  function cleanError(e){return String(e.message||e).replace(/^Error invoking remote method '[^']+': (?:Error: )?/,'');}
  if(!documentOnly&&api){
    const picker=$('#tutor-provider');
    picker.onchange=async()=>{
      const next=picker.value;
      picker.disabled=true;
      try{await api.setTutorProvider(next);}
      catch(error){
        message(cleanError(error),true);
        const current=await api.dshState();
        picker.value=current.provider;
        picker.disabled=current.busy||current.switching||current.connecting;
      }
    };
  }
  function questionKey(q){return JSON.stringify([q.round,q.number,q.title,q.prompt]);}
  function answerValue(q){return state.answers[questionKey(q)]??q.answer?.value??'';}
  function hasAnswers(){const current=state.answer?.questions.current||[];return Object.entries(state.answers).some(([key,value])=>value!==(current.find(q=>questionKey(q)===key)?.answer?.value??''));}
  function text(){return sourceContent??state.doc?.content??'';}
  function sourceLineOffset(line){let offset=0;for(let n=1;n<line;n++){const next=text().indexOf('\n',offset);if(next<0)return text().length;offset=next+1;}return offset;}
  function answerSourceDirty(){return !!state.answer&&state.answerSource!==state.answer.content;}
  function recoveredEdits(record){return record&&record.content!==record.baseContent&&renderer.render(record.content.replace(/\r\n/g,'\n'))!==renderer.render((record.baseContent??'').replace(/\r\n/g,'\n'));}
  function dirtyState(){state.dirty=!!state.doc&&text()!==state.doc.content;api?.dirty(state.dirty||hasAnswers()||answerSourceDirty());const pending=state.dirty||hasAnswers()||answerSourceDirty();$('#save-status').textContent=pending?t('doc.unsaved'):t('doc.saved');$('#save-status').classList.toggle('unsaved',pending);}
  function scheduleDraft(){
    draftRevision++;
    clearTimeout(draftTimer);$('#draft-status').textContent='';
    draftTimer=setTimeout(()=>flushDraft().catch(e=>{message(cleanError(e),true);$('#draft-status').textContent=t('toast.draftFailed');}),250);
  }
  function flushDraft(){
    clearTimeout(draftTimer);draftWrites=draftWrites.catch(()=>{}).then(persistInput);return draftWrites;
  }
  async function persistInput(){
    if(!api||!state.doc)return;
    const revision=draftRevision;
    const doc=state.doc,answer=state.answer,content=text(),answers=Object.fromEntries(Object.entries(state.answers).filter(([key,value])=>value!==((answer?.questions.current||[]).find(q=>questionKey(q)===key)?.answer?.value??'')));
    const has=Object.keys(answers).length>0;
    const docRecord={content,baseContent:doc.content,baseVersion:doc.version,mode:'edit',answers:doc.path===answer?.path?answers:{}};
    if(!isDetached(doc.path)&&!returningPaths.has(doc.path)){if(content!==doc.content||(has&&doc.path===answer?.path))await api.draftPut(doc.path,docRecord);else await api.draftRemove(doc.path);}
    if(answer&&answer.path!==doc.path&&!isDetached(answer.path)&&!returningPaths.has(answer.path)){
      const record={...(state.answerCache||{}),content:state.answerSource,baseContent:state.answerBaseContent,baseVersion:state.answerBaseVersion,answers};
      if(has||record.content!==record.baseContent)await api.draftPut(answer.path,record);else await api.draftRemove(answer.path);
    }
    if(doc===state.doc&&revision===draftRevision)storedRevision=revision;
    $('#draft-status').textContent='';
    updateAnswerStatus();
  }
  async function mayLeave(){await flushDraft();return true;}
  function allFiles(nodes=state.workspace?.children||[]){return nodes.flatMap(n=>n.children?allFiles(n.children):[n]);}
  function describe(path){
    const name=path.split('/').at(-1);const kind=/教学引导/.test(name)?'guide':/学生回答/.test(name)?'answer':/课程路线/.test(name)?'route':/学习档案/.test(name)?'profile':/我的规则/.test(name)?'rules':path.startsWith('资料/')?'material':'document';
    return {kind,label:t(`kind.${kind}`)};
  }
  function activeRound(){
    return roundNumber(state.doc?.path.split('/').at(-1))||state.sharedRound||null;
  }
  function currentRound(){
    const same=state.answer?.path&&state.answer.path===state.learning?.answerPath;
    const worksheet=roundNumber(state.answer?.questions?.round);
    return (same&&roundNumber(state.learning.round))||worksheet;
  }
  function isReview(){
    const viewed=activeRound(),worksheet=roundNumber(state.answer?.questions?.round);
    return !!viewed&&[currentRound(),worksheet].some(n=>n&&n!==viewed);
  }
  function sharedRounds(){
    if(state.description?.kind!=='guide'||!state.doc||roundNumber(state.doc.path.split('/').at(-1)))return [];
    const seen=new Set();
    const rounds=[];
    const tokens=renderer.parse(text(),{});
    for(const [i,token] of tokens.entries()){
      if(token.type!=='heading_open'||token.level!==0)continue;
      const number=roundNumber(tokens[i+1]?.content);
      if(!number||seen.has(number))continue;
      seen.add(number);
      rounds.push({path:state.doc.path,number,shared:true});
    }
    return rounds.length>1?rounds:[];
  }
  function lessonFiles(){
    const files=allFiles();
    const paths=new Set(files.map(file=>file.path));
    return files.filter(f=>f.readable&&!/^(?:tests|模板|示例|docs|research|tools|_\w+)(?:\/|$)/.test(f.path)&&
      (f.description||describe(f.path)).kind==='guide'&&
      !(roundNumber(f.path.split('/').at(-1))&&paths.has(f.path.replace(/[^/]+(\.(?:md|markdown))$/i,'01_教学引导$1'))));
  }
  const recentKey='stg-desk.recent-folders.v1';
  function recentFolders(){
    try{
      const roots=JSON.parse(localStorage.getItem(recentKey)||'[]');
      return roots.filter(root=>typeof root==='string'&&root&&root!==state.workspace?.root);
    }catch{return [];}
  }
  async function defaultTeachingPath(path=state.learning?.guidePath||state.learning?.answerPath){
    if(!path||!/(?:^|\/)01_教学引导\.(?:md|markdown)$/i.test(path))return path;
    const dir=path.split('/').slice(0,-1).join('/');
    const learningPath=state.learning?.guidePath||state.learning?.answerPath;
    const sameLesson=learningPath?.split('/').slice(0,-1).join('/')===dir;
    const round=sameLesson&&state.learning?.round?state.learning.round:(await api.companion(path))?.questions?.round;
    const number=roundNumber(round);
    if(!number)return path;
    return allFiles().find(file=>file.readable&&file.path.split('/').slice(0,-1).join('/')===dir&&/(?:^|\/)第\s*[一二三四五六七八九十\d]+\s*轮_教学引导\.(?:md|markdown)$/i.test(file.path)&&roundNumber(file.path.split('/').at(-1))===number)?.path||path;
  }
  const roundNavigation=mountRoundNavigation({escape,icon,onSelect:(path,round)=>guarded(()=>navigateRound(path,round))});
  function drawRoundSwitch(){
    const active=state.doc?.path;if(!active){roundNavigation.update({rounds:[]});return;}
    const dir=active.split('/').slice(0,-1).join('/');
    const files=allFiles().filter(f=>f.readable&&f.path.split('/').slice(0,-1).join('/')===dir);
    const rounds=files.map(f=>({path:f.path,number:roundNumber(f.path.split('/').at(-1))})).filter(f=>f.number&&/(?:^|\/)第\s*[一二三四五六七八九十\d]+\s*轮_教学引导\.(?:md|markdown)$/i.test(f.path)).sort((a,b)=>a.number-b.number);
    const index=files.find(f=>/(?:^|\/)01_教学引导\.(?:md|markdown)$/i.test(f.path));
    if(rounds.length&&index?.path===active)$('#document-title').textContent=t('doc.indexTitle');
    const shared=rounds.length?[]:state.sharedRounds||[];
    roundNavigation.update({rounds:shared.length?shared:rounds,index:shared.length?null:index,activePath:active,activeNumber:state.sharedRound,title:$('#document-title').textContent,isDetached});
  }
  function drawTree(){
    const teaching=state.documents.find(d=>d.kind==='guide'&&d.path===state.doc?.path)||state.documents.find(d=>d.kind==='guide');
    if(!state.workspace){$('#tree').innerHTML='<span class="documents-empty">'+t('header.emptyDocs')+'</span>';drawRoundSwitch();return;}
    if(!state.doc&&!state.documents.some(d=>d.kind==='guide'||d.kind==='answer')){
      $('#tree').innerHTML='<span class="documents-empty">'+t('study.noFiles')+'</span>';
      drawRoundSwitch();return;
    }
    const tree=$('#tree');
    const active=document.activeElement;
    const focusKey=tree.contains(active)?active.dataset.file||active.dataset.progress||active.dataset.models||active.dataset.recall:null;
    const selected=(yes)=>yes?'class="file selected" aria-current="page"':'class="file"';
    const tabs=state.documents.filter(d=>d===teaching||d.kind==='answer');
    const current=state.doc?.path;
    if(current&&!tabs.some(d=>d.path===current))tabs.unshift({path:current,kind:'file'});
    tree.innerHTML=tabs.map(d=>{
      const detached=isDetached(d.path);
      const label=d===teaching?t('tree.guide'):d.kind==='answer'?t('tree.answer'):d.path.split('/').at(-1);
      return `<button ${selected(page==='document'&&current===d.path)} data-file="${escape(d.path)}" ${detached?'disabled':''} title="${escape(detached?t('doc.detachedTitle'):d.path)}">
        ${icon(symbols[d.kind]||symbols.file,16)}<span>${escape(label)}</span>${detached?'<small>'+escape(t('doc.detachedBadge'))+'</small>':''}</button>`;
    }).join('')+['chapter','overall'].map(kind=>`<button ${selected(page===kind)} data-progress="${kind}">${icon(symbols[kind],16)}${kind==='chapter'?t('doc.progressChapter'):t('doc.progressOverall')}</button>`).join('')+
      (documentOnly?'':`<button ${selected(page==='models')} data-models="1">${icon(symbols.models,16)}<span>${escape(t('doc.models'))}</span>${models.length?'<small class="tab-count-pill">'+models.length+'</small>':''}</button>`);
    if(reviews){
      tree.insertAdjacentHTML('beforeend',`<button class="file" data-recall="book" aria-haspopup="dialog">${icon('<path d="M4 4h13a2 2 0 0 1 2 2v14H6a2 2 0 0 1-2-2V4Zm0 14a2 2 0 0 1 2-2h13M9 8h6M9 12h3"/>',16)}<span>${t('recall.open')}</span><small class="tab-count-pill hidden"></small></button>`);
      reviews.refreshHome();
    }
    if(focusKey)[...tree.children].find(b=>(b.dataset.file||b.dataset.progress||b.dataset.models||b.dataset.recall)===focusKey)?.focus({preventScroll:true});
    tree.querySelector('.selected')?.scrollIntoView({block:'nearest',inline:'nearest'});
    drawRoundSwitch();
  }
  async function refreshModels(){
    if(documentOnly||!api?.mentalModelsList||!state.workspace){models=[];return;}
    try{const result=await api.mentalModelsList();models=Array.isArray(result?.items)?result.items:[];}catch{models=[];message(t('models.loadFailed'),true);}
    visual?.refreshBookmarks?.();
    drawTree();
    if(page==='models')await renderProgress();
  }
  function learningContext(){
    const round=activeRound();
    return {
      lesson:state.description?.lesson||state.learning?.lesson,
      round:round?t('round.item',{n:round}):state.answer?.questions?.round||state.learning?.round,
      guide:state.description?.kind==='answer'?state.documents.find(d=>d.kind==='guide')?.path:state.doc?.path,
      answer:state.answer?.path,
      profile:state.learning?.profilePath,
    };
  }
  async function stageRequest(text,{branch,kind='branch',title,quote,intent}={}){
    const root=state.workspace.root;
    let target=await api.dshState();
    if(target.root!==root)throw Error(t('study.sessionChanged'));
    if(branch){
      if(!target.connected||!target.sessionId){
        await api.dshVisible(true,{connect:false});
        throw Error(t('study.branchOffline'));
      }
      const parentId=target.sessionId;
      target=await api.dshNew();
      if(target.root!==root||!target.sessionId||target.sessionId===parentId)throw Error(t('study.sessionChanged'));
      recordInquiry({root,sessionId:target.sessionId,parentId,kind,title,quote});
    }
    await api.dshPrepare({text,root,provider:target.provider,sessionId:target.sessionId,intent});
    if(document.body.classList.contains('answer-focused'))setAnswerFocused(false);
    if($('#document-focus').getAttribute('aria-pressed')==='true')$('#document-focus').click();
    await api.dshVisible(true,{connect:false});
    $('#dsh-input')?.focus({preventScroll:true});
    message(t('study.staged'));
  }
  async function askTutor(intent,{quote,fromAnswer,question,goal}={}){
    const context={...learningContext(),quote,question,goal};
    if(fromAnswer)context.guide=context.answer;
    if(intent==='assess'){
      if(!state.answer?.questions.current.some(q=>answerValue(q).trim()))throw Error(t('study.writeFirst'));
      const {path,questions}=state.answer;
      if(state.dirty||answerSourceDirty()||hasAnswers())await saveAll();
      if(state.dirty||hasAnswers()||answerSourceDirty()||state.answer?.path!==path||
        state.answer.questions.round!==questions.round||(await api.read(path)).version!==state.answer.version)
        throw Error(t('study.changed'));
      context.question=state.answer.questions.current.filter(q=>q.answer?.value?.trim()).map(q=>q.number).join(', ');
      if(!context.question)throw Error(t('study.writeFirst'));
    }
    const prompt=tutorPrompt(intent,context,i18n.locale);
    await stageRequest(prompt,{intent,branch:intent==='branch',title:quote?.slice(0,64),quote});
  }
  if(!documentOnly&&api)mountQuoteActions({t,ask:(intent,quote,fromAnswer)=>guarded(()=>askTutor(intent,{quote,fromAnswer}))});
  function startBlindRetell(){
    const topic=[learningContext().lesson,learningContext().round].filter(Boolean).join(' · ')||$('#document-title')?.textContent?.trim()||'';
    const peekExcerpt=text().replace(/<!--stg-visual[\s\S]*?-->/g,'').trim().slice(0,700);
    openBlindRetellDialog({
      defaultTopic:topic,
      drafts:retellDrafts,
      draftKey:JSON.stringify([state.workspace.root,state.doc?.path,activeRound()]),
      peekExcerpt,
      onSubmit:async({topic:chosenTopic,retellText,asBranch})=>{
        const sourceLabel=[learningContext().lesson,state.doc?.path,learningContext().round].filter(Boolean).join(' · ');
        const source=sourceLabel?t('retell.sourceLine',{source:sourceLabel}):'';
        const prompt=t('retell.draftTemplate',{topic:chosenTopic||t('doc.models'),body:retellText,source});
        await stageRequest(prompt,{branch:asBranch,kind:'retell',title:chosenTopic});
      },
    });
  }
  function isDetached(path){return !documentOnly&&detachedWindows.some(w=>w.root===state.workspace?.root&&w.path===path);}
  async function updateDocuments(){if(!api||!state.workspace)return;const result=await api.documents({currentPath:state.doc?.path||null});state.documents=result.documents;progress=result.progress||{};drawTree();document.body.classList.toggle('answer-detached',!!state.answer&&isDetached(state.answer.path));if(page!=='document')await renderProgress();}
  function progressSections(content,pattern){const lines=content.split(/\r?\n/),tokens=renderer.parse(content,{}),headings=tokens.filter(t=>t.type==='heading_open'&&t.level===0);return headings.flatMap((h,i)=>{const title=tokens[tokens.indexOf(h)+1]?.content||'';if(!pattern.test(title))return [];const end=headings.slice(i+1).find(n=>Number(n.tag.slice(1))<=Number(h.tag.slice(1)))?.map[0];return [lines.slice(h.map[0],end).join('\n')];}).join('\n\n');}
  async function renderProgress(){
    const kind=page,chapter=kind==='chapter';if(kind==='document')return;
    const back=$('#return-document');
    back.classList.toggle('hidden',!state.doc||isDetached(state.doc.path));
    back.title=state.doc?.path||'';
    back.querySelector('span').textContent=t(state.answer&&state.answerTab==='current'&&state.description?.kind==='guide'&&!isDetached(state.answer.path)?'doc.returnToAnswer':'doc.backToPage');
    closeProgress();
    const eyebrow=$('#progress-page .eyebrow');
    if(kind==='models'){
      if(eyebrow)eyebrow.textContent=t('models.eyebrow');
      $('#progress-title').textContent=t('doc.models');
      disposeProgress=renderMentalModelsPage({
        workspaceKey:state.workspace.root,
        container:$('#progress-content'),
        items:models,
        lessonTitle:state.description?.lesson||state.learning?.lesson||'',
        onDelete:async id=>{await api.mentalModelsDelete(id);await refreshModels();},
        onOpenSource:p=>guarded(()=>selectFile(p)),
        onStartRetell:()=>startBlindRetell(),
        onReturn:state.doc&&!isDetached(state.doc.path)?()=>returnToDocument():null,
      });
      return;
    }
    if(eyebrow)eyebrow.textContent='LEARNING PROGRESS';
    $('#progress-title').textContent=chapter?t('doc.progressChapter'):t('doc.progressOverall');
    const source=chapter?state.learning?.profilePath:state.documents.find(d=>d.kind==='route')?.path||state.learning?.profilePath;
    let details='';
    const active=state.documents.find(d=>d.kind==='guide'||d.kind==='answer')?.path;
    const sameLesson=active&&[state.learning?.guidePath,state.learning?.answerPath].some(p=>p&&p.split('/').slice(0,-1).join('/')===active.split('/').slice(0,-1).join('/'));
    if(source&&(!chapter||sameLesson)){try{const doc=await api.read(source);details=source===state.learning?.profilePath?progressSections(doc.content,chapter?/🚦|当前交接|^(?:Current handoff|Handoff status)\b/i:/📊|掌握|📚|课次.*索引|\bmastery\b|\blesson index\b/i):doc.content;}catch{}}
    if(page!==kind)return;
    const lesson=active?.split('/').at(-2)||state.learning?.lesson||t('doc.progressNoLesson');
    $('#progress-content').innerHTML=renderProgressSummary({label:chapter?lesson:t('doc.progressLearning'),status:progress[kind],chapter,escape,t})+(details?`<article class="markdown-body"></article>`:`<p class="progress-empty">${t('doc.progressEmpty')}</p>`);
    if(details)disposeProgress=renderStudyMarkdown($('#progress-content article.markdown-body'),details,source,renderMD);
  }
  $('#progress-title').insertAdjacentHTML('afterend',`<button id="return-document" class="hidden">${icon('<path d="M20 12H4m7-7-7 7 7 7"/>',16)}<span></span></button>`);
  $('#return-document').onclick=()=>guarded(async()=>returnToDocument({answer:true}));
  // Keep the underlying document, input undo history and progress page mounted.
  let homeView=null;
  function homeLabel(){
    const place=page!=='document'?$('#progress-title').textContent:state.doc?$('#document-title').textContent:'';
    const label=[state.workspace.name,place].filter(Boolean).join(' · ');
    $('#home-resume strong').textContent=label;
    $('#home-resume').title=label;
  }
  async function showHome(){
    if(documentOnly||homeView||!state.workspace||document.querySelector('dialog[open],#modal:not(.hidden)'))return;
    const focus=document.activeElement;
    await flushDraft();
    homeView={
      focus,document:!$('#document').classList.contains('hidden'),
      answerFocus:document.body.classList.contains('answer-focused'),
      readingFocus:document.body.classList.contains('document-focused'),
      progressTop:$('#progress-page').scrollTop
    };
    if(homeView.document)reading.leave();
    if(homeView.answerFocus)setAnswerFocused(false);
    if(homeView.readingFocus)$('#document-focus').click();
    $('#app').classList.add('at-home');
    $('#document').classList.add('hidden');
    $('#progress-page').classList.add('hidden');
    $('#study-start')?.classList.add('hidden');
    $('#welcome').classList.remove('hidden');
    homeLabel();
    reviews?.refreshHome();
    $('#welcome').scrollTop=0;
    $('#home-resume').focus({preventScroll:true});
  }
  function leaveHome(){
    homeView=null;
    $('#app').classList.remove('at-home');
    $('#welcome').classList.add('hidden');
  }
  async function resumeWorkspace(){
    const view=homeView;
    if(!view)return;
    leaveHome();
    if(view.document){
      $('#document').classList.remove('hidden');
      if(view.answerFocus)setAnswerFocused(true);
      if(view.readingFocus)$('#document-focus').click();
      reading.enter(state.workspace.root,state.doc.path,activeRound());
    }else if(page!=='document'){
      $('#progress-page').classList.remove('hidden');
      $('#progress-page').scrollTop=view.progressTop;
    }else $('#study-start')?.classList.remove('hidden');
    if(view.focus?.isConnected&&view.focus.getClientRects().length)view.focus.focus({preventScroll:true});
    if(changePending)await handleExternalChange();
  }
  if(!documentOnly){
    mountHomeShortcut({onHome:()=>guarded(showHome)});
    $('#home-resume').onclick=()=>guarded(resumeWorkspace);
    $('#home-browse').onclick=()=>guarded(chooseCourse);
    onEscape(()=>!!homeView&&!$('#tutor-provider').matches(':open'),()=>guarded(resumeWorkspace),10);
  }
  async function showProgress(kind){
    if(page===kind)return;
    await mayLeave();
    reading.leave();page=kind;updateContinue();
    $('#welcome').classList.add('hidden');$('#document').classList.add('hidden');
    $('#progress-page').classList.remove('hidden');$('#progress-page').scrollTop=0;
    drawTree();await renderProgress();
  }
  function returnToDocument({answer=false}={}){
    if(!state.doc||isDetached(state.doc.path))return;
    page='document';closeProgress();$('#progress-page').classList.add('hidden');
    $('#document').classList.remove('hidden');
    documentChrome();drawTree();refreshAnswerChrome();
    reading.enter(state.workspace.root,state.doc.path,activeRound());
    if(answer&&canFocusAnswer())focusAnswer();
  }
  function canFocusAnswer(){
    return state.answer&&state.description?.kind==='guide'&&state.answerTab==='current'&&
      !isDetached(state.answer.path)&&!!$('.question-card:not(.hidden) [data-answer-index]');
  }
  function focusAnswer(){
    if($('#document-focus').getAttribute('aria-pressed')==='true')$('#document-focus').click();
    if($('#document').dataset.paneNarrow==='true')$('[data-pane="answer"]')?.click();
    const field=$('.question-card:not(.hidden) [data-answer-index]');
    if(!field)return;
    field.focus({preventScroll:true});
    const bounds=field.getBoundingClientRect(),pane=$('#answer-content').getBoundingClientRect();
    if(bounds.top<pane.top||bounds.bottom>pane.bottom)field.scrollIntoView({block:'nearest'});
  }
  function onActiveGuide(){
    return state.doc&&!isReview()&&state.description?.kind==='guide'&&
      (state.doc.path===state.learning?.guidePath||(state.answer&&state.answer.path===state.learning?.answerPath));
  }
  function updateContinue(){
    const button=$('#continue-learning');
    const target=state.learning?.guidePath||state.learning?.answerPath;
    button.classList.toggle('hidden',!target||isDetached(target));
    const label=t(page==='document'&&onActiveGuide()&&canFocusAnswer()?'answer.toField':'header.continue');
    if(button.firstChild.textContent!==label+' ')button.firstChild.textContent=label+' ';
  }
  async function continueLearning(){
    const target=await defaultTeachingPath();
    if(!target)return;
    if(state.doc?.path!==target||isReview()){
      await navigateRound(target,roundNumber(state.learning?.round));return;
    }
    if(page!=='document'){returnToDocument();return;}
    if(canFocusAnswer()){focusAnswer();return;}
    if(state.answer&&!isDetached(state.answer.path)&&state.description.kind==='guide'){
      if(state.parsedAnswerSource!==state.answerSource)await materializeAnswers();
      showAnswerTab('current');focusAnswer();
    }else $('#editor .visual-document')?.focus({preventScroll:true});
  }
  async function moveOutOfDocument(path){
    if(page!=='document'||state.doc?.path!==path)return;
    const other=state.documents.find(d=>['guide','answer'].includes(d.kind)&&d.path!==path&&!isDetached(d.path));
    if(other)await selectFile(other.path);else await showProgress('chapter');
  }
  async function popout(){
    if(!state.doc||documentOnly||page!=='document')return;
    const path=state.doc.path;await flushDraft();const result=await api.documentWindowOpen(path);
    detachedWindows=result.windows||await api.documentWindowList();drawTree();await moveOutOfDocument(path);
  }
  async function drainWindowEvents(){
    if(state.busy||handlingWindowEvents||documentOnly||homeView)return;handlingWindowEvents=true;
    try{while(windowEvents.length){const event=windowEvents.shift();if(event.root!==state.workspace?.root)continue;await guarded(async()=>{if(event.type==='closed'&&!isDetached(event.path)){try{await selectFile(event.path);}finally{returningPaths.delete(event.path);}}else if(event.type==='opened')await moveOutOfDocument(event.path);});}}finally{handlingWindowEvents=false;}
  }
  async function updateLearning(){
    if(!api||!state.workspace)return;
    state.learning=await api.learning();
    const l=state.learning;const target=l?.guidePath||l?.answerPath;
    updateContinue();
    $('#current-learning').textContent=target?[l.subject,l.lesson,l.round].filter(Boolean).join(' · '):t('header.noLesson');
    $('#current-learning').title=l?.warnings?.join('\n')||'';
  }
  async function importFolder(root,initialPath=null){
    if(!api){message(t('toast.importDesktop'));return;}
    await mayLeave();const info=root==='__demo__'?await api.openDemo():root?await api.openRoot(root):await api.openDialog();if(!info)return;
    if(homeView){leaveHome();changePending=false;}
    reading.leave();closeProgress();
    $('#study-start')?.remove();
    visual?.destroy();visual=null;sourceContent=null;
    answerEditors.forEach(dispose=>dispose());answerEditors=[];
    for(const dispose of answerViews.values())dispose();
    answerViews.clear();
    for(const id of ['editor','answer-content','answer-records','answer-document-preview','answer-footer'])$('#'+id).replaceChildren();
    $('#answer-source').value='';
    for(const id of ['document-title','document-kind','answer-description','answer-document-name','answer-question-nav','draft-status'])$('#'+id).replaceChildren();
    $('#answer-document-name').title='';
    document.body.classList.remove('answer-document-active');
    if(!documentOnly)setAnswerFocused(false);
    $('#document').classList.add('hidden');
    $('#status-right').textContent='UTF-8 · Markdown';
    $('#breadcrumb').textContent=info.name;
    state.answerSource='';state.answerCache=null;state.answerRecords=null;
    activeSheet='';activeQuestionKey=null;renderedQuestions=null;storedRevision=-1;
    retellDrafts.clear();
    state.workspace=info;state.doc=null;state.answer=null;state.description=null;state.sharedRound=null;state.sharedRounds=[];state.answers={};loadEpoch++;
    reviews?.invalidate();
    dirtyState();
    if(!documentOnly){
      try{localStorage.setItem(recentKey,JSON.stringify([info.root,...recentFolders()].slice(0,12)));}catch{/* Folder history is optional. */}
    }
    detachedWindows=documentOnly?[]:await api.documentWindowList();page='document';$('#progress-page').classList.add('hidden');
    $('#workspace-name').textContent=info.name;$('#workspace-name').title=info.root;
    $('#workspace-meta').textContent=info.stg?t('header.workspaceStg'):t('header.workspacePlain');
    await updateLearning();await updateDocuments();await refreshModels();$('#status-left').textContent=info.root;
    const drafts=await api.draftList();const recover=drafts.find(d=>allFiles().some(f=>f.path===d.path));
    const active=initialPath||await defaultTeachingPath();
    const starter=!active&&!recover&&!documentOnly&&info.stg&&!lessonFiles().length;
    const first=starter?null:active||recover?.path||lessonFiles()[0]?.path||state.documents?.[0]?.path||allFiles().find(file=>file.readable)?.path;
    if(first&&!isDetached(first))await selectFile(first,{approved:true});else if(first){const other=state.documents.find(d=>['guide','answer'].includes(d.kind)&&!isDetached(d.path));if(other)await selectFile(other.path,{approved:true});else await showProgress('chapter');}else showStart();
    if(info.warnings?.length)message(info.warnings[0]);
  }
  function showStart(){
    $('#document').classList.add('hidden');
    $('#welcome').classList.add('hidden');
    $('#study-start')?.remove();
    $('#welcome').insertAdjacentHTML('afterend',`<section id="study-start">
      <div><span data-i18n="study.noFiles"></span><h1 data-i18n="study.title"></h1>
      <textarea id="study-goal" rows="4" maxlength="4000" data-i18n-aria-label="study.goal" data-i18n-placeholder="study.goalExample"></textarea>
      <div class="study-choices"><button data-stage="clarify" data-i18n="study.clarify"></button><button class="primary" data-stage="start" data-i18n="study.start" disabled></button></div>
      <p data-i18n="study.hint"></p></div></section>`);
    i18n.apply($('#study-start'));
    const field=$('#study-goal');
    field.focus({preventScroll:true});
    const key='stg-goal:'+state.workspace.root;
    field.oninput=()=>{
      $('[data-stage="start"]').disabled=!field.value.trim();
      try{localStorage.setItem(key,field.value);}catch{/* Keep the in-window draft. */}
    };
    try{field.value=localStorage.getItem(key)||'';}catch{/* Optional preference. */}
    field.oninput();
  }
  function replaceSource(content){if(text()!==content){sourceContent=content;visual?.destroy();visual=null;mountVisual();}dirtyState();updateDocumentText();}
  async function navigateRound(path,round){
    if(page!=='document'||!round||path!==state.doc?.path||!state.sharedRounds?.some(q=>q.number===round))return selectFile(path,{round});
    if(state.sharedRound===round)return;
    await flushDraft();
    reading.leave();
    state.sharedRound=round;
    state.answerTab=isReview()?'records':'current';
    state.answerEditing=false;
    drawRoundSwitch();
    renderAnswerWorkspace();
    reading.enter(state.workspace.root,path,round);
  }
  async function selectFile(path,{approved=false,line=null,round=null}={}){
    if(isDetached(path)){message(t('doc.detachedOpened'));return;}
    if(state.documentWindow&&path!==state.documentWindow.path){if(/(教学引导|学生回答)\.md$/i.test(path))await api.documentWindowOpen(path);else await api.reveal(path);return;}
    if(!approved)await mayLeave();const epoch=++loadEpoch;
    const [disk,answer,draft,description]=await Promise.all([api.read(path),api.companion(path),api.draftGet(path),api.describe(path)]);
    if(epoch!==loadEpoch)return;
    if(homeView)leaveHome();
    reading.leave();closeProgress();
    $('#study-start')?.remove();
    setAnswerFocused(false);
    page='document';$('#progress-page').classList.add('hidden');
    state.doc=disk;state.answer=answer;state.answers={};state.answerCache=answer?(answer.path===path?draft:await api.draftGet(answer.path)):null;
    let content=disk.content;
    if(recoveredEdits(draft)&&draft.content!==disk.content){content=draft.content;state.doc={...disk,content:draft.baseContent??disk.content,version:draft.baseVersion};}
    state.answers={...(state.answerCache?.answers||{})};
    storedRevision=state.answerCache?draftRevision:-1;
    const editedAnswer=recoveredEdits(state.answerCache);
    state.answerSource=editedAnswer?state.answerCache.content:answer?.content??'';
    state.answerBaseContent=editedAnswer?state.answerCache.baseContent:answer?.content??'';
    state.answerBaseVersion=editedAnswer?state.answerCache.baseVersion:answer?.version??null;
    state.answerEditing=false;state.answerRecords=answer?await api.answerRecords(state.answerSource):null;state.parsedAnswerSource=state.answerSource;if(answer)state.answer.questions=state.answerRecords.questions;
    if(epoch!==loadEpoch)return;
    state.description=description;
    sourceContent=content;
    const viewedRound=roundNumber(path.split('/').at(-1));
    const folder=path.slice(0,path.lastIndexOf('/')+1);
    const hasSplit=allFiles().some(f=>f.path.startsWith(folder)&&/^第[一二三四五六七八九十\d]+轮_教学引导\.(md|markdown)$/i.test(f.path.slice(folder.length)));
    state.sharedRounds=hasSplit?[]:sharedRounds();
    state.sharedRound=state.sharedRounds.find(row=>row.number===(round||currentRound()))?.number||state.sharedRounds[0]?.number||null;
    state.answerTab=isReview()?'records':'current';
    visual?.destroy();visual=null;$('#editor').innerHTML='';
    $('#welcome').classList.add('hidden');$('#document').classList.remove('hidden');
    $('#document-title').textContent=viewedRound&&description.kind==='guide'?t('doc.roundTitle',{n:viewedRound}):description.lesson?`${description.lesson} · ${t(`kind.${description.kind}`)}`:path.split('/').at(-1).replace(/\.(md|markdown|txt)$/i,'');
    $('#document-kind').textContent=t('doc.kindBadge',{label:t(`kind.${description.kind}`),type:description.kind==='guide'?t('doc.typeGuide'):description.kind==='answer'?t('doc.typeAnswer'):t('doc.typeMarkdown')});
    if(state.documentWindow){$('.native-titlebar span').textContent=description.lesson||t(`kind.${description.kind}`);if(state.documentWindow.kind==='answer')$('.answer-heading h2').textContent=description.lesson||t('kind.answer');}
    $('#breadcrumb').innerHTML=`${escape(state.workspace.name)} <span>/</span> ${escape(path)}`;
    $('#change-banner').classList.toggle('hidden',state.doc.version===disk.version);
    dirtyState();await updateDocuments();await api.documentContext(path);updateDocumentText();renderAnswerWorkspace();
    document.body.classList.toggle('answer-document-active',description.kind==='answer');
    mountVisual();
    $('#document-popout').classList.toggle('hidden',!/(教学引导|学生回答)\.md$/i.test(path)||!!state.documentWindow);
    $('#draft-status').textContent='';
    $('#status-left').textContent=path;
    document.dispatchEvent(new CustomEvent('stg-document-changed',{detail:{root:state.workspace.root,path}}));
    reading.enter(state.workspace.root,path,activeRound(),line);
    if(line)visual?.jumpToSource(sourceLineOffset(line));
  }
  function updateDocumentText(){
    if(!state.doc)return;const content=text();
    if(state.answer?.path===state.doc.path)state.answerSource=content;
    $('#status-right').textContent=t('doc.charCount',{n:content.length.toLocaleString(i18n.locale)});
  }
  const findSavedModel=payload=>{
    if(!payload)return null;
    return models.find(m=>m.kind===payload.kind&&m.title===payload.title.trim()&&m.svg===payload.svg.trim())||null;
  };
  function mountVisual(){
    if(!state.doc)return;
    if(visual&&visual.getSource()===text())return;
    visual?.destroy();$('#editor .visual-host')?.remove();
    const host=document.createElement('div');host.className='visual-host';$('#editor').append(host);
    visual=createVisualEditor(host,text(),content=>{
      sourceContent=content;dirtyState();updateDocumentText();updateAnswerStatus();scheduleDraft();
    },{renderer,renderMD,path:state.doc.path,onMath:editFormula,highlight,registry,onCopyCode:copyText,
      isVisualSaved:payload=>Boolean(findSavedModel(payload)),
      onBookmarkVisual:documentOnly?null:async(payload,currentlySaved)=>{
        if(currentlySaved){
          const existing=findSavedModel(payload);
          if(existing&&api.mentalModelsDelete){await api.mentalModelsDelete(existing.id);await refreshModels();return false;}
          return false;
        }
        if(!api.mentalModelsSave)return false;
        const courseTitle=state.description?.lesson||state.learning?.lesson||'';
        const saved=await api.mentalModelsSave({...payload,courseTitle,sourcePath:state.doc?.path||''});
        await refreshModels();
        return Boolean(saved?.item||saved);
      }});
  }
  function editFormula({source='',display,apply}={}){
    const savedSelection=visual?.state.selection;
    const block=display??isDisplaySource(source);
    modal(source?t('formula.editTitle'):t('formula.insertTitle'),`<div class="preferences-form"><label><span data-i18n="formula.label">${t('formula.label')}</span><textarea id="formula-source" rows="3" spellcheck="false">${escape(formulaBody(source).trim())}</textarea></label><label><span data-i18n="formula.display">${t('formula.display')}</span><select id="formula-display" ${source?'disabled':''}><option value="inline" ${block?'':'selected'} data-i18n="formula.inline">${t('formula.inline')}</option><option value="block" ${block?'selected':''} data-i18n="formula.block">${t('formula.block')}</option></select></label></div><p class="formula-help" data-i18n="formula.help">${t('formula.help')}</p><div id="formula-preview" class="formula-preview" aria-label="${escape(t('formula.previewAria'))}" data-i18n-aria-label="formula.previewAria"></div>`,[{label:source?t('common.apply'):t('common.insert'),primary:true,action:async()=>{
      const value=$('#formula-source').value.trim();if(!value)throw Error(t('formula.required'));
      const displayMode=$('#formula-display').value==='block';
      if(!displayMode&&/[\r\n]/.test(value))throw Error(t('formula.multiline'));
      const wrapped=wrapFormula(value,displayMode);
      const rendered=renderFormula(wrapped,katex,{display:displayMode});if(rendered.error)throw Error(translateFormulaError(rendered.error));
      if(apply)apply(wrapped);
      else if(visual){
        visual.commands.setTextSelection({from:savedSelection.from,to:savedSelection.to});
        visual.commands.insertContent(displayMode?{type:'mathBlock',attrs:{source:wrapped}}:{type:'mathInline',attrs:{source:wrapped}});
      }
      closeModal();visual?.commands.focus();
    }},{label:t('common.cancel'),action:async()=>closeModal()}],t('formula.eyebrow'),{refresh:()=>{
      $('#modal-title').textContent=source?t('formula.editTitle'):t('formula.insertTitle');
      $('#modal-eyebrow').textContent=t('formula.eyebrow');
      const actions=$('#modal-actions').children;if(actions[0])actions[0].textContent=source?t('common.apply'):t('common.insert');if(actions[1])actions[1].textContent=t('common.cancel');
      preview();
    }});
    const preview=()=>{
      const value=$('#formula-source').value.trim();
      if(!value){$('#formula-preview').textContent=t('formula.previewEmpty');return;}
      const rendered=renderFormula(wrapFormula(value,$('#formula-display').value==='block'),katex);
      if(rendered.error)$('#formula-preview').textContent=translateFormulaError(rendered.error);else $('#formula-preview').innerHTML=rendered.html;
    };
    $('#modal-body').oninput=preview;preview();$('#formula-source').focus();
  }
  $('#insert-formula').onclick=()=>{if(visual)editFormula();};
  let renderedQuestions=null;
  function renderAnswers(){
    const answer=state.answer,current=answer?.questions?.current||[];
    if(renderedQuestions===current&&current.length&&current.every((q,i)=>$('#answer-'+i)?.value===answerValue(q))){
      renderRoundActions(current);
      $('#answer-question-nav').classList.remove('hidden');
      refreshAnswerChrome();
      return;
    }
    for(const [container,dispose] of answerViews){
      if(container.closest('#answer-content')){dispose();answerViews.delete(container);}
    }
    answerEditors.forEach(dispose=>dispose());answerEditors=[];
    renderedQuestions=current;
    $('#answer-footer').innerHTML='';
    $('#answer-question-nav').classList.add('hidden');
    if(!answer){$('#answer-description').textContent=t('doc.answerDescMissing');$('#answer-content').innerHTML=`<div class="answer-empty"><span aria-hidden="true">✎</span><strong>${t('answer.emptyTitle')}</strong><p>${t('answer.emptyText')}</p></div>`;return;}
    $('#answer-description').textContent=current.length===1?t('doc.answerCountOne',{round:answer.questions.round,n:current.length}):t('doc.answerCount',{round:answer.questions.round,n:current.length});
    if(!current.length||current.length>3){$('#answer-content').innerHTML=`<div class="answer-empty"><p>${t('answer.fallback')}</p><button id="answer-edit-fallback">${t('answer.editFull')}</button></div>`;return;}
    const known=new Set(current.map(questionKey));
    const orphan=Object.entries(state.answers).filter(([k,v])=>v&& !known.has(k));
    $('#answer-content').innerHTML=current.map((q,i)=>`<section class="question-card"><div class="question-number">${t('answer.question',{n:escape(q.number)})} <span>${i+1} / ${current.length}</span></div><h3>${escape(q.title.replace(/(?:.*(?:问题|题目|练习题)|^(?:Feynman round\s*·\s*)?Question\s+)\s*\d+\s*[:：·]?/i,''))||t('answer.currentQuestion')}</h3><details class="answer-prompt"><summary>${t('answer.prompt')} <span class="answer-prompt-hint"></span></summary><div class="question-prompt markdown-body"></div></details><div class="answer-writing">
        <label for="answer-${i}">${t('answer.yourAnswer')}</label>
        <details class="practice-help">
          <summary data-i18n="answer.practiceHelp"></summary>
          <ul>
            <li data-i18n="answer.practiceWork"></li>
            <li data-i18n="answer.practiceProcess"></li>
            <li data-i18n="answer.practiceDialogue"></li>
            <li data-i18n="answer.practicePerformance"></li>
          </ul>
          <p data-i18n="answer.practiceFiles"></p>
        </details>
      </div><textarea id="answer-${i}" data-answer-index="${i}" placeholder="${escape(t('answer.placeholder'))}" spellcheck="false">${escape(answerValue(q))}</textarea></section>`).join('')+orphan.map(([key,value])=>`<section class="orphan-draft"><strong>${t('answer.orphanTitle')}</strong><p>${t('answer.orphanText')}</p><textarea readonly>${escape(value)}</textarea><button data-discard-answer="${escape(key)}">${t('answer.discard')}</button></section>`).join('');
    $('#answer-content').querySelectorAll('.question-card').forEach((card,i)=>{
      i18n.apply(card.querySelector('.practice-help'));
      const q=current[i],guideQuestion=/教学引导\.md$/i.test(state.doc.path)?state.doc.questions?.questions?.find(g=>g.number===q.number&&g.round===q.round):null;
      const prompt=guideQuestion&&(!q.prompt.trim()||/^[\s<>→-]+$/.test(q.prompt))?guideQuestion.prompt:q.prompt;
      studyMarkdown(card.querySelector('.question-prompt'),prompt,prompt===q.prompt?answer.path:state.doc.path);
      card.querySelector('.answer-prompt').open=prompt.length<=260&&prompt.split('\n').length<=8;
      if(!prompt.trim())card.querySelector('.answer-prompt').classList.add('hidden');
      if(prompt.length>260||prompt.split('\n').length>8){
        card.querySelector('.answer-prompt summary').insertAdjacentHTML('afterend',`<button class="jump-to-answer" data-jump-answer="${i}" data-i18n="answer.toField">${t('answer.toField')}</button>`);
      }
      card.insertAdjacentHTML('beforeend',`<div class="answer-input-tools"><button class="hidden" data-revert="${i}" data-i18n="study.undo">${t('study.undo')}</button>${documentOnly?'':'<button data-hint="'+i+'" data-i18n="study.hintOnly">'+t('study.hintOnly')+'</button>'}<button data-answer-code="${i}">${t('answer.insertCode')}</button><span data-answer-count="${i}">${t('answer.charCount',{n:(answerValue(q)).length})}</span></div>`);
      answerEditors.push(mountAnswerEditor(card.querySelector('[data-answer-index]'),{context:prompt+'\n'+state.doc.content,language:answerLanguages.get(questionKey(q))||'auto',onLanguage:language=>answerLanguages.set(questionKey(q),language)}));
    });
    renderRoundActions(current);
    $('#answer-question-nav').innerHTML='<span class="answer-question-position" aria-live="polite"></span>'+current.map((q,i)=>`<button data-answer-question="${i}" aria-controls="answer-${i}" aria-pressed="false" aria-label="${escape(t('answer.navLabel',{n:q.number,state:answerValue(q).trim()?t('answer.filled'):t('answer.notFilled')}))}">${t('answer.question',{n:escape(q.number)})} <span class="answer-question-check" aria-hidden="true">${answerValue(q).trim()?'✓':''}</span></button>`).join('');
    const sheet=JSON.stringify([state.workspace.root,answer.path,answer.questions.round]);
    if(activeSheet!==sheet){
      activeSheet=sheet;
      let previous;
      try{previous=localStorage.getItem('stg-question:'+sheet);}catch{/* Optional reading preference. */}
      const question=current.find(q=>String(q.number)===previous)||current.find(q=>!answerValue(q).trim())||current[0];
      activeQuestionKey=questionKey(question);
    }
    showAnswerQuestion(Math.max(0,current.findIndex(q=>questionKey(q)===activeQuestionKey)));
  }
  function renderRoundActions(current){
    $('#answer-footer').innerHTML=`<div class="answer-footer-status" id="answer-draft-status" role="status">${t('answer.footerStatus')}</div><button class="primary" id="submit">${t('answer.submit')} <span aria-hidden="true">→</span></button><p>${t('answer.footerNote')}</p>`;
    $('#submit').title=t('answer.submitTitle');
    if(current.length>1){
      $('#answer-draft-status').insertAdjacentHTML('afterend',`<button id="next-question" aria-keyshortcuts="Alt+ArrowRight" data-i18n-title="answer.moveHint" title="${t('answer.moveHint')}"><span></span>${icon('<path d="M4 12h15m-6-6 6 6-6 6"/>',15)}</button>`);
    }
    if(!documentOnly)$('#submit').insertAdjacentHTML('afterend','<button id="assess" class="primary"></button>');
  }
  function showAnswerQuestion(index,{focus=false}={}){
    const current=state.answer?.questions?.current||[];
    if(!current[index])return;
    activeQuestionKey=questionKey(current[index]);
    $('#answer-content').querySelectorAll('.question-card').forEach((card,i)=>card.classList.toggle('hidden',i!==index));
    $('#answer-question-nav').classList.toggle('hidden',state.answerTab!=='current');
    $('#answer-question-nav').querySelectorAll('[data-answer-question]').forEach(button=>button.setAttribute('aria-pressed',String(Number(button.dataset.answerQuestion)===index)));
    try{localStorage.setItem('stg-question:'+activeSheet,String(current[index].number));}catch{/* Optional reading preference. */}
    updateAnswerStatus();
    $('#answer-content').scrollTop=0;
    if(focus)focusAnswer();
    $('#answer-content').scrollTop=0;
  }
  function updateAnswerStatus(){
    updateContinue();
    const el=$('#answer-draft-status');
    const questions=state.answer?.questions?.current||[];
    const dirty=hasAnswers()||answerSourceDirty();
    const empty=questions.some(q=>q.answer?.value&&!answerValue(q).trim());
    const completed=questions.filter(q=>answerValue(q).trim()).length;
    const answered=completed>0;
    const count=$('.answer-question-position');
    if(count)count.textContent=t('answer.completed',{i:completed,n:questions.length});
    const next=$('#next-question');
    if(next){
      const index=questions.findIndex(q=>questionKey(q)===activeQuestionKey);
      const remaining=questions.findIndex((q,i)=>i!==index&&!answerValue(q).trim());
      const target=index+1<questions.length?index+1:remaining;
      next.classList.toggle('hidden',target<0);
      next.dataset.index=String(target);
      next.querySelector('span').textContent=t(target<index?'answer.remaining':'answer.next');
    }
    if(el){
      const draft=storedRevision===draftRevision?'answer.draft':'answer.statusDirty';
      const saved=completed===questions.length?'answer.complete':answered?'answer.statusSaved':'answer.blank';
      el.textContent=t(state.answerEditing?(dirty?draft:'answer.savedVersion'):empty?'study.keep':dirty?draft:saved);
      el.classList.toggle('unsaved',dirty||empty);
    }
    const assess=$('#assess');
    if(assess){
      assess.disabled=!answered;
      assess.textContent=dirty||state.dirty?t('study.saveAssess'):t('study.assess');
      assess.title=assess.disabled?t('study.writeFirst'):t('study.stageHint');
    }
    for(const [i,q] of questions.entries()){
      const undo=$('[data-revert="'+i+'"]');
      if(undo)undo.classList.toggle('hidden',answerValue(q)===(q.answer?.value??''));
    }
  }
  // Relabel the answer workspace in place after a language switch. Re-rendering
  // the cards would recreate the textareas and lose the caret, the selection and
  // undo history, so only application-owned text nodes and attributes change.
  function refreshAnswerChrome(){
    const answer=state.answer,current=answer?.questions?.current||[];
    if(!answer){
      $('#answer-description').textContent=t('doc.answerDescMissing');
      const empty=$('#answer-content .answer-empty');
      if(empty){const strong=empty.querySelector('strong'),p=empty.querySelector('p');if(strong)strong.textContent=t('answer.emptyTitle');if(p)p.textContent=t('answer.emptyText');}
      return;
    }
    $('#answer-description').textContent=current.length===1?t('doc.answerCountOne',{round:answer.questions.round,n:current.length}):t('doc.answerCount',{round:answer.questions.round,n:current.length});
    $('#answer-document-name').textContent=answer.path.split('/').at(-1)||t('answer.noDocument');
    if(state.answerTab==='current'){
      const cards=$('#answer-content').querySelectorAll('.question-card');
      cards.forEach((card,i)=>{
        const q=current[i];if(!q)return;
        const number=card.querySelector('.question-number');
        if(number)number.innerHTML=`${t('answer.question',{n:escape(q.number)})} <span>${i+1} / ${current.length}</span>`;
        const label=card.querySelector('label');if(label)label.textContent=t('answer.yourAnswer');
        const prompt=card.querySelector('.answer-prompt summary');
        if(prompt)prompt.innerHTML=`${t('answer.prompt')} <span class="answer-prompt-hint"></span>`;
        const code=card.querySelector('[data-answer-code]');if(code)code.textContent=t('answer.insertCode');
        const count=card.querySelector('[data-answer-count]');
        if(count)count.textContent=t('answer.charCount',{n:answerValue(q).length});
        const field=card.querySelector('[data-answer-index]');
        if(field){field.placeholder=t('answer.placeholder');if(document.activeElement!==field)field.setAttribute('aria-label',t('answer.yourAnswer'));}
      });
      $('#answer-content').querySelectorAll('.orphan-draft').forEach(section=>{
        const strong=section.querySelector('strong'),p=section.querySelector('p'),button=section.querySelector('[data-discard-answer]');
        if(strong)strong.textContent=t('answer.orphanTitle');
        if(p)p.textContent=t('answer.orphanText');
        if(button)button.textContent=t('answer.discard');
      });
      const footerStatus=$('#answer-draft-status');
      if(footerStatus)footerStatus.textContent=hasAnswers()||answerSourceDirty()?t('answer.statusDirty'):t('answer.footerStatus');
      const submit=$('#submit');
      if(submit){submit.innerHTML=`${t('answer.submit')} <span aria-hidden="true">→</span>`;submit.title=t('answer.submitTitle');}
      const note=$('#answer-footer p');if(note)note.textContent=t('answer.footerNote');
      $('#answer-question-nav').querySelectorAll('[data-answer-question]').forEach(button=>{
        const q=current[Number(button.dataset.answerQuestion)];if(!q)return;
        button.innerHTML=`${t('answer.question',{n:escape(q.number)})} <span class="answer-question-check" aria-hidden="true">${answerValue(q).trim()?'✓':''}</span>`;
        button.setAttribute('aria-label',t('answer.navLabel',{n:q.number,state:answerValue(q).trim()?t('answer.filled'):t('answer.notFilled')}));
      });
    }else if(state.answerTab==='records'){
      const viewedRound=activeRound();
      if(viewedRound)$('#answer-description').textContent=t('answer.roundHistory',{round:viewedRound});
      const note=$('#answer-records .answer-record-note');if(note)note.textContent=t(isReview()?'study.historyOnly':'answer.recordNote');
      const empty=$('#answer-records .answer-empty');
      if(empty){const p=empty.querySelector('p');if(p)p.textContent=t('answer.noRecords');const view=empty.querySelector('[data-answer-tab]');if(view)view.textContent=t('answer.viewFull');}
      const footer=$('#answer-footer p');if(footer)footer.textContent=t('answer.recordsFooter');
    }else{
      $('#answer-source-status').textContent=answerSourceDirty()||hasAnswers()?t('answer.dirtyShort'):t('answer.savedVersion');
      const edit=$('#answer-edit-source');if(edit)edit.textContent=state.answerEditing?t('common.preview'):t('common.edit');
      const save=$('#answer-save-source');
      if(save)save.innerHTML=`${t('answer.saveSource')} <span>Ctrl S</span>`;
      const note=$('#answer-footer p');if(note)note.textContent=state.answerEditing?t('answer.saveSourceNote'):t('answer.docFooter');
    }
    updateAnswerStatus();
  }
  function showAnswerTab(tab){
    if(state.answerTab===tab)return;
    state.answerTab=tab;
    state.answerEditing=false;
    renderAnswerWorkspace();
  }
  function renderAnswerWorkspace(){
    // Preserve native undo history, prompt state, selection and scroll while
    // visiting the records and preview tabs for the same set of questions.
    for(const [container,dispose] of answerViews){
      if(container.closest('#answer-content')&&renderedQuestions===state.answer?.questions.current)continue;
      dispose();answerViews.delete(container);
    }
    if(isReview()&&state.answerTab==='current')state.answerTab='records';
    const answer=state.answer,tab=state.answerTab;
    const review=isReview();
    const historyTab=$('.answer-tabs [data-answer-tab="records"]');
    historyTab.dataset.i18n=review?'study.history':'doc.answerRecordsTab';
    historyTab.textContent=t(historyTab.dataset.i18n);
    $('#answer-question-nav').classList.add('hidden');
    $('#answer-focus').disabled=!answer;
    $('#answer-document-name').textContent=answer?.path.split('/').at(-1)||t('answer.noDocument');$('#answer-document-name').title=answer?.path||'';
    document.querySelectorAll('[data-answer-tab]').forEach(b=>{b.setAttribute('aria-pressed',String(b.dataset.answerTab===tab));b.disabled=!answer||(review&&b.dataset.answerTab==='current');});
    $('#answer-content').classList.toggle('hidden',tab!=='current');$('#answer-records').classList.toggle('hidden',tab!=='records');$('#answer-document').classList.toggle('hidden',tab!=='document');
    $('#answer-edit-source').disabled=review;
    $('#answer-history').disabled=review;
    $('#answer-edit-source').textContent=state.answerEditing?t('common.preview'):t('common.edit');
    if(tab==='current'){renderAnswers();}
    else if(tab==='records'){
      const records=state.answerRecords,rounds=records?.rounds||[],tutor=records?.finalSections||[];
      const viewedRound=activeRound();
      if(viewedRound)$('#answer-description').textContent=t('answer.roundHistory',{round:viewedRound});
      const blocks=(records?.blocks||[]).filter(r=>r.kind!=='preamble'&&(!review||roundNumber(r.title)===viewedRound));
      $('#answer-records').innerHTML=(reviews?`<div class="review-tools"><button data-recall="round" data-i18n="recall.forRound">${t('recall.forRound')}</button></div>`:'')+
        `<p class="answer-record-note">${t(review?'study.historyOnly':'answer.recordNote')}</p>`+blocks.map((r,i)=>`<details class="answer-record" ${(!review||!reviews)&&(viewedRound?roundNumber(r.title)===viewedRound:i===rounds.length-1)?'open':''}><summary>${escape(r.title)}</summary><div class="markdown-body"></div></details>`).join('');
      $('#answer-records').querySelectorAll('.answer-record .markdown-body').forEach((container,i)=>{
        studyMarkdown(container,blocks[i].content,answer.path);
        const heading=container.firstElementChild;
        if(heading?.matches('h1,h2,h3,h4,h5,h6')&&heading.textContent.trim()===blocks[i].title.trim())heading.hidden=true;
      });
      $('#answer-records').scrollTop=0;
      if(review&&!blocks.length)$('#answer-records').insertAdjacentHTML('beforeend',`<p data-i18n="study.roundMissing">${t('study.roundMissing')}</p>`);
      if(!review&&!rounds.length&&!tutor.length)$('#answer-records').insertAdjacentHTML('beforeend',`<div class="answer-empty"><p>${t('answer.noRecords')}</p><button data-answer-tab="document">${t('answer.viewFull')}</button></div>`);
      $('#answer-footer').innerHTML=documentOnly?`<p>${t('answer.recordsFooter')}</p>`:
        `<button data-stage="review" data-i18n="study.review">${t('study.review')}</button>`+
        (review?`<button class="primary" id="back-current" data-i18n="study.back">${t('study.back')}</button>`:`<button class="primary" data-stage="continue" data-i18n="study.continue">${t('study.continue')}</button>`);
    }else{
      $('#answer-source-status').textContent=answerSourceDirty()||hasAnswers()?t('answer.dirtyShort'):t('answer.savedVersion');$('#answer-edit-source').textContent=state.answerEditing?t('common.preview'):t('common.edit');
      studyMarkdown($('#answer-document-preview'),state.answerSource,answer?.path||'');
      if(answer&&hasAnswers())previewCurrentAnswers();
      $('#answer-document-preview').classList.toggle('hidden',state.answerEditing);$('#answer-source').classList.toggle('hidden',!state.answerEditing);
      if($('#answer-source').value!==state.answerSource)$('#answer-source').value=state.answerSource;
      $('#answer-footer').innerHTML=state.answerEditing?`<div class="answer-footer-status" id="answer-draft-status" role="status"></div><button class="primary" id="answer-save-source">${t('answer.saveSource')} <span>Ctrl S</span></button><p>${t('answer.saveSourceNote')}</p>`:`<p>${t('answer.docFooter')}</p>`;
    }
    updateAnswerStatus();
  }
  async function acceptAnswer(result,{savedSource}={}){
    const pending=savedSource!==undefined&&state.answerSource!==savedSource?state.answerSource:result.content;
    state.answer=result;state.answerCache=null;state.answerSource=pending;state.answerBaseContent=result.content;state.answerBaseVersion=result.version;
    if(state.doc?.path===result.path){const displayed=text();state.doc=result;replaceSource(savedSource!==undefined&&displayed!==savedSource?displayed:result.content);}
    state.answerRecords=await api.answerRecords(result.content);state.parsedAnswerSource=result.content;
    dirtyState();await flushDraft();
    const focused=document.activeElement,inputFocus=focused?.matches('#answer-source,[data-answer-index]')?{id:focused.id,start:focused.selectionStart,end:focused.selectionEnd,top:focused.scrollTop}:null;
    const scrollTop=$('#answer-content').scrollTop;
    renderAnswerWorkspace();
    if(inputFocus){const input=document.getElementById(inputFocus.id);if(input){input.focus({preventScroll:true});input.setSelectionRange(inputFocus.start,inputFocus.end);input.scrollTop=inputFocus.top;$('#answer-content').scrollTop=scrollTop;}}
  }
  function answerEntries(){
    return (state.answer?.questions.current||[]).filter(q=>Object.hasOwn(state.answers,questionKey(q))&&state.answers[questionKey(q)]!==(q.answer?.value??'')).map(q=>({...q,value:state.answers[questionKey(q)]}));
  }
  async function previewCurrentAnswers(){
    const path=state.answer.path,source=state.answerSource,entries=answerEntries();
    try{
      const content=await api.composeAnswers(source,entries);
      if(state.answer?.path===path&&state.answerSource===source&&JSON.stringify(answerEntries())===JSON.stringify(entries)&&state.answerTab==='document'){
        studyMarkdown($('#answer-document-preview'),content,path);
        // Editing the full document edits the underlying text; pending answers
        // are included by the same save operation, without a second save step.
      }
    }catch(e){message(cleanError(e),true);}
  }
  async function materializeAnswers(){
    if(!state.answer)return;
    const entries=answerEntries(),source=state.answerSource;
    if(entries.length){
      const content=await api.composeAnswers(source,entries);
      state.answerSource=content;
      for(const q of entries)if(state.answers[questionKey(q)]===q.value)delete state.answers[questionKey(q)];
      if(state.doc.path===state.answer.path)replaceSource(content);
    }
    const records=await api.answerRecords(state.answerSource);
    state.answer.questions=records.questions;state.answerRecords=records;state.parsedAnswerSource=state.answerSource;
    dirtyState();await flushDraft();
  }
  async function saveAnswerDocument(){return saveAll();}
  async function answerHistory(target=state.answer){
    const forAnswer=target?.path===state.answer?.path;
    const titleKey=forAnswer?'history.title':'study.docHistory';
    if(!target)return;const backups=await api.backups(target.path);
    const date=b=>new Date(b.date).toLocaleString(i18n.locale);
    let selected=null,confirming=false;
    const render=()=>{
      $('#modal-title').textContent=t(titleKey);
      $('#modal-eyebrow').textContent=t('history.eyebrow');
      $('#modal-body').querySelectorAll('[data-answer-backup]').forEach((button,index)=>{
        button.textContent=date(backups[index]);
        button.setAttribute('aria-pressed',String(selected===backups[index]));
      });
      const action=$('#modal-actions button');
      action.textContent=t(!selected?'common.close':confirming?'history.confirm':'history.restore');
      action.classList.toggle('primary',!!selected);
      const note=$('#history-note');
      note.textContent=confirming?t('history.confirmText',{date:date(selected)}):t(backups.length?'history.note':'history.first');
      note.classList.toggle('confirming',confirming);
      $('#history-cancel').classList.toggle('hidden',!selected);
    };
    const restore=async()=>{
      if(!selected){closeModal();return;}
      if(forAnswer?hasAnswers()||answerSourceDirty():state.dirty){closeModal();throw Error(t('study.saveHistory'));}
      if(!confirming){confirming=true;render();$('#history-cancel').focus();return;}
      const result=await api.backupRestore(target.path,selected.id,target.version);
      closeModal();
      if(forAnswer)await acceptAnswer(result);
      else{state.doc=result;replaceSource(result.content);await flushDraft();}
      message(t(forAnswer?'toast.answerRestored':'study.restored'));
    };
    modal(t(titleKey),`<p id="history-note" class="modal-note" aria-live="polite"></p>
      ${backups.length?`<div class="history-layout"><nav class="history-list">
        ${backups.map(b=>`<button data-answer-backup="${escape(b.id)}"></button>`).join('')}
      </nav><pre id="answer-backup-preview" class="backup-preview" data-i18n="history.pick">${t('history.pick')}</pre></div>`:
      `<h3 data-i18n="history.empty">${t('history.empty')}</h3>`}`,
      [{label:t('common.close'),action:restore}],t('history.eyebrow'),{refresh:render});
    $('#modal-actions').insertAdjacentHTML('beforeend',`<button id="history-cancel" data-i18n="common.cancel">${t('common.cancel')}</button>`);
    $('#history-cancel').onclick=()=>{if(confirming){confirming=false;render();}else closeModal();};
    render();
    let request=0;
    $('#modal-body').onclick=async e=>{
      const button=e.target.closest('[data-answer-backup]');if(!button)return;
      const id=++request;
      selected=null;confirming=false;render();
      const preview=$('#answer-backup-preview');
      preview.setAttribute('aria-busy','true');
      try{
        const content=await api.backupRead(target.path,button.dataset.answerBackup);
        if(!button.isConnected||request!==id)return;
        selected=backups.find(b=>b.id===button.dataset.answerBackup);
        preview.removeAttribute('data-i18n');
        preview.textContent=content;preview.scrollTop=0;render();
      }catch(e){
        if(button.isConnected&&request===id){preview.removeAttribute('data-i18n');preview.textContent=cleanError(e);}
      }finally{
        if(request===id)preview.removeAttribute('aria-busy');
      }
    };
  }
  async function saveAll(){
    if(!state.doc)return;
    await flushDraft();
    const entries=answerEntries();
    let changed=false;
    // Save edits to the lesson as part of the same click as the answers.
    if(state.dirty&&state.doc.path!==state.answer?.path){
      const content=text(),result=await api.saveCurrent(state.doc.path,{content,baseContent:state.doc.content});
      state.doc=result;
      if(text()===content)replaceSource(result.content);
      changed=true;
    }
    if(state.answer&&(entries.length||answerSourceDirty()||(state.dirty&&state.doc.path===state.answer.path))){
      const content=state.answerSource,result=await api.saveCurrent(state.answer.path,{content,baseContent:state.answerBaseContent,answers:entries});
      for(const q of entries)if(state.answers[questionKey(q)]===q.value)delete state.answers[questionKey(q)];
      await acceptAnswer(result,{savedSource:content});
      changed=true;
    }
    dirtyState();await flushDraft();if(changed){
      $('#change-banner').classList.add('hidden');
      reviews?.invalidate();
    }
    message(changed?t('toast.savedChanges'):t('toast.saved'));
  }
  async function saveDoc(){return saveAll();}
  async function submitAnswers(){return saveAll();}
  function modal(title,body,actions,eyebrow=t('modal.eyebrow'),{refresh=null}={}){$('#modal-body').onclick=null;$('#modal-body').oninput=null;$('#modal-title').textContent=title;$('#modal-eyebrow').textContent=eyebrow;$('#modal-body').innerHTML=body;$('#modal-actions').innerHTML='';for(const a of actions){const b=document.createElement('button');b.textContent=a.label;if(a.primary)b.className='primary';b.onclick=()=>guarded(a.action);$('#modal-actions').append(b);}modalRefresh=refresh;modalFocus.open();}
  function closeModal(){
    if($('#review-sheet')){reviews?.cleanup(true);$('#modal-body').replaceChildren();$('#modal-actions').replaceChildren();}
    modalFocus.close();modalRefresh=null;applyPreferences();
  }
  function applyPreferences(p=state.preferences){
    document.documentElement.style.setProperty('--reading-font',p.fontSize+'px');
    document.documentElement.style.setProperty('--reading-line',p.lineHeight);
    document.documentElement.style.setProperty('--reading-width',p.readingWidth+'px');
  }
  function preferences(){
    const fields=[
      ['font-size','fontSize',13,24,1,'px','font-output',`<span data-i18n="pref.fontSize">${t('pref.fontSize')}</span>`],
      ['line-height','lineHeight',1.4,2.4,0.1,'','line-output',`<span data-i18n="pref.lineHeight">${t('pref.lineHeight')}</span>`],
      ['reading-width','readingWidth',540,1200,20,'px','width-output',`<span data-i18n="pref.readingWidth">${t('pref.readingWidth')}</span>`],
    ];
    const form=fields.map(([id,key,min,max,step,unit,output,label])=>`<label>
      ${label}
      <output id="${output}" for="${id}"></output>
      <input id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${state.preferences[key]}">
    </label>`).join('');
    const read=()=>({
      fontSize:Number($('#font-size').value),lineHeight:Number($('#line-height').value),
      readingWidth:Number($('#reading-width').value),backupRetention:Number($('#retention').value)
    });
    const preview=()=>{
      const pending=read();
      for(const [id,key,min,max,,unit,output] of fields){
        $('#'+output).value=pending[key]+unit;
        $('#'+id).style.setProperty('--filled',100*(pending[key]-min)/(max-min)+'%');
      }
      $('#retention-error').classList.add('hidden');
      applyPreferences(pending);
      $('.reading-sample').style.setProperty('--sample-width',Math.round(100*pending.readingWidth/1200)+'%');
    };
    modal(t('pref.title'),`<div class="reading-sample"><strong data-i18n="pref.example">${t('pref.example')}</strong><p data-i18n="pref.sample">${t('pref.sample')}</p></div>
      <div class="preferences-form reading-options">${form}
      <label><span data-i18n="pref.retention">${t('pref.retention')}</span><input id="retention" required type="number" min="5" max="100" step="1" value="${state.preferences.backupRetention}" aria-describedby="retention-error"></label>
      <p class="hidden" role="alert" id="retention-error" data-i18n="pref.range">${t('pref.range')}</p>
      <button id="pref-defaults" data-i18n="pref.defaults">${t('pref.defaults')}</button></div>`,
      [{label:t('pref.save'),primary:true,action:async()=>{
        if(!$('#retention').checkValidity()){
          $('#retention-error').classList.remove('hidden');$('#retention').focus();return;
        }
        state.preferences=await api.preferences(read());
        closeModal();message(t('toast.prefsSaved'));
      }},{label:t('common.cancel'),action:async()=>closeModal()}],t('pref.eyebrow'),{refresh:()=>{
        $('#modal-title').textContent=t('pref.title');$('#modal-eyebrow').textContent=t('pref.eyebrow');
        $('#modal-actions button').textContent=t('pref.save');
        $('#modal-actions button:last-child').textContent=t('common.cancel');
      }});
    $('#pref-defaults').onclick=()=>{
      $('#font-size').value=16;$('#line-height').value=1.9;$('#reading-width').value=820;$('#retention').value=20;
      preview();
    };
    $('#modal-body').oninput=preview;preview();
  }
  function chooseCourse(){
    const guides=lessonFiles();
    const related=state.documents.filter(d=>!['guide','answer'].includes(d.kind));
    const shown=new Set([...guides,...related].map(f=>f.path));
    const others=allFiles().filter(f=>f.readable&&!shown.has(f.path));
    const folders=documentOnly?[]:recentFolders();
    const item=({path},title=path.split('/').at(-1))=>({title,path,disabled:isDetached(path)});
    let repaint;
    const groups=()=>[
      {label:state.workspace?.name||t('course.title'),symbol:symbols.guide,items:guides.map(f=>item(f,f.description?.lesson||f.path.split('/').at(-2)||f.name))},
      {label:t('course.related'),symbol:symbols.file,items:related.map(f=>item(f))},
      {label:t('course.recent'),symbol:symbols.folder,workspace:true,items:folders.map(path=>({title:path.split(/[\\/]/).at(-1)||path,path}))},
      {label:t('course.other'),symbol:symbols.file,items:others.map(f=>item(f))},
    ];
    modal(t('course.title'),`<div class="lesson-query">${icon('<circle cx="10" cy="10" r="6.5"/><path d="m15 15 6 6"/>',19)}
        <input id="lesson-search" type="search" data-i18n-placeholder="course.search" data-i18n-aria-label="course.search" placeholder="${t('course.search')}" aria-label="${t('course.search')}">
        </div><div id="lesson-results"></div>`,
      [{label:t('common.close'),action:async()=>closeModal()}],t('course.eyebrow'),{refresh:()=>{
        $('#modal-title').textContent=t('course.title');$('#modal-eyebrow').textContent=t('course.eyebrow');
        $('#modal-actions button').textContent=t('common.close');repaint(groups());
      }});
    $('#modal-actions').insertAdjacentHTML('afterbegin',`<small data-i18n="course.keys">${t('course.keys')}</small>`);
    repaint=mountLessonPicker({input:$('#lesson-search'),list:$('#lesson-results'),groups:groups(),escape,activePath:state.doc?.path,icon});
    $('#modal-body').onclick=e=>{if(e.target.closest('[data-file],[data-workspace]'))closeModal();};
  }
  document.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b)return;
    if(b.disabled)return;
    if(b.dataset.revert!==undefined){
      const index=Number(b.dataset.revert),q=state.answer.questions.current[index];
      const field=$('[data-answer-index="'+index+'"]');
      field.value=q.answer?.value??'';
      field.dispatchEvent(new Event('input',{bubbles:true}));
      field.focus({preventScroll:true});return;
    }
    if(b.id==='doc-history'){guarded(()=>answerHistory(state.doc));return;}
    if(b.dataset.recall){
      guarded(()=>reviews.open(b.dataset.recall==='round'?{path:state.answer.path,round:activeRound()||currentRound()}:null));
      return;
    }
    if(b.id==='assess'){guarded(()=>askTutor('assess'));return;}
    if(b.dataset.hint!==undefined){
      const q=state.answer.questions.current[Number(b.dataset.hint)];
      guarded(()=>askTutor('hint',{question:q.title,quote:q.prompt}));return;
    }
    if(b.dataset.stage){guarded(()=>askTutor(b.dataset.stage,{goal:$('#study-goal')?.value}));return;}
    if(b.id==='back-current'){
      guarded(async()=>{
        const path=state.doc.path;
        const index=path.replace(/第[一二三四五六七八九十\d]+轮_教学引导\./,'01_教学引导.');
        const target=allFiles().find(f=>f.path.replace(/第[一二三四五六七八九十\d]+轮_教学引导\./,'01_教学引导.')===index&&roundNumber(f.name)===currentRound());
        await navigateRound(target?.path||await defaultTeachingPath(index),currentRound());
      });return;
    }
    if(b.dataset.workspace){guarded(()=>importFolder(b.dataset.workspace));return;}
    if(b.dataset.progress){guarded(()=>showProgress(b.dataset.progress));return;}
    if(b.dataset.models){guarded(async()=>{await refreshModels();await showProgress('models');});return;}
    if(b.id==='blind-retell'){startBlindRetell();return;}
    if(b.dataset.file){
      guarded(async()=>{
        if(b.dataset.file===state.doc?.path&&!b.dataset.resultLine&&!isDetached(b.dataset.file)){
          if(homeView)await resumeWorkspace();
          if(page!=='document')returnToDocument();
          return;
        }
        await selectFile(b.closest('#tree,.course-list')?await defaultTeachingPath(b.dataset.file):b.dataset.file,{line:b.dataset.resultLine?Number(b.dataset.resultLine):null});
      });
      return;
    }
    if(b.dataset.jumpAnswer!==undefined){focusAnswer();return;}
    if(b.dataset.discardAnswer){renderedQuestions=null;delete state.answers[b.dataset.discardAnswer];renderAnswerWorkspace();dirtyState();scheduleDraft();return;}
    if(b.id==='next-question'){showAnswerQuestion(Number(b.dataset.index),{focus:true});return;}
    if(b.dataset.answerQuestion!==undefined){showAnswerQuestion(Number(b.dataset.answerQuestion));return;}
    if(b.dataset.answerTab){
      const tab=b.dataset.answerTab;
      if(state.parsedAnswerSource===state.answerSource)showAnswerTab(tab);
      else guarded(async()=>{await materializeAnswers();showAnswerTab(tab);});
      return;
    }
    if(b.dataset.answerCode!==undefined){
      const input=$('#answer-'+b.dataset.answerCode);
      const {selectionStart:from,selectionEnd:to,value}=input;
      const prefix=(from&&value[from-1]!=='\n'?'\n':'')+'```\n';
      const block=prefix+value.slice(from,to)+'\n```\n';
      input.focus();
      if(!document.execCommand('insertText',false,block)){
        input.setRangeText(block,from,to,'end');
        input.dispatchEvent(new Event('input',{bubbles:true}));
      }
      input.setSelectionRange(from+prefix.length,to+prefix.length);
      return;
    }
    if(b.id==='answer-edit-source'||b.id==='answer-edit-fallback'){const edit=()=>{state.answerTab='document';state.answerEditing=b.id==='answer-edit-fallback'||!state.answerEditing;renderAnswerWorkspace();if(state.answerEditing)$('#answer-source').focus();};if(hasAnswers()||state.parsedAnswerSource!==state.answerSource)guarded(async()=>{await materializeAnswers();edit();});else edit();return;}
    if(b.id==='document-popout'){guarded(popout);return;}
    if(b.id==='answer-save-source'){guarded(saveAnswerDocument);return;}
    if(b.id==='answer-history'){guarded(answerHistory);return;}
    const actions={'import':()=>importFolder(),'welcome-import':()=>importFolder(),'welcome-demo':()=>importFolder('__demo__'),'recent-open':()=>importFolder(b.dataset.root),save:saveDoc,submit:submitAnswers,preferences:async()=>preferences(),'choose-course':async()=>chooseCourse(),refresh:async()=>{await handleExternalChange();await refreshModels();},'load-changes':()=>state.doc&&selectFile(state.doc.path),'open-answer':()=>state.answer&&selectFile(state.answer.path),'continue-learning':continueLearning,'modal-close':async()=>closeModal()};
    if(actions[b.id])guarded(actions[b.id]);
  });
  $('#modal').addEventListener('click',e=>{if(e.target===$('#modal'))closeModal();});
  $('#answers-panel').addEventListener('keydown',e=>{
    if(isComposing(e)||e.defaultPrevented||!e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||state.answerTab!=='current')return;
    if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;
    const index=state.answer?.questions.current.findIndex(q=>questionKey(q)===activeQuestionKey);
    if(index==null||index<0||!$('#answer-'+index))return;
    e.preventDefault();
    showAnswerQuestion(index+(e.key==='ArrowLeft'?-1:1),{focus:true});
  });
  $('#answer-content').addEventListener('input',e=>{if(e.target.dataset.answerIndex!==undefined){const q=state.answer.questions.current[Number(e.target.dataset.answerIndex)];state.answers[questionKey(q)]=e.target.value;const count=document.querySelector(`[data-answer-count="${e.target.dataset.answerIndex}"]`);if(count)count.textContent=t('answer.charCount',{n:e.target.value.length});const button=document.querySelector(`[data-answer-question="${e.target.dataset.answerIndex}"]`);if(button){button.querySelector('.answer-question-check').textContent=e.target.value.trim()?'✓':'';button.setAttribute('aria-label',t('answer.navLabel',{n:q.number,state:e.target.value.trim()?t('answer.filled'):t('answer.notFilled')}));}dirtyState();scheduleDraft();updateAnswerStatus();}});
  $('#answer-source').addEventListener('input',e=>{state.answerSource=e.target.value;state.answerCache={...(state.answerCache||{}),content:state.answerSource,baseContent:state.answerBaseContent,baseVersion:state.answerBaseVersion};if(state.doc.path===state.answer.path)replaceSource(state.answerSource);dirtyState();scheduleDraft();$('#answer-source-status').textContent=t('answer.dirtyShort');updateAnswerStatus();});
  for(const selector of ['#answer-records','#answer-document-preview','#answer-content'])$(selector).addEventListener('click',e=>{const link=e.target.closest('a');if(!link)return;const href=link.getAttribute('href');e.preventDefault();if(/^https?:\/\//i.test(href)){api.external(href);return;}if(href&&!href.startsWith('#')){const path=resolveLink(state.answer.path,href);if(path)guarded(()=>selectFile(path));}});
  $('#editor').addEventListener('click',e=>{const link=e.target.closest('a');if(!link)return;e.preventDefault();if(!e.ctrlKey&&!e.metaKey)return;const href=link.getAttribute('href');if(!href)return;if(/^https?:\/\//i.test(href)){api?.external(href);return;}if(href.startsWith('#')){let title=href.slice(1);try{title=decodeURIComponent(title);}catch{}const target=[...$('#editor').querySelectorAll('h1,h2,h3,h4,h5,h6')].find(h=>h.id===title||h.textContent.toLowerCase().replace(/\s+/g,'-')===title);target?.scrollIntoView();return;}const p=resolveLink(state.doc.path,href);if(p)guarded(()=>selectFile(p));});
  let dragCounter=0;document.addEventListener('dragenter',e=>{e.preventDefault();if(e.dataTransfer?.types.includes('Files')){dragCounter++;$('#drop-overlay').classList.remove('hidden');}});document.addEventListener('dragover',e=>e.preventDefault());document.addEventListener('dragleave',e=>{e.preventDefault();if(--dragCounter<=0){dragCounter=0;$('#drop-overlay').classList.add('hidden');}});document.addEventListener('drop',e=>{e.preventDefault();dragCounter=0;$('#drop-overlay').classList.add('hidden');const file=e.dataTransfer.files[0];if(file&&api)guarded(()=>importFolder(api.droppedPath(file)));});
  api?.onShortcut(name=>guarded(()=>{
    if($('#review-sheet'))return reviews.flush();
    if(name==='home')return showHome();
    if(name==='import')return state.documentWindow?Promise.resolve():importFolder();
    if(page!=='document'||homeView)return Promise.resolve();
    return saveAll();
  }));
  api?.onPrepareClose(async()=>{try{await reviews?.flush();await flushDraft();await api.closeReady(true);}catch(e){await api.closeReady(false);message(cleanError(e),true);}});
  let changeRunning=false,changePending=false;
  const handleExternalChange=async()=>{
    if(changeRunning||homeView){changePending=true;return;}
    changeRunning=true;
    try{
      do{
        changePending=false;
        const activeEpoch=loadEpoch;
        if(state.workspace){state.workspace=await api.tree();await updateLearning();await updateDocuments();}
        if(!state.doc&&state.workspace&&activeEpoch===loadEpoch){
          const guide=await defaultTeachingPath()||lessonFiles()[0]?.path;
          if(guide)await selectFile(guide);
        }
        if(state.doc&&activeEpoch===loadEpoch){
          const docPath=state.doc.path,answerPath=state.answer?.path;
          const disk=await api.read(docPath);
          const answer=answerPath&&answerPath!==docPath?await api.read(answerPath):null;
          if(activeEpoch!==loadEpoch)continue;
          if(disk.version!==state.doc.version)$('#change-banner').classList.remove('hidden');
          if(!state.answer&&state.description?.kind==='guide'&&!state.dirty&&await api.companion(docPath)){
            await selectFile(docPath,{round:state.sharedRound});continue;
          }
          const updated=answer||(answerPath===disk.path?disk:null);
          if(updated&&state.answer&&updated.version!==state.answer.version){
            if(!hasAnswers()&&!answerSourceDirty()&&!(state.doc.path===updated.path&&state.dirty))await acceptAnswer(updated);
            else $('#change-banner').classList.remove('hidden');
          }
        }
      }while(changePending);
    }catch{message(t('toast.documentGone'),true);}
    finally{changeRunning=false;}
  };
  api?.onChange(()=>{reviews?.invalidate();return handleExternalChange();});
  api?.onMentalModelsChange?.(()=>{void refreshModels();});
  api?.onWarning(text=>message(t('toast.warningPrefix',{message:text}),true));
  if(!documentOnly)api?.onDocumentWindowsChange(event=>{if(event.root!==state.workspace?.root)return;if(event.type==='closed')returningPaths.add(event.path);detachedWindows=event.windows||[];drawTree();document.body.classList.toggle('answer-detached',!!state.answer&&isDetached(state.answer.path));windowEvents.push(event);drainWindowEvents();});
  if(api){api.preferences().then(p=>{state.preferences=p;applyPreferences();});if(documentOnly){api.documentWindowInfo().then(async info=>{state.documentWindow=info;document.body.classList.add(info.kind==='answer'?'answer-document-window':'guide-document-window');await guarded(()=>importFolder(info.root,info.path));});}else api.lastRoot().then(async root=>{if(root){$('#recent').innerHTML=`<button id="recent-open" data-root="${escape(root)}">${t('header.recent',{path:escape(root)})} <span aria-hidden="true">→</span></button>`;await guarded(()=>importFolder(root));}});}else $('#recent').textContent=t('welcome.webPreview');

  function documentChrome(){
    const description=state.description;if(!state.doc||!description)return;
    const viewedRound=roundNumber(state.doc.path.split('/').at(-1));
    if(!state.documentWindow)$('#document-title').textContent=viewedRound&&description.kind==='guide'?t('doc.roundTitle',{n:viewedRound}):description.lesson?`${description.lesson} · ${t(`kind.${description.kind}`)}`:state.doc.path.split('/').at(-1).replace(/\.(md|markdown|txt)$/i,'');
    $('#document-kind').textContent=t('doc.kindBadge',{label:t(`kind.${description.kind}`),type:description.kind==='guide'?t('doc.typeGuide'):description.kind==='answer'?t('doc.typeAnswer'):t('doc.typeMarkdown')});
    if(state.documentWindow){$('.native-titlebar span').textContent=description.lesson||t(`kind.${description.kind}`);if(state.documentWindow.kind==='answer')$('.answer-heading h2').textContent=description.lesson||t('kind.answer');}
  }
  // CSS-only affordances (the prompt expand/collapse hint) read these variables,
  // so a language switch can retranslate them without rebuilding any DOM.
  function applyChromeVariables(){
    document.documentElement.style.setProperty('--answer-expand-label',`'${t('answer.expand')}'`);
    document.documentElement.style.setProperty('--answer-collapse-label',`'${t('answer.collapse')}'`);
  }
  // Repaint every application-owned label after a language switch. Document text,
  // drafts, the active selection and unsaved answers all stay untouched.
  i18n.subscribe(()=>{
    applyChromeVariables();
    // An open dialog keeps its DOM (form values, focus, previews); only the
    // application-owned title/action labels are refreshed in place.
    try { modalRefresh?.(); } catch { /* a dialog must not break the rest of the switch */ }
    if(!state.doc&&state.workspace)$('#breadcrumb').textContent=state.workspace.name;
    else if(!state.doc)$('#breadcrumb').innerHTML=`<span>${t('breadcrumb.workspace')}</span> <span>/</span> <span>${t('breadcrumb.welcome')}</span>`;
    setAnswerFocused(document.body.classList.contains('answer-focused'));
    if(state.workspace){
      $('#workspace-meta').textContent=state.workspace.stg?t('header.workspaceStg'):t('header.workspacePlain');
      $('#workspace-name').textContent=state.workspace.name;
    }else{
      $('#workspace-name').textContent=t('header.noWorkspace');
      $('#workspace-meta').textContent=t('header.workspaceMeta');
      $('#status-left').textContent=t('status.local');
    }
    updateContinue();
    if(state.learning)updateLearning();
    drawTree();documentChrome();
    dirtyState();updateDocumentText();
    if(state.doc)refreshAnswerChrome();
    if(page!=='document')renderProgress();
    if(homeView){homeLabel();reviews?.refreshHome();}
  });
  applyChromeVariables();
}

