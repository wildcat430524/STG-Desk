// Inline teaching diagrams share the same size and step limits as the model store.
import { parseStepRange } from './visual-runtime.js';

export const MAX_SVG_BYTES = 20_000;

const FORBIDDEN_TAG = /<\s*\/?\s*(?:script|style|image|foreignobject|a|iframe|object|embed|link|meta|handler|animate|set|animatetransform|animatemotion|discard)\b/i;
const EVENT_ATTR = /\bon[a-z]{2,}\s*=/i;
const DANGEROUS_PROTOCOL = /(?:javascript|vbscript|data)\s*:/i;
const EXTERNAL_HREF = /\b(?:xlink:)?href\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;
const URL_REF = /url\(\s*(['"]?)([^'")]+)\1\s*\)/gi;
const VIEWBOX_ATTR = /\bviewBox\s*=\s*(?:"([^"]*)"|'([^']*)')/i;
const DATA_STEP_ATTR = /\bdata-step\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;
const DATA_SAY_ATTR = /\bdata-say\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;

function utf8Bytes(str) {
  if (typeof globalThis.Buffer?.byteLength === 'function') return globalThis.Buffer.byteLength(str, 'utf8');
  if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(str).length;
  return str.length * 3;
}

/** Pure-JS safety & structural validation usable in Node and browser alike. */
export function validateSafeSvg(raw, { maxBytes = MAX_SVG_BYTES, maxSteps = null } = {}) {
  if (typeof raw !== 'string') return { ok: false, reason: 'SVG 必须是字符串' };
  const svg = raw.trim();
  if (!svg || utf8Bytes(svg) > maxBytes || svg.length > maxBytes) {
    return { ok: false, reason: 'SVG 为空或超过体积上限' };
  }
  if (!/^<svg[\s>]/i.test(svg) || !/<\/svg>\s*$/i.test(svg)) {
    return { ok: false, reason: 'SVG 必须以完整的 <svg>…</svg> 包裹' };
  }
  if (svg.includes('-->')) return { ok: false, reason: 'SVG 不允许包含注释结束符' };
  if (FORBIDDEN_TAG.test(svg)) return { ok: false, reason: 'SVG 包含被禁止的标签' };
  if (EVENT_ATTR.test(svg)) return { ok: false, reason: 'SVG 不允许事件属性' };
  if (DANGEROUS_PROTOCOL.test(svg)) return { ok: false, reason: 'SVG 不允许脚本或数据协议' };

  for (const match of svg.matchAll(EXTERNAL_HREF)) {
    const value = (match[1] ?? match[2] ?? '').trim();
    if (!value.startsWith('#')) return { ok: false, reason: 'SVG 引用仅允许图内 #id' };
  }
  for (const match of svg.matchAll(URL_REF)) {
    const value = (match[2] ?? '').trim();
    if (!value.startsWith('#')) return { ok: false, reason: 'SVG 样式 url() 仅允许图内 #id' };
  }

  const vbMatch = VIEWBOX_ATTR.exec(svg);
  if (!vbMatch) return { ok: false, reason: 'SVG 缺少 viewBox' };
  const nums = (vbMatch[1] ?? vbMatch[2] ?? '').trim().split(/[\s,]+/).map(Number);
  if (nums.length !== 4 || nums.some(n => !Number.isFinite(n)) || nums[2] <= 0 || nums[3] <= 0 || nums[2] > 2400 || nums[3] > 2400) {
    return { ok: false, reason: 'SVG viewBox 尺寸无效' };
  }

  const stepMarks = [];
  for (const match of svg.matchAll(DATA_STEP_ATTR)) {
    const rawMark = match[1] ?? match[2] ?? '';
    const parsed = parseStepRange(rawMark);
    if (!parsed) return { ok: false, reason: `无效的 data-step：${rawMark}` };
    if (maxSteps !== null && (parsed.start > maxSteps || (parsed.end !== null && parsed.end > maxSteps))) {
      return { ok: false, reason: `data-step 超出步骤总数：${rawMark}` };
    }
    stepMarks.push(parsed);
  }

  let hasSay = false;
  for (const match of svg.matchAll(DATA_SAY_ATTR)) {
    const rawSay = (match[1] ?? match[2] ?? '').trim();
    const num = Number(rawSay);
    if (!Number.isSafeInteger(num) || num < 1 || (maxSteps !== null && num > maxSteps)) {
      return { ok: false, reason: `无效的 data-say：${rawSay}` };
    }
    hasSay = true;
  }

  return { ok: true, svg, width: nums[2], height: nums[3], stepMarks, hasSay };
}
