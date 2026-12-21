import './dsh-panel.css';
import {mountConversation} from './dsh-conversation';
import {onEscape,isComposing} from './ui-interactions';
import {mountModelPicker} from './model-picker';
import {mountSessionMenu} from './dsh-sessions.js';
import {openInquiryMap} from './inquiry-map.js';
import {i18n, localizeRoleLabel, setTutorProvider} from './i18n.js';
import tutors from '../lib/tutors.json' with {type:'json'};
import './model-picker.css';

export function mountDsh({api,renderMD,escape,icon,dshOnly=false}){
  const host=document.querySelector('#dsh-host');
  if(!host)return;
  let codex=(api?.tutorProvider||'codex')==='codex',local=false;
  const picker=dshOnly?null:document.querySelector('#tutor-provider');
  host.dataset.tutor=api?.tutorProvider||'codex';
  const t=(key,params)=>i18n.t(key,params);
  const dockIcon=icon('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M14 4v16"/>',16);
  const floatIcon=icon('<rect x="3" y="3" width="12" height="12" rx="2"/><path d="M9 19h12V9"/>',16);
  host.innerHTML=`<header class="dsh-header"><span class="dsh-logo" aria-hidden="true">${codex?'&gt;_':'DS'}</span><div class="dsh-heading"><strong id="dsh-title">${t('dsh.title')}</strong><small id="dsh-status">${t('dsh.status.notConnected')}</small></div><div class="dsh-window-actions"><button id="dsh-detach" data-i18n-title="dsh.detach" data-i18n-aria-label="dsh.detach" title="${escape(t('dsh.detach'))}" aria-label="${escape(t('dsh.detach'))}">${floatIcon}</button><button id="dsh-pin" class="${dshOnly?'':'hidden'}" data-i18n-title="dsh.pin" data-i18n-aria-label="dsh.pin" title="${escape(t('dsh.pin'))}" aria-label="${escape(t('dsh.pin'))}">${icon('<path d="M9 3h6l-1 5 4 4H6l4-4ZM12 12v9"/>',16)}</button><button id="dsh-more" data-i18n-title="dsh.more" data-i18n-aria-label="dsh.more" title="${escape(t('dsh.more'))}" aria-label="${escape(t('dsh.more'))}">${icon('<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',16)}</button><button id="dsh-close" data-i18n-title="dsh.close" data-i18n-aria-label="dsh.close" title="${escape(t('dsh.close'))}" aria-label="${escape(t('dsh.close'))}">${icon('<path d="m6 6 12 12M18 6 6 18"/>',16)}</button></div></header><div id="dsh-more-menu" class="dsh-more-menu hidden"><button id="dsh-reconnect" data-i18n="dsh.reconnect">${t('dsh.reconnect')}</button><button id="dsh-new" data-i18n="dsh.newSession">${t('dsh.newSession')}</button></div><div class="dsh-conversation" id="dsh-conversation" role="log" aria-label="${escape(t('dsh.currentSession'))}"><div id="dsh-context" class="dsh-context hidden"></div><div id="dsh-messages"></div></div><div class="dsh-composer"><div class="dsh-input-box"><textarea id="dsh-input" rows="2" placeholder="${escape(t(dshOnly?'dsh.placeholderFloating':'dsh.placeholderDocked'))}" aria-label="${escape(t('dsh.inputAria'))}"></textarea><div class="dsh-input-tools"><select id="dsh-model" aria-label="${escape(t('dsh.modelAria'))}" title="${escape(t('dsh.modelAria'))}"><option value="">${t('dsh.modelPlaceholder')}</option></select><button id="dsh-send" disabled>${t('dsh.send')} ${icon('<path d="M4 12h15m-6-6 6 6-6 6"/>',13)}</button></div></div></div>`;
  const $=id=>host.querySelector('#'+id);
  if(dshOnly){
    host.querySelector('.dsh-logo').remove();
    const leading=document.createElement('div');leading.className='dsh-leading-actions';
    const minimize=document.createElement('button');minimize.id='dsh-minimize';minimize.title=t('dsh.minimize');minimize.setAttribute('aria-label',t('dsh.minimize'));minimize.innerHTML=icon('<path d="M5 12h14"/>',18);
    leading.append(minimize,$('dsh-pin'),$('dsh-detach'));host.querySelector('.dsh-header').prepend(leading);
    minimize.onclick=()=>api.dshMinimize().catch(showError);
  }
  const modelIcon=document.createElement('span');modelIcon.className='dsh-model-icon';modelIcon.setAttribute('aria-hidden','true');modelIcon.innerHTML=icon('<path d="M21 11.5a8.4 8.4 0 0 1-8.5 8.5H4l1.8-4.2A8.5 8.5 0 1 1 21 11.5Z"/>',16);$('dsh-model').before(modelIcon);
  const workspaceLabel=document.createElement('div');workspaceLabel.id='dsh-workspace';workspaceLabel.className='dsh-context';host.querySelector('.dsh-header').after(workspaceLabel);
  const openDesktop=document.createElement('button');openDesktop.id='dsh-open-desktop';openDesktop.textContent=t('dsh.openDesktop');$('dsh-more-menu').prepend(openDesktop);
  const connectBar=document.createElement('div');connectBar.className='dsh-connect-bar';connectBar.innerHTML=`<span>${t('dsh.connectBar')}</span><button id="dsh-launch-desktop">${t('header.openDsh')}</button><button id="dsh-connect-now">${t('dsh.connectNow')}</button>`;host.querySelector('.dsh-composer').before(connectBar);
  const input=$('dsh-input'),select=$('dsh-model'),messages=$('dsh-messages'),conversation=$('dsh-conversation');
  const options=document.createElement('div');
  options.className='codex-options';
  options.hidden=!codex;
  options.innerHTML=`<label>${icon('<path d="M5 3h10l4 4v14H5zM14 3v5h5M8 12h8M8 16h5"/>',14)}
    <select id="codex-access"><option value="read"></option><option value="write"></option></select></label>
    <label hidden><span id="codex-effort-label"></span><select id="codex-effort"></select></label>`;
  host.querySelector('.dsh-input-box').before(options);
  const access=$('codex-access'),effort=$('codex-effort');
  const info=document.createElement('div');
  info.className='tutor-note';info.hidden=true;
  options.before(info);
  const paste=document.createElement('button');
  paste.id='tutor-import';paste.hidden=true;
  $('dsh-send').before(paste);
  const feed=mountConversation({conversation,messages,renderMD,escape,api});
  $('dsh-status').setAttribute('role','status');
  $('dsh-more').setAttribute('aria-expanded','false');$('dsh-more').setAttribute('aria-controls','dsh-more-menu');
  let current={},lastModels='',composing=false,preparing=false;
  const fitInput=()=>{input.style.height='auto';input.style.height=Math.min(148,input.scrollHeight)+'px';};
  const readableError=e=>String(e?.message||e).replace(/^Error invoking remote method '[^']+': (?:Error: )?/,'');
  const showError=e=>{$('dsh-status').title=$('dsh-status').textContent=readableError(e);};
  const modelPicker=mountModelPicker({select,icon,onChange:model=>api.dshModel(model),onError:showError});
  const menu=$('dsh-more-menu'),more=$('dsh-more');
  const sessionMenu=mountSessionMenu({
    menu,api,onError:showError,
    onSelect:async id=>{
      closeMenu(true);
      try{await api.dshSession(id);input.focus({preventScroll:true});}catch(error){showError(error);}
    },
    onMap:async()=>{
      closeMenu(true);
      try{
        await openInquiryMap({root:current.root,sessions:current.sessions,currentId:current.sessionId,onSelect:id=>api.dshSession(id),onError:showError});
      }catch(error){showError(error);}
    },
  });
  const draftTarget=()=>({root:current.root,sessionId:current.sessionId,provider:current.provider,delivery:current.delivery});
  access.onchange=()=>(local?api.tutorAccess:api.codexAccess)(access.value==='write',draftTarget()).catch(e=>{controls();showError(e);});
  paste.onclick=()=>api.tutorImport(draftTarget()).catch(showError);
  effort.onchange=()=>api.codexEffort(effort.value,draftTarget()).catch(e=>{controls();showError(e);});
  function syncOptions(busy){
    const locked=busy||current.switching||current.connecting;
    const write=current.busy?current.turnWrite:current.write;
    access.disabled=locked||current.locked||!current.root;
    access.value=write?'write':'read';
    access.dataset.write=String(!!write);
    access.title=t(local?(write?'tutor.editHint':'tutor.chatHint'):(write?'codex.writeHint':'codex.readHint'));
    access.setAttribute('aria-label',t('codex.access'));
    access.options[0].textContent=t(local?'tutor.chat':'codex.read');
    access.options[1].textContent=t(local?'tutor.edit':'codex.write');
    const choices=current.models?.find(m=>m.id===current.model)?.efforts||[];
    effort.parentElement.hidden=!choices.length||!current.connected;
    effort.disabled=locked||current.locked||!current.connected;
    $('codex-effort-label').textContent=effort.title=t('codex.effort');
    effort.setAttribute('aria-label',effort.title);
    if(effort.dataset.choices!==JSON.stringify(choices)){
      effort.dataset.choices=JSON.stringify(choices);
      effort.replaceChildren(...choices.map(id=>new Option(id[0].toUpperCase()+id.slice(1),id)));
    }
    if(current.effort)effort.value=current.effort;
    const setup=$('dsh-launch-desktop'),connect=$('dsh-connect-now');
    setup.hidden=!current.setup;
    setup.textContent=t(current.setup==='login'?'codex.login':'codex.install');
    connect.disabled=locked||!current.root;
    connect.textContent=t(current.connecting?'codex.connecting':local?'tutor.prepare':'dsh.connectNow');
    connectBar.querySelector('span').textContent=current.setup?current.status:t('dsh.connectBar');
    openDesktop.disabled=locked||!current.connected||!current.messages?.length;
    openDesktop.title=t('codex.handoff');
    $('dsh-context').title=t('codex.context');
    if(local){
      openDesktop.textContent=t('tutor.desktop');
      openDesktop.disabled=locked;
      openDesktop.removeAttribute('title');
      info.textContent=t(current.delivery==='desktop'?'tutor.manual':'tutor.cli')+(write?' '+t('tutor.editHint'):'');
    }
  }
  function controls(){
    const busy=current.busy||preparing,button=$('dsh-send');
    button.disabled=!!current.locked||!!current.switching||!!current.connecting||!busy&&(!input.value.trim()||!current.root||!current.connected);
    const manual=current.delivery==='desktop';
    const key=String(!!busy);
    if(manual){button.textContent=t('tutor.copy');button.disabled||=!!busy;}
    else if(button.dataset.busy!==key||button.dataset.manual==='true')button.innerHTML=busy?icon('<rect x="7" y="7" width="10" height="10" rx="2"/>',18):icon('<path d="M12 19V5m-6 6 6-6 6 6"/>',19);
    button.dataset.busy=key;button.dataset.manual=String(manual);
    button.title=t(manual?'tutor.copy':busy?'dsh.stop':'dsh.sendTitle');button.setAttribute('aria-label',button.title);host.dataset.busy=key;
    paste.hidden=!local||!current.awaiting||!current.connected;
    paste.disabled=!!(busy||current.switching||current.connecting);
    paste.textContent=t('tutor.import');
    info.hidden=!local||!current.connected;
    openDesktop.hidden=local&&(!current.hasDesktop||manual||!current.connected);
    select.disabled=busy||current.locked||current.switching||current.connecting||!current.connected||!(current.models?.length);
    modelPicker.sync([current.provider,current.root,current.sessionId].join('\0'));
    input.disabled=preparing||current.switching||!current.root;
    $('dsh-new').disabled=busy||current.switching||current.connecting||!current.connected;
    $('dsh-reconnect').disabled=busy||current.switching||current.connecting||!current.root;
    if(picker){
      const locked=!!(busy||current.switching||current.connecting);
      picker.disabled=locked||!api;
      picker.title=t(locked?'header.tutorBusy':'header.chooseTutor');
      if(current.provider)picker.value=current.provider;
    }
    if(codex||local)syncOptions(busy);
    else{
      $('dsh-launch-desktop').hidden=false;
      $('dsh-connect-now').disabled=busy||current.switching||current.connecting||!current.root;
      openDesktop.disabled=!!current.switching;
      openDesktop.removeAttribute('title');
      $('dsh-context').removeAttribute('title');
    }
    connectBar.classList.toggle('hidden',!!current.connected);
  }
  function show(state){
    const switched=state.provider&&state.provider!==current.provider;
    const changed=switched||state.root!==current.root||state.sessionId!==current.sessionId||state.draftRevision!==current.draftRevision;
    const opening=state.visible&&(!current.visible||state.mode!==current.mode);
    current=state;
    if(switched){
      closeMenu();
      codex=state.provider==='codex';
      local=!!tutors[state.provider]?.guide;
      host.dataset.tutor=state.provider;
      host.dataset.localTutor=String(local);
      options.hidden=!codex&&!local;
      const logo=host.querySelector('.dsh-logo');
      if(logo)logo.textContent=tutors[state.provider].mark;
      lastModels='';
      setTutorProvider(state.provider);
    }
    if(switched||state.connected)clearLaunchRetries();
    workspaceLabel.textContent=state.root?t('dsh.workspace',{path:state.root}):t('dsh.noWorkspace');
    workspaceLabel.title=state.root||'';
    host.dataset.connected=String(!!state.connected);
    const visible=dshOnly||state.visible&&state.mode!=='floating';host.classList.toggle('hidden',!visible);
    document.body.classList.toggle('dsh-open',visible&&!dshOnly);
    const launch=document.querySelector('#open-dsh');if(launch)launch.querySelector('.dsh-launch-label').textContent=state.mode==='floating'&&state.visible?t('dsh.launch.floating'):visible?(state.connected?t('dsh.launch.connected'):t('dsh.launch.connect')):t('dsh.launch.docked');
    const title=state.title||t('dsh.title'),status=state.status||t('dsh.status.notConnected');
    $('dsh-title').textContent=title;$('dsh-status').textContent=status;
    $('dsh-title').title=title;$('dsh-status').title=status;
    sessionMenu.update(state);
    $('dsh-detach').innerHTML=dshOnly?dockIcon:floatIcon;$('dsh-detach').title=dshOnly?t('dsh.dock'):t('dsh.detach');$('dsh-detach').setAttribute('aria-label',$('dsh-detach').title);
    $('dsh-pin').classList.toggle('active',!!state.pinned);
    $('dsh-pin').setAttribute('aria-pressed',String(!!state.pinned));
    if(input.value!==(state.draft||'')&&(changed||opening||document.activeElement!==input||preparing)){input.value=state.draft||'';fitInput();}
    else if(opening)fitInput();
    const modelKey=JSON.stringify(state.models||[]);
    if(modelKey!==lastModels){lastModels=modelKey;select.innerHTML='';const groups=new Map();for(const model of state.models||[]){const provider=model.provider||t('dsh.roleAssistant');let group=groups.get(provider);if(!group){group=document.createElement('optgroup');group.label=provider;groups.set(provider,group);select.append(group);}const option=document.createElement('option');option.value=model.id;option.textContent=model.label||model.id;group.append(option);}if(!select.options.length){const option=document.createElement('option');option.textContent=t('dsh.modelPlaceholder');option.value='';select.append(option);}}
    if(state.model&&[...select.options].some(o=>o.value===state.model))select.value=state.model;
    const context=$('dsh-context');context.classList.toggle('hidden',!state.contextLabel);context.textContent=state.contextLabel?t('dsh.contextPrefix',{label:localizeRoleLabel(state.contextLabel,t)}):'';
    feed.show(state);
    controls();
  }
  async function send(){
    if(composing||current.locked||current.switching||current.connecting)return;
    if(current.busy){await api.dshCancel();return;}
    if(preparing||!input.value.trim()||!current.root||!current.connected)return;
    const text=input.value,target=draftTarget(),model=select.value||null,write=!!current.write;
    preparing=true;controls();
    try{await api.dshDraft(text,target);await api.dshSend({text,model,target,write});}
    catch(e){showError(e);}finally{preparing=false;controls();}
  }
  input.addEventListener('compositionstart',()=>composing=true);input.addEventListener('compositionend',()=>composing=false);
  input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&e.keyCode!==229&&!composing){e.preventDefault();send().catch(showError);}});
  input.addEventListener('input',()=>{controls();api?.dshDraft(input.value,draftTarget()).catch(showError);fitInput();});
  $('dsh-send').onclick=()=>send().catch(showError);
  let launchRetryTimers=[];
  const clearLaunchRetries=()=>{for(const id of launchRetryTimers)clearTimeout(id);launchRetryTimers=[];};
  const launchDesktop=()=>{
    clearLaunchRetries();
    return api.dshOpenDesktop(draftTarget()).then(()=>{
      if(codex)return;
      // Cold-starting DSH Desktop (especially 0.2.1/0.2.2+) can take several seconds before
      // its loopback host binds a port; retry gently until connected.
      for(const delay of [1500,3500,6500,10500]){
        launchRetryTimers.push(setTimeout(()=>{
          if(current.connected){clearLaunchRetries();return;}
          api.dshConnect().catch(showError);
        },delay));
      }
    }).catch(showError);
  };
  openDesktop.onclick=()=>{closeMenu();return codex||local?api.dshOpenDesktop(draftTarget()).catch(showError):launchDesktop();};
  $('dsh-launch-desktop').onclick=()=>local?api.tutorSetup(draftTarget()).catch(showError):codex?api.codexSetup().catch(showError):launchDesktop();
  $('dsh-connect-now').onclick=()=>api.dshConnect().catch(showError);
  $('dsh-detach').onclick=()=>api.dshMode(dshOnly?'docked':'floating').catch(showError);
  $('dsh-close').onclick=()=>api.dshVisible(false).catch(showError);
  $('dsh-pin').onclick=()=>api.dshPin(!current.pinned).catch(showError);
  function closeMenu(restore=false){menu.classList.add('hidden');more.setAttribute('aria-expanded','false');sessionMenu.reset();if(restore)more.focus({preventScroll:true});}
  const menuItems=()=>[...menu.querySelectorAll('button:enabled,select:enabled,input:enabled')].filter(item=>item.getClientRects().length);
  more.onclick=()=>{if(!menu.classList.contains('hidden'))return closeMenu(true);menu.classList.remove('hidden');more.setAttribute('aria-expanded','true');menu.scrollTop=0;menuItems()[0]?.focus({preventScroll:true});};
  more.addEventListener('keydown',event=>{if(event.key==='ArrowDown'&&!isComposing(event)){event.preventDefault();if(menu.classList.contains('hidden'))more.click();}});
  menu.addEventListener('keydown',event=>{
    if(isComposing(event)||event.target.tagName==='SELECT')return;
    if(!['ArrowDown','ArrowUp','Home','End'].includes(event.key))return;
    if(event.target.tagName==='INPUT'&&['Home','End'].includes(event.key))return;
    const items=menuItems(),index=items.indexOf(document.activeElement);
    event.preventDefault();items[event.key==='Home'?0:event.key==='End'?items.length-1:(index+(event.key==='ArrowDown'?1:-1)+items.length)%items.length]?.focus();
  });
  onEscape(()=>!menu.classList.contains('hidden'),()=>closeMenu(true),300);
  document.addEventListener('pointerdown',event=>{if(!menu.contains(event.target)&&!more.contains(event.target))closeMenu();});
  host.addEventListener('focusout',()=>queueMicrotask(()=>{if(!menu.contains(document.activeElement)&&document.activeElement!==more)closeMenu();}));
  $('dsh-reconnect').onclick=()=>{closeMenu();api.dshConnect().catch(showError);};
  $('dsh-new').onclick=()=>{closeMenu();if(!current.busy&&window.confirm(t('dsh.newConfirm')))api.dshNew().catch(showError);};
  document.querySelector('#open-dsh')?.addEventListener('click',()=>api?.dshVisible(true).catch(showError));
  api?.onDshState(show);api?.dshState().then(show).catch(showError);
  if(!api)show({status:t('dsh.webOnly'),messages:[],models:[]});
  // Repaint chrome without touching the conversation, the input draft or the
  // in-flight reply. State title/status come from DSH and stay as provided.
  i18n.subscribe(()=>{
    input.placeholder=t(dshOnly?'dsh.placeholderFloating':'dsh.placeholderDocked');
    input.setAttribute('aria-label',t('dsh.inputAria'));
    const launch=document.querySelector('#open-dsh');
    if(launch){const label=launch.querySelector('.dsh-launch-label');
      if(label)label.textContent=current.visible?(current.mode==='floating'?t('dsh.launch.floating'):current.connected?t('dsh.launch.connected'):t('dsh.launch.connect')):t('dsh.launch.docked');}
    $('dsh-detach').title=dshOnly?t('dsh.dock'):t('dsh.detach');$('dsh-detach').setAttribute('aria-label',$('dsh-detach').title);
    $('dsh-pin').title=t('dsh.pin');$('dsh-pin').setAttribute('aria-label',t('dsh.pin'));
    $('dsh-more').title=t('dsh.more');$('dsh-more').setAttribute('aria-label',t('dsh.more'));
    $('dsh-close').title=t('dsh.close');$('dsh-close').setAttribute('aria-label',t('dsh.close'));
    const minimize=host.querySelector('#dsh-minimize');if(minimize){minimize.title=t('dsh.minimize');minimize.setAttribute('aria-label',t('dsh.minimize'));}
    conversation.setAttribute('aria-label',t('dsh.currentSession'));
    if(!select.value&&select.options.length===1)select.options[0].textContent=t('dsh.modelPlaceholder');
    openDesktop.textContent=t('dsh.openDesktop');
    connectBar.querySelector('span').textContent=t('dsh.connectBar');
    $('dsh-launch-desktop').textContent=t('header.openDsh');
    $('dsh-connect-now').textContent=t('dsh.connectNow');
    $('dsh-model').setAttribute('aria-label',t('dsh.modelAria'));$('dsh-model').title=t('dsh.modelAria');
    if(current.root)workspaceLabel.textContent=t('dsh.workspace',{path:current.root});else workspaceLabel.textContent=t('dsh.noWorkspace');
    if(!current.title)$('dsh-title').textContent=t('dsh.title');
    if(current.contextLabel)$('dsh-context').textContent=t('dsh.contextPrefix',{label:localizeRoleLabel(current.contextLabel,t)});
    const sendButton=$('dsh-send');
    if(sendButton.dataset.busy==='true'){sendButton.title=t('dsh.stop');sendButton.setAttribute('aria-label',sendButton.title);}
    else{sendButton.title=t('dsh.sendTitle');sendButton.setAttribute('aria-label',sendButton.title);}
    feed.refreshLabels();
    controls();
  });
}
