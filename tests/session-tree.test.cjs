const test=require('node:test');
const assert=require('node:assert/strict');
const tree=import('../src/session-tree.mjs');
const root='D:\\Study\\Math';
const sessions=[{id:'main',title:'Lesson'},{id:'step',title:'Reasoning'},{id:'other',title:'Example'},{id:'recall',title:'Explain'}];
function memory(){
  const data=new Map();
  return {getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value),data};
}

test('branch links and colors are local to the normalized workspace and never store chat bodies',async()=>{
  const {recordInquiry,readSessionTree,markInquiry}=await tree,storage=memory();
  recordInquiry({root,sessionId:'step',parentId:'main',kind:'branch',quote:'a\n   b',title:'How?',messages:['private']},storage);
  markInquiry('d:/study/math/','step','blue',storage);
  recordInquiry({root,sessionId:'recall',parentId:'step',kind:'retell',title:'Recall',quote:'x'.repeat(700)},storage);
  markInquiry(root,'main','rose',storage);
  const nodes=readSessionTree(root,storage);
  assert.deepEqual(nodes.step,{kind:'branch',parentId:'main',title:'How?',quote:'a b',color:'blue'});
  assert.equal(nodes.recall.quote.length,300);
  assert.equal(nodes.recall.parentId,'step');
  assert.deepEqual(nodes.main,{color:'rose'});
  assert.deepEqual(Object.keys(readSessionTree(root+'2',storage)),[]);
  assert.equal(storage.data.size,1);
  assert.doesNotMatch([...storage.data.values()][0],/private|messages/);
  markInquiry(root,'step','',storage);
  markInquiry(root,'main','',storage);
  assert.deepEqual(readSessionTree(root,storage).step,{kind:'branch',parentId:'main',title:'How?',quote:'a b'});
  assert.equal(readSessionTree(root,storage).main,undefined);
});

test('restoring an unsent Codex draft preserves its color, parent and child links',async()=>{
  const {moveInquiry,recordInquiry,markInquiry,readSessionTree}=await tree,storage=memory();
  recordInquiry({root,sessionId:'step',parentId:'main',kind:'branch'},storage);
  recordInquiry({root,sessionId:'recall',parentId:'step',kind:'retell'},storage);
  markInquiry(root,'step','rose',storage);
  moveInquiry(root,'step','restored',storage);
  const result=readSessionTree(root,storage);
  assert.equal(result.step,undefined);
  assert.equal(result.restored.color,'rose');
  assert.equal(result.restored.parentId,'main');
  assert.equal(result.recall.parentId,'restored');
});

test('layout uses visible DSH sessions only, restores hidden ancestry and does not overlap cards',async()=>{
  const {layoutInquiryMap}=await tree;
  const links={
    main:{color:'sage'},step:{kind:'branch',parentId:'main'},
    other:{kind:'branch',parentId:'main'},recall:{kind:'retell',parentId:'step'},
  };
  const hidden=layoutInquiryMap(sessions.filter(item=>item.id!=='step'),links);
  assert.deepEqual(hidden.cards.map(card=>card.id),['main','other','recall']);
  assert.equal(hidden.cards.at(-1).depth,0);
  assert.equal(hidden.cards.at(-1).kind,'retell');
  const map=layoutInquiryMap(sessions,links);
  assert.deepEqual(map.cards.map(card=>[card.id,card.kind,card.depth]),[
    ['main','root',0],['step','branch',1],['recall','retell',2],['other','branch',1],
  ]);
  assert.equal(map.paths.length,3);
  assert.equal(map.paths.filter(p=>p.kind==='retell').length,1);
  for(const a of map.cards){
    assert.ok(a.x>0&&a.y>0&&a.x+a.width<map.width&&a.y+a.height<map.height);
    for(const b of map.cards)if(a!==b)assert.ok(Math.abs(a.x-b.x)>a.width||Math.abs(a.y-b.y)>a.height);
  }
});

test('cycles, repeated session IDs and malformed metadata never duplicate or omit valid cards',async()=>{
  const {layoutInquiryMap}=await tree;
  const links={main:{parentId:'recall'},recall:{parentId:'step'},step:{parentId:'main'},other:{parentId:'other'}};
  const map=layoutInquiryMap([...sessions,...sessions,{id:'__proto__'},null],links);
  assert.deepEqual(map.cards.map(x=>x.id).sort(),sessions.map(x=>x.id).sort());
  assert.equal(map.paths.length,2);
  const deep=Array.from({length:3000},(_,i)=>({id:String(i)}));
  const deepLinks=Object.fromEntries(deep.slice(1).map((item,i)=>[item.id,{parentId:String(i),kind:'branch'}]));
  assert.equal(layoutInquiryMap(deep,deepLinks).cards.at(-1).depth,deep.length-1);
});

test('invalid links, damaged storage and quota errors are surfaced without destroying the existing map',async()=>{
  const {recordInquiry,markInquiry}=await tree,storage=memory();
  const link={root,parentId:'main',sessionId:'step',kind:'branch'};
  for(const invalid of [{root:''},{sessionId:'main'},{parentId:'constructor'},{sessionId:'__proto__'},{kind:'unknown'}]){
    assert.throws(()=>recordInquiry({...link,...invalid},storage));
  }
  assert.throws(()=>markInquiry(root,'main','invalid',storage));
  assert.equal(storage.data.size,0);
  recordInquiry(link,storage);
  const [key]=storage.data.keys();
  storage.setItem(key,'{invalid');
  assert.throws(()=>markInquiry(root,'main','blue',storage));
  assert.equal(storage.getItem(key),'{invalid');
  assert.throws(()=>recordInquiry(link,{getItem:()=>null,setItem(){throw Error('quota');}}),/quota/);
});
