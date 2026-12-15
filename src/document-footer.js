// Proposal 2 (Artifacts Studio): keep document actions right beside the document
// title (Apple Proximity), and condense the bottom bar into a single quiet
// metadata & appearance strip. Global controls stay accessible on welcome and
// progress pages.
import {i18n} from './i18n.js';

export function mountDocumentFooter(){
  const panel=document.querySelector('#document');
  const toolbar=document.querySelector('.document-toolbar');
  const topbar=document.querySelector('.topbar');
  const status=document.querySelector('.statusbar');
  if(!panel||!toolbar||!topbar||!status)return;
  const heading=toolbar.querySelector('div');
  if(heading){heading.className='document-heading';panel.prepend(heading);}
  const actions=toolbar.querySelector('.doc-actions');
  if(actions){
    // Draft feedback belongs with file metadata in the quiet bottom strip.
    const draft=actions.querySelector('#draft-status');
    if(draft)status.prepend(draft);
    // Arrange proximity controls: status -> Formula -> Blind retell -> Popout -> Focus -> Save.
    const saveStatus=actions.querySelector('#save-status');
    const formula=actions.querySelector('#insert-formula');
    const retell=actions.querySelector('#blind-retell');
    const popout=actions.querySelector('#document-popout');
    const focus=actions.querySelector('#document-focus');
    const save=actions.querySelector('#save');
    for(const node of [saveStatus,formula,retell,popout,focus,save])if(node)actions.append(node);
    if(heading)heading.append(actions);
  }
  toolbar.classList.add('hidden');
  const footer=document.createElement('footer');
  footer.className='document-footer';footer.setAttribute('aria-label',i18n.t('doc.footerInfoAria'));
  footer.append(topbar);status.before(footer);
  status.setAttribute('aria-label',i18n.t('doc.fileInfoAria'));
  const update=()=>{
    const absent=panel.classList.contains('hidden');
    footer.classList.toggle('document-footer-empty',absent);
    // With a document open, the quiet status & appearance strip anchors at the
    // bottom of the document card. On welcome/progress pages, keep global controls
    // available in the top bar / bottom of main.
    if(absent){
      const focus=heading?.querySelector('#document-focus[aria-pressed="true"]');
      focus?.click();panel.parentElement.append(status);status.before(footer);
    }else{
      topbar.prepend(status);panel.append(footer);
    }
  };
  const observer=new MutationObserver(update);
  observer.observe(panel,{attributes:true,attributeFilter:['class']});update();
  new ResizeObserver(()=>{
    document.documentElement.style.setProperty('--document-footer-height',footer.getBoundingClientRect().height+'px');
  }).observe(footer);
  i18n.subscribe(()=>{
    footer.setAttribute('aria-label',i18n.t('doc.footerInfoAria'));
    status.setAttribute('aria-label',i18n.t('doc.fileInfoAria'));
  });
}
