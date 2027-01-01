import MarkdownIt from 'markdown-it';

export const reviewMarker = /^<!--\s*stg-review:\s*(\d+)\s+(independent|assisted|incorrect|partial|unverified)\s*-->$/;
let parser;

// Only hide standalone metadata. A lesson or submitted program can contain
// examples of the same syntax inside fenced code, quotes or inline text.
export function withoutReviewMarkers(text) {
  if (!text.includes('stg-review:')) return text;
  parser ??= new MarkdownIt({html:true});
  const lines = text.split('\n');
  for (const token of parser.parse(text,{})) {
    if (token.type !== 'html_block' || token.level !== 0 || !reviewMarker.test(token.content.trim())) continue;
    const [start,end] = token.map;
    lines.fill('',start,end);
  }
  return lines.join('\n');
}
