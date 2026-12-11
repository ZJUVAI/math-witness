/* Public data and standings for the single-family JSON submission pilot. */
function checkConfigPilot(feed) {
  const text = value => typeof value === 'string' && value.trim().length > 0;
  const https = value => typeof value === 'string' && /^https:\/\/[^\s]+$/i.test(value);
  const witness = record => typeof record?.objective === 'string' &&
    /^-?\d+(?:\/\d+|\.\d+)?$/.test(record.objective) && record.witness != null &&
    (record.witness_json === undefined || typeof record.witness_json === 'string');
  const configs = feed?.configurations;
  if (feed?.schema_version !== 1 || !/^[a-f0-9]{64}$/.test(feed.revision) ||
      !text(feed.family_id) || !text(feed.protocol_version) || feed.model_budget_seconds !== 600 ||
      !Array.isArray(configs) || configs.length !== 5) throw Error('The step-by-step snapshot format is invalid');
  const configIds = new Set();
  configs.forEach((cfg,index) => {
    if (!text(cfg.id) || configIds.has(cfg.id) || !Number.isSafeInteger(cfg.n) ||
        cfg.n <= (configs[index-1]?.n ?? 0) || !['max','min'].includes(cfg.direction) ||
        !https(cfg.submission_url) || !text(cfg.base?.version) ||
        !['academic','internal'].includes(cfg.base.kind) || !text(cfg.base.source?.label) ||
        !witness(cfg.base) || !Array.isArray(cfg.submissions)) throw Error('Profile-by-Segregation or Base Invalid');
    configIds.add(cfg.id);
    const submissionIds = new Set();
    for (const record of cfg.submissions) {
      if (!text(record?.id) || record.id === 'base' || submissionIds.has(record.id) ||
          !['verified','invalid'].includes(record.status)) throw Error('The step-by-step input identifier is invalid');
      submissionIds.add(record.id);
      if (record.status === 'verified' && (record.base_version !== cfg.base.version ||
          !['community','model'].includes(record.kind) || !text(record.author_id) ||
          !text(record.author_name) || !Number.isFinite(record.score) || record.score < 0 ||
          record.score > 100 || typeof record.replication !== 'boolean' ||
          (record.replication && record.score !== 50) || !witness(record))) {
        throw Error('Grade-by-step accomplishment and Base Version is inconsistent');
      }
    }
  });
  return feed;
}

function adaptConfigPilot(raw) {
  const families = Object.values(raw?.families || {});
  if (raw?.schema_version !== 'math-witness/config-json/v1' || families.length !== 1) {
    throw Error('The pilot needs an exact theme group');
  }
  const family = families[0];
  if (raw.families[family.family_id] !== family) throw Error('The pilot group not always marked');
  const normalizeSource = source => typeof source === 'string' ?
    (/^https?:\/\//i.test(source) ? {label:new URL(source).hostname,url:source} : {label:source}) : {
    label:source?.label || source?.title || source?.name,
    url:source?.url
  };
  const defaultPage = 'https://github.com/ZJUVAI/math-witness/tree/feature/per-config-json/config-json/' +
    encodeURIComponent(family.family_id);
  const manifestUrl = defaultPage.replace('/tree/','/blob/') + '/manifest.json';
  const adapted = checkConfigPilot({
    schema_version:1, revision:raw.revision, family_id:family.family_id,
    protocol_version:family.version, model_budget_seconds:family.model_budget_seconds ?? 600,
    data_kind:family.data_kind,
    standings:{community:family.leaderboard, model:family.official_models},
    configurations:[...(family.configs || [])].sort((a,b)=>a.n-b.n).map(cfg => {
      const baseline = cfg.baseline;
      const version = baseline.version || cfg.baseline_version || family.version;
      const source = normalizeSource(baseline.source);
      if (baseline.kind === 'internal' && !source.url) source.url = manifestUrl;
      return {
        id:cfg.config_id, n:cfg.n, direction:cfg.direction || family.direction,
        title:cfg.title, constraints:cfg.constraints || family.constraints,
        json_spec:cfg.json_spec || family.json_spec || (family.family_id === 'PK06' ?
          'R It’s the outer circle radius; centers By Radius 1 Present n Give in turn [x,y].Value Use JSON Integer or fraction string (e.g., "17/4").The outer circle is centered on the original, and there’s no overlap between the discs.' : ''),
        submission_url:cfg.submission_url || family.submission_url || defaultPage,
        standings:{community:cfg.leaderboard, model:cfg.official_models},
        base:{version,kind:baseline.kind,objective:String(baseline.objective),
          witness:baseline.construction,witness_json:baseline.construction_json,source,
          method:baseline.method},
        submissions:(cfg.results || []).map(record => {
          if ((record.config_id !== undefined && record.config_id !== cfg.config_id) ||
              (record.n !== undefined && record.n !== cfg.n) ||
              (record.version !== undefined && record.version !== family.version)) {
            throw Error('Unsatisfactory step-by-step input and configuration marking');
          }
          return {
          id:record.id,base_version:record.baseline_version || record.base_version || version,
          kind:record.kind === 'official' ? 'model' : record.kind,
          status:record.validation === 'verified' || record.status === 'verified' ? 'verified' : 'invalid',
          author_id:record.author_id || (typeof record.author === 'string' ? record.author : record.author?.id || record.author?.login),
          author_name:typeof record.author === 'string' ? record.author : record.author?.display_name || record.author?.name || record.author?.login,
          model_version:record.model_version || [record.model,record.effort].filter(Boolean).join(' · '),
          score:record.score,objective:String(record.objective),witness:record.construction,
          witness_json:record.construction_json,replication:record.reproduction,
          outcome:record.outcome,
          pr_url:record.pr_url,source_url:record.source_url || record.citations?.[0]
          };
        })
      };
    })
  });
  configPilotStanding(adapted,'community');
  configPilotStanding(adapted,'model');
  return adapted;
}

function configPilotEntries(config) {
  return config.submissions.filter(record => record.status === 'verified');
}

function configPilotStanding(feed, kind) {
  const authors = new Map();
  feed.configurations.forEach((config,index) => {
    const sorted = configPilotEntries(config).filter(record => record.kind === kind)
      .sort((a,b) => b.score-a.score || a.id.localeCompare(b.id));
    for (const record of sorted) {
      const key = record.author_id;
      if (!authors.has(key)) authors.set(key,{key, name:record.author_name,
        version:kind === 'model' ? record.model_version : null,
        records:feed.configurations.map(() => [])});
      authors.get(key).records[index].push(record);
    }
  });
  const buildRow = (row, standing) => {
    const records = row.records.map((records,index)=>{
      const selected = standing?.result_ids?.[feed.configurations[index].id];
      if (!selected) return records;
      const best = records.find(record=>record.id===selected);
      if (!best || best.score !== records[0].score) throw Error('The Question List quotes the wrong step-by-step scores');
      return [best, ...records.filter(record=>record.id!==selected)];
    });
    const scores = records.map(records => records[0]?.score ?? null);
    const coverage = scores.filter(score => score !== null).length;
    const total = coverage === scores.length ? scores.reduce((sum,score) => sum+score,0)/scores.length : null;
    if (standing && (coverage !== standing.completed || (standing.score === null) !== (total === null) ||
        (total !== null && (!Number.isFinite(standing.score) || Math.abs(total-standing.score)>1e-9)))) {
      throw Error('There’s no match between the list and the record-by-file');
    }
    return {...row,records,scores,coverage,total:standing ? standing.score : total,rank:standing?.rank};
  };
  if (Array.isArray(feed.standings?.[kind])) return feed.standings[kind].map(standing => {
    const row=authors.get(standing.author_id);
    if (!row) throw Error('The Question List quotes unknown author');
    return buildRow(row,standing);
  });
  return [...authors.values()].map(row=>buildRow(row)).sort((a,b) =>
    (b.total ?? -1)-(a.total ?? -1) || b.coverage-a.coverage || a.key.localeCompare(b.key));
}

function configPilotScene(row, config) {
  const base = {...config.base, id:'base', author_name:'Base'};
  const records = [base,...configPilotEntries(config)];
  const scenes = records.map(record => {
    const scene = officialConstruction(row.family_id,
      {public_n:config.n, objective:record.objective, witness:record.witness, source:record.id},
      config.direction,row.witness_view);
    if (!scene) return null;
    return {...scene,frames:scene.frames.map(frame => ({...frame, configuration_frame:true,
      stage:record.author_name, resultId:record.id, public_n:config.n, aspect:scene.aspect,
      objective_label:'Original Target Value', note:scene.note.zh, record}))};
  }).filter(Boolean);
  return scenes.length ? {...scenes[0],frames:scenes.flatMap(scene => scene.frames)} : null;
}
