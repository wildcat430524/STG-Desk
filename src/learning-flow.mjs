// Desk only prepares a message. The DSH composer owns the decision to send.
const requests={
  start:['请从我的具体问题直接开始，先给一个能动手的小例子和第一步练习。','Start with my question. Give me a small worked example and a first exercise.'],
  clarify:['帮我理清学习目标。每次只问一个影响起点的必要问题，等我回答后再继续。','Help me clarify my goal. Ask one question at a time to find my starting point and wait for my reply.'],
  ask:['请结合上下文解释下面这段话，用一个具体例子说明。仅答疑，不改学习记录。','Explain this passage in context with an example. Leave my learning records unchanged.'],
  branch:['这是一条探索支线。请从引文出发，拆解背后的原理，最后说明它和主线的关系。不推进主线或写入学习档案。','Explore the principles behind this passage and connect them back to the main lesson. Leave course progress and records unchanged.'],
  hint:['请只给这道题的下一步提示，先不要给出答案或评估，也不修改记录。','Give me a hint for the next step, without revealing the answer, grading it or changing records.'],
  assess:['请重新读取本轮回答文件，按本课程导师协议正式评估所有适用维度，逐题追加证据与反馈。保留历次原答与反馈，不代答。证据不足或未全部通过时留在本轮，给出补练建议。','Read the saved answer file again. Formally assess every applicable dimension under the course protocol. Append evidence and feedback for each question. Preserve all previous attempts and feedback. Never answer for me. If evidence is incomplete or any dimension is unmet, stay on this round and suggest further practice.'],
  review:['请带我复习指定轮次的原题、原答与反馈，先让我自己回忆一个关键点，不要改动原始记录。','Review the questions, original answers and feedback from this round with me. Start with one recall question. Leave the records unchanged.'],
  continue:['请根据最近一次评估与学习档案安排下一步，证据不足时先补练，不要直接跳到下一课。','Plan the next step using my latest assessment and learning record. If the evidence is incomplete, give me a practice task first.'],
};
export function tutorPrompt(intent,context={},locale='zh-CN'){
  const en=locale==='en';
  const {goal,quote,lesson,round,guide,answer,profile,question}=context;
  const instruction=requests[intent][en?1:0];
  if(intent==='start'||intent==='clarify'){
    const protocol=en?'Follow the StepsToGreat teaching protocol and any course rules in this folder. Keep course material and student answers in separate Markdown files.':'请遵循 StepsToGreat 教学协议和本目录的课程规则，教学引导与学生回答分别保存在对应的 Markdown 文件中。';
    return [String(goal||'').trim(),instruction,protocol].filter(Boolean).join('\n\n');
  }
  const fields=[
    [en?'Lesson':'课程',lesson],
    [en?'Round':'轮次',round],
    [en?'Question':'题目',question],
    [en?'Source':'原文',guide],
    [en?'Answers':'作答',answer],
    [en?'Learning record':'学习档案',profile],
  ].filter(([,value])=>value).map(([name,value])=>'- '+name+' · '+value);
  return [instruction,fields.join('\n'),quote&&quote.trim().replace(/^/gm,'> ')].filter(Boolean).join('\n\n');
}

export function roundNumber(value){
  const english=String(value||'').match(/^\s*Round\s+(\d+)\b/i);
  if(english)return Number(english[1]);
  const token=String(value||'').replace(/\s+/g,'').match(/第([一二三四五六七八九十零\d]+)轮/)?.[1];
  if(!token)return null;
  if(/^\d+$/.test(token))return Number(token);
  const digit=c=>'零一二三四五六七八九'.indexOf(c);
  if(!token.includes('十'))return digit(token)||null;
  const [tens,ones]=token.split('十');
  return (tens?digit(tens):1)*10+(ones?digit(ones):0);
}

export function roundAnchor(headings,number){
  const rounds=headings.map(roundNumber);
  const index=rounds.indexOf(number);
  // The first exercise heading often follows the explanation for that round.
  // Only jump past the explanation when earlier rounds share this file.
  if(index<=0||!rounds.slice(0,index).some(Boolean))return 0;
  return index;
}

export function createReadingPosition(scroller){
  const keys=new Map();
  let current=null,request;
  function remember(){
    if(!current||!scroller.clientHeight)return;
    keys.delete(current);
    keys.set(current,scroller.scrollTop);
    if(keys.size>240)keys.delete(keys.keys().next().value);
    try{localStorage.setItem('stg-reading-v1',JSON.stringify([...keys]));}catch{/* Keep the in-memory copy. */}
  }
  try{
    for(const [key,value] of JSON.parse(localStorage.getItem('stg-reading-v1')||'[]').slice(-240)){
      if(typeof key==='string'&&Number.isFinite(value))keys.set(key,value);
    }
  }catch{/* A corrupted preference must not block opening a lesson. */}
  const leave=()=>{
    clearTimeout(request);remember();current=null;
  };
  scroller.addEventListener('scroll',()=>{
    clearTimeout(request);
    if(current)request=setTimeout(remember,225);
  },{passive:true});
  window.addEventListener('pagehide',leave);
  return {leave,enter(root,path,round,explicitLine){
    current=JSON.stringify([root,path,round]);
    if(explicitLine)return;
    const headings=[...scroller.querySelectorAll('.visual-document > :is(h1,h2,h3,h4,h5,h6)')];
    const index=round?roundAnchor(headings.map(h=>h.textContent),round):0;
    const top=keys.get(current)??(index?headings[index].getBoundingClientRect().top-scroller.getBoundingClientRect().top+scroller.scrollTop-20:0);
    scroller.scrollTop=top;
    // The split pane can settle one frame later, or after local images load.
    if(scroller.scrollTop+1<top){
      const key=current;
      const resize=new ResizeObserver(()=>{
        if(current!==key||scroller.scrollTop+1>=top){resize.disconnect();return;}
        scroller.scrollTop=top;
      });
      if(scroller.firstElementChild)resize.observe(scroller.firstElementChild);
      const stop=()=>{resize.disconnect();controller.abort();};
      const controller=new AbortController();
      for(const type of ['wheel','pointerdown','keydown'])scroller.addEventListener(type,stop,{signal:controller.signal});
      setTimeout(stop,1800);
    }
  }};
}

export function mountQuoteActions({t,ask}){
  const tools=document.createElement('div');
  tools.className='study-quote hidden';
  tools.setAttribute('role','toolbar');
  document.body.append(tools);
  let quote='',fromAnswer=false;
  const close=()=>tools.classList.add('hidden');
  for(const intent of ['ask','branch']){
    const button=document.createElement('button');
    button.dataset.inquiry=intent;
    button.addEventListener('mousedown',e=>e.preventDefault());
    button.onclick=()=>{close();ask(intent,quote,fromAnswer);};
    tools.append(button);
  }
  function show(){
    const selection=getSelection();
    if(!selection?.rangeCount||selection.isCollapsed||document.querySelector('dialog[open]'))return close();
    const range=selection.getRangeAt(0);
    const node=range.commonAncestorContainer;
    const host=(node.nodeType===1?node:node.parentElement)?.closest('#editor,#answer-records,#answer-document-preview,.question-prompt');
    if(!host||!host.getClientRects().length)return close();
    quote=selection.toString().trim();
    if(!quote)return close();
    fromAnswer=host.id!=='editor';
    const rect=range.getBoundingClientRect();
    for(const button of tools.children)button.textContent=t(button.dataset.inquiry==='ask'?'study.ask':'study.branch');
    tools.classList.remove('hidden');
    tools.style.left=Math.max(8,Math.min(innerWidth-tools.offsetWidth-8,(rect.left+rect.right-tools.offsetWidth)/2))+'px';
    tools.style.top=Math.max(8,rect.top>tools.offsetHeight+10?rect.top-tools.offsetHeight-7:Math.min(innerHeight-tools.offsetHeight-8,rect.bottom+7))+'px';
  }
  document.addEventListener('pointerup',e=>{if(!tools.contains(e.target))requestAnimationFrame(show);});
  document.addEventListener('keyup',e=>{if(e.key==='Escape')close();else if(e.shiftKey)show();});
  document.addEventListener('selectionchange',()=>{if(getSelection()?.isCollapsed)close();});
  document.addEventListener('scroll',close,true);
  document.addEventListener('stg-document-changed',close);
  window.addEventListener('resize',close);
}
