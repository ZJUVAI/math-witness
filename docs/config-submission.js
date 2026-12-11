/* Per-configuration submission handoff. Files remain local to the browser. */
const configSubmission = (() => {
  let active = null;
  const limit = 1048576;

  function inspect(text, n, family='PK06') {
    // First validate the original JSON syntax. Parse a second copy with integer
    // tokens quoted so the preview retains their exact digits on older browsers.
    try { JSON.parse(text); }
    catch { throw new Error('文件不是有效的 JSON，请检查括号、引号和逗号。'); }
    const keyStack = [];
    const exact = text.replace(/[{}]|"(?:[^"\\]|\\.)*"|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[Ee][+-]?\d+)?/g,
      (token, offset) => {
        if (token==='{') {keyStack.push(new Set()); return token;}
        if (token==='}') {keyStack.pop(); return token;}
        if (token.startsWith('"')) {
          let pos = offset + token.length;
          while (/\s/.test(text.charAt(pos)) && pos < text.length) pos++;
          if (text[pos] === ':') {
            const keys = keyStack.at(-1);
            const key = JSON.parse(token);
            if (keys.has(key)) throw new Error('构造中有重复的 JSON 字段。');
            keys.add(key);
          }
          return token;
        }
        if (!/^-?\d{1,64}$/.test(token)) throw new Error('数值须为整数或精确分数字符串，每部分最多 64 位。');
        return '"' + token + '"';
      });
    const data = JSON.parse(exact);
    const scalar = value => typeof value === 'string' && /^-?\d{1,64}(?:\/\d{1,64})?$/.test(value) &&
      !/\/0+$/.test(value);
    const keys = new Set(Object.keys(data || {}));
    if (family==='R52') {
      if (keys.size!==1 || !Array.isArray(data.signs) || data.signs.length!==n ||
          !JSON.parse(text).signs.every(v=>v===1 || v===-1)) throw Error('signs 需要 n 个 ±1 整数。');
      return n+' 个符号';
    }
    if (family==='DG07') {
      if ([...keys].some(k=>!['points','minimal_polynomial','isolating_interval'].includes(k)) ||
          keys.has('minimal_polynomial')!==keys.has('isolating_interval') ||
          !Array.isArray(data.points) || data.points.length!==n) throw Error('points 需要恰好 n 个平面点；两个数域字段必须同时给出。');
      if (!data.points.every(p=>{
        const pair=Array.isArray(p) ? p : p && Object.keys(p).length===2 ? [p.x,p.y] : [];
        return pair.length===2 && pair.every(v=>Array.isArray(v) ? v.length && v.every(scalar) : scalar(v));
      })) throw Error('点坐标须为精确标量或有理系数数组。');
      return n+' 个平面点';
    }
    if (!data || keys.size !== 2 || !keys.has('R') || !keys.has('centers') ||
        !scalar(data.R) || !Array.isArray(data.centers))
      throw new Error('构造须包含外接圆半径 R 和圆心数组 centers。');
    if (data.centers.length !== n)
      throw new Error('当前档需要 ' + n + ' 个圆心，文件中有 ' + data.centers.length + ' 个。');
    if (!data.centers.every(pair => Array.isArray(pair) && pair.length === 2 && pair.every(scalar)))
      throw new Error('每个圆心须为 [x,y]，坐标使用整数或精确分数字符串。');
    return data.R;
  }

  function publicSource(value) {
    if (!value) return '';
    try {
      const url = new URL(value);
      if (/^https?:\/\//i.test(value) && !/[\s\x00-\x1f\x7f]/.test(value) && value.length <= 2000 &&
          !url.username && !url.password && url.hostname) return value;
    } catch { /* Show the same inline validation for all invalid URLs. */ }
    throw new Error('请填写完整的公开来源网址（http 或 https）。');
  }

  function shellArg(value) {
    return /^[\w./:-]+$/.test(value) ? value : "'" + value.replace(/'/g, "'\\''") + "'";
  }

  function localProtocol(feed) {
    return ['dg07-json-v1-local','pk06-json-v1','r52-json-v1','r52-json-v5'].includes(feed.protocol_version);
  }

  function instruction(feed, cfg, draft, local) {
    const helperArgs = ['python3', 'tools/submit_config.py', feed.family_id, cfg.id, 'construction.json',
      '--version', feed.protocol_version];
    const source = publicSource(draft.source.trim());
    if (source) helperArgs.push('--source', source);
    if (draft.reproduction) helperArgs.push('--reproduction');
    const checkout = local ? '当前工作区的 math-witness-json-pilot/math-witness-public（或本地的 math-witness-public 工作副本）'
                           : 'ZJUVAI/math-witness 的本地工作副本';
    const guide = local ? '本地试点分支根目录的 join.txt'
      : 'https://raw.githubusercontent.com/ZJUVAI/math-witness/refs/heads/feature/per-config-json/join.txt';
    const lines = ['请先读取 ' + guide + '，按其中的 Math Witness 参与说明操作。',
      '本次只处理 ' + feed.family_id + ' 的 n = ' + cfg.n + ' 档（' + cfg.id + '），协议 ' + feed.protocol_version + '。',
      '在' + checkout + '的 feature/per-config-json 分支根目录进行本地复验。已有构造时，保留原始 JSON 字节并用实际路径替换下方的 construction.json。'];
    if (!draft.file && !draft.sha) lines.push('如尚无构造，先确认我是否授权你求解这一档。');
    if (draft.sha) lines.push('先核对原文件 SHA-256 为 ' + draft.sha + '。');
    lines.push(helperArgs.map(shellArg).join(' ') + ' --dry-run',
      localProtocol(feed) ? '请返回本地验收结果，本版本仅供本地试点。' : '告诉我本地复验结果。我明确确认发布后，用本人已登录的 GitHub 账号将 --dry-run 改为 --submit，返回这次的 PR 链接。');
    return lines.join('\n');
  }

  function mount(host, feed, cfg) {
    const key = JSON.stringify([feed.family_id, feed.protocol_version, cfg.id, cfg.n, cfg.base.version,
      cfg.base.objective, cfg.base.source.url]);
    const challenge = typeof agentPicker !== 'undefined' && agentPicker.lookup(feed,cfg);
    const previous = active;
    const restore = previous?.key === key && previous.parent.open;
    const draft = restore ? previous.draft : {file:null, source:'', reproduction:false, message:'', raw:'', sha:''};
    const reopen = restore && previous.open;
    const previousFocus = restore && previous.focus;
    previous?.dispose();
    host.innerHTML = [
      '<h3>提交你的构造</h3><p>'+(localProtocol(feed) ? '本地试点。选择本档 JSON，可交给 Agent 离线复验。' : '拖入本档 JSON，交给你的 Agent 发起 PR。评测结果会回到这条 PR。')+'</p>',
      '<div class="cfg-submit-actions"><button type="button" class="btn btn-gold" id="cfg-submit-open">提交本档构造</button>',
      '<button type="button" class="cfg-text-action" id="cfg-submit-quick">'+(challenge ? '挑战本档 · 复制给 Agent' : '复制给我的 Agent')+'</button></div>',
      '<p class="cfg-submit-status" role="status" data-main-status></p>',
      '<details class="cfg-submit-spec"><summary>查看 JSON 格式</summary><p data-spec></p>',
      '<button type="button" class="cfg-text-action" data-sample>下载本档 Base 示例</button> · <a data-manual>手动投稿说明</a></details>',
      '<dialog class="cfg-upload" aria-labelledby="cfg-upload-title"><header><div><p data-context></p>',
      '<h3 id="cfg-upload-title">提交本档构造</h3></div><button class="close" type="button" data-upload-back aria-label="返回题卡">×</button></header>',
      '<div class="cfg-upload-body"><label class="cfg-drop">拖入 JSON 或选择文件',
      '<input id="cfg-upload-file" type="file" accept=".json,application/json"><small>最多 1 MiB</small></label>',
      '<p class="cfg-check" role="status" data-check></p><details class="cfg-submit-spec" data-preview hidden>',
      '<summary>预览原始 JSON</summary><pre></pre></details>',
      '<label class="cfg-source">公开来源（选填）<input id="cfg-upload-source" type="url" placeholder="https://" maxlength="2000"></label>',
      '<label class="cfg-repro"><input id="cfg-upload-repro" type="checkbox">原样复现本档 Base</label>',
      '<p class="cfg-check" data-repro-note hidden>提交助手会引用本档 Base 的公开来源。</p>',
      '<button type="button" class="btn btn-gold" id="cfg-upload-copy">复制给我的 Agent</button>',
      '<p class="cfg-submit-status" role="status" data-upload-status></p>',
      '<label class="cfg-prompt" hidden>请手动复制这段指令<textarea readonly rows="5" id="cfg-copy-text"></textarea></label>',
      '</div></dialog>'
    ].join('');
    const el = selector => host.querySelector(selector);
    const parent = host.closest('dialog');
    const dialog = el('.cfg-upload'), input = el('#cfg-upload-file'), source = el('#cfg-upload-source');
    const repro = el('#cfg-upload-repro'), drop = el('.cfg-drop'), mainStatus = el('[data-main-status]');
    const status = el('[data-upload-status]'), copy = el('#cfg-upload-copy'), fallback = el('.cfg-prompt');
    const open = el('#cfg-submit-open'), quick = el('#cfg-submit-quick'), preview = el('[data-preview]');
    let ticket = 0;
    const ctl = {key,draft,parent,open:false,focus:null,dispose() {
      ticket++;
      parent.removeEventListener('close', onParentClose);
      if (dialog.open) dialog.close();
      if (active === ctl) active = null;
    }};
    function onParentClose(event) { if (event.target === parent) ctl.dispose(); }
    active = ctl;
    parent.addEventListener('close', onParentClose);
    const live = () => active === ctl && host.isConnected && parent.open;
    function setDialog(opened) {
      if (opened && !dialog.open) dialog.showModal();
      if (!opened && dialog.open) dialog.close();
      ctl.open = opened;
    }
    source.value = draft.source;
    repro.checked = draft.reproduction;
    el('[data-repro-note]').hidden = !repro.checked;
    el('[data-context]').textContent = feed.family_id + ' · n = ' + cfg.n + ' · ' + feed.protocol_version;
    el('[data-spec]').textContent = cfg.json_spec;
    el('[data-manual]').href = cfg.submission_url;
    function hideCopy() {
      status.textContent = ''; mainStatus.textContent = '';
      fallback.hidden = true; el('#cfg-copy-text').value = '';
    }
    function showCheck() {
      el('[data-check]').textContent = draft.message;
      preview.hidden = !draft.raw;
      preview.querySelector('pre').textContent = draft.raw.slice(0,720) + (draft.raw.length > 720 ? '…' : '');
      copy.disabled = !draft.ready;
    }
    async function readFile(file) {
      const current = ++ticket;
      Object.assign(draft,{file, raw:'', sha:'', ready:false, pending:true, message:'正在检查文件…'});
      hideCopy(); preview.open = false; showCheck();
      try {
        if (!file || file.size > limit) throw new Error('请选择一个不超过 1 MiB 的构造文件。');
        const bytes = await file.arrayBuffer();
        let raw;
        try { raw = new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes); }
        catch { throw new Error('请使用 UTF-8 编码保存 JSON 文件。'); }
        const value = inspect(raw,cfg.n,feed.family_id);
        let sha = '';
        if (globalThis.crypto?.subtle) {
          const hash = await crypto.subtle.digest('SHA-256', bytes);
          sha = Array.from(new Uint8Array(hash), part => part.toString(16).padStart(2,'0')).join('');
        }
        if (!live() || current !== ticket) return;
        Object.assign(draft,{raw,sha,ready:true,pending:false,
          message:file.name + ' · ' + (feed.family_id==='PK06' ? cfg.n+' 个圆心 · R = '+value : value) + '。文件格式通过，数学约束由提交助手复验。'});
      } catch (err) {
        if (!live() || current !== ticket) return;
        Object.assign(draft,{ready:false,pending:false,message:err.message});
      }
      showCheck();
    }
    async function copyPrompt(fromDialog) {
      hideCopy();
      let value;
      try {
        value = !fromDialog && challenge ? agentPicker.direct(feed,cfg) : instruction(feed,cfg,fromDialog ? draft : {source:'',reproduction:false},localProtocol(feed));
      } catch (err) { status.textContent = err.message; source.focus(); return; }
      let copied = false;
      try { await navigator.clipboard.writeText(value); copied = true; }
      catch {
        if (!live()) return;
        const scratch = document.createElement('textarea');
        scratch.className = 'sr'; scratch.value = value;
        (fromDialog ? dialog : host).append(scratch);
        scratch.select();
        try { copied = document.execCommand('copy'); } catch { /* Manual copy below. */ }
        scratch.remove();
        if (copied) (fromDialog ? copy : quick).focus();
      }
      if (!live()) return;
      if (copied) {
        (fromDialog ? status : mainStatus).textContent = !fromDialog && challenge ? '已复制本档挑战说明。' : '已复制。粘贴到你的 Agent；已有构造时一并附上原始 JSON。';
      } else {
        setDialog(true); fallback.hidden = false;
        const field = el('#cfg-copy-text');
        field.value = value; field.focus(); field.select();
      }
    }
    host.addEventListener('focusin', e => { ctl.focus = e.target.id; });
    open.onclick = () => { hideCopy(); setDialog(true); };
    el('[data-upload-back]').onclick = () => setDialog(false);
    dialog.addEventListener('close', () => {
      ctl.open = false;
      if (live() && !host.contains(document.activeElement)) open.focus({preventScroll:true});
    });
    input.onchange = () => { if (input.files.length) readFile(input.files[0]); };
    function drag(event) {
      event.preventDefault(); drop.classList.toggle('over', event.type !== 'dragleave' && event.type !== 'drop');
    }
    drop.ondragover = drag;
    drop.ondragleave = drag;
    drop.ondrop = event => {
      drag(event); input.value = '';
      const files = event.dataTransfer.files;
      if (files.length === 1) readFile(files[0]);
      else {
        ticket++;
        Object.assign(draft,{file:null,ready:false,pending:false,raw:'',sha:'',message:'请每次拖入一个构造文件。'});
        hideCopy(); showCheck();
      }
    };
    source.oninput = () => { draft.source = source.value; hideCopy(); };
    repro.onchange = () => { draft.reproduction = repro.checked; el('[data-repro-note]').hidden = !repro.checked; hideCopy(); };
    quick.onclick = () => copyPrompt(false);
    copy.onclick = () => { if (draft.ready) copyPrompt(true); };
    el('[data-sample]').onclick = () => {
      const url = URL.createObjectURL(new Blob([cfg.base.witness_json ?? JSON.stringify(cfg.base.witness,null,2)],{type:'application/json'}));
      const anchor = document.createElement('a');
      anchor.href = url; anchor.download = 'construction.json'; host.append(anchor); anchor.click(); anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url),800);
    };
    showCheck();
    if (reopen) {
      setDialog(true);
      const target = previousFocus && document.getElementById(previousFocus);
      if (target && dialog.contains(target)) target.focus({preventScroll:true});
    }
    if (draft.pending && draft.file) readFile(draft.file);
  }
  return {mount,inspect,instruction};
})();
function mountConfigSubmission(host,feed,cfg) { configSubmission.mount(host,feed,cfg); }
