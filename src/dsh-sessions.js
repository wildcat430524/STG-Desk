import {i18n} from './i18n.js';
import './dsh-sessions.css';
import {moveInquiry} from './session-tree.mjs';

const labels={
  zh:{
    conversations:'导师对话',hidden:'已移出',hide:'移出',restore:'恢复',current:'当前',
    search:'搜对话标题',empty:'没有匹配的对话',none:'没有已移出的对话',
    note:'只在 STG Desk 中隐藏。原对话和本地草稿都会保留。',
    confirm:title=>`从 STG Desk 移出「${title}」？可在「已移出」中恢复，原对话和本地草稿都会保留。`,
    map:'理解地图',
    stages:['全部','学习中','待复习','已结束'],phase:'学习状态',pin:'置顶',unpin:'取消置顶',
  },
  en:{
    conversations:'Tutor chats',hidden:'Hidden',hide:'Hide',restore:'Restore',current:'Current',
    search:'Search chat titles',empty:'No matching conversations',none:'No hidden conversations',
    note:'Hidden only in STG Desk. The original chats and local drafts are kept.',
    confirm:title=>`Hide “${title}” in STG Desk? Restore it from Hidden at any time. Your chat and local draft will be kept.`,
    map:'Inquiry map',
    stages:['All','Learning','Review','Finished'],phase:'Study status',pin:'Pin',unpin:'Unpin',
  },
};

export function mountSessionMenu({menu,api,onSelect,onError,onMap}){
  const area=document.createElement('div');
  area.id='dsh-session';
  area.innerHTML=`<div class="session-filter">
    <input type="search" id="dsh-session-search" autocomplete="off" spellcheck="false">
    <button type="button" id="dsh-archived"></button>
  </div>
  <div class="session-stages" role="group"></div>
  <div class="session-rows" role="group"></div><p class="session-hint"></p>`;
  const search=area.querySelector('input'),toggle=area.querySelector('button');
  const rows=area.querySelector('.session-rows'),hint=area.querySelector('.session-hint');
  const map=document.createElement('button');
  map.id='dsh-inquiry-map';map.type='button';map.onclick=onMap;
  menu.prepend(area,map);
  let history=false,current={},last='',filter=0;
  const copy=()=>i18n.locale==='en'?labels.en:labels.zh;
  // These are organization labels local to Desk. They never change mastery
  // or the session's status in DSH.
  const stages=area.querySelector('.session-stages');
  const storageKey=()=> 'stg-chat-labels:'+current.root;
  function labelsForRoot(){
    try{return new Map(JSON.parse(localStorage.getItem(storageKey())||'[]'));}
    catch{return new Map();}
  }
  function tag(id,patch){
    const entries=labelsForRoot();
    entries.set(id,{...entries.get(id),...patch});
    try{localStorage.setItem(storageKey(),JSON.stringify([...entries]));}
    catch(error){onError(error);}
    search.focus({preventScroll:true});
    render();
  }
  window.addEventListener('storage',e=>{if(e.key===storageKey())render();});

  let remapped;
  function render(){
    if(current.remapped&&current.remapped.id!==remapped){
      const {old,id}=current.remapped;
      remapped=id;
      try{
        moveInquiry(current.root,old,id);
        const labels=labelsForRoot();
        if(labels.has(old)){
          labels.set(id,labels.get(old));labels.delete(old);
          localStorage.setItem(storageKey(),JSON.stringify([...labels]));
        }
      }catch(error){onError(error);}
    }
    const strings=copy(),archived=current.archivedSessions||[];
    const query=search.value.trim().toLocaleLowerCase();
    const tags=labelsForRoot();
    const sessions=history?archived:[...(current.sessions||[])].sort((a,b)=>
      Number(!!tags.get(b.id)?.pinned)-Number(!!tags.get(a.id)?.pinned));
    stages.hidden=history;
    stages.setAttribute('aria-label',strings.phase);
    stages.replaceChildren(...strings.stages.map((title,i)=>{
      const btn=document.createElement('button');
      btn.textContent=title;
      btn.dataset.stageFilter=i;
      btn.setAttribute('aria-pressed',String(filter===i));
      btn.onclick=()=>{filter=i;render();stages.children[i].focus({preventScroll:true});};
      return btn;
    }));
    const locked=current.busy||current.switching;
    search.placeholder=strings.search;
    search.setAttribute('aria-label',strings.search);
    toggle.textContent=history?strings.conversations:`${strings.hidden} (${archived.length})`;
    toggle.setAttribute('aria-pressed',String(history));
    rows.setAttribute('aria-label',history?strings.hidden:strings.conversations);
    hint.textContent=strings.note;hint.hidden=!history;
    map.textContent=strings.map;map.disabled=!current.root;
    area.hidden=!(current.connected||sessions.length||archived.length);
    rows.replaceChildren();
    for(const {id,title} of sessions){
      const name=title||id;
      if(!name.toLocaleLowerCase().includes(query))continue;
      const {pinned=false,phase=1}=tags.get(id)||{};
      if(!history&&filter&&filter!==phase)continue;
      const selected=current.sessionId===id;
      const row=document.createElement('div');
      row.className='session-row';
      const label=document.createElement(history||selected?'span':'button');
      label.className='session-name';label.textContent=name;label.title=name;
      if(!history&&!selected){
        label.type='button';label.disabled=locked||!current.connected;
        label.dataset.sessionId=id;
        label.onclick=()=>onSelect(id);
      }
      if(!history){
        const pin=document.createElement('button');
        pin.className='session-pin';pin.dataset.pinSession=id;
        pin.textContent=pinned?'★':'☆';
        pin.title=pinned?strings.unpin:strings.pin;
        pin.setAttribute('aria-label',pin.title+' '+name);
        pin.setAttribute('aria-pressed',String(!!pinned));
        pin.onclick=()=>tag(id,{pinned:!pinned});
        row.append(pin);
      }
      row.append(label);
      if(!history){
        const select=document.createElement('select');
        select.dataset.sessionPhase=id;select.className='session-phase';
        select.setAttribute('aria-label',strings.phase+' '+name);
        strings.stages.slice(1).forEach((title,i)=>select.add(new Option(title,String(i+1))));
        select.value=String(phase);
        select.onchange=()=>tag(id,{phase:Number(select.value)});
        row.append(select);
      }
      if(selected){
        row.setAttribute('aria-current','true');
        const badge=document.createElement('small');
        badge.textContent=strings.current;row.append(badge);
      }else{
        const action=document.createElement('button');
        action.type='button';action.className='session-action';action.disabled=locked;
        const restore=history;
        action.dataset[restore?'restoreSession':'archiveSession']=id;
        action.textContent=restore?strings.restore:strings.hide;
        action.setAttribute('aria-label',action.textContent+' '+name);
        action.onclick=async()=>{
          if(!restore&&!window.confirm(strings.confirm(name)))return;
          search.focus({preventScroll:true});
          try{await (restore?api.dshRestore(id):api.dshArchive(id));}catch(error){onError(error);}
        };
        row.append(action);
      }
      rows.append(row);
    }
    if(!rows.childElementCount){
      const empty=document.createElement('p');
      empty.textContent=history&&!query?strings.none:strings.empty;
      empty.setAttribute('role','status');rows.append(empty);
    }
  }
  search.oninput=render;
  toggle.onclick=()=>{history=!history;filter=0;search.value='';render();};
  i18n.subscribe(render);
  return {
    update(state){
      if(state.root!==current.root){history=false;filter=0;search.value='';}
      current=state;
      const key=JSON.stringify([state.root,state.sessionId,state.connected,state.busy,state.switching,state.sessions,state.archivedSessions]);
      if(key!==last){last=key;render();}
    },
    reset(){if(history||search.value||filter){history=false;filter=0;search.value='';render();}},
  };
}
