import './round-navigation.css';
import {onEscape,isComposing} from './ui-interactions';
import {i18n} from './i18n.js';

export function mountRoundNavigation({escape,icon,onSelect}){
  const trigger=document.querySelector('#round-switch'),menu=document.querySelector('#round-menu');
  const strip=document.querySelector('.document-access-label');
  const caption=document.createElement('span');caption.className='round-switch-label';trigger.prepend(caption);
  const quickPills=document.createElement('div');
  quickPills.className='round-quick-pills hidden';
  quickPills.setAttribute('role','group');
  // One control: the numbered rounds, then the menu that lists everything.
  const control=document.createElement('div');control.className='round-control';
  strip.after(control);control.append(quickPills,trigger,menu);
  const check=icon('<path d="m5 12 4 4L19 6"/>',15);
  const book=icon('<path d="M4 4h6a3 3 0 0 1 3 3v14a4 4 0 0 0-4-2H4Z"/><path d="M13 7a3 3 0 0 1 3-3h4v15h-4a4 4 0 0 0-3 2"/>',17);
  const items=()=>[...menu.querySelectorAll('[role=menuitemradio]:not(:disabled)')];
  const isOpen=()=>menu.matches(':popover-open');
  const t=(key,params)=>i18n.t(key,params);
  let initialEdge,last={rounds:[],index:null,activePath:'',isDetached:()=>false};
  quickPills.addEventListener('click',event=>{
    const pill=event.target.closest('[data-quick-round]');
    if(!pill||pill.disabled)return;
    close();
    onSelect(pill.dataset.quickRound,Number(pill.dataset.shared)||null);
  });
  function close(restoreFocus=false){if(isOpen())menu.hidePopover();if(restoreFocus)trigger.focus({preventScroll:true});}
  onEscape(isOpen,()=>close(true),500);
  function placeAndFocus(edge){
    const anchor=control.getBoundingClientRect(),bounds=menu.getBoundingClientRect();
    menu.style.left=Math.max(12,Math.min(anchor.left,innerWidth-bounds.width-12))+'px';
    menu.style.top=Math.max(12,anchor.bottom+8+bounds.height>innerHeight-12?anchor.top-bounds.height-8:anchor.bottom+8)+'px';
    const choices=items();
    (edge==='last'?choices.at(-1):edge==='first'?choices[0]:choices.find(b=>b.getAttribute('aria-checked')==='true')||choices[0])?.focus({preventScroll:true});
  }
  function open(edge){
    if(trigger.classList.contains('hidden'))return;
    if(isOpen())placeAndFocus(edge);else {initialEdge=edge;menu.showPopover();}
  }
  trigger.addEventListener('keydown',event=>{if(['ArrowDown','ArrowUp'].includes(event.key)){event.preventDefault();open(event.key==='ArrowUp'?'last':'first');}});
  menu.addEventListener('toggle',event=>{
    trigger.setAttribute('aria-expanded',String(event.newState==='open'));
    if(event.newState==='open'){placeAndFocus(initialEdge);initialEdge=undefined;}
  });
  menu.addEventListener('click',event=>{const item=event.target.closest('[data-round-file]');if(!item||item.disabled)return;close(true);onSelect(item.dataset.roundFile,Number(item.dataset.shared)||null);});
  menu.addEventListener('keydown',event=>{
    if(isComposing(event))return;
    if(event.key==='Tab'){close();return;}
    const choices=items(),index=choices.indexOf(document.activeElement);
    const next=event.key==='Home'?0:event.key==='End'?choices.length-1:event.key==='ArrowDown'?(index+1)%choices.length:event.key==='ArrowUp'?(index-1+choices.length)%choices.length:null;
    if(next!==null){event.preventDefault();choices[next]?.focus();}
  });
  window.addEventListener('resize',()=>close());
  document.addEventListener('scroll',event=>{if(!menu.contains(event.target))close();},true);
  function render(){
    const {rounds,index,activePath,isDetached}=last;
    const active=file=>file.path===activePath&&(!file.shared||file.number===last.activeNumber);
    const selectedRound=rounds.find(active);
    caption.textContent=selectedRound?t('round.item',{n:selectedRound.number}):index?.path===activePath?t('round.index'):t('round.group');
    trigger.classList.toggle('hidden',!rounds.length);
    trigger.setAttribute('aria-expanded',String(isOpen()));
    trigger.setAttribute('aria-label',t('round.switchAria',{title:last.title||''}));
    menu.setAttribute('aria-label',t('round.menuAria'));
    const row=(file,label,mark)=>{
      const selected=active(file),detached=isDetached(file.path);
      return `<button data-shared="${file.shared?file.number:''}" type="button" role="menuitemradio" aria-checked="${selected}" tabindex="-1" data-round-file="${escape(file.path)}" ${detached?'disabled':''}><span class="round-menu-mark" aria-hidden="true">${mark}</span><span class="round-menu-label">${label}</span>${detached?`<span class="round-menu-status">${t('round.inWindow')}</span>`:selected?`<span class="round-menu-check" aria-hidden="true">${check}</span>`:''}</button>`;
    };
    menu.innerHTML=`${index?row(index,t('round.index'),book)+'<div class="round-menu-divider" role="separator"></div>':''}<div class="round-menu-rounds" role="group" aria-label="${t('round.group')}">${rounds.map(file=>row(file,t('round.item',{n:file.number}),String(file.number).padStart(2,'0'))).join('')}</div>`;
    const showQuick=rounds.length>1&&rounds.length<=5;
    quickPills.classList.toggle('hidden',!showQuick);
    quickPills.setAttribute('aria-label',t('round.quickAria'));
    quickPills.innerHTML=showQuick?rounds.map(file=>{
      const selected=active(file),detached=isDetached(file.path);
      const label=t('round.item',{n:file.number});
      return `<button data-shared="${file.shared?file.number:''}" type="button" class="round-quick-pill" data-quick-round="${escape(file.path)}" aria-pressed="${selected}" aria-label="${escape(label)}" ${detached?'disabled':''} title="${escape(detached?t('round.inWindow'):label)}">${selected?escape(label):file.number}</button>`;
    }).join(''):'';
  }
  function update(next){
    if(next)last={...last,...next};
    close();render();
  }
  // Relabel the menu in place on a language switch; the selected document and any
  // open popover state stay as they are.
  i18n.subscribe(()=>{if(isOpen())close(true);render();});
  return {update};
}
