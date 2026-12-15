import {i18n} from './i18n.js';
import {onEscape} from './ui-interactions.js';
import {attachDialogLightDismiss} from './visual-runtime.js';
import {layoutInquiryMap,readSessionTree,markInquiry,TREE_COLORS} from './session-tree.mjs';
import './inquiry-map.css';

export {recordInquiry} from './session-tree.mjs';

const labels={
  zh:{
    title:'理解地图',root:'主线',branch:'支线',retell:'复述',current:'当前',untitled:'导师对话',
    colors:'标记颜色',clear:'取消标记',close:'关闭理解地图',
    empty:'这个学习空间还没有对话。连接 DSH 后即可在这里查看导师对话。',
    hint:'拖动画布查看各条支线，点击节点回到对应对话。',
    count:(n,b,r)=>`${n} 段对话 · ${b} 条支线 · ${r} 次复述`,
  },
  en:{
    title:'Inquiry map',root:'Main',branch:'Branch',retell:'Recall',current:'Current',untitled:'Tutor chat',
    colors:'Tag with a color',clear:'Clear color',close:'Close inquiry map',
    empty:'No chats in this workspace yet. Connect to DSH to see your tutor chats here.',
    hint:'Drag to pan. Select a card to return to that chat.',
    count:(n,b,r)=>`${n} chat${n===1?'':'s'} · ${b} branch${b===1?'':'es'} · ${r} recall${r===1?'':'s'}`,
  },
};
const copy=()=>i18n.locale==='en'?labels.en:labels.zh;
function setColor(element,color){
  const pick=TREE_COLORS.find(item=>item.id===color);
  element.style.setProperty('--tag-light',pick?.light||'var(--hair-strong)');
  element.style.setProperty('--tag-dark',pick?.dark||'var(--hair-strong)');
  element.dataset.color=pick?.id||'';
}
function panCanvas(canvas){
  let pan;
  canvas.oncontextmenu=e=>e.preventDefault();
  canvas.onpointerdown=e=>{
    if(e.button!==2&&(e.button!==0||e.target.closest('.stgm-card')))return;
    e.preventDefault();
    pan={x:e.clientX+canvas.scrollLeft,y:e.clientY+canvas.scrollTop};
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add('panning');
  };
  canvas.onpointermove=e=>{
    if(pan)canvas.scrollTo(pan.x-e.clientX,pan.y-e.clientY);
  };
  canvas.onlostpointercapture=()=>{pan=null;canvas.classList.remove('panning');};
}

export function openInquiryMap({root,sessions,currentId,onSelect,onError}){
  const layout=layoutInquiryMap(sessions,readSessionTree(root));
  const dialog=document.createElement('dialog');
  dialog.id='stg-inquiry-map';
  dialog.className='stgm-dialog';
  dialog.setAttribute('closedby','any');
  dialog.setAttribute('aria-labelledby','stgm-title');
  dialog.innerHTML=`<header class="stgm-head"><h2 id="stgm-title"></h2><span></span>
    <button class="stgm-close" type="button">×</button></header>
    <div class="stgm-canvas"><div class="stgm-stage"><svg class="stgm-edges" aria-hidden="true"></svg></div></div>
    <footer class="stgm-foot"></footer>`;
  const find=s=>dialog.querySelector(s);
  const close=find('.stgm-close'),canvas=find('.stgm-canvas'),stage=find('.stgm-stage'),svg=find('svg');
  const renders=[],branches=layout.cards.filter(c=>c.kind==='branch').length,retells=layout.cards.filter(c=>c.kind==='retell').length;
  close.onclick=()=>dialog.close();
  stage.style.width=layout.width+'px';
  stage.style.height=layout.height+'px';
  for(const edge of layout.paths){
    const path=document.createElementNS(svg.namespaceURI,'path');
    path.setAttribute('d',edge.d);
    path.dataset.kind=edge.kind;
    svg.append(path);
  }
  panCanvas(canvas);
  let palette=null;
  function hideColors(focus=false){
    if(!palette)return;
    const {toggle,group}=palette;
    toggle.setAttribute('aria-expanded','false');
    group.remove();
    palette=null;
    if(focus)toggle.focus({preventScroll:true});
  }
  dialog.addEventListener('pointerdown',event=>{
    if(!event.target.closest('.stgm-dot-btn,.stgm-swatches'))hideColors();
  });
  for(const card of layout.cards){
    const {id,kind,row,meta}=card,active=id===currentId;
    const el=document.createElement('article');
    el.className='stgm-card';
    el.dataset.kind=kind;
    el.dataset.current=String(active);
    Object.assign(el.style,{left:card.x+'px',top:card.y+'px',width:card.width+'px',height:card.height+'px'});
    setColor(el,meta.color);
    el.innerHTML=`<button type="button" class="stgm-card-main">
      <span class="stgm-top"><span class="stgm-badge"></span><span class="stgm-now"></span></span>
      <strong></strong><small></small></button>
      <button type="button" class="stgm-dot-btn" aria-expanded="false"></button>`;
    const main=el.querySelector('.stgm-card-main'),toggle=el.querySelector('.stgm-dot-btn');
    const title=el.querySelector('strong'),quote=el.querySelector('small');
    if(active)main.setAttribute('aria-current','true');
    main.onclick=async()=>{
      dialog.close();
      if(!active)try{await onSelect(id);}catch(error){onError(error);}
    };
    toggle.onclick=()=>{
      if(palette?.toggle===toggle)return hideColors(true);
      hideColors();
      const group=document.createElement('div');
      group.className='stgm-swatches';
      group.setAttribute('role','group');
      group.setAttribute('aria-label',copy().colors);
      for(const swatch of [...TREE_COLORS,{id:''}]){
        const option=document.createElement('button');
        option.type='button';
        option.className='stgm-swatch';
        setColor(option,swatch.id);
        option.title=swatch[i18n.locale==='en'?'en':'zh']||copy().clear;
        option.setAttribute('aria-label',option.title);
        option.setAttribute('aria-pressed',String(el.dataset.color===swatch.id));
        option.onclick=()=>{
          const next=el.dataset.color===swatch.id?'':swatch.id;
          try{
            markInquiry(root,id,next);
            setColor(el,next);
            hideColors(true);
          }catch(error){dialog.close();onError(error);}
        };
        group.append(option);
      }
      toggle.setAttribute('aria-expanded','true');
      el.append(group);
      palette={toggle,group};
      group.querySelector('[aria-pressed=true]').focus({preventScroll:true});
    };
    renders.push(strings=>{
      el.querySelector('.stgm-badge').textContent=strings[kind];
      el.querySelector('.stgm-now').textContent=active?strings.current:'';
      title.textContent=title.title=meta.title||row.title||strings.untitled;
      const sub=meta.quote&&!meta.quote.startsWith(meta.title)?meta.quote:row.title;
      quote.textContent=quote.title=sub&&sub!==title.title?sub:'';
      main.title=meta.quote||title.title;
      toggle.title=strings.colors;
      toggle.setAttribute('aria-label',strings.colors+' · '+title.title);
    });
    stage.append(el);
  }
  function translate(){
    hideColors();
    const strings=copy();
    find('#stgm-title').textContent=strings.title;
    find('.stgm-head span').textContent=strings.count(layout.cards.length,branches,retells);
    close.setAttribute('aria-label',strings.close);
    find('.stgm-foot').textContent=strings.hint;
    if(!layout.cards.length){stage.classList.add('stgm-empty');stage.textContent=strings.empty;}
    renders.forEach(render=>render(strings));
  }
  translate();
  document.body.append(dialog);
  const stopLanguage=i18n.subscribe(translate);
  const stopEscape=onEscape(()=>dialog.open,()=>palette?hideColors(true):dialog.close(),600);
  const stopDismiss=attachDialogLightDismiss(dialog);
  dialog.onclose=()=>{stopLanguage();stopEscape();stopDismiss();dialog.remove();};
  dialog.showModal();
  const current=find('[aria-current="true"]');
  current?.focus({preventScroll:true});
  current?.closest('article').scrollIntoView({block:'nearest',inline:'nearest'});
  return dialog;
}
