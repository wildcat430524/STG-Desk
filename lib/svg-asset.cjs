'use strict';
const fs=require('node:fs/promises');
const MAX_BYTES=2*1024*1024;

// Standalone, non-interactive course images follow dsh-stg's SVG asset policy.
// Preserve author styles and local markers. Never inject the file into the DOM.
function validImage(raw){
  if(/<!(?:doctype|entity|\[cdata\[)|<\?xml-stylesheet\b|\0/i.test(raw))return false;
  const body=raw.replace(/<!--[\s\S]*?-->/g,'').trim().replace(/^<\?xml\s+[^?]*\?>\s*/i,'');
  if(!/^<svg[\s>]/i.test(body)||!/<\/svg>$/i.test(body)||/<!--|-->|<\?|<\/svg>[\s\S]+<\/svg>/i.test(body))return false;
  if(/<\s*\/?\s*(?:[\w.-]+:)?(?:script|image|foreignobject|a|iframe|object|embed|link|meta|base|form|input|handler|animate\w*|set|discard)\b/i.test(body))return false;
  if(/\bon[a-z]{2,}\s*=|(?:javascript|vbscript|data)\s*:|@import\b|expression\s*\(|behavior\s*:|xml:base\s*=/i.test(body))return false;
  if(/\bhref\s*=\s*(?!\s*["']\s*#)/i.test(body))return false;
  return !/url\s*\((?!\s*["']?#)/i.test(body);
}

async function svgResponse(file){
  const handle=await fs.open(file,'r');
  try{
    const stat=await handle.stat();
    if(!stat.isFile()||stat.size>MAX_BYTES)return new Response('Unsupported',{status:413});
    const bytes=await handle.readFile();
    if(bytes.length>MAX_BYTES||!validImage(bytes.toString('utf8')))return new Response('Unsupported',{status:403});
    return new Response(bytes,{headers:{
      'Content-Type':'image/svg+xml; charset=utf-8',
      'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; sandbox",
      'X-Content-Type-Options':'nosniff',
    }});
  }finally{await handle.close();}
}
module.exports={svgResponse,validImage};
