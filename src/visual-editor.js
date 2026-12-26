import {Editor,Extension,Node} from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import {Markdown,MarkdownManager} from '@tiptap/markdown';
import {TableKit} from '@tiptap/extension-table';
import Image from '@tiptap/extension-image';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import {Plugin,TextSelection} from '@tiptap/pm/state';
import {Decoration,DecorationSet} from '@tiptap/pm/view';
import MarkdownIt from 'markdown-it';
import DOMPurify from 'dompurify';
import katex from 'katex';
import {splitSource,assembleSource,withoutOrigins,normalizeEmptyFence,isEmptyCodeBlock} from './visual-source.mjs';
import {isDisplayMathBlock,renderFormula,formulaBody,normalizeFormula,replaceMathOutsideCode} from './editor-formula.mjs';
import {createRichPlugin,installRichStyles,richPluginKey} from './editor-rich.js';
import {highlightCode,languageRegistry} from './editor-highlight.mjs';
import {i18n,localizeFormulaError} from './i18n.js';
import {extractVisualsFromText,createVisualCardElement,visualBookmarkPayload} from './teaching-visual-desk.js';
import {documentFenceVisual} from './teaching-visual.js';
import {onDiagramEngine} from './diagram-engine.js';
import './live-editor.css';

const parser=new MarkdownIt({html:true});
const semanticParser=new MarkdownIt({html:false});
const semantic=text=>JSON.stringify(semanticParser.parse(text,{}).map(t=>({type:t.type,content:t.type==='inline'?null:t.content,info:t.info,attrs:t.attrs,children:t.children?.map(c=>({type:c.type,content:c.content,attrs:c.attrs}))})));
// Formula sanitize options, deliberately identical to the read-only preview
// (main.js `renderMD`), so the SAME formula produces the SAME DOM in both modes.
// DOMPurify already ships the full MathML allow-list (`munderover`, `mroot`,
// `mglyph`, `mtable`, `style`, …), so only KaTeX's semantic wrapper elements and
// the `encoding` attribute need adding. Widening this list is unnecessary and
// would let the two surfaces drift apart.
const formulaSanitize={ADD_TAGS:['annotation','semantics'],ADD_ATTR:['encoding'],ALLOW_UNKNOWN_PROTOCOLS:true};

export function createVisualEditor(element,content,onChange,options={}){
  let visual,initialJSON;
  const t=(key,params)=>i18n.t(key,params);
  const richLabels=()=>({
    copy:t('editor.copyCode'),copied:t('editor.copied'),copyFailed:t('editor.copyFailed'),
    language:t('editor.codeLanguage'),tools:t('editor.codeTools'),
  });
  const ledger=new Map(),eol=content.includes('\r\n')?'\r\n':'\n';
  const renderEnv={path:options.path};options.renderer?.parse(content,renderEnv);
  const render=source=>options.renderer?options.renderer.render(source,{...renderEnv}):options.renderMD?options.renderMD(source,options.path):semanticParser.render(source);
  const bookmarks=new Map();
  const isSaved=payload=>Array.isArray(payload)?payload.map(isSaved):Boolean(payload&&options.isVisualSaved?.(payload));
  const diagramCard=item=>{
    const payload=item.type==='views'?item.panels.map(panel=>visualBookmarkPayload(panel)):visualBookmarkPayload(item);
    const card=createVisualCardElement(item,{
      saved:isSaved(payload),
      onBookmark:options.onBookmarkVisual||null,
    });
    if(payload)bookmarks.set(card,payload);
    return card;
  };
  const destroyCard=card=>{bookmarks.delete(card);card._dshvCleanup?.();};
  // A preview is a decoration, never part of the code or serialized Markdown.
  // ProseMirror reuses unchanged nodes, so typing elsewhere needs no recompile.
  const diagramPreviews=()=>{
    let cache=new WeakMap(),lastDoc,lastSet,look=0;
    return new Plugin({view(editorView){
      const destroy=onDiagramEngine(()=>{cache=new WeakMap();lastDoc=null;look++;editorView.dispatch(editorView.state.tr);});
      return {destroy};
    },props:{decorations({doc}){
      if(doc===lastDoc)return lastSet;
      const widgets=[];
      doc.descendants((node,pos)=>{
        if(node.type.name!=='codeBlock')return;
        if(!cache.has(node))cache.set(node,documentFenceVisual(node.attrs.language,node.textContent));
        const item=cache.get(node);
        if(item)widgets.push(Decoration.widget(pos,()=>diagramCard(item),{
          key:`diagram${look}:${node.attrs.language}:${node.textContent}`,side:-2,
          stopEvent:()=>true,ignoreSelection:true,destroy:destroyCard,
        }));
      });
      lastDoc=doc;
      lastSet=DecorationSet.create(doc,widgets);
      return lastSet;
    }}});
  };
  installRichStyles();
  // `highlight`/`registry` default to the bundled highlight.js glue, so the
  // editor colours code out of the box; callers may still inject alternatives.
  const highlight=options.highlight??highlightCode;
  const registry=options.registry??languageRegistry;
  // Render one formula into an already-created host element. A parse failure is
  // shown in place; the formula source itself is never changed or dropped.
  const paintFormula=(host,source,displayMode)=>{
    const {html,error}=renderFormula(source,katex,{display:displayMode});
    if(error){
      host.textContent='';host.dataset.mathError=error;host.classList.add('edh-math-error');
      host.textContent=t('editor.formulaError',{error:localizeFormulaError(error,t)});host.title=`${formulaBody(source)}\n${error}`;
      return error;
    }
    delete host.dataset.mathError;host.classList.remove('edh-math-error');
    host.innerHTML=DOMPurify.sanitize(html,formulaSanitize);
    host.title=formulaBody(source).trim();
    return null;
  };
  const Preserved=Node.create({
    name:'preservedBlock',group:'block',atom:true,selectable:true,
    addAttributes(){return {source:{default:''},label:{default:''},preview:{default:''}};},
    parseHTML(){return [{tag:'div[data-preserved-block]',getAttrs:el=>{const source=el.getAttribute('data-preserved-source')||'';return {source,label:t('editor.preserved'),preview:render(source)};}}];},
    renderHTML({node}){return ['div',{'data-preserved-block':'','data-preserved-source':node.attrs.source,class:'visual-preserved'},node.attrs.source];},
    renderText({node}){return node.attrs.source;},
    renderMarkdown(node){return node.attrs.source;},
    addNodeView(){return ({node})=>{
      const dom=document.createElement('div');dom.className='visual-preserved markdown-body';dom.contentEditable='false';dom.dataset.preservedBlock='';
      const source=node.attrs.source||'';
      const marker=/^ {0,3}<!--[ \t]*stg[-_ ]?visual\b/i.test(source);
      const fence=/^ {0,3}(?:`{3,}|~{3,})/.test(source);
      const read=()=>{
        const {visuals,cleanedText}=extractVisualsFromText(source);
        // A fence that the Markdown serializer cannot round-trip is still readable.
        if(!visuals.length&&fence){
          const [token]=parser.parse(source,{});
          const item=token?.type==='fence'&&documentFenceVisual(token.info.trim().split(/\s+/)[0],token.content);
          if(item)visuals.push(item);
        }
        return {visuals,cleanedText};
      };
      let shown=[],cards=[];
      const paint=({visuals,cleanedText})=>{
        cards.splice(0).forEach(destroyCard);
        dom.replaceChildren();
        shown=visuals;
        const items=marker&&!visuals.length?[{type:'fallback',title:'',summary:''}]:visuals;
        if(items.length){
          const wrap=document.createElement('div');wrap.className='dsh-visuals';
          cards=items.map(diagramCard);
          wrap.append(...cards);
          dom.append(wrap);
          if(cleanedText.trim()&&(!marker||cleanedText!==source)){
            const rest=document.createElement('div');
            rest.className='visual-preserved-preview';
            rest.innerHTML=DOMPurify.sanitize(render(cleanedText),formulaSanitize);
            dom.append(rest);
          }
          return;
        }
        const preview=document.createElement('div');preview.className='visual-preserved-preview';
        preview.innerHTML=DOMPurify.sanitize(node.attrs.preview,{ADD_TAGS:['annotation','semantics'],ADD_ATTR:['encoding'],ALLOW_UNKNOWN_PROTOCOLS:true});
        dom.append(preview);
        if(!preview.textContent.trim()&&!preview.querySelector('img,svg'))dom.classList.add('visual-preserved-marker');
      };
      paint(read());
      const stop=/stg[-_ ]?visual|`{3}|~{3}/i.test(source)?onDiagramEngine(()=>{
        const next=read();
        if(next.visuals.length!==shown.length||next.visuals.some((item,i)=>item!==shown[i]))paint(next);
      }):null;
      return {dom,stopEvent:event=>cards.some(card=>card.contains(event.target)),ignoreMutation:()=>true,destroy:()=>{stop?.();cards.forEach(destroyCard);}};
    };}
  });
  const MathInline=Node.create({
    name:'mathInline',group:'inline',inline:true,atom:true,
    addAttributes(){return {source:{default:''}};},
    parseHTML(){return [{tag:'span[data-visual-math]',getAttrs:el=>({source:el.dataset.visualMath})}];},
    renderHTML({node}){return ['span',{'data-visual-math':node.attrs.source},node.attrs.source];},
    renderText({node}){return node.attrs.source;},
    renderMarkdown(node){return node.attrs.source;},
    addNodeView(){return ({node,getPos,editor})=>{
      const dom=document.createElement('span');dom.className='visual-math';dom.contentEditable='false';dom.title=t('formula.editInlineTitle');
      paintFormula(dom,node.attrs.source,false);
      dom.addEventListener('dblclick',event=>{event.preventDefault();options.onMath?.({source:node.attrs.source,display:false,apply:value=>{
        const pos=getPos();if(typeof pos==='number')editor.commands.command(({tr,dispatch})=>{if(dispatch)tr.setNodeMarkup(pos,undefined,{...node.attrs,source:normalizeFormula(value,false)});return true;});
      }});});
      return {dom,ignoreMutation:()=>true};
    };}
  });
  // Display math is a block atom, so `$$...$$` on its own block renders as a
  // centred formula instead of an inline formula inside a paragraph. The node
  // stores the exact original source and re-emits it verbatim.
  const MathBlock=Node.create({
    name:'mathBlock',group:'block',atom:true,selectable:true,draggable:false,
    addAttributes(){return {source:{default:''}};},
    parseHTML(){return [{tag:'div[data-visual-math-block]',getAttrs:el=>({source:el.getAttribute('data-visual-math-block')||''})}];},
    renderHTML({node}){return ['div',{'data-visual-math-block':node.attrs.source,class:'visual-math-block'},node.attrs.source];},
    renderText({node}){return node.attrs.source;},
    renderMarkdown(node){return node.attrs.source;},
    addNodeView(){return ({node,getPos,editor})=>{
      const dom=document.createElement('div');dom.className='visual-math-block edh-math-block';dom.contentEditable='false';dom.title=t('formula.editBlockTitle');
      paintFormula(dom,node.attrs.source,true);
      dom.addEventListener('dblclick',event=>{event.preventDefault();options.onMath?.({source:node.attrs.source,display:true,apply:value=>{
        const pos=getPos();if(typeof pos==='number')editor.commands.command(({tr,dispatch})=>{if(dispatch)tr.setNodeMarkup(pos,undefined,{...node.attrs,source:normalizeFormula(value,true)});return true;});
      }});});
      return {dom,ignoreMutation:()=>true};
    };}
  });
  const Origin=Extension.create({name:'sourceOrigins',addGlobalAttributes(){return [{types:['heading','paragraph','bulletList','orderedList','taskList','blockquote','codeBlock','table','horizontalRule','image','preservedBlock','mathBlock'],attributes:{sourceKey:{default:null,rendered:false}}}];}});
  const Rich=Extension.create({
    name:'richDecorations',
    addProseMirrorPlugins(){return [diagramPreviews(),createRichPlugin({
      highlight,
      registry,
      labels:richLabels(),
      onLanguage:({pos,language,view})=>{
        const node=view.state.doc.nodeAt(pos);if(!node)return;
        view.dispatch(view.state.tr.setNodeMarkup(pos,undefined,{...node.attrs,language}));
        view.focus();
      },
      onCopy:options.onCopyCode,
    })];}
  });
  const LocalImage=Image.extend({addNodeView(){return ({node})=>{
    const dom=document.createElement('img');dom.alt=node.attrs.alt||'';dom.title=node.attrs.title||'';
    const holder=document.createElement('div');
    // Resolve against the document path through the workspace image renderer,
    // leaving node.attrs.src and the Markdown ledger unchanged.
    const url=String(node.attrs.src||'').replace(/[()<>\s]/g,c=>c==='('? '%28':c===')'?'%29':encodeURIComponent(c));
    const alt=dom.alt.replace(/[\\[\]]/g,'\\$&');
    holder.innerHTML=DOMPurify.sanitize(render(`![${alt}](${url})`),{ALLOW_UNKNOWN_PROTOCOLS:true});
    const rendered=holder.querySelector('img'),src=rendered?.getAttribute('src');
    dom.alt=rendered?.getAttribute('alt')||dom.alt;
    if(src)dom.src=src;
    return {dom,ignoreMutation:()=>true};
  };}});
  const extensions=[StarterKit.configure({link:{openOnClick:false,protocols:['http','https']}}),Markdown,TableKit.configure({table:{resizable:false}}),LocalImage.configure({allowBase64:false}),TaskList,TaskItem.configure({nested:true}),Preserved,MathInline,MathBlock,Origin,Rich];
  const manager=new MarkdownManager({extensions});
  const parts=splitSource(content,parser),nodes=[];
  const restoreMath=(node,formulas)=>{
    if(!node.content)return;
    node.content=node.content.flatMap(child=>{
      if(child.type!=='text'){restoreMath(child,formulas);return [child];}
      const pattern=/STGMATH\d+TOKEN/g;let offset=0,match,result=[];
      while((match=pattern.exec(child.text))){const formula=formulas.find(f=>f.key===match[0]);if(!formula)continue;
        if(match.index>offset)result.push({...child,text:child.text.slice(offset,match.index)});
        result.push({type:'mathInline',attrs:{source:formula.value},...(child.marks?{marks:child.marks}:{})});offset=match.index+match[0].length;
      }
      if(!offset)return [child];if(offset<child.text.length)result.push({...child,text:child.text.slice(offset)});return result;
    });
  };
  for(const [i,part] of parts.blocks.entries()){
    const sourceKey=String(i),source=part.source;let json;
    const code=part.kind==='fence'||part.kind==='code_block';
    let input=source,formulas=[];
    if(!code&&!part.special&&!isDisplayMathBlock(source))input=replaceMathOutsideCode(source,value=>{
      let number=formulas.length,key;
      do{key=`STGMATH${number++}TOKEN`;}while(source.includes(key)||formulas.some(f=>f.key===key));
      formulas.push({key,value});return key;
    });
    const special=part.special||!code&&/<!--|<\/?[a-z][^>]*>|\[\^[^\]]+\]|\[[^\]]+\](?:\[[^\]]*\])|^\s*\$\$/im.test(input);
    try{
      // A whole-block display formula becomes a block atom. This is decided
      // before the special/preserve checks so `$$...$$` is rendered as display
      // math rather than kept as an opaque block, and the atom stores the
      // untouched source so serialization stays byte-exact.
      if(!code&&!part.special&&isDisplayMathBlock(source)){
        json={type:'mathBlock',attrs:{source:source.trim()}};
        if(semantic(manager.serialize({type:'doc',content:[json]}))!==semantic(source))throw Error('unsupported math round trip');
      }else{
      if(special)throw Error('preserve');
      const parsed=manager.parse(input);if(parsed.content?.length!==1)throw Error('multiple blocks');
      json=parsed.content[0];restoreMath(json,formulas);
      // An EMPTY fence is the answer template's placeholder (`\`\`\`python\n\`\`\``),
      // but the serializer always writes one line break inside a fence. Accept the
      // collapsed form so the placeholder stays a real, editable code block instead
      // of degrading to an opaque preserved block (which renders as a bare dashed
      // marker with no code surface). Non-empty code blocks keep the strict check.
      const roundTrip=manager.serialize({type:'doc',content:[json]});
      const exact=semantic(roundTrip)===semantic(source);
      if(!exact&&!(isEmptyCodeBlock(json)&&semantic(normalizeEmptyFence(roundTrip))===semantic(source)))throw Error('unsupported round trip');
      }
    }catch{
      const label=part.kind==='html_block'&&/^\s*<!--/.test(source)?t('editor.preservedDoc'):part.special?t('editor.preservedMeta'):/\$/.test(source)?t('editor.preservedMath'):t('editor.preserved');
      json={type:'preservedBlock',attrs:{source,label,preview:/^\s*<!--[\s\S]*?-->\s*$/.test(source)?'':render(source)}};
    }
    json.attrs={...json.attrs,sourceKey};nodes.push(json);ledger.set(sourceKey,{...part,json:null});
  }
  // Serializing a single block for the ledger. An emptied code block must keep
  // the template's one-line shape (`\`\`\`python\n\`\`\``) instead of gaining a blank
  // line, so a cleared answer area still looks and round-trips like the original.
  const serializeBlock=node=>{
    const text=manager.serialize({type:'doc',content:[node]});
    return isEmptyCodeBlock(node)?normalizeEmptyFence(text):text;
  };
  const getSource=()=>{
    const json=visual.getJSON();if(JSON.stringify(json)===initialJSON)return content;
    return assembleSource(json.content||[],ledger,parts.tail,eol,serializeBlock);
  };
  visual=new Editor({element,extensions,content:{type:'doc',content:nodes.length?nodes:[{type:'paragraph'}]},editorProps:{attributes:{class:'visual-document markdown-body','aria-label':t('doc.editorAria'),spellcheck:'false'}},onUpdate:()=>onChange(getSource()),onSelectionUpdate:()=>options.onSelection?.(visual)});
  initialJSON=JSON.stringify(visual.getJSON());
  for(const node of visual.getJSON().content||[]){const entry=ledger.get(node.attrs?.sourceKey);if(entry)entry.json=JSON.stringify(withoutOrigins(node));}
  visual.getSource=getSource;
  visual.refreshBookmarks=()=>{
    for(const [card,payload] of bookmarks)card._dshvSetSaved?.(isSaved(payload));
  };
  // Force a decoration rebuild after the decorations are first mounted, so the
  // code toolbar and colours exist without waiting for the first edit.
  visual.view.dispatch(visual.state.tr.setMeta(richPluginKey,{rebuild:true}));
  // Rebuild only the non-document toolbar decorations after a language switch.
  // Formatting and saved Markdown are unaffected; only the widget labels change.
  // The subscription is released when this editor is destroyed (switching
  // documents or replacing the source recreates the editor), so repeated
  // switching cannot accumulate listeners or dispatch into a destroyed view.
  const unsubscribe = i18n.subscribe(() => {
    if (visual.isDestroyed) return;
    element.setAttribute('aria-label',t('doc.editorAria'));
    visual.view.dispatch(visual.state.tr.setMeta(richPluginKey,{rebuild:true,labels:richLabels()}));
  });
  visual.on('destroy', unsubscribe);
  visual.jumpToSource=offset=>{
    let index=0,target=0;
    assembleSource(visual.getJSON().content||[],ledger,parts.tail,eol,serializeBlock,range=>{if(range.from<=offset)index=range.index;});
    let current=0;visual.state.doc.forEach((node,pos)=>{if(current++===index)target=pos;});
    visual.view.dispatch(visual.state.tr.setSelection(TextSelection.near(visual.state.doc.resolve(Math.min(target+1,visual.state.doc.content.size)))).scrollIntoView());visual.commands.focus();
  };
  return visual;
}
