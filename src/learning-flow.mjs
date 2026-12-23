export { tutorPrompt } from '../lib/tutor-prompt.mjs';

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
