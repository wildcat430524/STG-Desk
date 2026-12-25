// Shared by the two workbenches. A shadow root keeps the host's editor, title
// bar and button rules out of the modal. Only static markup goes into HTML.
const template = `
<style>
:host{
  --paper:var(--stg-s1,var(--s1));--wash:var(--stg-s3,var(--s3));
  --head:var(--stg-ink-heading,var(--ink-heading));--body:var(--stg-ink,var(--ink));
  --quiet:var(--stg-ink-muted,var(--ink-muted));--line:var(--stg-hair,var(--hair));
  --fill:var(--stg-accent,var(--accent-bg));--on:var(--stg-accent-on,var(--accent-on));
  --draw:var(--stg-accent-draw,var(--accent-draw));--tint:var(--stg-accent-text,var(--accent-text));
  --soft:var(--stg-accent-soft,var(--accent-soft));--good:var(--stg-ok,var(--ok));
  --error:var(--stg-danger,var(--danger-text));--focus:var(--stg-focus,var(--ui-focus));
  flex:none;display:inline-flex;align-items:center;letter-spacing:normal;-webkit-app-region:no-drag
}
:host([data-desk]){margin-left:auto;margin-right:10px}
*{box-sizing:border-box}
[hidden]{display:none!important}
button,a{display:inline-flex;align-items:center;justify-content:center;gap:6px;flex:none;cursor:pointer;
  background:none;border:0;border-radius:9px;color:var(--quiet);padding:0;font:inherit;text-decoration:none}
button:hover:not(:disabled){background:var(--wash);color:var(--head)}
button:disabled{opacity:.65;cursor:default}
:focus-visible{outline:2px solid var(--focus);outline-offset:2px}
#trigger{min-width:30px;height:28px;padding:0 6px;font-weight:500;position:relative}
#trigger[data-update]{color:var(--tint);background:var(--soft)}
#trigger[data-update]::after{position:absolute;content:"";top:2px;right:1px;width:6px;height:6px;background:var(--draw);border-radius:50%}
#trigger[data-busy]{color:var(--tint)}
#trigger span{font-size:12px;font-weight:550;font-variant-numeric:tabular-nums;white-space:nowrap}
#trigger span:empty{display:none}
#ring circle:last-child{stroke-dasharray:100;stroke-dashoffset:var(--rest);transform-origin:center;transform:rotate(-90deg)}
@media(prefers-reduced-motion:no-preference){
  #ring[data-spin]{animation:spin 1.1s linear infinite}
  dialog[open]{animation:unfold .17s cubic-bezier(.2,.8,.2,1)}
  button{transition:background-color .14s,color .14s}
}
@keyframes spin{to{transform:rotate(360deg)}}
@keyframes unfold{from{opacity:0;transform:translateY(5px) scale(.99)}}
dialog{margin:auto;padding:0;position:fixed;inset:0;width:min(466px,calc(100vw - 28px));max-width:none;
  max-height:calc(100dvh - 32px);overflow:auto;background:var(--paper);color:var(--body);text-align:left;
  border:1px solid var(--line);border-radius:20px;box-shadow:0 20px 76px #12101830,0 3px 14px #1210180b;
  font:400 14px/1.65 var(--stg-font-ui,var(--ui-font,system-ui));letter-spacing:normal;user-select:text;
  -webkit-app-region:no-drag;overscroll-behavior:contain;scrollbar-width:thin}
dialog::backdrop{background:rgba(19,20,22,.32);backdrop-filter:blur(3px)}
#wrap{padding:21px 26px 23px}
header,footer,.versions,.row,#readMore{display:flex;align-items:center}
header{gap:8px;color:var(--quiet);font-size:13px;font-weight:550}
#close{margin:-5px -8px -5px auto;width:30px;height:30px}
#hero{position:relative;display:flex;align-items:center;gap:7px;justify-content:space-between;margin:13px 0 18px;min-height:94px}
#books{width:124px;height:98px;flex:none;margin-right:1px;color:var(--draw)}
h2{font-size:24px;font-weight:650;line-height:1.33;letter-spacing:-.035em;color:var(--head);margin:0 0 8px}
.versions{gap:10px;color:var(--quiet);font-size:14px;font-variant-numeric:tabular-nums;flex-wrap:wrap;line-height:1.35}
#latest{color:var(--tint);font-weight:620}
#changes{border-top:1px solid var(--line);padding-top:16px}
.row{gap:10px;justify-content:space-between}
#changes strong{font-weight:600;color:var(--head)}
#date,#size,#progressText,#lastCheck{font-variant-numeric:tabular-nums;font-size:12px;color:var(--quiet)}
ul{line-height:1.7;list-style:none;margin:10px 0 0;max-height:min(193px,31dvh);overflow:auto;scrollbar-width:thin;overscroll-behavior:contain;padding:0 5px 0 0}
li{padding-left:17px;position:relative;overflow-wrap:anywhere}
li+li{margin-top:8px}
li::before{content:"";height:5px;width:5px;background:var(--draw);border-radius:100%;position:absolute;left:1px;top:.66em}
#detail,#error{margin:0;color:var(--quiet);overflow-wrap:anywhere;line-height:1.7}
#error{color:var(--error);margin-top:10px}
#progress{margin:18px 0 0}
#progress strong{font-variant-numeric:tabular-nums;color:var(--tint);font-size:14px}
progress{display:block;width:100%;height:6px;margin-top:8px;appearance:none}
progress::-webkit-progress-bar{background:var(--wash);border-radius:6px}
progress::-webkit-progress-value{background:var(--draw);border-radius:6px}
#readMore{margin-top:16px;gap:6px;justify-content:space-between;flex-wrap:wrap}
a{font-size:12.5px;color:var(--quiet);gap:4px;min-height:24px}
a:hover{color:var(--tint);text-decoration:underline;text-underline-offset:3px}
footer{border-top:1px solid var(--line);margin-top:17px;padding-top:18px;gap:9px;justify-content:flex-end;flex-wrap:wrap}
footer button{min-height:36px;padding:7px 15px;font-size:13.5px;line-height:1.45;font-weight:550}
#later{margin-right:auto;padding-left:10px}
#go{color:var(--on);background:var(--fill)}
#go:hover:not(:disabled){color:var(--on);background:var(--stg-accent-hover,var(--accent-hover))}
#stop{color:var(--error)}
@media(max-width:430px){
  #wrap{padding:18px 19px}#books{width:88px;height:78px}#hero{min-height:76px}h2{font-size:21px}
  .versions{gap:6px;font-size:13px}footer button{font-size:13px;padding-inline:10px}
}
@media(max-height:475px){#books{display:none}#hero{min-height:0}ul{max-height:26dvh}}
</style>
<button id="trigger" type="button" aria-haspopup="dialog" aria-expanded="false">
  <svg id="arrow" aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <path d="M12 15V3m-5 7 5 5 5-5M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>
  </svg>
  <svg id="ring" aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5" fill="none" hidden>
    <circle cx="12" cy="12" r="9" opacity=".2"/><circle cx="12" cy="12" r="9" stroke-linecap="round" pathLength="100"/>
  </svg><span></span>
</button>
<dialog aria-labelledby="title" aria-describedby="detail">
  <div id="wrap">
    <header><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M3 20h6v-6h5V9h7M14 3h7v7"/></svg><span id="product"></span>
      <button id="close" type="button"><svg viewBox="0 0 24 24" width="17" height="17" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="m6 6 12 12M6 18 18 6"/></svg></button>
    </header>
    <div id="hero">
      <div aria-live="polite"><h2 id="title"></h2>
        <div class="versions"><span id="current"></span>
          <svg id="transition" width="20" height="12" viewBox="0 0 20 12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M2 6h16m-5-5 5 5-5 5"/></svg>
          <span id="latest"></span>
        </div>
      </div>
      <svg id="books" aria-hidden="true" viewBox="0 0 144 112" fill="none" stroke-linejoin="round" stroke-linecap="round">
        <ellipse cx="74" cy="97" rx="61" ry="8" fill="var(--head)" opacity=".07"/>
        <g transform="rotate(-5 70 80)" stroke="var(--head)" stroke-width="1.65">
          <path d="M25 74h92v21H25c-12 0-12-21 0-21Z" fill="var(--head)"/>
          <path d="M30 77h85q-4 7 0 15H30c-9 0-9-15 0-15Z" fill="var(--paper)"/>
          <path d="M64 81h48M44 87h68" stroke-width="1" opacity=".3"/>
          <path d="M47 78v20l5-4 5 4V78" fill="currentColor" stroke="currentColor"/>
        </g>
        <g transform="rotate(4 78 60)" stroke="var(--head)" stroke-width="1.6">
          <path d="M37 54h83c12 0 12 17 0 17H37Z" fill="var(--paper)"/>
          <path d="M42 56h71c7 0 7 13 0 13H42q3-7 0-13Z" fill="var(--paper)"/>
          <path d="M44 60h44m-44 5h71" opacity=".3" stroke-width="1"/>
          <path d="M107 54v17m5-17v17" opacity=".65"/>
        </g>
        <g transform="rotate(-7 62 47)" stroke="currentColor" stroke-width="1.8">
          <path d="M17 37h84v18H17C5 55 5 37 17 37Z" fill="currentColor"/>
          <path d="M24 39h75q-4 7 0 14H24c-8 0-8-14 0-14Z" fill="var(--paper)"/>
          <path d="M31 44h47m-31 5h49" opacity=".5" stroke-width="1"/>
        </g>
        <g stroke="currentColor" stroke-width="2.5">
          <path d="M55 27h13v-9h12v-8h14m-5-5 5 5-5 5"/>
          <path d="M119 20v11m-5.5-5.5h11M32 23v7m-3.5-3.5h7" stroke-width="1.6"/>
        </g>
      </svg>
    </div>
    <section id="changes"><div class="row"><strong></strong><span id="date"></span></div><ul></ul></section>
    <p id="detail"></p><p id="error" role="alert" hidden></p>
    <div id="progress" hidden><div class="row"><span id="progressText"></span><strong></strong></div><progress max="100"></progress></div>
    <div id="readMore"><a target="_blank" rel="noopener noreferrer"><span></span><svg aria-hidden="true" width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="m3 13 10-10M4 3h9v9"/></svg></a><span id="size"></span><span id="lastCheck"></span></div>
    <footer><button id="later" type="button"></button><button id="stop" type="button"></button><button id="go" type="button"></button></footer>
  </div>
</dialog>`;

function highlights(body, english) {
  const lines = (body || '').split(/\r?\n/);
  const bullets = lines.filter(line => /^\s*[-*+] +/.test(line));
  const source = bullets.length ? bullets : lines.filter(line => line.trim() && !/^#|^!\[|^\s*---/.test(line));
  const localized = source.filter(line => /[\u3400-\u9fff]/.test(line) !== english);
  return (localized.length ? localized : source).slice(0, 5).map(line => {
    const value = line.replace(/^\s*[-*+]\s+/, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/\*\*|__|\x60/g, '').trim();
    return value.length > 175 ? value.slice(0, 174) + '…' : value;
  }).filter(Boolean);
}
const busy = new Set(['checking', 'downloading', 'verifying', 'installing']);
const mb = bytes => (bytes / 1048576).toFixed(1) + ' MB';

function message(code, t) {
  switch (code) {
    case 'integrity': return t('文件大小或 SHA-256 不符，已阻止安装。请重新下载。','Size or SHA-256 mismatch. Installation blocked. Download the update again.');
    case 'release': return t('暂时没有可验证的正式安装包。请稍后重试，或查看发布页。','A verified release package is unavailable. Try later or check the release page.');
    case 'storage': return t('无法写入更新文件。请检查剩余空间和文件夹权限。','Couldn’t write the update. Check disk space and folder permissions.');
    case 'limit': return t('GitHub 暂时限制了请求次数。','GitHub has temporarily limited requests.');
    case 'network': return t('连接 GitHub 失败。请检查网络或代理后重试。','Couldn’t reach GitHub. Check your connection or proxy and try again.');
    case 'dirty': return t('还有内容没保存。请先保存，再回来安装。','Save your edits before installing the update.');
    case 'documents': return t('请先保存并关闭独立文档窗口。','Save and close detached document windows first.');
    case 'busy': return t('请等当前操作或导师回复结束后再安装。','Wait for the current task or tutor reply to finish.');
    case 'draft': return t('草稿还没存好。请先保存，再重试。','Your draft couldn’t be saved. Save your edits and try again.');
    case 'incompatible': return t('此版本与当前 DSH 不兼容。请先更新 DSH。','This release needs a different DSH version. Update DSH first.');
    case 'changed': return t('插件版本已经变动。请重启 DSH 后再检查。','The installed version changed. Restart DSH and check again.');
    case 'manager': return t('当前 DSH 不支持直接安装。请从发布页下载 .tgz，在「插件」里从本地文件安装。','Direct installation is unavailable. Get the .tgz from the release page and install the local file under Plugins.');
    case 'restart': return t('上次重启更新未完成。可重试，或从发布页手动更新。','The last restart did not complete the update. Retry or update from the release page.');
    case 'install': return t('安装未完成。请重试，或从发布页手动更新。','Installation didn’t finish. Try again or update from the release page.');
    default: return t('暂时无法连接更新服务，请重试。','Couldn’t reach the update service. Try again.');
  }
}

export function mountUpdatePanel(host, { plugin = false, run, english, subscribe, openExternal, blocked }) {
  const root = host.shadowRoot || host.attachShadow({ mode: 'open' });
  root.innerHTML = template;
  const $ = selector => root.querySelector(selector);
  const trigger = $('#trigger'), dialog = $('dialog'), go = $('#go');
  const product = plugin ? 'dsh-stg' : 'STG Desk';
  const repo = plugin ? product : 'STG-Desk';
  const t = (zh, en) => english() ? en : zh;
  const time = value => new Date(value).toLocaleTimeString(english() ? 'en-US' : 'zh-CN', {hour:'2-digit',minute:'2-digit'});
  let state = { phase:'idle' }, localError, timer, pending = false, disposed = false, notesKey;
  const setText = (selector, value) => { const el = $(selector); if (el.textContent !== value) el.textContent = value; };

  function render() {
    const { phase, current, latest, total, received, mode } = state;
    const downloading = phase === 'downloading', ready = phase === 'ready';
    const hasUpdate = !!total && phase !== 'installed';
    const progress = downloading && total ? Math.min(100, Math.floor(100 * received / total)) : 0;
    const waiting = state.retryAt > Date.now();
    const error = localError || state.error;
    const titles = {
      checking:t('正在检查更新','Checking for updates'), current:t('已是最新版本','You’re up to date'),
      available:t('发现新版本','An update is available'), downloading:t('正在下载更新','Downloading update'),
      verifying:t('正在校验文件','Verifying download'), ready:t('更新已就绪','Ready to install'),
      installing:t('正在安装更新','Installing update'), installed:t('插件已安装','Plugin installed'),
      failed:t('检查更新失败','Couldn’t check for updates'), idle:t('检查更新','Check for updates'),
    };
    const title = titles[phase] || titles.idle;
    const label = product + ' · ' + (hasUpdate ? title + ' v' + latest : phase === 'installed' ? title : titles.idle);
    trigger.title = label;
    trigger.setAttribute('aria-label', label);
    trigger.toggleAttribute('data-update', hasUpdate && !busy.has(phase));
    trigger.toggleAttribute('data-busy', busy.has(phase));
    $('#arrow').toggleAttribute('hidden', busy.has(phase));
    $('#ring').toggleAttribute('hidden', !busy.has(phase));
    $('#ring').toggleAttribute('data-spin', !downloading);
    $('#ring').style.setProperty('--rest', downloading ? 100 - progress : 67);
    setText('#trigger span', plugin ? '' : downloading ? progress+'%' : hasUpdate && !busy.has(phase) ? t('更新','Update') : '');
    if (!dialog.open) return;
    dialog.lang = english() ? 'en' : 'zh-CN';
    setText('#product', product + t(plugin ? ' 插件更新' : ' 软件更新', plugin ? ' plugin update' : ' update'));
    $('#close').setAttribute('aria-label', t('关闭','Close'));
    setText('#title', title);
    setText('#current', current ? 'v'+current : '');
    $('#transition').toggleAttribute('hidden', !total);
    setText('#latest', total ? 'v'+latest : '');
    const showChanges = phase === 'available' || downloading;
    $('#changes').hidden = !showChanges;
    if (showChanges && notesKey !== english() + latest) {
      notesKey = english() + latest;
      const items = highlights(state.notes, english());
      $('ul').replaceChildren(...items.map(value => {
        const li = document.createElement('li');
        li.textContent = value;
        return li;
      }));
      setText('#changes strong', t('更新内容','What’s new'));
      setText('#date', state.published ? new Date(state.published).toLocaleDateString(english()?'en-US':'zh-CN',{year:'numeric',month:'short',day:'numeric'}) : '');
    }
    $('#changes').hidden = !showChanges || !$('li');
    let detail = '';
    if (phase === 'current') detail = t('有新版本时，顶部的下载按钮会提醒你。','The download button will let you know when a new version is available.');
    if (showChanges && !$('li')) detail = t('完整更新说明见 GitHub 发布页。','See the GitHub release for details.');
    if (phase === 'verifying') detail = t('正在核对安装包的 SHA-256。','Checking the package’s SHA-256 digest.');
    if (phase === 'installing') detail = plugin ? t('DSH 正在安装插件，请保持窗口打开。','Keep DSH open while it installs the plugin.') : t('正在准备重启，完成后会重新打开工作台。','The workbench will reopen after the update.');
    if (ready) {
      if (plugin) detail = t('安装包已通过校验。请先保存作答，再由 DSH 安装插件。如需重启，你可以稍后手动重启 DSH。','Package verified. Save your work before DSH installs the plugin. You can restart DSH later if needed.');
      else if (mode === 'manual') detail = t('安装包已通过校验。请打开文件夹，手动运行新版 Windows 便携程序。','Package verified. Open the folder and run the new Windows portable app manually.');
      else detail = mode === 'unpacked'
        ? t('安装包已通过校验。保存后重启会将当前入口换成新版便携程序，并保留旧程序备份。','Package verified. Save your work first. Restarting replaces this launcher with the portable app and keeps a backup.')
        : t('安装包已通过校验。请先保存作答。工作台将关闭并重新打开，课程和设置会保留。','Package verified. Save your work first. The app will restart and keep your lessons and settings.');
    }
    if (phase === 'installed') detail = state.restart ? t('请在方便时重启 DSH，新版本将在重启后生效。','Restart DSH when convenient to activate the new version.') : t('DSH 已应用更新。','DSH has applied the update.');
    setText('#detail', detail);
    $('#detail').hidden = !detail;
    setText('#error', error ? message(error,t) + (waiting ? t(' 可在 ',' Retry after ') + time(state.retryAt) + t(' 后重试。','.') : '') : '');
    $('#error').hidden = !error;
    $('#progress').hidden = !downloading;
    if (downloading) {
      setText('#progressText', mb(received)+' / '+mb(total));
      setText('#progress strong', progress+'%');
      $('progress').value = progress;
      $('progress').setAttribute('aria-label', title);
    }
    $('a').href = 'https://github.com/wildcat430524/' + repo + '/releases/' + (total ? 'tag/v'+latest : 'latest');
    setText('a span', t('GitHub 发布页','GitHub release'));
    setText('#size', total && !downloading ? mb(total) : '');
    $('#size').hidden = !total || downloading;
    setText('#lastCheck', phase === 'current' ? t('上次检查 ','Last checked ') + time(state.checked) : '');
    $('#lastCheck').hidden = phase !== 'current';
    setText('#later', downloading ? t('后台下载','Run in background') : ready ? t('稍后安装','Install later') : phase === 'available' ? t('稍后再说','Later') : t('关闭','Close'));
    $('#stop').hidden = !downloading;
    setText('#stop',t('取消下载','Cancel download'));
    go.hidden = downloading || phase === 'installed';
    go.disabled = busy.has(phase) || waiting;
    go.dataset.action = ready ? 'install' : phase === 'available' ? 'download' : 'check';
    setText('#go', ready ? plugin ? t('安装插件','Install plugin') : mode === 'manual' ? t('打开文件夹','Show in folder') : t('安装并重启','Install and restart')
      : phase === 'available' ? error ? t('重新下载','Retry download') : t('下载更新','Download update')
      : phase === 'failed' ? t('重试','Try again') : phase === 'current' ? t('再次检查','Check again') : title);
  }

  async function send(action) {
    if (disposed || pending) return;
    if (action === 'install' && blocked?.()) {
      localError = 'dirty';
      render();
      return;
    }
    pending = true;
    clearTimeout(timer);
    if (action !== 'status' && action !== 'auto') localError = null;
    try {
      const next = await run({action, version:state.latest});
      if (disposed) return;
      if (!next?.phase) throw Error('Missing update status');
      state = next;
    } catch {
      state = { current:state.current, phase:'failed', error:'connection' };
    } finally { pending = false; }
    if (disposed) return;
    render();
    if (state.mode === 'preview') return;
    const active = busy.has(state.phase);
    const delay = active ? (dialog.open ? 280 : 950) : 60000;
    timer = setTimeout(() => {
      if (active) void send('status');
      else if (!document.hidden) void send('auto');
    }, delay);
  }

  const resume = () => { if (!document.hidden) void send('auto'); };
  const escape = event => {
    if (dialog.open && event.key === 'Escape' && !event.isComposing) {
      event.stopImmediatePropagation();
      event.preventDefault();
      dialog.close();
    }
  };
  trigger.onclick = () => {
    dialog.showModal();
    trigger.setAttribute('aria-expanded', 'true');
    render();
    void send(state.phase === 'idle' ? 'check' : 'status');
  };
  dialog.onclose = () => {
    localError = null;
    trigger.setAttribute('aria-expanded','false');
    trigger.focus({ preventScroll:true });
  };
  dialog.onclick = event => { if (event.target === dialog) dialog.close(); };
  $('#close').onclick = $('#later').onclick = () => dialog.close();
  $('#stop').onclick = () => void send('cancel');
  go.onclick = () => void send(go.dataset.action);
  $('a').onclick = event => {
    event.stopPropagation();
    if (openExternal) { event.preventDefault(); void openExternal($('a').href); }
  };
  const unsubscribe = subscribe(render);
  document.addEventListener('visibilitychange', resume);
  window.addEventListener('focus', resume);
  window.addEventListener('keydown', escape, true);
  render();
  resume();
  return () => {
    disposed = true;
    clearTimeout(timer);
    unsubscribe();
    document.removeEventListener('visibilitychange', resume);
    window.removeEventListener('focus', resume);
    window.removeEventListener('keydown', escape, true);
    if (dialog.open) dialog.close();
    root.replaceChildren();
  };
}
