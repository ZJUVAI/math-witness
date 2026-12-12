/* Send a compact choice of real public tiers to a participant's agent. */
const agentPicker = (() => {
  let pilot, panel, draw;
  const key = (family, version, id) => [family,version,id].join('/');
  const options = new Map();
  function lookup(feed,cfg) {
    return options.get(key(feed.family_id,feed.protocol_version,cfg.id));
  }
  function liveRows() {
    const rows = [];
    for (const feed of Object.values(pilot?.config_feeds || {})) {
      if (['ui_fixture','evaluation'].includes(feed.data_kind)) continue;
      for (const cfg of feed.configurations) {
        const option = lookup(feed,cfg);
        if (!option) continue;
        const records = cfg.submissions.filter(r => r.status === 'verified');
        let best = cfg.base.objective;
        for (const r of records) {
          const [a,b] = configObjectiveFraction(best), [c,d] = configObjectiveFraction(r.objective);
          if (cfg.direction === 'max' ? c*b > a*d : c*b < a*d) best = r.objective;
        }
        rows.push({...option, base:cfg.base.objective, best,
          visible_authors:new Set(records.filter(r=>r.kind==='community').map(r=>r.author_id)).size});
      }
    }
    return rows;
  }
  function shortlist(rows, preference, ties) {
    const tokens = preference.toLowerCase().trim().split(/[\s,，、]+/).filter(Boolean);
    const rank = row => tokens.filter(t => [row.family_id,row.name,...row.tags]
      .some(tag=>tag.toLowerCase().includes(t))).length;
    const available = rows.filter(row=>!tokens.length || rank(row)>0);
    const picks = [], groups = new Set();
    while (available.length && picks.length<3) {
      available.sort((a,b)=>rank(b)-rank(a) || a.visible_authors-b.visible_authors ||
        Number(groups.has(a.family_id))-Number(groups.has(b.family_id)) || ties.get(a.brief)-ties.get(b.brief));
      const row=available.shift();
      picks.push(row); groups.add(row.family_id);
    }
    return picks;
  }
  const label = row => row.family_id+' '+row.name+' · n='+row.n;
  const summary = row => (row.direction==='min'?'Minimize':'Maximize')+' · Base '+row.base+
    ' · Best including Base: '+row.best+' · Ranked contributors: '+row.visible_authors;
  function direct(feed,cfg) {
    const row=liveRows().find(r=>r.family_id===feed.family_id && r.config_id===cfg.id);
    return row.instruction+'\n'+summary(row)+'\nUse the participant’s budget, or ten minutes if none is specified.';
  }
  function mount(snapshot) {
    pilot = snapshot;
    options.clear();
    for (const row of pilot.agent_options || []) options.set(key(row.family_id,row.version,row.config_id),row);
    if (panel || !liveRows().length) return;
    const entry = document.querySelector('[data-agent-entry]');
    const trigger = entry.querySelector('[data-agent-preferences]');
    const homeStatus = entry.querySelector('[data-agent-status]');
    const homeManual = entry.querySelector('[data-agent-manual]');
    const published = location.protocol === 'https:' && !['localhost','127.0.0.1','[::1]'].includes(location.hostname) && !document.getElementById('pilot-snapshot');
    const directory = new URL('discovery/', published ? document.baseURI : 'https://zjuvai.cn/math-witness/');
    entry.querySelector('[data-agent-copy]').onclick = () => {
      const value = [
        'Read the Math Witness task-selection guide at ' + new URL('join.txt', directory).href,
        'Use the open configurations in ' + new URL('catalog.json', directory).href + ' and resolve its brief paths relative to that catalog.',
        'Consider up to three configurations and choose exactly one. Follow its guide to build and locally verify a JSON construction. Use my time budget (default 10 minutes). Ask me before publishing a PR.'
      ].join('\n\n');
      return copyInstructions(value, homeStatus, homeManual);
    };
    entry.hidden = false;
    panel=document.createElement('dialog'); panel.className='cfg-upload agent-picker';
    panel.setAttribute('aria-labelledby','agent-picker-title');
    panel.innerHTML='<header><h3 id="agent-picker-title">Choose a task for my agent</h3><button class="close" type="button" aria-label="Close">×</button></header>'+
      '<div class="cfg-upload-body"><label>Field or method of interest<input type="search" placeholder="Try packing, unit distance or local search"></label>'+
      '<label>Time budget (minutes)<input type="number" min="1" max="1440" step="1" value="10" required></label>'+
      '<p>Your agent will choose one of up to three configurations. Leave the field blank to prioritize sizes with fewer ranked contributors.</p>'+
      '<ul></ul><button type="button" class="btn btn-gold" data-copy>Copy task instructions</button>'+
      '<p role="status"></p><textarea readonly hidden aria-label="Manual Copy Selection Command"></textarea></div>';
    document.body.append(panel);
    const field=panel.querySelector('input[type=search]'), budget=panel.querySelector('input[type=number]');
    const copy=panel.querySelector('[data-copy]'), status=panel.querySelector('[role=status]'), manual=panel.querySelector('textarea');
    const ties=new Map(); let picks=[];
    draw=()=>{
      const rows=liveRows();
      for (const r of rows) if (!ties.has(r.brief)) ties.set(r.brief,Math.random());
      picks=shortlist(rows,field.value,ties);
      const list=panel.querySelector('ul');list.replaceChildren();
      for (const row of picks) {
        const li=document.createElement('li'), title=document.createElement('strong'), detail=document.createElement('span');
        title.textContent=label(row);detail.textContent=summary(row);li.append(title,detail);list.append(li);
      }
      status.textContent=picks.length?'':'No matching configurations. Try a problem ID or clear the search.';
      manual.hidden=true;manual.value='';copy.disabled=!picks.length || !budget.validity.valid;
    };
    field.oninput=budget.oninput=draw;
    trigger.onclick=()=>{ties.clear();draw();panel.showModal();field.focus();};
    panel.querySelector('.close').onclick=()=>panel.close();
    copy.onclick=async()=>{
      const lines=['You may use my model budget for up to '+budget.value+' minutes. Choose exactly one of the following configurations. Explain your mathematical approach and work only on that size.'];
      for (const row of picks) {
        const guide=new URL(row.brief,directory).href;
        lines.push(label(row)+' · '+row.version+'\n'+row.definition+'\n'+summary(row)+'\n Possible approach: '+row.idea+'\n Configuration guide: '+guide);
      }
      lines.push('Open only the chosen guide. Clone https://github.com/ZJUVAI/math-witness.git on feature/per-config-json. Read join.txt and the family README, then confirm the version, size and Base in the manifest.',
        'You may research published methods. Produce construction.json and run python3 tools/submit_config.py FAMILY n-SIZE construction.json --version VERSION --dry-run. Replace FAMILY, SIZE and VERSION with the selected values. Cite public sources with --source URL; add --reproduction for an exact Base copy.',
        'After successful local verification, publish only with my explicit permission. Use my signed-in GitHub account and --submit to open one PR. Report the objective, time spent, sources and PR link or reason for stopping. Stop when the task is complete or the budget expires.');
      await copyInstructions(lines.join('\n\n'),status,manual);
    };
  }
  async function copyInstructions(value, status, manual) {
    manual.hidden = true;
    try {
      await navigator.clipboard.writeText(value);
      status.textContent = 'Copied. Paste the instructions into your agent.';
    } catch {
      manual.hidden = false;
      manual.value = value;
      manual.focus();
      manual.select();
      status.textContent = 'Copy the selected instructions and paste them into your agent.';
    }
  }
  return {mount,lookup,direct,shortlist,refresh:()=>{if(panel?.open) draw();}};
})();
