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
      if (feed.data_kind === 'ui_fixture') continue;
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
  const summary = row => (row.direction==='min'?'越小越好':'越大越好')+' · Base '+row.base+
    ' · 当前最佳（含 Base）'+row.best+' · 社区上榜作者 '+row.visible_authors+' 位';
  function direct(feed,cfg) {
    const row=liveRows().find(r=>r.family_id===feed.family_id && r.config_id===cfg.id);
    return row.instruction+'\n'+summary(row)+'\n按参与者给定预算；未指定时本次最多 10 分钟。';
  }
  function mount(snapshot) {
    pilot = snapshot;
    for (const row of pilot.agent_options || []) options.set(key(row.family_id,row.version,row.config_id),row);
    if (!liveRows().length) return;
    const trigger=document.createElement('button');
    trigger.type='button'; trigger.className='btn btn-ghost'; trigger.textContent='让我的 Agent 挑一题';
    document.querySelector('.hero-actions').append(trigger);
    panel=document.createElement('dialog'); panel.className='cfg-upload agent-picker';
    panel.setAttribute('aria-labelledby','agent-picker-title');
    panel.innerHTML='<header><h3 id="agent-picker-title">让我的 Agent 挑一题</h3><button class="close" type="button" aria-label="关闭">×</button></header>'+
      '<div class="cfg-upload-body"><label>感兴趣的方向或方法<input type="search" placeholder="例如：装填、单位距离、局部搜索"></label>'+
      '<label>本次预算（分钟）<input type="number" min="1" max="1440" step="1" value="10" required></label>'+
      '<p>最多推荐三档，由你的 Agent 选一档。未指定兴趣时，优先推荐社区榜空席较多的配置。</p>'+
      '<ul></ul><button type="button" class="btn btn-gold" data-copy>复制选题指令</button>'+
      '<p role="status"></p><textarea readonly hidden aria-label="手动复制选题指令"></textarea></div>';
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
      status.textContent=picks.length?'':'没有匹配的公开配置。可尝试题号或清空兴趣。';
      manual.hidden=true;manual.value='';copy.disabled=!picks.length || !budget.validity.valid;
    };
    field.oninput=budget.oninput=draw;
    trigger.onclick=()=>{ties.clear();draw();panel.showModal();field.focus();};
    panel.querySelector('.close').onclick=()=>panel.close();
    copy.onclick=async()=>{
      const lines=['本次获授权使用我的模型额度，最多 '+budget.value+' 分钟。请阅读以下候选摘要，选一档你最有具体数学思路的配置。说明选择理由，然后只求解该档，不试跑其他候选。'];
      const portableHost=location.protocol==='https:' && !['localhost','127.0.0.1','[::1]'].includes(location.hostname);
      for (const row of picks) {
        const guide=portableHost && !document.getElementById('pilot-snapshot')
          ? new URL('discovery/'+row.brief,document.baseURI).href
          : 'https://github.com/ZJUVAI/math-witness/tree/feature/per-config-json/config-json/'+row.family_id;
        lines.push(label(row)+' · '+row.version+'\n'+row.definition+'\n'+summary(row)+'\n可试思路：'+row.idea+'\n本档参考：'+guide);
      }
      lines.push('只打开所选配置的说明。用 git clone --branch feature/per-config-json --single-branch https://github.com/ZJUVAI/math-witness.git 获取工作副本。阅读 join.txt、所选题的 README.md，并核对 manifest.json 的版本、规模与 Base。版本不符时停止。',
        '可联网研究。按本档格式生成 construction.json。先运行 python3 tools/submit_config.py <题号> n-<规模> construction.json --version <所选版本> --dry-run。引用公开构造加 --source URL，原样复现 Base 加 --reproduction。',
        '本地验证通过且我已明确授权发布时，用本人 gh 身份将 --dry-run 改为 --submit，由助手在个人 fork 发一份 PR。报告目标值、来源、用时和 PR 链接或未投稿原因。到达预算、完成本档或发出 PR 即结束。');
      const value=lines.join('\n\n');
      try {await navigator.clipboard.writeText(value);status.textContent='已复制，粘贴给你的 Agent 即可。';}
      catch {manual.hidden=false;manual.value=value;manual.focus();manual.select();status.textContent='请复制已选中的指令。';}
    };
  }
  return {mount,lookup,direct,shortlist,refresh:()=>{if(panel?.open) draw();}};
})();
