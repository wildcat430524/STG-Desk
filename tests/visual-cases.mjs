// The paired examples carry the same lesson. Each can also be opened on its
// own in the reader. Benchmarks compare both forms after validating the output.
export const pairs = [
  {
    title: '一行代码怎样变成屏幕上的字',
    summary: 'print 拿到的是已经算出的结果。',
    steps: ['先算括号里的加法。', '把得到的整数交给 print。', '输出区显示的是 5。'],
    compact: { nodes: ['2 + 3', 'print(5)', '输出 5'] },
    full: { type: 'diagram', layout: 'flow', nodes: [{ id: 'a', label: '2 + 3' }, { id: 'b', label: 'print(5)' }, { id: 'c', label: '输出 5' }], edges: [{ from: 'a', to: 'b' }, { from: 'b', to: 'c' }] },
  },
  {
    title: '为什么 seq[1:4] 只有三个元素？',
    summary: '从 B 前面的缝隙开始，到 E 前面停下。',
    steps: ['五个元素之间连同两端，共有六个边界。', '找到边界 1 和 4。', '两条线之间留下 B、C、D。'],
    compact: { slots: 'ABCDE', slice: [1, 4] },
    full: { type: 'diagram', layout: 'slots', indexMode: 'gap', items: ['A', 'B', 'C', 'D', 'E'], altAxis: ['-5', '-4', '-3', '-2', '-1'], cuts: [{ at: 1, label: 'start=1', tone: 'accent', step: 2 }, { at: 4, label: 'stop=4', tone: 'info', step: 2 }], ranges: [{ from: 1, to: 4, label: 'len = 4 − 1 = 3', step: 3, tone: 'ok' }] },
  },
  {
    title: '借到书之前，谁在等谁？',
    summary: '读者发出请求后，还得等馆员查完库存。',
    compact: { messages: [['读者', '馆员', '申请借书', '带上书号'], ['馆员', '书库', '查询库存', '确认是否在架'], ['书库', '馆员', '有一本', '可以借出'], ['馆员', '读者', '登记完成', '告知归还日期']] },
    full: { type: 'diagram', layout: 'sequence', actors: [{ id: 'a', label: '读者' }, { id: 'b', label: '馆员' }, { id: 'c', label: '书库' }], messages: [{ from: 'a', to: 'b', label: '申请借书', note: '带上书号' }, { from: 'b', to: 'c', label: '查询库存', note: '确认是否在架' }, { from: 'c', to: 'b', label: '有一本', note: '可以借出' }, { from: 'b', to: 'a', label: '登记完成', note: '告知归还日期' }] },
  },
  {
    title: '函数里的名字从哪里找？',
    summary: '从内向外找，遇到同名变量就停下。',
    compact: { variant: 'nested', layers: [['模块', 'x = 10'], ['外层函数', 'x = 3'], ['内层函数', '读到 x = 3']] },
    full: { type: 'diagram', layout: 'layers', variant: 'nested', layers: [{label:'模块',sub:'x = 10'}, {label:'外层函数',sub:'x = 3'}, {label:'内层函数',sub:'读到 x = 3'}] },
  },
  {
    title: '植物用什么制造有机物？',
    summary: '水和二氧化碳提供原料，光提供能量。',
    compact: { layout:'concept', nodes:['光合作用','水','二氧化碳','光','有机物'], edges:[[1,0,'原料'],[2,0,'原料'],[3,0,'能量'],[0,4,'合成']] },
    full: { type:'diagram', layout:'concept', nodes:[{id:'p',label:'光合作用'},{id:'w',label:'水'},{id:'c',label:'二氧化碳'},{id:'l',label:'光'},{id:'o',label:'有机物'}], edges:[{from:'w',to:'p',label:'原料'},{from:'c',to:'p',label:'原料'},{from:'l',to:'p',label:'能量'},{from:'p',to:'o',label:'合成'}] },
  },
  {
    title:'两种容器能改动吗？', summary:'看能否直接替换一个位置的值。',
    compact:{ type:'compare', rows:[['操作','列表','元组'],['替换元素','可以','不可以'],['读取元素','可以','可以']] },
    full:{ type:'compare', aspectHeader:'操作', columns:[{label:'列表'},{label:'元组'}], rows:[{aspect:'替换元素',values:['可以','不可以']},{aspect:'读取元素',values:['可以','可以']}] },
  },
  {
    title:'改动 b，a 也跟着变吗？', summary:'已知 a = [1]，赋值后两个名字指向同一个列表。',
    compact:{ type:'retell',verdict:'misconception',yours:{nodes:['b = a','b.append(2)','a = [1]']},corrected:{nodes:['b = a','b.append(2)','a = [1, 2]']} },
    full:{ type:'retell',verdict:'misconception',
      yours:{layout:'flow',nodes:[{id:'x',label:'b = a'},{id:'y',label:'b.append(2)'},{id:'z',label:'a = [1]',tone:'warn',emphasis:true}],edges:[{from:'x',to:'y'},{from:'y',to:'z'}]},
      corrected:{layout:'flow',nodes:[{id:'x',label:'b = a'},{id:'y',label:'b.append(2)'},{id:'z',label:'a = [1, 2]',tone:'ok',emphasis:true}],edges:[{from:'x',to:'y'},{from:'y',to:'z'}]} },
  },
].map(({ compact, full, ...lesson }) => ({
  full: { version:1, ...lesson, ...full }, compact: { ...lesson, ...compact },
}));

export const lessons = [
  { title:'循环里的总和怎样变成 9？',summary:'依次加上 2、3、4。带下划线的格子显示本轮变化。', trace:[['动作','加数','总和'],['起点',0,0],['第 1 轮',2,2],['第 2 轮',3,5],['第 3 轮',4,9]] },
  { title:'同一半，三种写法', summary:'每条纸带一样长。分得越细，涂满一半需要的格子越多。', fractions:[[1,2],[2,4],[4,8]] },
  { title:'−2 ≤ x < 3，两个端点都算吗？', summary:'实心点算在区间内，空心点留在区间外。', numberline:[-2,3,'[)'] },
  { title:'二次函数的对称性', summary:'沿着 y = (x − 1)² 的曲线看，0 和 2 离对称轴一样远，高度也相同。', quadratic:[1,-2,1,0,2] },
  { title:'谁参加了两项活动？', summary:'两个名单里都有的名字只在中间写一次。', venn:[['合唱团',['小北','小满','林林']],['篮球队',['小满','阿宁','阿禾']]] },
  { title:'一封信怎样到达收件人手中？', summary:'示例按发生顺序排列，事件间距不代表耗时。', timeline:[['周一 09:00','寄出','邮局收件，盖上邮戳。'],['周一 18:30','分拣','按邮编把信分到不同的邮袋。'],['周二 08:00','投递','投递员按地址把信送到信箱。']] },
  ...pairs.map(p => p.compact),
];

export const marker = value => `<!--stg-visual ${JSON.stringify(value)} -->`;
