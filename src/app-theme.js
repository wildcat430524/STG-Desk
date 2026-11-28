import {editorIcon} from './editor-icons';
import {i18n} from './i18n.js';

const THEME_KEY='stg-app-theme';
const PALETTE_KEY='stg-app-palette';
const normalizeMode=value=>value==='dark'?'dark':'light';
const normalizePalette=value=>value==='classic'?'classic':'warm';

export function mountApplicationTheme({dshOnly=false}={}) {
  const paletteGroup=document.createElement('div');
  paletteGroup.id='app-palette-toggle';
  paletteGroup.className='palette-switch';
  paletteGroup.setAttribute('role','group');
  paletteGroup.dataset.placement=dshOnly?'menu':'footer';

  const paletteButtons=new Map();
  for(const id of ['warm','classic']){
    const option=document.createElement('button');
    option.type='button';
    option.className='palette-option';
    option.dataset.palette=id;
    option.setAttribute('aria-pressed','false');
    option.innerHTML=`<span class="palette-swatch palette-swatch-${id}" aria-hidden="true"></span><span class="palette-label"></span>`;
    paletteButtons.set(id,option);
    paletteGroup.append(option);
  }

  const button=document.createElement('button');
  button.type='button';
  button.id='app-theme-toggle';
  button.className='app-theme-toggle';

  const host=dshOnly?document.querySelector('#dsh-more-menu'):document.querySelector('.header-actions');
  if(host){
    host.prepend(button);
    host.prepend(paletteGroup);
  }

  let currentMode='light';
  let currentPalette='warm';

  function updateLabels(){
    const dark=currentMode==='dark';
    button.innerHTML=editorIcon(dark?'sun':'moon')+' '+(dark?i18n.t('theme.day'):i18n.t('theme.night'));
    button.setAttribute('aria-label',i18n.t('theme.toggleAria'));
    button.setAttribute('aria-pressed',String(dark));
    paletteGroup.setAttribute('aria-label',i18n.t('theme.paletteLabel'));
    paletteGroup.title=i18n.t('theme.paletteLabel');
    for(const [id,option] of paletteButtons){
      const active=currentPalette===id;
      option.setAttribute('aria-pressed',String(active));
      option.querySelector('.palette-label').textContent=i18n.t(id==='warm'?'theme.paletteWarm':'theme.paletteClassic');
      option.title=i18n.t(id==='warm'?'theme.paletteWarmTitle':'theme.paletteClassicTitle');
    }
  }

  function apply({mode=currentMode,palette=currentPalette}={}, {persist=false,syncNative=true}={}){
    currentMode=normalizeMode(mode);
    currentPalette=normalizePalette(palette);
    document.documentElement.dataset.appTheme=currentMode;
    document.documentElement.dataset.appPalette=currentPalette;
    updateLabels();
    document.querySelectorAll('[data-reader-theme]').forEach(b=>{b.disabled=currentMode==='dark';});
    if(persist){
      try{localStorage.setItem(THEME_KEY,currentMode);localStorage.setItem(PALETTE_KEY,currentPalette);}catch{}
    }
    window.dispatchEvent(new Event('stg-theme-changed'));
    if(syncNative)window.stg?.applyTheme?.({mode:currentMode,palette:currentPalette}).catch(()=>{});
  }

  let storedMode=null,storedPalette=null;
  try{
    storedMode=localStorage.getItem(THEME_KEY);
    if(!storedMode&&localStorage.getItem('stg-reader-theme')==='night'){
      storedMode='dark';
      localStorage.setItem(THEME_KEY,storedMode);
      localStorage.setItem('stg-reader-theme','light');
    }
    storedPalette=localStorage.getItem(PALETTE_KEY);
  }catch{}

  apply({mode:storedMode||'light',palette:storedPalette||'warm'},{persist:false,syncNative:true});

  // Adopt native persisted theme if this window had no stored preference yet (e.g. fresh detached/floating window).
  if((!storedMode||!storedPalette)&&window.stg?.applyTheme){
    window.stg.applyTheme().then(remote=>{
      if(!remote||typeof remote!=='object')return;
      const nextMode=storedMode?currentMode:normalizeMode(remote.mode);
      const nextPalette=storedPalette?currentPalette:normalizePalette(remote.palette);
      if(nextMode!==currentMode||nextPalette!==currentPalette){
        apply({mode:nextMode,palette:nextPalette},{persist:true,syncNative:false});
      }
    }).catch(()=>{});
  }

  button.onclick=()=>{
    apply({mode:currentMode==='dark'?'light':'dark'},{persist:true,syncNative:true});
  };
  for(const [id,option] of paletteButtons){
    option.onclick=()=>{
      if(currentPalette===id)return;
      apply({palette:id},{persist:true,syncNative:true});
    };
  }
  window.addEventListener('storage',event=>{
    if(event.key===THEME_KEY&&event.newValue)apply({mode:event.newValue},{persist:false,syncNative:false});
    if(event.key===PALETTE_KEY&&event.newValue)apply({palette:event.newValue},{persist:false,syncNative:false});
  });
  window.stg?.onAppTheme?.(remote=>{
    if(!remote||typeof remote!=='object')return;
    apply({mode:remote.mode,palette:remote.palette},{persist:true,syncNative:false});
  });
  i18n.subscribe(updateLabels);
}
