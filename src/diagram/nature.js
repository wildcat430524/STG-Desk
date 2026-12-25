/** Matter and energy on the move: photosynthesis, respiration, the great cycles, rocks, heat, water, terrain. */
import { C, P, TONES, atMost, clamp, facts, fmt, isNum, isObj, num, nums, of, opt, range, str, sure, tr } from './core.js';
import { contour } from './plane.js';

export const kinds = {};
const def = (names, draw) => { const all = names.split(' '); kinds[all[0]] = { names: all, draw }; };
const T = TONES, q = (t, w = 1.7) => ({ f: t.soft, s: t.line, w });
/** A named arrow: its text sits beside the middle on its own halo. */
const flow = (S, pts, text, t, { w = 2.2, side = 0, z = 13, d } = {}) => {
  S.line(pts, { s: t.line, w, e: 10, d });
  const i = Math.floor((pts.length - 1) / 2), [a, b] = [pts[i], pts[i + 1]], x = (a[0] + b[0]) / 2,
    y = (a[1] + b[1]) / 2;
  if (text)
    S.text(x + (side ? side * 10 : 0), y, text, {
      b: 700, z, f: t.text, a: side > 0 ? 'l' : side < 0 ? 'r' : 'm', h: 1
    });
};
const cloud = (S, x, y, k = 1, t = { f: C.sheet, s: C.ink2 }) => S.path(
  `M${P(x - 34 * k, y + 12 * k)}a${P(13 * k, 13 * k)} 0 0 1 ${P(2 * k, -26 * k)}a${P(20 * k, 20 * k)} 0 0 1 ${P(36 * k, -8 * k)}a${P(15 * k, 15 * k)} 0 0 1 ${P(26 * k, 12 * k)}a${P(11 * k, 11 * k)} 0 0 1 ${P(2 * k, 22 * k)}Z`,
  { ...t, w: 1.8 }, [x - 48 * k, y - 30 * k, x + 42 * k, y + 12 * k]
);
const sun = (S, x, y, r = 24) => {
  S.path(
    range(12, i => {
      const a = Math.PI * i / 6;
      return `M${P(x + Math.cos(a) * (r + 6), y + Math.sin(a) * (r + 6))}L${P(x + Math.cos(a) * (r + 13), y + Math.sin(a) * (r + 13))}`;
    }).join(''),
    { s: T.warn.line, w: 2.2 }, [x - r - 13, y - r - 13, x + r + 13, y + r + 13]
  );
  S.circle(x, y, r, q(T.warn, 2));
};
const tree = (S, x, y, k = 1) => {
  S.path(`M${P(x - 4 * k, y)}V${P(y - 26 * k)}H${P(x + 4 * k)}V${P(y)}Z`, q(T.warn, 1.4), [
    x - 4 * k, y - 26 * k, x + 4 * k, y
  ]);
  S.path(
    `M${P(x, y - 82 * k)}L${P(x + 26 * k, y - 46 * k)}H${P(x + 15 * k)}L${P(x + 33 * k, y - 20 * k)}H${P(x - 33 * k)}L${P(x - 15 * k, y - 46 * k)}H${P(x - 26 * k)}Z`,
    q(T.ok, 1.8), [x - 33 * k, y - 82 * k, x + 33 * k, y - 20 * k]
  );
};
const plate = (S, x, y, w, h, title, sub, t) => {
  S.rect(x, y, w, h, { ...q(t, 1.8), r: 10 });
  S.text(x + w / 2, y + (sub ? h / 2 - 9 : h / 2), title, { b: 700, z: 14, f: t.text });
  if (sub) S.text(x + w / 2, y + h / 2 + 10, sub, { z: 12, f: C.ink2 });
};

/* --------------------------------------------- photosynthesis, respiration */
def('photosynthesis chloroplast calvincycle 光合作用 光反应 暗反应 卡尔文循环 叶绿体', (d, o, S) => {
  // The chloroplast: membranes that catch light on the left, the space that builds sugar on the right.
  S.ellipse(230, 120, 230, 102, { ...q(T.ok, 2.4) });
  S.ellipse(230, 120, 219, 91, { s: T.ok.line, w: 1.3 });
  range(2, k => range(4, i => S.rect(62 + k * 62, 92 + i * 13, 52, 10, { f: T.ok.line, s: C.sheet, w: 0.8, r: 5 })));
  S.path('M114 97H124M114 123H124M176 110H190', { s: T.ok.line, w: 2.4 });
  S.text(119, 70, tr('光反应', 'Light reactions'), { b: 700, z: 15, f: T.ok.text, h: 1 });
  S.text(119, 160, tr('类囊体膜上', 'on the thylakoids'), { z: 12, f: C.ink2, h: 1 });
  const cx = 344, cy = 118, r = 40;
  S.path(
    `M${P(cx + r * Math.cos(-0.5), cy + r * Math.sin(-0.5))}A${r} ${r} 0 1 1 ${P(cx + r * Math.cos(-0.95), cy + r * Math.sin(-0.95))}`,
    { s: T.accent.line, w: 3 }, [cx - r, cy - r, cx + r, cy + r]
  );
  S.path(
    S.head(
      [cx + r * Math.cos(-1.25), cy + r * Math.sin(-1.25)], [cx + r * Math.cos(-0.72), cy + r * Math.sin(-0.72)], 11
    ),
    { f: T.accent.line }
  );
  S.text(cx, cy - 8, tr('暗反应', 'Calvin'), { b: 700, z: 15, f: T.accent.text });
  S.text(cx, cy + 10, tr('卡尔文循环', 'cycle'), { z: 12, f: C.ink2 });
  S.line([[200, 98], [296, 98]], { s: T.warn.line, w: 2.2, e: 9 });
  S.text(247, 86, 'ATP, NADPH', { b: 700, z: 12.5, f: T.warn.text, h: 1 });
  S.line([[296, 140], [200, 140]], { s: C.ink3, w: 1.7, e: 8, d: '5 4' });
  S.text(247, 153, 'ADP, NADP⁺', { z: 12, f: C.ink2, h: 1 });
  sun(S, 20, -26, 21);
  S.line([[44, -4], [92, 82]], { s: T.warn.line, w: 3, e: 11 });
  S.text(58, 16, tr('光', 'light'), { a: 'r', b: 700, f: T.warn.text, h: 1 });
  S.line([[150, 268], [150, 176]], { s: T.info.line, w: 2.6, e: 10 });
  S.text(150, 282, 'H₂O', { b: 700, z: 15, f: T.info.text });
  S.line([[150, 60], [150, -22]], { s: T.teal.line, w: 2.6, e: 10 });
  S.text(150, -36, 'O₂', { b: 700, z: 15, f: T.teal.text });
  S.line([[344, -22], [344, 70]], { s: C.ink2, w: 2.6, e: 10 });
  S.text(344, -36, 'CO₂', { b: 700, z: 15 });
  S.line([[344, 166], [344, 262]], { s: T.accent.line, w: 2.6, e: 10 });
  S.text(344, 278, tr('葡萄糖 C₆H₁₂O₆', 'glucose C₆H₁₂O₆'), { b: 700, z: 14, f: T.accent.text });
  facts(
    S,
    [
      [tr('总反应', 'Overall'), '6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂'],
      [tr('能量', 'Energy'), tr('光能 → 糖里的化学能', 'light → chemical energy in sugar')]
    ],
    { max: 440 }
  );
  return true;
});
def(
  'respiration cellularrespiration aerobicrespiration krebs krebscycle glycolysis 细胞呼吸 有氧呼吸 呼吸作用 三羧酸循环 糖酵解',
  (d, o, S) => {
    S.rect(0, 0, 500, 214, { f: C.paper, s: C.ink3, w: 1.5, r: 24 });
    S.text(16, 18, tr('细胞质', 'cytoplasm'), { a: 'l', z: 12, f: C.ink2 });
    S.ellipse(334, 112, 150, 88, q(T.accent, 2.4));
    S.path(
      'M196 112C196 62 240 40 268 42C272 70 282 70 286 40C318 34 346 34 372 40C376 72 388 72 392 45C440 54 470 82 470 112S440 170 392 179C388 152 376 152 372 184C346 190 318 190 286 184C282 154 272 154 268 182C240 184 196 162 196 112Z',
      { f: C.sheet, s: T.accent.line, w: 1.8 }, [196, 34, 470, 190]
    );
    S.text(334, 14, tr('线粒体', 'mitochondrion'), { z: 12, b: 600, f: T.accent.text });
    plate(S, 24, 84, 122, 56, tr('① 糖酵解', '① Glycolysis'), tr('葡萄糖 → 2 丙酮酸', 'glucose → 2 pyruvate'), T.info);
    S.circle(270, 112, 38, { f: C.sheet, s: T.teal.line, w: 3 });
    S.path(S.head([302, 84], [308, 112], 11), { f: T.teal.line });
    S.text(270, 104, tr('② 三羧酸', '② Krebs'), { b: 700, z: 13, f: T.teal.text });
    S.text(270, 121, tr('循环', 'cycle'), { b: 700, z: 13, f: T.teal.text });
    plate(S, 344, 84, 108, 56, tr('③ 电子传递', '③ Electron'), tr('内膜上', 'transport chain'), T.violet);
    S.line([[148, 112], [230, 112]], { s: C.ink2, w: 2.2, e: 9 });
    S.line([[310, 104], [342, 104]], { s: T.warn.line, w: 2.2, e: 8 });
    S.text(326, 88, 'NADH', { z: 11.5, b: 700, f: T.warn.text, h: 1 });
    S.line([[84, -40], [84, 82]], { s: T.info.line, w: 2.6, e: 10 });
    S.text(84, -53, tr('葡萄糖', 'glucose'), { b: 700, f: T.info.text });
    S.line([[420, -40], [420, 82]], { s: T.teal.line, w: 2.6, e: 10 });
    S.text(420, -53, 'O₂', { b: 700, z: 15, f: T.teal.text });
    S.line([[270, 72], [270, -40]], { s: C.ink2, w: 2.2, e: 9 });
    S.text(270, -53, 'CO₂', { b: 700, z: 15 });
    S.line([[472, 112], [522, 112]], { s: T.info.line, w: 2.2, e: 9 });
    S.text(530, 112, 'H₂O', { a: 'l', b: 700, z: 15, f: T.info.text });
    // How much ATP each stage hands over, drawn to scale.
    [[85, 2, '2'], [270, 2, '2'], [398, 28, '26–28']].forEach(([x, n, text]) => {
      S.line([[x, 142], [x, 232]], { s: T.warn.line, w: 1.4, d: '4 4', k: 0 });
      range(n, i => S.circle(
        x - (Math.min(n, 14) - 1) * 4.2 + (i % 14) * 8.4, 244 + Math.floor(i / 14) * 9, 3.4, { f: T.warn.line }
      ));
      S.text(x, n > 14 ? 270 : 262, `${text} ATP`, { b: 700, z: 14, f: T.warn.text });
    });
    facts(
      S,
      [[
        tr('总反应', 'Overall'),
        tr('C₆H₁₂O₆ + 6O₂ → 6CO₂ + 6H₂O + 约 30–32 ATP', 'C₆H₁₂O₆ + 6O₂ → 6CO₂ + 6H₂O + about 30–32 ATP')
      ]],
      { max: 480 }
    );
    return true;
  }
);

/* ------------------------------------------------------- the great cycles */
def('carboncycle 碳循环', (d, o, S) => {
  S.path('M0 236H330V300H0Z', { f: T.warn.soft, s: T.warn.line, w: 1.6 }, [0, 236, 330, 300]);
  S.path('M330 236C360 230 390 242 420 236S480 230 510 236V300H330Z', q(T.info, 1.8), [330, 230, 510, 300]);
  S.rect(150, -34, 210, 40, { ...q(T.muted, 1.4), r: 20 });
  S.text(255, -14, tr('大气中的 CO₂', 'CO₂ in the air'), { b: 700, z: 15 });
  tree(S, 62, 236, 1.15);
  tree(S, 118, 236, 0.8);
  // Factory on the right of the land.
  S.path('M236 236V186L258 200V186L280 200V186L302 200V236Z', q(T.muted, 1.6), [236, 186, 302, 236]);
  S.path('M242 188V156H252V194', { f: C.paper, s: C.ink2, w: 1.6 }, [242, 156, 252, 194]);
  S.icon('rabbit', 186, 217, 38);
  S.path('M20 270C60 262 110 280 160 270S250 262 316 272', { s: C.ink2, w: 7, o: 0.55 });
  S.text(166, 288, tr('化石燃料、土壤有机质', 'fossil fuels, soil carbon'), { z: 12, b: 600, h: 1 });
  S.text(424, 276, tr('海洋', 'ocean'), { b: 700, f: T.info.text });
  flow(S, [[170, 14], [84, 128]], tr('光合作用', 'photosynthesis'), T.ok, { side: -1 });
  flow(S, [[186, 194], [226, 14]], tr('呼吸', 'respiration'), T.accent, { side: 0 });
  flow(S, [[248, 150], [282, 14]], tr('燃烧', 'burning'), T.accent, { side: 1 });
  flow(S, [[340, 12], [398, 226]], tr('溶解', 'dissolving'), T.info, { side: -1 });
  flow(S, [[444, 226], [362, -2]], tr('释放', 'release'), T.teal, { side: 1 });
  flow(S, [[98, 240], [98, 266]], '', T.warn, { w: 2 });
  S.text(108, 251, tr('死亡、分解', 'death, decay'), { a: 'l', z: 12, b: 700, f: T.warn.text, h: 1 });
  facts(
    S,
    [[
      tr('平衡', 'Balance'),
      tr(
        '光合作用与溶解吸收 CO₂；呼吸、分解、燃烧放出 CO₂',
        'photosynthesis and dissolving take CO₂ in; respiration, decay and burning give it off'
      )
    ]],
    { max: 480 }
  );
  return true;
});
def('nitrogencycle 氮循环 固氮', (d, o, S) => {
  S.path('M0 190H500V318H0Z', { f: T.warn.soft, s: T.warn.line, w: 1.6 }, [0, 190, 500, 318]);
  S.rect(150, -52, 200, 40, { ...q(T.muted, 1.4), r: 20 });
  S.text(250, -32, tr('大气 N₂（占 78%）', 'N₂ in the air (78%)'), { b: 700, z: 15 });
  tree(S, 250, 190, 1.1);
  S.icon('rabbit', 362, 168, 42);
  S.path('M96 78L76 116H92L80 148L112 106H96L110 78Z', q(T.warn, 1.8), [76, 78, 112, 148]);
  const box = (x, y, text, sub, t) => {
    S.rect(x - 56, y - 21, 112, 42, { f: C.sheet, s: t.line, w: 1.8, r: 9 });
    S.text(x, y - 7, text, { b: 700, z: 14, f: t.text });
    S.text(x, y + 10, sub, { z: 11.5, f: C.ink2 });
  };
  box(94, 262, 'NH₄⁺', tr('铵', 'ammonium'), T.info);
  box(250, 262, 'NO₂⁻', tr('亚硝酸盐', 'nitrite'), T.teal);
  box(406, 262, 'NO₃⁻', tr('硝酸盐', 'nitrate'), T.accent);
  flow(S, [[172, -8], [94, 238]], '', T.info, { w: 2.6 });
  S.text(122, 60, tr('固氮：根瘤菌、闪电', 'fixation: bacteria, lightning'), { a: 'r', b: 700, z: 13, f: T.info.text, h: 1 });
  flow(S, [[152, 262], [190, 262]], '', T.teal);
  flow(S, [[308, 262], [346, 262]], '', T.accent);
  S.text(250, 304, tr('硝化作用（硝化细菌）', 'nitrification (bacteria)'), { b: 700, z: 13, f: T.teal.text });
  S.line([[400, 239], [388, 204], [262, 198]], { s: T.ok.line, w: 2.4, e: 10 });
  S.text(300, 203, tr('吸收', 'uptake'), { b: 700, z: 13, f: T.ok.text, h: 1 });
  flow(S, [[446, 238], [336, -14]], tr('反硝化', 'denitrification'), T.accent, { side: 1, w: 2.6 });
  S.line([[290, 160], [336, 166]], { s: C.ink2, w: 1.8, e: 9 });
  S.text(312, 148, tr('吃', 'eaten'), { b: 700, z: 13, h: 1 });
  S.line([[352, 194], [330, 214], [140, 240]], { s: T.warn.line, w: 2, e: 9, d: '6 4' });
  S.text(196, 219, tr('粪便、残体分解', 'waste, decay'), { b: 700, z: 12, f: T.warn.text, h: 1 });
  return true;
});
def('rockcycle rocks 岩石循环 三大类岩石 岩石圈物质循环', (d, o, S) => {
  const R = 30, at = { m: [240, 262], i: [70, 150], s: [240, 24], x: [410, 150] };
  const rock = ([x, y], t, paint, zh, en, exZh, exEn, side) => {
    S.path(
      `M${P(x - R - 8, y + 12)}L${P(x - R + 2, y - 15)}L${P(x - 5, y - R + 3)}L${P(x + R - 4, y - 18)}L${P(x + R + 9, y + 8)}L${P(x + R - 8, y + R - 8)}L${P(x - 14, y + R - 5)}Z`,
      q(t, 2.2), [x - R - 8, y - R, x + R + 9, y + R]
    );
    S.path(paint(x, y), { s: t.line, w: 1.6 });
    const a = side === 0 ? 'm' : side < 0 ? 'r' : 'l', dx = side * (R + 20);
    S.text(x + dx, y + (side ? -8 : -61), tr(zh, en), { a, b: 700, z: 15, f: t.text });
    S.text(x + dx, y + (side ? 11 : -43), tr(exZh, exEn), { a, z: 12, f: C.ink2 });
  };
  rock(
    at.i, T.accent,
    (x, y) => range(9, i =>
      `M${P(x - 22 + (i % 3) * 18 + (i > 5 ? 6 : 0), y - 10 + Math.floor(i / 3) * 11)}l5 3l-4 3Z`).join(''),
    '岩浆岩', 'Igneous', '花岗岩、玄武岩', 'granite, basalt', -1
  );
  rock(
    at.s, T.warn,
    (x, y) => `M${P(x - 27, y - 8)}H${P(x + 26)}M${P(x - 32, y + 2)}H${P(x + 34)}M${P(x - 27, y + 12)}H${P(x + 28)}`,
    '沉积岩', 'Sedimentary', '砂岩、石灰岩', 'sandstone, limestone', 0
  );
  rock(
    at.x, T.violet, (x, y) => range(3, i => `M${P(x - 29 + i * 2, y - 8 + i * 10)}q9 -8 18 0t18 0t16 0`).join(''),
    '变质岩', 'Metamorphic', '大理岩、板岩', 'marble, slate', 1
  );
  S.ellipse(at.m[0], at.m[1], 66, 24, { f: T.accent.line, s: T.accent.line, w: 2 });
  S.text(at.m[0], at.m[1], tr('岩浆', 'Magma'), { b: 700, z: 15, f: C.sheet });
  const go = (a, b, bend, text, t, side, dx = 0, dy = 0) => {
    const [p, r] = [at[a], at[b]], m = [(p[0] + r[0]) / 2 + bend[0], (p[1] + r[1]) / 2 + bend[1]],
      pull = (from, to, k) => {
        const n = Math.hypot(to[0] - from[0], to[1] - from[1]);
        return [from[0] + (to[0] - from[0]) * k / n, from[1] + (to[1] - from[1]) * k / n];
      },
      s = pull(p, m, a === 'm' ? 62 : 46), e = pull(r, m, b === 'm' ? 60 : 48);
    S.path(`M${P(...s)}Q${P(...m)} ${P(...e)}`, { s: t.line, w: 2.4 }, [
      Math.min(s[0], e[0]), Math.min(s[1], e[1]), Math.max(s[0], e[0]), Math.max(s[1], e[1])
    ]);
    S.path(S.head(m, pull(r, m, b === 'm' ? 54 : 41), 11), { f: t.line });
    const c = [(s[0] + 2 * m[0] + e[0]) / 4 + dx, (s[1] + 2 * m[1] + e[1]) / 4 + dy];
    S.text(...c, text, { b: 700, z: 13, f: t.text, a: side < 0 ? 'r' : side > 0 ? 'l' : 'm', h: 1 });
  };
  go('m', 'i', [-46, 30], tr('冷却凝固', 'cooling'), T.info, -1, -8, 6);
  go('i', 's', [-46, -30], tr('风化、搬运、压实', 'weathering, pressing'), T.warn, -1, -8, -6);
  go('s', 'x', [46, -30], tr('高温高压', 'heat and pressure'), T.violet, 1, 8, -6);
  go('x', 'm', [46, 30], tr('熔化', 'melting'), T.accent, 1, 8, 6);
  go('i', 'x', [0, 0], tr('高温高压', 'heat and pressure'), T.violet, 0, 0, -12);
  return true;
});

/* ------------------------------------------------------------ greenhouse */
def('greenhouse greenhouseeffect globalwarming 温室效应 全球变暖 大气保温作用 大气受热', (d, o, S) => {
  S.path('M0 250Q250 196 500 250V290H0Z', q(T.ok, 2), [0, 222, 500, 290]);
  S.text(250, 268, tr('地面', 'ground'), { b: 700, f: T.ok.text });
  S.path('M0 118Q250 64 500 118V88Q250 34 0 88Z', { f: T.info.line, o: 0.22 }, [0, 48, 500, 118]);
  range(11, i => S.circle(26 + i * 45, 101 - 27 * (1 - ((26 + i * 45 - 250) / 250) ** 2), 4, { f: T.info.line }));
  S.text(500, 38, tr('温室气体 CO₂、CH₄、水汽', 'greenhouse gases CO₂, CH₄, vapour'), {
    a: 'r', b: 700, z: 13, f: T.info.text
  });
  sun(S, 30, 0, 26);
  S.line([[62, 26], [170, 222]], { s: T.warn.line, w: 5, e: 15 });
  S.text(94, 150, tr('太阳短波辐射', 'sunlight in'), { a: 'r', b: 700, z: 13, f: T.warn.text, h: 1 });
  S.text(94, 167, tr('穿过大气', 'passes through'), { a: 'r', z: 12, f: C.ink2, h: 1 });
  S.line([[176, 222], [214, 10]], { s: T.warn.line, w: 1.8, e: 9, d: '6 4' });
  S.text(222, 20, tr('反射', 'reflected'), { a: 'l', z: 12.5, b: 600, f: T.warn.text, h: 1 });
  const wavy = (x1, y1, x2, y2, t, w) => {
    const len = Math.hypot(x2 - x1, y2 - y1), u = [(x2 - x1) / len, (y2 - y1) / len], n = Math.round((len - 12) / 3),
      pts = range(n + 1, i => {
        const s = i * 3, a = 5 * Math.sin(s / 5.2) * Math.min(1, (len - 12 - s) / 14);
        return [x1 + u[0] * s - u[1] * a, y1 + u[1] * s + u[0] * a];
      });
    S.path(`M${pts.map(p => P(...p)).join('L')}`, { s: t.line, w }, [
      Math.min(x1, x2), Math.min(y1, y2), Math.max(x1, x2), Math.max(y1, y2)
    ]);
    S.path(S.head([x1, y1], [x2, y2], 13), { f: t.line });
  };
  wavy(296, 220, 322, 78, T.accent, 3.4);
  S.text(296, 158, tr('地面长波辐射', 'heat from the ground'), { a: 'r', b: 700, z: 13, f: T.accent.text, h: 1 });
  wavy(352, 82, 400, 222, T.accent, 3.4);
  S.text(392, 150, tr('大气逆辐射', 'sent back down'), { a: 'l', b: 700, z: 13, f: T.accent.text, h: 1 });
  S.text(392, 167, tr('让地面变暖', 'warms the ground'), { a: 'l', z: 12, f: C.ink2, h: 1 });
  wavy(300, 58, 312, -22, T.accent, 1.8);
  S.text(322, -14, tr('少量逸出', 'a little escapes'), { a: 'l', z: 12.5, b: 600, f: T.accent.text, h: 1 });
  facts(
    S,
    [[
      tr('关键', 'Key'),
      tr('气体让阳光进来，却拦住地面放出的热；气体越多，拦得越多', 'the gases let sunlight in but catch heat going out: more gas, more heat kept')
    ]],
    { max: 480 }
  );
  return true;
});

/* --------------------------------------------------------------- osmosis */
def('osmosis tonicity diffusionmembrane 渗透 渗透作用 渗透压 质壁分离 细胞吸水 细胞失水', (d, o, S) => {
  const cell = [
    [
      T.info, tr('外面更淡', 'Outside weaker'), tr('低渗', 'hypotonic'), 1, tr('水进入，细胞胀大', 'water enters, the cell swells'),
      8, 24
    ],
    [T.ok, tr('里外一样', 'The same'), tr('等渗', 'isotonic'), 0, tr('进出相等，形状不变', 'as much in as out, no change'), 15, 15],
    [
      T.accent, tr('外面更浓', 'Outside stronger'), tr('高渗', 'hypertonic'), -1,
      tr('水离开，细胞皱缩', 'water leaves, the cell shrinks'), 26, 14
    ]
  ];
  cell.forEach(([t, title, word, go, say, out, inside], i) => {
    const x = i * 170, cx = x + 78, cy = 92, r = go > 0 ? 50 : go ? 33 : 42;
    S.rect(x, 18, 156, 148, { f: T.info.soft, s: T.info.line, w: 1.3, r: 10 });
    S.text(cx, 0, title, { b: 700, z: 14, f: t.text });
    const grid = [], at = (px, py) => grid.every(g => Math.hypot(g[0] - px, g[1] - py) > 13) && grid.push([px, py]);
    // A fixed scatter of dissolved particles: many where the solution is strong.
    let seed = 7 + i * 31;
    const next = () => (seed = (seed * 137 + 59) % 991) / 991;
    for (let n = 0; grid.length < out && n < 900; n++) {
      const px = x + 9 + next() * 138, py = 27 + next() * 130;
      if (Math.hypot(px - cx, py - cy) > r + 11) at(px, py);
    }
    const outer = grid.length;
    for (let n = 0; grid.length < outer + inside && n < 900; n++) {
      const px = cx + (next() * 2 - 1) * r, py = cy + (next() * 2 - 1) * r;
      if (Math.hypot(px - cx, py - cy) < r - 9) at(px, py);
    }
    if (go < 0) {
      const n = 9,
        ring = range(n * 2, k => {
          const a = Math.PI * k / n, m = r * (k % 2 ? 0.86 : 1.16);
          return [cx + m * Math.cos(a), cy + m * Math.sin(a)];
        });
      S.path(
        `M${P(...ring[0])}${ring.map((p, k) => { const e = ring[(k + 1) % ring.length]; return `Q${P(...p)} ${P((p[0] + e[0]) / 2, (p[1] + e[1]) / 2)}`; }).join('')}Z`,
        q(T.accent, 2.4), [cx - r, cy - r, cx + r, cy + r]
      );
    } else
      S.circle(cx, cy, r, q(T.accent, 2.4));
    S.path(
      grid.map(([px, py]) => `M${P(px - 2.6, py)}a2.6 2.6 0 1 0 5.2 0a2.6 2.6 0 1 0 -5.2 0`).join(''),
      { f: T.warn.line }
    );
    range(4, k => {
      const a = Math.PI / 4 + Math.PI * k / 2, u = [Math.cos(a), Math.sin(a)],
        far = [cx + u[0] * (r + 23), cy + u[1] * (r + 23)], near = [cx + u[0] * (r - 9), cy + u[1] * (r - 9)];
      const inward = go > 0 || (!go && k % 2);
      S.line(inward ? [far, near] : [near, far], { s: T.info.line, w: go ? 3.4 : 2, e: go ? 11 : 8, k: 0, l: 'top' });
    });
    S.text(cx, 184, word, { b: 700, f: t.text });
    S.para(cx, 206, say, 150, { z: 12.5, f: C.ink2 });
  });
  S.text(0, 236, '●', { a: 'l', z: 11, f: T.warn.line });
  S.text(14, 236, tr('溶质，过不去膜', 'solute, cannot cross'), { a: 'l', z: 12, f: C.ink2 });
  S.text(
    222, 236, tr('蓝箭头是水：总是流向溶质更浓的一边', 'blue arrows are water: always towards the stronger side'),
    { a: 'l', z: 12.5, b: 600, f: T.info.text }
  );
  return true;
});

/* --------------------------------------------------------------- terrain */
def('contourmap contourlines topography topographicmap 等高线 等高线地形图 地形图 等高线图', (d, o, S) => {
  const s = of(d, o), given = opt(s, 'peaks', 'tops', '山峰'), step = num(opt(s, 'step', 'interval', '等高距') ?? 100);
  if (!(step > 0) || (given !== undefined && !Array.isArray(given)) ||
      (given === undefined && !Array.isArray(d) && d !== true)) return false;
  const W = 420, H = 236,
    peaks = (Array.isArray(given) ? given : Array.isArray(d) ? d : [['A', 0.34, 0.44, 800], ['B', 0.7, 0.56, 600]]).map(
      (p, i) => (isObj(p) ? [str(p) || 'ABCD'[i], num(p.x), num(p.y), num(p.h ?? p.height)]
        : isNum(num(p[0])) && p.length === 3 ? ['ABCD'[i], ...nums(p)]
        : [str(p[0]), ...nums(p.slice(1))])
    )
      .filter(atMost(4))
      .filter(sure(p => p.slice(1).every(isNum) && p[3] > 0));
  if (!peaks.length || peaks.some(p => p[3] / step > 14 || p[1] < 0 || p[2] < 0 || p[1] > 100 || p[2] > 100)) return false;
  const big = Math.max(...peaks.flatMap(p => [p[1], p[2]])), k = big > 1.5 ? (big > 10 ? 100 : 10) : 1,
    at = peaks.map(([name, x, y, h]) => ({ name, x: x / k * W, y: y / k * H, h }));
  // Every hill is steeper on one side, so the spacing of the lines has something to say.
  const hill = (p, x, y) => {
      const dx = x - p.x, dy = y - p.y, w = dx < 0 ? 54 : 104, v = 58;
      return p.h * Math.exp(-((dx / w) ** 2 + (dy / v) ** 2) / 1.25);
    },
    known = new Map(),
    // Every level asks for the same grid of heights, so each is worked out once.
    height = (x, y) => {
      const key = x * 4096 + y;
      let h = known.get(key);
      if (h === undefined) {
        const all = at.map(p => hill(p, x, y));
        known.set(key, h = Math.max(...all) + (all.length > 1 ? 0.32 * Math.min(...all) : 0));
      }
      return h;
    },
    top = Math.max(...at.map(p => p.h));
  const fr = { xa: 0, xb: W, ya: 0, yb: H, w: W, h: H, X: x => x, Y: y => y },
    levels = range(Math.floor(top / step), i => (i + 1) * step).filter(h => h < top * 1.02);
  S.rect(0, 0, W, H, { f: T.ok.soft, s: C.ink3, w: 1.3 });
  levels.forEach((h, i) => {
    const lines = contour(fr, (x, y) => height(x, y) - h, 64);
    if (!lines.length) return;
    S.path(lines.map(l => `M${l.map(p => P(...p)).join('L')}`).join(''), {
      s: T.warn.line, w: (i + 1) % 5 ? 1.3 : 2.4
    });
    // The number stands on the gentle side, in a gap of its line.
    const down = p => p[0] * 0.5 + p[1] * 0.86,
      spot = lines[0].filter(p => p[0] < W - 8 && p[1] < H - 6).reduce(
        (p, r) => (down(r) > down(p) ? r : p), lines[0][0]
      );
    if (i % 2 === 0 || levels.length < 6)
      S.text(clamp(spot[0], 16, W - 16), clamp(spot[1], 10, H - 10), fmt(h), { z: 11, b: 650, f: T.warn.text, h: 1 });
  });
  const cut = at.reduce((p, r) => (r.h > p.h ? r : p)).y;
  S.line([[0, cut], [W, cut]], { s: T.accent.line, w: 1.6, d: '8 5', k: 0 });
  at.forEach(p => {
    S.path(`M${P(p.x - 6, p.y + 5)}h12l-6 -11Z`, { f: C.head }, [p.x - 6, p.y - 6, p.x + 6, p.y + 5]);
    S.text(p.x + 10, p.y - 11, `${p.name} ${fmt(p.h)}`, { a: 'l', z: 13, b: 700, h: 1 });
  });
  // The saddle is the lowest place on the way from one top to the next.
  at.slice(1).forEach((p, i) => {
    const r = at[i], way = range(41, k => [r.x + (p.x - r.x) * k / 40, r.y + (p.y - r.y) * k / 40]),
      low = way.reduce((u, w) => (height(...w) < height(...u) ? w : u));
    S.circle(low[0], low[1], 3.4, { f: T.accent.line });
    S.label(low[0], low[1], tr('鞍部', 'saddle'), { z: 12.5, b: 700, f: T.accent.text, p: 's' });
  });
  // The same hills from the side, under the map.
  const y0 = H + 128, K = 84 / top, side = range(106, i => [i * W / 105, y0 - height(i * W / 105, cut) * K]);
  range(levels.length, i => S.line([[0, y0 - levels[i] * K], [W, y0 - levels[i] * K]], {
    s: C.rule, w: 0.9, k: 0, l: 'back'
  }));
  S.path(`M0 ${y0}L${side.map(p => P(...p)).join('L')}L${W} ${y0}Z`, { f: T.ok.line, o: 0.3 }, [0, y0 - 84, W, y0]);
  S.line(side, { s: T.ok.line, w: 2.4 });
  S.line([[0, y0], [W, y0]], { s: C.ink3, w: 1.3, k: 0 });
  S.text(0, H + 18, tr('沿虚线切开看侧面', 'Cut along the dashed line, seen from the side'), {
    a: 'l', z: 12.5, b: 600, f: T.accent.text
  });
  at.forEach(p => {
    const v = height(p.x, cut) * K;
    S.line([[p.x, cut + 8], [p.x, y0 - v - 4]], { s: C.ink3, w: 1, d: '2 5', k: 0 });
  });
  const main = at.reduce((p, r) => (r.h > p.h ? r : p));
  S.text(clamp(main.x - 66, 40, W), y0 - 34, tr('陡：线密', 'steep: close lines'), {
    z: 12.5, b: 700, f: T.ok.text, h: 1, a: 'r'
  });
  const far = at.reduce((p, r) => (r.x > p.x ? r : p));
  S.text(Math.min(W - 4, far.x + 118), y0 - 34, tr('缓：线疏', 'gentle: wide apart'), {
    z: 12.5, b: 700, f: T.ok.text, h: 1, a: 'r'
  });
  facts(S, [
    [tr('等高距', 'Interval'), `${fmt(step)} m`], [tr('同一条线上', 'Along one line'), tr('海拔相同', 'the height is the same')]
  ]);

  return true;
});
