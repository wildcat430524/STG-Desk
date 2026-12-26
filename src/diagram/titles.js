/**
 * What a picture is called when its author gave it no title. A line is
 * `kind = English name`, with a Chinese name where the first alias of the kind
 * would not do as a heading.
 */
const NAMES = `
composition=给主体留出空间|Composing a frame
fov=焦距与视角|Focal length and field of view
aperture=光圈与进光量|Aperture and light
shutter=快门与拖影|Exposure time and blur
easing=缓动与速度|Easing and speed
colorcontrast=文字与底色|Foreground and background
gradient=颜色如何过渡|Colour interpolation
aliasing=采样与混叠|Sampling and aliasing
beats=拍频|Beats
phase=相位差|Phase difference
lissajous=李萨如曲线|Lissajous figure
modulation=调幅与调频|Amplitude and frequency modulation
echo=回声测距|Echo ranging
pianoroll=钢琴卷帘|Piano roll
pitchratio=音高与频率|Pitch and frequency
scene=组合示意图|Schematic
alignment=短语与语序|Phrase alignment
revision=改动在哪里|Wording changes
rhyme=看韵脚|Rhyme scheme
storyboard=分镜与时长|Storyboard and timing
pyslice=带步长的切片|Slice with stride
inversions=逆序对|Inversions
partition=三路划分|Three-way partition
merge=合并有序数组|Merge sorted lists
monostack=下一个更大的数|Next greater element
rainwater=接雨水|Trapped rainwater
histrect=柱状图中的最大矩形|Largest rectangle
maxsubarray=最大连续子数组和|Maximum subarray sum
lis=最长递增子序列|Longest increasing subsequence
rle=游程编码|Run-length encoding
circlearea=把圆拼成长方形|Area by rearranging sectors
circumference=滚一圈有多远|One full turn
cycloid=轮缘上的轨迹|Cycloid
sinecircle=圆与正弦|Sine from a circle
completesquare=配成正方形|Completing the square
bezier=贝塞尔曲线|Bézier curve
voronoi=最近点分区|Voronoi diagram
shoelace=用坐标求面积|Shoelace formula
similarshadow=用影子测高度|Height from shadows
inscribedpolygon=夹逼圆周率|Bounding π
slopechart=变化斜线图|Slope chart
dumbbell=前后对照|Paired values
bump=名次变化|Rank changes
forestplot=区间估计|Point estimates and intervals
tornado=敏感性分析|Sensitivity to change
stacked=各组的构成|Stacked columns
shares=组内占比|Shares by group
mosaic=组的大小与构成|Mosaic plot
pareto=累计占比|Pareto chart
ecdf=经验分布函数|Empirical distribution
stripplot=数轴点图|Dot plot
simpson=分组与合并|Grouped and pooled rates
journey=体验曲线|Journey
fn=函数图像|Function graph; equation=方程曲线|Equation curve; region=不等式区域|Region of inequalities; interval=数轴|Number line; fraction=分数|Fractions; limit=极限|Limit; lineartransform=线性变换|Linear transformation; progression=数列|Sequence; pascal=杨辉三角|Pascal's triangle; factoring=十字相乘|Factoring; ratio=比例|Ratio; photosynthesis=光合作用|Photosynthesis; respiration=细胞呼吸|Cellular respiration; carboncycle=碳循环|Carbon cycle; nitrogencycle=氮循环|Nitrogen cycle; rockcycle=岩石循环|Rock cycle; greenhouse=温室效应|Greenhouse effect; osmosis=渗透作用|Osmosis; contourmap=等高线|Contour lines; forgetting=遗忘曲线|Forgetting curve; eventloop=事件循环|Event loop; btree=B 树|B-tree; unionfind=并查集|Union-find; attention=注意力|Attention; overfitting=欠拟合与过拟合|Underfitting and overfitting; crossvalidation=交叉验证|Cross-validation; hypothesis=假设检验|Hypothesis test; confidence=置信区间|Confidence interval; phasediagram=相图|Phase diagram; pv=热力循环|Heat engine cycle; doubleslit=光的条纹|Light through slits; lattice=晶胞|Unit cell; solubility=溶解度曲线|Solubility; electrolysis=电解|Electrolysis; photoelectric=光电效应|Photoelectric effect; induction=电磁感应|Electromagnetic induction; windbelts=气压带与风带|Pressure and wind belts; threeviews=三视图|Three views; fourier=傅里叶级数|Fourier series; deadlock=死锁|Deadlock; derivative=导数与原函数|Function and derivative
integral=定积分|Definite integral; tangent=切线|Tangent line; parametric=参数曲线|Parametric curve; polar=极坐标曲线|Polar curve; vectors=向量|Vectors
complex=复平面|Complex plane; riemann=黎曼和|Riemann sum; taylor=泰勒展开|Taylor polynomials; newton=牛顿法|Newton's method; descent=梯度下降|Gradient descent
slopefield=斜率场|Slope field; columns=柱状图|Column chart; lines=折线图|Line chart; scatter=散点图|Scatter plot; hist=直方图|Histogram; box=箱线图|Box plot
normal=正态分布|Normal distribution; binomial=二项分布|Binomial distribution; poisson=泊松分布|Poisson distribution; pie=占比|Shares; radar=雷达图|Radar chart
waterfall=瀑布图|Waterfall chart; funnel=漏斗图|Funnel; treemap=矩形树图|Treemap; confusion=混淆矩阵|Confusion matrix; bayes=贝叶斯推断|Bayes' rule
galton=高尔顿板|Galton board; tree=树状图|Tree; mindmap=思维导图|Mind map; filetree=目录结构|File tree; syntax=句法树|Syntax tree; phylo=系统发育树|Phylogenetic tree
bst=二叉搜索树|Binary search tree; binarytree=二叉树|Binary tree; avl=平衡二叉树|AVL tree; heap=堆|Heap; trie=字典树|Trie; huffman=哈夫曼编码|Huffman coding; recursion=递归调用树|Recursion tree
factor=质因数分解|Prime factors; expr=表达式树|Expression tree; segtree=线段树|Segment tree; probtree=概率树|Probability tree; decision=决策树|Decision tree
minimax=博弈树|Game tree; tournament=淘汰赛|Tournament; graph=关系图|Relations; foodweb=食物网|Food web; state=状态图|State diagram; automaton=自动机|Automaton
regex=正则表达式|Regular expression; markov=马尔可夫链|Markov chain; bfs=广度优先搜索|Breadth-first search; dfs=深度优先搜索|Depth-first search
dijkstra=最短路径|Shortest path; mst=最小生成树|Minimum spanning tree; topo=拓扑排序|Topological order; cpm=关键路径|Critical path; causal=因果回路|Causal loop
cycle=循环|Cycle; mapping=映射|Mapping; sankey=流向图|Sankey diagram; neural=神经网络|Neural network; swimlane=泳道图|Swimlanes; class=类图|Class diagram
er=实体关系图|Entity relations; git=分支图|Git branches; matrix=矩阵|Matrix; matmul=矩阵乘法|Matrix product; gauss=高斯消元|Gaussian elimination
det=行列式|Determinant; conv=卷积|Convolution; heatmap=热力图|Heat map; adjacency=邻接矩阵|Adjacency matrix; lcs=最长公共子序列|Longest common subsequence
edit=编辑距离|Edit distance; knapsack=背包问题|Knapsack; truth=真值表|Truth table; kmap=卡诺图|Karnaugh map; punnett=遗传棋盘格|Punnett square; bits=二进制|Binary
float=浮点数|Floating point; subnet=子网划分|Subnet; packet=报文结构|Packet layout; hash=哈希表|Hash table; lru=页面置换|Page replacement; swot=SWOT 分析|SWOT
quadrant=四象限|Quadrants; game=博弈矩阵|Payoff matrix; kanban=看板|Board; calendar=日历|Calendar; chess=国际象棋|Chess; pixels=像素图|Pixels; maze=迷宫|Maze
sieve=质数筛|Prime sieve; times=乘法表|Times table; pythagoras=勾股定理|Pythagorean theorem; trig=三角比|Trigonometric ratios; similar=相似三角形|Similar triangles
inscribed=圆周角|Inscribed angle; polygon=正多边形|Regular polygon; angle=角|Angle; parallel=平行线与角|Parallel lines; unitcircle=单位圆|Unit circle
coords=坐标|Coordinates; transform=图形变换|Transformation; compass=方位|Bearing; solid=立体图形|Solid; net=展开图|Net; geo=几何图形|Geometry; fractal=分形|Fractal
spiral=斐波那契螺旋|Fibonacci spiral; forces=受力分析|Forces; incline=斜面|Inclined plane; projectile=抛体运动|Projectile; motion=速度–时间图|Velocity over time
collision=碰撞|Collision; spring=弹簧|Spring; pendulum=单摆|Pendulum; lever=杠杆|Lever; pulley=滑轮|Pulley; buoyancy=浮力|Buoyancy; orbit=行星轨道|Orbit
wave=波|Wave; standing=驻波|Standing waves; superpose=波的叠加|Superposition; doppler=多普勒效应|Doppler effect; lens=透镜成像|Lens; mirror=面镜成像|Mirror
refract=折射|Refraction; circuit=电路|Circuit; field=电场|Electric field; levels=能级|Energy levels; decay=半衰期|Half-life; molecule=分子结构|Molecule
lewis=电子式|Lewis structure; orbital=轨道排布|Orbital filling; periodic=元素周期表|Periodic table; ionic=离子键|Ionic bond; balance=配平|Balanced equation; ph=酸碱度|pH scale
titration=滴定曲线|Titration; reactionenergy=反应能量|Reaction energy; states=物态变化|States of matter; heating=加热曲线|Heating curve; galvanic=原电池|Galvanic cell
dna=基因表达|From DNA to protein; foodpyramid=能量金字塔|Energy pyramid; mitosis=有丝分裂|Mitosis; growthcurve=种群增长|Population growth; enzyme=酶活性|Enzyme activity
picture=示意图|Picture; animalcell=动物细胞|Animal cell; plantcell=植物细胞|Plant cell; helix=DNA 双螺旋|DNA double helix; eye=眼睛的结构|The eye; heart=心脏与血液循环|Heart and circulation
flower=花的结构|Parts of a flower; earthlayers=地球内部|Inside the Earth; atmosphere=大气分层|Layers of the atmosphere; watercycle=水循环|Water cycle
plates=板块边界|Plate boundaries; fault=断层|Faults; front=锋面|Weather fronts; seabreeze=海陆风|Sea breeze; moonphases=月相|Moon phases; seasons=四季成因|Why there are seasons
solarsystem=太阳系|Solar system; spectrum=电磁波谱|Electromagnetic spectrum; eclipse=日食与月食|Eclipses; tides=潮汐|Tides; osi=网络分层|Network layers; globe=经纬网|Globe
gloss=逐词对照|Word by word; dependency=依存关系|Dependencies; sentence=句子成分|Sentence parts; morph=构词|Word parts; tense=时态|Tense; stress=重音|Word stress
argument=论证结构|Argument; story=故事弧|Story arc; hangul=韩文字母组合|Hangul blocks; vowels=元音图|Vowel chart; hanzi=汉字结构|How a character is built
musicalscale=音阶|Scale; fifths=五度圈|Circle of fifths; polyrhythm=复合节奏|Polyrhythm; guitar=吉他指法|Guitar chords; gantt=甘特图|Gantt chart
schedule=进程调度|Scheduling; eras=历史年表|Chronology; timezones=时区|Time zones; waveform=时序波形|Timing diagram; barmodel=线段图|Bar model; column=竖式|Column arithmetic
areamodel=面积模型|Area model; placevalue=数位|Place value; solve=解方程|Solving an equation; jumps=数轴上的加减|Jumps on a number line; baseconversion=进制转换|Base conversion
gcd=最大公约数|Greatest common divisor; dotarray=点阵乘法|Dot array; units=单位换算|Units; modulo=模运算|Modular arithmetic; venn3=集合运算|Sets
onion=层层包含|Nested circles; hierarchy=金字塔|Pyramid; continuum=连续体|Continuum; fishbone=原因分析|Fishbone; gates=逻辑门|Logic gates; binarysearch=二分查找|Binary search
twopointers=双指针|Two pointers; slidingwindow=滑动窗口|Sliding window; prefixsum=前缀和|Prefix sums; brackets=括号匹配|Matching brackets; linkedlist=链表|Linked list
hanoi=汉诺塔|Tower of Hanoi; memory=内存引用|References in memory; paging=分页|Paging; kmp=字符串匹配|String matching; caesar=凯撒密码|Caesar cipher; rsa=公钥加密|RSA
pipeline=指令流水线|Instruction pipeline; join=表连接|Table join; bigo=复杂度增长|Growth of complexity; supplydemand=供求|Supply and demand; breakeven=盈亏平衡|Break-even
compound=复利|Compound interest; lorenz=洛伦兹曲线|Lorenz curve; taxbrackets=累进税率|Tax brackets; candlestick=K 线|Candlesticks; cashflow=现金流|Cash flow; loan=还贷|Loan
ppf=生产可能性边界|Production possibilities; climograph=气候图|Climate chart; populationpyramid=人口金字塔|Population pyramid; ecg=心电图|ECG
actionpotential=动作电位|Action potential; dosing=血药浓度|Drug level; bloodtype=血型遗传|Blood types; beam=梁的受力|Beam; gears=齿轮|Gears; stressstrain=应力应变|Stress and strain
roc=ROC 曲线|ROC curve; kmeans=K 均值聚类|K-means; knn=K 近邻|Nearest neighbours; colorwheel=色相环|Colour wheel; colormix=混色|Mixing colours; perspective=透视|Perspective
formation=足球阵型|Formation; goban=围棋|Go; flowgraph=流程|Flow; timeline=时间线|Timeline; msc=对话过程|Conversation; cells=序列|Sequence
`;
const known = new Map(NAMES.split(/[;\n]/).map(s => s.trim()).filter(Boolean).map(s => { const [id, both] = s.split('='); return [id, both.split('|')]; }));

/** The name of a kind; `names` are its aliases, for a kind without a line of its own. */
export function kindName(id, names, language) {
  const own = known.get(id);
  if (language === 'en') return own?.[1] || id[0].toUpperCase() + id.slice(1);
  return own?.[0] || names.find(n => /[\u2e80-\u9fff]/.test(n)) || id;
}
