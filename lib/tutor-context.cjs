'use strict';
const crypto = require('node:crypto');
const { nextVisualHint } = require('./visual-protocol.cjs');
const { withoutReviewMarkers } = require('./review-markers.mjs');

const DESKTOP_DOCUMENT_BUDGET_CHARS = 120000;

const docFingerprint = d => crypto.createHash('sha256')
  .update(`${d.role || ''}\0${d.access || ''}\0${d.content || ''}`)
  .digest('hex');

function assessmentGuidance(documents, request) {
  if (!request || !documents.some(d => d?.role === 'submitted-answer')) return '';
  const { tutorPrompt } = require('./tutor-prompt.mjs');
  if (![tutorPrompt('assess'), tutorPrompt('assess', {}, 'en')].some(prompt => request.includes(prompt))) return '';
  return [
    '批改计算、表格或代码时，先用题面数据独立复算，分别核对方法、实际数值和推算的中间结果。对复制的公式逐行平移引用，检查区间起止两端是否包含，逐项核对命中行与数值。声称结果不符前，用具体范围和命中项验证；如数值碰巧正确，只指出有证据的方法问题。不得把推算当成观察到的操作。',
    'Only in the saved worksheet, after each visible assessment, put <!-- stg-review: N status --> on its own line. Use the actual question number and the current evidence: incorrect, partial, assisted (needed help), independent (passed unaided) or unverified. Never infer reliance from a hint request alone.',
  ].join('\n');
}

function buildDesktopContext(documents, sentMap, request, guidance = '') {
  const nextHashes = new Map();
  const hint = [guidance, assessmentGuidance(documents, request), nextVisualHint(request, sentMap, nextHashes)].filter(Boolean).join('\n');
  if (!documents.length) return { block: hint ? `<STG学习上下文>\n${hint}\n</STG学习上下文>` : '', nextHashes };
  const changedLines = [];
  const unchangedPaths = [];
  let budget = DESKTOP_DOCUMENT_BUDGET_CHARS;
  for (const d of documents) {
    if (!d || typeof d.path !== 'string' || typeof d.content !== 'string') continue;
    const hash = docFingerprint(d);
    if (sentMap?.get(d.path) === hash) {
      unchangedPaths.push(d.path);
      nextHashes.set(d.path, hash);
      continue;
    }
    if (budget <= 0) {
      changedLines.push(`\n文档：${d.path} (${d.role}, ${d.access}) [超出本轮字符预算，请按需读取本地文件]`);
      continue;
    }
    let content = d.role === 'submitted-answer' ? withoutReviewMarkers(d.content) : d.content;
    let truncated = false;
    if (content.length > budget) {
      content = `${content.slice(0, Math.max(0, budget))}\n…（内容过长已截断，需要完整内容请直接读取本地文件）`;
      truncated = true;
    }
    budget -= content.length;
    changedLines.push(`\n文档：${d.path} (${d.role}, ${d.access})\n${content}`);
    if (!truncated) nextHashes.set(d.path, hash);
  }
  const lines = ['<STG学习上下文>'];
  if (hint) lines.push(hint);
  if (!changedLines.length && unchangedPaths.length) {
    lines.push(`以下课程文档内容与本会话前文一致，未重复附带（需核对时直读本地文件）：${unchangedPaths.join('、')}`);
  } else {
    lines.push('以下为已保存、与当前课程相关的文档；学生作答仅使用已提交内容。');
    if (unchangedPaths.length) {
      lines.push(`其余未变更文档（内容与本会话前文一致，未重复附带）：${unchangedPaths.join('、')}`);
    }
    lines.push(...changedLines);
  }
  lines.push('</STG学习上下文>');
  return { block: lines.join('\n'), nextHashes };
}

module.exports = { buildDesktopContext, assessmentGuidance };
