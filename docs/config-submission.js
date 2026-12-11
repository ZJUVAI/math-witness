/* Per-configuration submission handoff. Files remain local to the browser. */
const configSubmission = (() => {
  let active = null;
  const limit = 1048576;

  function inspect(text, n, family='PK06') {
    // First validate the original JSON syntax. Parse a second copy with integer
    // tokens quoted so the preview retains their exact digits on older browsers.
    try { JSON.parse(text); }
    catch { throw new Error('Invalid JSON. Check brackets, quotation marks and commas.'); }
    // Each family's local checker is authoritative. Offer a syntax preview for a newly released shape.
    if (!['PK06','DG07','R52'].includes(family)) return 'JSON syntax checked';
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
            if (keys.has(key)) throw new Error('Duplicate JSON key.');
            keys.add(key);
          }
          return token;
        }
        if (!/^-?\d{1,64}$/.test(token)) throw new Error('Use integers or exact fractions with at most 64 digits per component.');
        return '"' + token + '"';
      });
    const data = JSON.parse(exact);
    const scalar = value => typeof value === 'string' && /^-?\d{1,64}(?:\/\d{1,64})?$/.test(value) &&
      !/\/0+$/.test(value);
    const keys = new Set(Object.keys(data || {}));
    if (family==='R52') {
      if (keys.size!==1 || !Array.isArray(data.signs) || data.signs.length!==n ||
          !JSON.parse(text).signs.every(v=>v===1 || v===-1)) throw Error('Provide exactly n integer signs, each +1 or −1.');
      return n+' signs';
    }
    if (family==='DG07') {
      if ([...keys].some(k=>!['points','minimal_polynomial','isolating_interval'].includes(k)) ||
          keys.has('minimal_polynomial')!==keys.has('isolating_interval') ||
          !Array.isArray(data.points) || data.points.length!==n) throw Error('Provide exactly n planar points. Include both algebraic-field parameters together.');
      if (!data.points.every(p=>{
        const pair=Array.isArray(p) ? p : p && Object.keys(p).length===2 ? [p.x,p.y] : [];
        return pair.length===2 && pair.every(v=>Array.isArray(v) ? v.length && v.every(scalar) : scalar(v));
      })) throw Error('Use exact scalar coordinates or arrays of rational coefficients.');
      return n+' planar points';
    }
    if (!data || keys.size !== 2 || !keys.has('R') || !keys.has('centers') ||
        !scalar(data.R) || !Array.isArray(data.centers))
      throw new Error('Provide R and a centers array.');
    if (data.centers.length !== n)
      throw new Error('Expected '+n+' centers; found '+data.centers.length+'.');
    if (!data.centers.every(pair => Array.isArray(pair) && pair.length === 2 && pair.every(scalar)))
      throw new Error('Each center must be [x, y]. Use integers or exact rational strings.');
    return data.R;
  }

  function publicSource(value) {
    if (!value) return '';
    try {
      const url = new URL(value);
      if (/^https?:\/\//i.test(value) && !/[\s\x00-\x1f\x7f]/.test(value) && value.length <= 2000 &&
          !url.username && !url.password && url.hostname) return value;
    } catch { /* Show the same inline validation for all invalid URLs. */ }
    throw new Error('Enter a full public source URL starting with http or https.');
  }

  function shellArg(value) {
    return /^[\w./:-]+$/.test(value) ? value : "'" + value.replace(/'/g, "'\\''") + "'";
  }

  function localProtocol(feed) {
    return ['dg07-json-v1-local','pk06-json-v1','r52-json-v1'].includes(feed.protocol_version);
  }

  function instruction(feed, cfg, draft, local) {
    const helperArgs = ['python3', 'tools/submit_config.py', feed.family_id, cfg.id, 'construction.json',
      '--version', feed.protocol_version];
    const source = publicSource(draft.source.trim());
    if (source) helperArgs.push('--source', source);
    if (draft.reproduction) helperArgs.push('--reproduction');
    const guide = local ? 'join.txt in the local rehearsal checkout'
      : 'https://raw.githubusercontent.com/ZJUVAI/math-witness/refs/heads/feature/per-config-json/join.txt';
    const lines = ['Read '+guide+'.', 'Work on '+feed.family_id+', n = '+cfg.n+' ('+cfg.id+'), protocol '+feed.protocol_version+'.',
      (local ? 'Use math-witness-json-pilot/math-witness-public or your local rehearsal checkout. ' : '') + 'At the root of the feature/per-config-json checkout, preserve the original JSON bytes and replace construction.json with its actual path.'];
    if (!draft.file && !draft.sha) lines.push('If you do not have a construction, confirm permission to solve this configuration first.');
    if (draft.sha) lines.push('Verify the original file SHA-256: '+draft.sha+'.');
    lines.push(helperArgs.map(shellArg).join(' ')+' --dry-run',
      localProtocol(feed) ? 'Return the local verification result. This protocol is archived.' : 'Report the local result. Only after explicit permission, replace --dry-run with --submit and return the PR link.');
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
      '<h3>Submit your construction</h3><p>'+(localProtocol(feed) ? 'Select a JSON file for offline verification.' : 'Choose your JSON file to prepare a PR. Your verified score will appear on the PR.')+'</p>',
      '<div class="cfg-submit-actions"><button type="button" class="btn btn-gold" id="cfg-submit-open">Submit a construction</button>',
      '<button type="button" class="btn btn-gold" id="cfg-submit-quick" aria-describedby="cfg-agent-help">Copy to Agent</button></div>',
      '<p id="cfg-agent-help">'+(challenge ? 'Give your agent instructions to build and verify a construction for this size.' : 'Give your agent the verification instructions for this size.')+'</p>',
      '<p class="cfg-submit-status" role="status" data-main-status></p>',
      '<details class="cfg-submit-spec"><summary>JSON format</summary><p data-spec></p>',
      '<button type="button" class="cfg-text-action" data-sample>Download the verified Base</button> · <a data-manual>Submission guide</a></details>',
      '<dialog class="cfg-upload" aria-labelledby="cfg-upload-title"><header><div><p data-context></p>',
      '<h3 id="cfg-upload-title">Submit a construction</h3></div><button class="close" type="button" data-upload-back aria-label="Back to problem">×</button></header>',
      '<div class="cfg-upload-body"><label class="cfg-drop">Drop a JSON file or browse',
      '<input id="cfg-upload-file" type="file" accept=".json,application/json"><small>Maximum 1 MiB</small></label>',
      '<p class="cfg-check" role="status" data-check></p><details class="cfg-submit-spec" data-preview hidden>',
      '<summary>Preview original JSON</summary><pre></pre></details>',
      '<label class="cfg-source">Public source URL (optional)<input id="cfg-upload-source" type="url" placeholder="https://" maxlength="2000"></label>',
      '<label class="cfg-repro"><input id="cfg-upload-repro" type="checkbox">Exact replication of this Base</label>',
      '<p class="cfg-check" data-repro-note hidden>The helper will cite the published Base.</p>',
      '<button type="button" class="btn btn-gold" id="cfg-upload-copy">Copy to my agent</button>',
      '<p class="cfg-submit-status" role="status" data-upload-status></p>',
      '<label class="cfg-prompt" hidden>Please copy this instruction manually<textarea readonly rows="5" id="cfg-copy-text"></textarea></label>',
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
      Object.assign(draft,{file, raw:'', sha:'', ready:false, pending:true, message:'Checking file…'});
      hideCopy(); preview.open = false; showCheck();
      try {
        if (!file || file.size > limit) throw new Error('Choose a JSON file no larger than 1 MiB.');
        const bytes = await file.arrayBuffer();
        let raw;
        try { raw = new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes); }
        catch { throw new Error('Save the JSON file as UTF-8.'); }
        const value = inspect(raw,cfg.n,feed.family_id);
        let sha = '';
        if (globalThis.crypto?.subtle) {
          const hash = await crypto.subtle.digest('SHA-256', bytes);
          sha = Array.from(new Uint8Array(hash), part => part.toString(16).padStart(2,'0')).join('');
        }
        if (!live() || current !== ticket) return;
        Object.assign(draft,{raw,sha,ready:true,pending:false,
          message:file.name + ' · ' + (feed.family_id==='PK06' ? cfg.n+' disks · R = '+value : value) + '. File format checked. The platform verifies the mathematical constraints and reports your score on the PR.'});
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
        (fromDialog ? status : mainStatus).textContent = !fromDialog && challenge ? 'Configuration instructions copied.' : 'Instructions copied. Paste them into your agent and attach your original JSON file.';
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
        Object.assign(draft,{file:null,ready:false,pending:false,raw:'',sha:'',message:'Please drag one construction file at a time.'});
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
