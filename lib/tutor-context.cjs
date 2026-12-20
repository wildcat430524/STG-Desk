'use strict';
const crypto = require('node:crypto');

const DESKTOP_DOCUMENT_BUDGET_CHARS = 120000;

const docFingerprint = d => crypto.createHash('sha256')
  .update(`${d.role || ''}\0${d.access || ''}\0${d.content || ''}`)
  .digest('hex');

function buildDesktopContext(documents, sentMap) {
  const nextHashes = new Map();
  if (!documents.length) return { block: '', nextHashes };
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
    let content = d.content;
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

module.exports = { buildDesktopContext };
