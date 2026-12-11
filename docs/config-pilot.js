/* Public data and standings for the single-family JSON submission pilot. */
const CONFIG_SHOWCASE_LIMIT = 5;

function configBaseLabel(cfg) {
  if (cfg.base.kind === 'cross_size_transfer') return `Cross-size transfer Base (n=${cfg.base.source_n} → ${cfg.n}, not a same-size record)`;
  return {academic:'Published Base',internal:'Internal Base',historical_same_size:'Verified archive at this size',public_reference:'Published reference (record status unconfirmed)'}[cfg.base.kind];
}

function checkConfigPilot(feed) {
  const text = value => typeof value === 'string' && value.trim().length > 0;
  const https = value => typeof value === 'string' && /^https:\/\/[^\s]+$/i.test(value);
  const witness = (record, geometry) => typeof record?.objective === 'string' &&
    /^-?\d+(?:\/\d+|\.\d+)?$/.test(record.objective) && (record.witness != null || /^[a-f0-9]{64}$/.test(geometry)) &&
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
        !['academic','internal','public_reference','cross_size_transfer','historical_same_size'].includes(cfg.base.kind) || !text(cfg.base.source?.label) ||
        !witness(cfg.base, cfg.geometry) || !Array.isArray(cfg.submissions)) throw Error('Profile-by-Segregation or Base Invalid');
    if (cfg.base.kind === 'cross_size_transfer' && (!Number.isSafeInteger(cfg.base.source_n) ||
        cfg.base.source_n <= 0 || cfg.base.source_n === cfg.n || cfg.base.record_status !== 'not_same_size_record')) {
      throw Error('Lack of sources for cross-scale migration');
    }
    configIds.add(cfg.id);
    if (cfg.base.objective_rank !== undefined) {
      const records=[cfg.base,...cfg.submissions.filter(r=>r.status==='verified')];
      if (records.some(r=>!Number.isSafeInteger(r.objective_rank) || r.objective_rank<1))
        throw Error('Missing certified objective order');
    }
    const submissionIds = new Set();
    for (const record of cfg.submissions) {
      if (!text(record?.id) || record.id === 'base' || submissionIds.has(record.id) ||
          !['verified','invalid'].includes(record.status)) throw Error('The step-by-step input identifier is invalid');
      submissionIds.add(record.id);
      if (record.status === 'verified' && (record.base_version !== cfg.base.version ||
          !['community','model'].includes(record.kind) || !text(record.author_id) ||
          !text(record.author_name) || !Number.isFinite(record.score) || record.score < 0 ||
          record.score > 100 || typeof record.replication !== 'boolean' ||
          (record.replication && record.score !== 50) || !witness(record, cfg.geometry))) {
        throw Error('Grade-by-step accomplishment and Base Version is inconsistent');
      }
    }
  });
  return feed;
}

function configAtlasFeeds(raw, selected, indexed = false) {
  const families = Object.fromEntries(Object.entries(raw?.families || {}).map(([id,family]) => {
    if (id !== family.family_id) throw Error('The pilot group not always marked');
    return [id,adaptConfigPilot({...raw,families:{[id]:family}}, indexed)];
  }));
  const active = families[selected] || families.PK06 || Object.values(families)[0];
  if (!active) throw Error('Missing slotting groups');
  return {config_feeds:families,config_feed:active};
}

function adaptConfigPilot(raw, indexed = false) {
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
        geometry:indexed ? cfg.geometry_sha256 : undefined,
        id:cfg.config_id, n:cfg.n, direction:cfg.direction || family.direction,
        witness_view:family.witness_view, literature_check:baseline.literature_check,
        title:cfg.title, constraints:cfg.constraints || family.constraints,
        json_spec:cfg.json_spec || family.json_spec || (family.family_id === 'PK06' ?
          'R It’s the outer circle radius; centers By Radius 1 Present n Give in turn [x,y].Value Use JSON Integer or fraction string (e.g., "17/4").The outer circle is centered on the original, and there’s no overlap between the discs.' : family.family_id==='R52' ? 'signs Give n One ±1 Integer number, where it happens floor(n/3) One +1.Quantification of squares based on the number of non-zero cycle differentials, as small as possible.' : ''),
        submission_url:cfg.submission_url || family.submission_url || defaultPage,
        standings:{community:cfg.leaderboard, model:cfg.official_models},
        base:{version,kind:baseline.kind,objective:String(baseline.objective),objective_rank:baseline.objective_rank,
          unit_edges:baseline.unit_edges,witness:baseline.construction,witness_json:baseline.construction_json,source,
          method:baseline.method, source_n:baseline.source_n, record_status:baseline.record_status},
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
          score:record.score,objective:String(record.objective),objective_rank:record.objective_rank,
          improvement_percent:record.improvement_percent,witness:record.construction,
          unit_edges:record.unit_edges,witness_json:record.construction_json,replication:record.reproduction,
          outcome:record.outcome, received_at_us:record.received_at_us,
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
    const scores = records.map((entries,i) => {
      const published=entries[0]?.score;
      const score=standing?.tier_scores?.[feed.configurations[i].id] ?? published ?? null;
      if (score!==null && (!Number.isFinite(score) || score<0 || score>100 ||
          published!==undefined && score!==published)) throw Error('Invalid single-file score in the questionlist');
      return score;
    });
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

// The evaluator publishes exact rational or decimal objectives. Display rounding must
// never decide which of two close constructions enters the four comparison slots.
function configObjectiveFraction(value) {
  const [numerator, denominator] = String(value).split('/');
  if (denominator) return [BigInt(numerator),BigInt(denominator)];
  const [whole, digits=''] = numerator.split('.');
  return [BigInt(whole+digits),10n**BigInt(digits.length)];
}

function configWitnessKey(family,record) {
  if (family==='PK06') {
    // Promote integer tokens before decoding the evaluator's lossless copy. Quoted
    // JSON tokens (including rational strings) pass through unmodified.
    const witness=record.witness_json ? JSON.parse(record.witness_json.replace(
      /"(?:\\.|[^"\\])*"|-?\d+/g,token=>token.startsWith('"') ? token : '"'+token+'"')) : record.witness;
    const scalars=[witness.R,...witness.centers.flat()];
    return scalars.map(value=>{
      const [num,den]=configObjectiveFraction(value);
      let a=num<0n ? -num : num, b=den;
      while (b!==0n) [a,b]=[b,a%b];
      return String(num/a)+'/'+String(den/a);
    }).join(',');
  }
  return record.witness_json ?? JSON.stringify(record.witness, (_,value) =>
    value && typeof value === 'object' && !Array.isArray(value) ?
      Object.fromEntries(Object.keys(value).sort().map(key=>[key,value[key]])) : value);
}

function configCommunityPlaces(cfg, records) {
  const standings=cfg.standings?.community;
  if (Array.isArray(standings)) {
    const entries=new Map(records.map(record=>[record.id,record]));
    const seenAuthors=new Set();
    const places=[];
    for (const standing of standings) {
      const record=entries.get(standing.result_id);
      if (!record || record.author_id!==standing.author_id || !Number.isInteger(standing.rank) ||
          standing.rank<1 || seenAuthors.has(record.author_id)) continue;
      places.push({record,rank:standing.rank});
      seenAuthors.add(record.author_id);
      if (places.length===CONFIG_SHOWCASE_LIMIT) break;
    }
    return places;
  }
  // Older snapshots can omit per-configuration standings. Match the exporter's
  // highest-score, stable result-ID choice and competition ranks in that case.
  const best=new Map();
  for (const record of records) {
    const previous=best.get(record.author_id);
    if (!previous || record.score>previous.score || record.score===previous.score && record.id<previous.id) {
      best.set(record.author_id,record);
    }
  }
  const sorted=[...best.values()].sort((a,b)=>b.score-a.score || a.author_id.localeCompare(b.author_id));
  let rank=0;
  return sorted.slice(0,CONFIG_SHOWCASE_LIMIT).map((record,index)=>{
    if (!index || sorted[index-1].score!==record.score) rank=index+1;
    return {record,rank};
  });
}

// Equal scores share a rank. Arrival order breaks ties for display when published.
function configShowcaseStandings(config) {
  const best = new Map();
  const order = (a,b) => (a.objective_rank-b.objective_rank) || b.score-a.score ||
    (a.received_at_us ?? Infinity)-(b.received_at_us ?? Infinity) || a.id.localeCompare(b.id);
  for (const record of configPilotEntries(config).sort(order)) {
    const key = record.kind + '/' + record.author_id;
    if (!best.has(key)) best.set(key,record);
  }
  const records = [...best.values()].slice(0,CONFIG_SHOWCASE_LIMIT);
  let rank = 0;
  return records.map((record,i) => {
    if (!i || (record.objective_rank ?? record.score) !== (records[i-1].objective_rank ?? records[i-1].score)) rank=i+1;
    return {record,rank};
  });
}

function configPilotScene(row, config) {
  const base = {...config.base, id:'base', author_name:'Base'};
  const all = configPilotEntries(config);
  const winners = configShowcaseStandings(config).map(place=>place.record);
  const automaticIds = new Set(winners.map(r=>r.id));
  const candidates = winners.map(record => ({
    record, fraction:configObjectiveFraction(record.objective)
  }));
  candidates.sort((a,b) => {
    if (Number.isInteger(a.record.objective_rank))
      return b.record.objective_rank-a.record.objective_rank;
    const diff=a.fraction[0]*b.fraction[1] - b.fraction[0]*a.fraction[1];
    if (diff===0n) return 0; // preserve the evaluator's stable tie order
    return (diff>0n ? 1 : -1) * (config.direction==='min' ? 1 : -1);
  });
  const records = [base,...candidates.map(item=>item.record),...all.filter(r=>!automaticIds.has(r.id) && r.kind==='model')];
  let sharedRadius = 0;
  if (row.family_id==='PK06') {
    for (const record of records) {
      const [a,b='1']=String(record.witness.R).split('/');
      const radius=Number(a)/Number(b);
      if (Number.isFinite(radius)) sharedRadius=Math.max(sharedRadius,radius);
    }
  }
  const byWitness=new Map(), byRecord=new Map(), frames=[];
  let first;
  for (const record of records) {
    const key=configWitnessKey(row.family_id,record);
    const existing=byWitness.get(key);
    if (existing) {
      existing.aliases.push(record);
      byRecord.set(record.id,existing);
      continue;
    }
    const scene = officialConstruction(row.family_id,
      {public_n:config.n, objective:record.objective, witness:record.witness, source:record.id,unit_edges:record.unit_edges},
      config.direction,config.witness_view ?? row.witness_view,sharedRadius);
    if (!scene) continue;
    first ??= scene;
    const frame = {...scene.frames[0],configuration_frame:true,
      stage:record.author_name,resultId:record.id,public_n:config.n,aspect:scene.aspect,
      objective_label:'Original Target Value',note:scene.note.zh,record,aliases:[record]};
    byWitness.set(key,frame);
    byRecord.set(record.id,frame);
    if (record===base || automaticIds.has(record.id)) frames.push(frame); // Base plus up to five distinct constructions.
  }
  return first ? {...first,frames,byRecord} : null;
}
