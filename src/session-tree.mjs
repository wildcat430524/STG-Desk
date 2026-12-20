// Desk keeps the inquiry links locally. Only sessions reported by the tutor may be
// displayed or selected, even if the map still remembers a hidden conversation.
export const TREE_COLORS = [
  {id:'sage', zh:'苔绿', en:'Sage', light:'#4d6655', dark:'#8ab89b'},
  {id:'blue', zh:'群青', en:'Blue', light:'#3b6cb7', dark:'#7ba0ef'},
  {id:'amber', zh:'琥珀', en:'Amber', light:'#a86b1d', dark:'#d8a45c'},
  {id:'rose', zh:'珊瑚', en:'Rose', light:'#b64952', dark:'#e3878e'},
  {id:'violet', zh:'紫苑', en:'Violet', light:'#6d54a8', dark:'#a793df'},
  {id:'teal', zh:'青瓷', en:'Teal', light:'#27777d', dark:'#6cc0c7'},
  {id:'slate', zh:'石板', en:'Slate', light:'#596370', dark:'#9ba6b5'},
];
const validId=id=>typeof id==='string'&&id.trim()&&id.length<=512&&!/[\u0000-\u001f]/.test(id)&&!['__proto__','constructor','prototype'].includes(id);
const validKind=kind=>kind==='branch'||kind==='retell';
const validColor=color=>TREE_COLORS.some(item=>item.id===color);
const excerpt=(text,n)=>typeof text==='string'?text.replace(/\s+/g,' ').trim().slice(0,n):'';

function storageKey(root){
  if(typeof root!=='string'||!root.trim())throw Error('Missing workspace');
  const path=root.replace(/\\/g,'/').replace(/\/+$/,'');
  return 'stg-desk.inquiry.v1:' + (/^(?:[a-z]:|\/\/)/i.test(path)?path.toLowerCase():path);
}

export function readSessionTree(root,storage=localStorage){
  const raw=JSON.parse(storage.getItem(storageKey(root))??'{}');
  if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Invalid inquiry map');
  const tree=Object.create(null);
  for(const [id,entry] of Object.entries(raw)){
    if(!validId(id)||!entry||typeof entry!=='object')continue;
    const item={};
    if(validKind(entry.kind)){
      item.kind=entry.kind;
      if(validId(entry.parentId)&&id!==entry.parentId)item.parentId=entry.parentId;
      item.title=excerpt(entry.title,160);
      item.quote=excerpt(entry.quote,300);
    }
    if(validColor(entry.color))item.color=entry.color;
    tree[id]=item;
  }
  return tree;
}

// Unsent Codex threads receive a fresh native ID on restoration.
export function moveInquiry(root,old,id,storage=localStorage){
  if(!validId(old)||!validId(id)||old===id)return;
  const tree=readSessionTree(root,storage);
  let changed=false;
  if(tree[old]){tree[id]=tree[old];delete tree[old];changed=true;}
  for(const entry of Object.values(tree)){
    if(entry.parentId===old){entry.parentId=id;changed=true;}
  }
  if(changed)storage.setItem(storageKey(root),JSON.stringify(tree));
}

export function recordInquiry({root,sessionId,parentId,kind,title,quote},storage=localStorage){
  if(!validId(sessionId)||!validId(parentId)||parentId===sessionId||!validKind(kind))throw Error('Invalid inquiry link');
  const tree=readSessionTree(root,storage);
  tree[sessionId]={...tree[sessionId],parentId,kind,title:excerpt(title,160),quote:excerpt(quote,300)};
  storage.setItem(storageKey(root),JSON.stringify(tree));
}

export function markInquiry(root,id,color,storage=localStorage){
  if(!validId(id)||(color!==''&&!validColor(color)))throw Error('Invalid inquiry tag');
  // Read before each edit so a floating panel cannot overwrite newer links.
  const tree=readSessionTree(root,storage);
  if(color)tree[id]={...tree[id],color};
  else if(tree[id]?.kind)delete tree[id].color;
  else delete tree[id];
  storage.setItem(storageKey(root),JSON.stringify(tree));
}

export function buildSessionForest(sessions,tree={}){
  const nodes=new Map(),roots=[];
  for(const row of Array.isArray(sessions)?sessions:[]){
    if(!validId(row?.id)||nodes.has(row.id))continue;
    nodes.set(row.id,{row,meta:tree[row.id]??{},children:[]});
  }
  // A missing parent is a hidden or unavailable chat. Keep its visible
  // descendants reachable and break accidental cycles without editing DSH.
  const resolved=new Set();
  for(const node of nodes.values()){
    const chain=new Set();
    let current=node;
    while(current&&!resolved.has(current)){
      chain.add(current);
      const parent=nodes.get(current.meta.parentId);
      if(chain.has(parent)){current.cut=true;break;}
      current=parent;
    }
    for(const item of chain)resolved.add(item);
  }
  for(const node of nodes.values()){
    const parent=nodes.get(node.meta.parentId);
    if(parent&&!node.cut)parent.children.push(node);
    else roots.push(node);
  }
  return roots;
}

// Left-to-right layout with parents centered on their children. Iteration
// keeps deep imported trees independent of the renderer's call stack.
export function layoutInquiryMap(sessions,tree){
  const forest=buildSessionForest(sessions,tree);
  const width=244,height=86,gapX=56,gapY=18,pad=22;
  const cards=[],paths=[],stack=[];
  let nextTop=pad,maxRight=0;
  for(const root of forest){
    stack.push({node:root,depth:0});
    while(stack.length){
      const {node,depth,finish}=stack.pop();
      if(!finish){
        const {row,meta}=node;
        const x=pad+depth*(width+gapX);
        node.card={id:row.id,row,meta,kind:meta.kind||'root',x,width,height,depth};
        cards.push(node.card);
        maxRight=Math.max(maxRight,x+width);
        stack.push({node,depth,finish:true});
        for(let i=node.children.length-1;i>=0;i--)stack.push({node:node.children[i],depth:depth+1});
        continue;
      }
      const {card,children}=node;
      if(!children.length){card.y=nextTop;nextTop+=height+gapY;continue;}
      card.y=(children[0].card.y+children.at(-1).card.y)/2;
      const x=card.x+width,midX=x+gapX/2,y=card.y+height/2;
      for(const {card:child} of children){
        const target=child.y+height/2;
        paths.push({kind:child.kind,d:`M${x} ${y} C${midX} ${y}, ${midX} ${target}, ${child.x} ${target}`});
      }
    }
    nextTop+=8;
  }
  return {cards,paths,width:maxRight+pad,height:nextTop-gapY+pad};
}
