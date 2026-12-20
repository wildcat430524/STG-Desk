import {i18n} from './i18n.js';
import {isComposing,onEscape} from './ui-interactions.js';

export function mountHomeShortcut({api,dshOnly=false,onHome}){
  if(dshOnly){
    const menu=document.querySelector('#dsh-more-menu');
    menu.insertAdjacentHTML('beforeend','<button data-home data-i18n="header.home" data-i18n-title="header.goHome" aria-keyshortcuts="Alt+Home"></button>');
  }
  const go=onHome||async function(){
    try{
      if(!await api.showHome())window.alert(i18n.t('home.closed'));
      else if(dshOnly)await api.dshMinimize();
    }catch(error){window.alert(error.message);}
  };
  for(const button of document.querySelectorAll('[data-home]')){
    button.addEventListener('mousedown',event=>event.preventDefault());
    button.addEventListener('click',go);
  }
  document.addEventListener('keydown',event=>{
    if(isComposing(event)||event.key!=='Home'||!event.altKey||event.shiftKey||event.ctrlKey||event.metaKey)return;
    if(document.querySelector('dialog[open],#modal:not(.hidden)'))return;
    event.preventDefault();
    if(!event.repeat)go();
  },true);
}

export function mountContents({editor,trigger,menu}){
  const t=key=>i18n.t(key);
  const open=()=>menu.matches(':popover-open');
  const close=()=>{if(open())menu.hidePopover();};
  const rows=()=>[...menu.querySelectorAll('button')];
  const headings=()=>[...editor.querySelectorAll('.visual-document > :is(h1,h2,h3,h4,h5,h6)')].filter(h=>h.textContent.trim());
  let frame;
  function position(){
    const anchor=trigger.getBoundingClientRect();
    menu.style.left=Math.max(10,Math.min(anchor.left,innerWidth-menu.offsetWidth-10))+'px';
    menu.style.top=anchor.bottom+6+'px';
    menu.style.maxHeight=Math.max(100,innerHeight-anchor.bottom-22)+'px';
  }
  function populate(){
    const outline=headings(),origin=editor.getBoundingClientRect().top;
    const level=outline.reduce((min,h)=>Math.min(min,Number(h.tagName[1])),6);
    const current=outline.findLast(h=>h.getBoundingClientRect().top<=origin+64);
    menu.replaceChildren();
    for(const heading of [null,...outline]){
      const row=document.createElement('button');
      row.type='button';
      row.textContent=heading?.textContent.trim()||t('doc.top');
      row.style.setProperty('--indent',heading?Math.min(3,Number(heading.tagName[1])-level):0);
      row.setAttribute('role','menuitem');
      row.tabIndex=-1;
      if(heading===(current??null))row.setAttribute('aria-current','location');
      row.onclick=()=>{
        close();
        trigger.focus({preventScroll:true});
        editor.scrollTop=heading?heading.getBoundingClientRect().top-origin+editor.scrollTop-22:0;
      };
      menu.append(row);
    }
    position();
    const active=menu.querySelector('[aria-current]');
    active?.focus({preventScroll:true});
    active?.scrollIntoView({block:'nearest'});
  }
  menu.addEventListener('toggle',()=>{
    trigger.setAttribute('aria-expanded',String(open()));
    if(open())populate();
  });
  onEscape(open,()=>{close();trigger.focus({preventScroll:true});},500);
  menu.addEventListener('keydown',event=>{
    if(isComposing(event))return;
    if(event.key==='Tab'){close();trigger.focus({preventScroll:true});return;}
    const list=rows(),index=list.indexOf(document.activeElement);
    const next={ArrowDown:index+1,ArrowUp:index-1,Home:0,End:list.length-1}[event.key];
    if(typeof next==='number'){
      event.preventDefault();
      list[(next+list.length)%list.length]?.focus();
    }
  });
  // Scroll position is local to this view. It never contributes to mastery.
  const progress=document.createElement('div');
  progress.className='reading-position';
  progress.setAttribute('aria-hidden','true');
  editor.before(progress);
  const update=()=>{
    cancelAnimationFrame(frame);
    frame=requestAnimationFrame(()=>{
      const full=editor.scrollHeight-editor.clientHeight;
      const ratio=full>1?Math.max(0,Math.min(1,editor.scrollTop/full)):0;
      progress.style.transform='scaleX('+ratio+')';
    });
  };
  const size=new ResizeObserver(update);
  const observe=()=>{
    size.disconnect();size.observe(editor);
    if(editor.firstElementChild)size.observe(editor.firstElementChild);
    update();
  };
  observe();
  new MutationObserver(observe).observe(editor,{childList:true});
  editor.addEventListener('scroll',update,{passive:true});
  document.addEventListener('stg-document-changed',close);
  window.addEventListener('resize',close);
  i18n.subscribe(close);
}

export function mountLessonPicker({input,list,groups,escape,activePath,icon}){
  const t=key=>i18n.t(key);
  let limit=80;
  const rows=()=>[...list.querySelectorAll('button:not(:disabled)')];
  function show(){
    const query=input.value.trim().toLowerCase().split(/\s+/);
    let count=0;
    const sections=groups.map(({label,items,symbol,workspace=false})=>{
      const found=[];
      for(const {title,path,disabled} of items){
        const haystack=(title+' '+path).toLowerCase();
        if(!query.every(term=>haystack.includes(term)))continue;
        if(++count>limit)break;
        const selected=activePath===path;
        found.push(`<button data-${workspace?'workspace':'file'}="${escape(path)}" ${selected?'aria-current="page"':''} ${disabled?'disabled':''}>
          ${icon(symbol,18)}<span><strong>${escape(title)}</strong><small>${escape(path)}</small></span>
          ${selected?'<em>'+t('course.current')+'</em>':disabled?'<em>'+t('doc.detachedBadge')+'</em>':''}</button>`);
      }
      return found.length?`<h3>${escape(label)}</h3><div class="course-list">${found.join('')}</div>`:'';
    });
    list.innerHTML=sections.join('')||(`<p class="modal-note">${t(input.value.trim()?'course.noMatch':'course.empty')}</p>`);
    if(count>limit){
      const more=document.createElement('button');
      more.className='more-results';
      more.textContent=t('course.more');
      more.onclick=()=>{
        const index=rows().indexOf(more);
        limit+=80;show();rows()[index]?.focus();
      };
      list.append(more);
    }
  }
  input.oninput=()=>{limit=80;show();list.scrollTop=0;};
  const navigate=event=>{
    if(isComposing(event)||event.altKey||event.ctrlKey||event.metaKey)return;
    const fromSearch=event.target===input;
    if(event.key==='Enter'&&fromSearch){event.preventDefault();rows()[0]?.click();return;}
    if(!['ArrowDown','ArrowUp'].includes(event.key))return;
    event.preventDefault();
    const items=[input,...rows()],index=items.indexOf(event.target);
    const step=event.key==='ArrowDown'?1:-1;
    items[(index+items.length+step)%items.length].focus();
  };
  input.onkeydown=list.onkeydown=navigate;
  show();input.focus();
  return updatedGroups=>{groups=updatedGroups;show();};
}
