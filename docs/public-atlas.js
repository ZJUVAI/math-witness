/* Translate published practice objects into the shapes used by the Round 19 canvas. */
function publicFrame(stage, object) {
  const n = object.public_n;
  const els = [];
  let value = object.objective;
  if (object.vertex_order && object.edges) {
    const pos = new Map(object.vertex_order.map((v,i) => [v, i]));
    const x = v => .02 + .96 * pos.get(v) / Math.max(1,n-1);
    for (const [a,b] of object.edges) {
      const span = Math.abs(pos.get(a)-pos.get(b));
      els.push({t:'arc',k:'e'+a+'_'+b,x1:Math.min(x(a),x(b)),x2:Math.max(x(a),x(b)),y:.86,
        h:.78*span/Math.max(1,n-1),c:span===object.objective?'hot':'line'});
    }
    for (const v of object.vertex_order) els.push({t:'dot',k:'v'+v,x:x(v),y:.86,r:.012,c:'on'});
  } else if (object.elements && (object.signs || object.difference_counts)) {
    const selected = new Set(object.elements);
    const point = i => {
      const angle = 2*Math.PI*i/n - Math.PI/2;
      return {x:.5+.42*Math.cos(angle), y:.5+.42*Math.sin(angle)};
    };
    const counts = Array(n).fill(0);
    for (const a of selected) for (const b of selected) if (a!==b) counts[(a-b+n)%n]++;
    const max = Math.max(...counts);
    value ??= counts.reduce((sum,count)=>sum+count*count,0);
    for (const a of selected) for (const b of selected) if (a<b) {
      const u=point(a), v=point(b);
      els.push({t:'seg',k:'c'+a+'_'+b,x1:u.x,y1:u.y,x2:v.x,y2:v.y,c:counts[b-a]===max?'hot':'line'});
    }
    for (let i=0;i<n;i++) els.push({t:'dot',k:'e'+i,...point(i),r:selected.has(i)?.014:.006,c:selected.has(i)?'on':'off'});
  } else if (object.elements) {
    value ??= object.elements.length;
    for (const i of object.elements) els.push({t:'dot',k:'e'+i,x:.02+.96*i/n,y:.5,r:.018,c:'on'});
  }
  return {stage, public_n:n, value:value ?? '—', els};
}

function publicConstruction(item, family) {
  const stages = family.baselines?.public_stages || {};
  const snapshots = Object.entries(stages).map(([m,s])=>publicFrame(m,s));
  const example = family.practice_example;
  const legacyPreviews = Object.values(family.results || {}).filter(r => r.preview && r.preview.witness == null);
  const results = legacyPreviews.map(r=>
    ({...publicFrame(r.pr_number ? 'PR #'+r.pr_number : r.result_id,r.preview),resultId:r.result_id}));
  const sequence = [];
  if (example?.frames?.length) {
    const chosen = new Set(example.initial_elements || []);
    const state = objective => ({...example,elements:[...chosen].sort((a,b)=>a-b),objective});
    sequence.push(publicFrame('Initial',state(null)));
    for (const [i,frame] of example.frames.entries()) {
      if (frame.remove!=null) chosen.delete(frame.remove);
      chosen.add(frame.add);
      sequence.push(publicFrame('Steps '+(i+1),state(frame.objective)));
    }
  } else if (example) sequence.push(publicFrame('Open Practice',example));
  for (const frame of sequence) frame.recorded = true;
  const frames = [...sequence,...snapshots,...results];
  const first = example || Object.values(stages)[0] || legacyPreviews[0]?.preview;
  if (!first || !frames.length) return null;
  const graph=!!first.vertex_order, ring=!!(first.difference_counts||first.signs);
  return {id:item.family_id,n:first.public_n,direction:item.direction,aspect:graph?2.4:ring?1:2.5,
    objective:{zh:graph?'Bandband':ring?'Discretional Energy':'Objective value'},
    note:{zh:graph?'vertex in line, arc is side and red arc is the longest edge of the width equal to the bandwidth.':ring?
      'The bright spot on the circle is the selected positive sign position, with red strings showing the most frequent error.':'Highlights mark the elements selected for public construction.'},
    frames};
}

async function atlasJSON(url) {
  const response = await fetch(url, {cache:'no-cache'});
  if (!response.ok) throw new Error('Unable to read ' + url + ' (' + response.status + ')');
  return response.json();
}

function checkOfficialFeed(feed) {
  if (feed?.schema_version !== 1 || !/^[a-f0-9]{64}$/.test(feed.revision) ||
      !feed.families || typeof feed.families !== 'object' || Array.isArray(feed.families)) throw Error('The official version format is invalid');
  const validTiers = tiers => Array.isArray(tiers) && tiers.every(t => Number.isInteger(t?.tier) && Number.isFinite(t.score));
  for (const row of Object.values(feed.families)) {
    if (!row?.results ||
        (row.model != null && (!Number.isFinite(row.model.score) || !validTiers(row.model.tiers))) ||
        !Array.isArray(row.baselines?.tiers) || row.baselines.tiers.some(t => !Array.isArray(t?.winners)) ||
        Object.values(row.results).some(r => !Number.isFinite(r?.score) || !validTiers(r.tiers)) ||
        !Array.isArray(row.author_leaderboard) || row.author_leaderboard.some(author =>
          !Number.isFinite(author?.score) || !row.results[author.best_result_id] ||
          !Array.isArray(author.result_ids) || author.result_ids.some(id => !row.results[id]))) {
      throw Error('The official version lacks complete grades or rankings');
    }
  }
  if (feed.model_leaderboard !== undefined && (!Array.isArray(feed.model_leaderboard) ||
      feed.model_leaderboard.some(row => !row?.scores || !Number.isFinite(row.mean_score) ||
        Object.values(row.scores).some(score => !Number.isFinite(score))))) {
    throw Error('Modellist format invalid');
  }
  return feed;
}

async function loadAtlasSnapshot() {
  const embedded = document.getElementById('pilot-snapshot');
  if (embedded) {
    const snapshot = JSON.parse(embedded.textContent);
    if (snapshot.config_pilot) Object.assign(snapshot,configAtlasFeeds(snapshot.config_pilot));
    return snapshot;
  }
  let snapshot;
  if (window.atlasCatalog) {
    snapshot = window.atlasCatalog;
    delete window.atlasCatalog;
    if (snapshot.agent_profiles) {
      snapshot.agent_options = snapshot.agent_options.map(([family_id,config_id,n]) => {
        const row = {...snapshot.agent_profiles[family_id],family_id,config_id,n};
        row.brief = [family_id,row.version,config_id,'agent.txt'].join('/');
        row.instruction = snapshot.agent_template.replace(/\{(\w+)\}/g, (_,field) => row[field]);
        return row;
      });
      delete snapshot.agent_profiles;
      delete snapshot.agent_template;
    } else if (snapshot.agent_lines) {
      for (const row of snapshot.agent_options) {
        row.instruction = row.instruction_lines.map(index => snapshot.agent_lines[index]).join('');
        delete row.instruction_lines;
      }
      delete snapshot.agent_lines;
    }
  } else {
    try { snapshot = await atlasJSON(document.body.dataset.snapshot); }
    catch { snapshot = await atlasJSON(document.body.dataset.snapshot); }
  }
  if (document.body.dataset.configPilot && snapshot.data_kind !== 'ui_fixture') {
    snapshot.loadingScores = true;
    return snapshot;
  }
  if (snapshot.data_kind !== 'ui_fixture' && document.body.dataset.official) {
    try { snapshot.official_feed = checkOfficialFeed(await atlasJSON(document.body.dataset.official)); }
    catch (error) { console.warn('Official data are not available for the time being',error); }
  }
  if (document.body.dataset.configPilot) {
    Object.assign(snapshot,configAtlasFeeds(await atlasJSON(document.body.dataset.configPilot)));
  }
  return snapshot;
}

function mergePublicScenes(row, family, official) {
  const scenes = [];
  const construct = sample => officialConstruction(row.family_id, sample, row.direction, row.witness_view);
  function add(scene, tag, label) {
    if (!scene) return;
    scenes.push({...scene,frames:scene.frames.map(frame=>({
      ...frame, aspect:scene.aspect, public_n:frame.public_n ?? scene.n, note:scene.note.zh,
      objective_label:scene.objective.zh, ...tag, stage:label || frame.stage
    }))});
  }
  if (official?.practice) {
    add(construct(official.practice), {official:true,official_verified:true}, 'Official Sol');
  }
  for (const sample of official?.reference_practice || []) {
    add(construct(sample), {reference_current:true},sample.source);
  }
  for (const result of Object.values(family.results)) {
    if (result.preview?.witness == null) continue;
    add(construct(result.preview), {resultId:result.result_id}, result.pr_number ? 'PR #'+result.pr_number : result.result_id);
  }
  const pilotScene = publicConstruction(row,family);
  if (pilotScene) {
    for (const frame of pilotScene.frames) {
      if (!METHOD_LABELS.has(frame.stage)) continue;
      if (official) frame.stage = 'Pilot ' + frame.stage;
      else frame.reference_current = true;
    }
    add(pilotScene,{});
  }
  // The archived shapes are independently verified public terminal states, at their own public n.
  const archive = window.FRAMES?.[row.family_id];
  if (archive) add({...archive,frames:archive.frames.map(frame=>({...frame,stage:'Archive '+frame.stage}))},{archived:true});
  if (!scenes.length) return null;
  return {...scenes[0],frames:scenes.flatMap(scene=>scene.frames)};
}
const METHOD_LABELS = new Set(['G','L','S','M']);

function publicAtlas(pilot, scoreInk) {
  const frames = Object.create(null), areas = new Map();
  const releases = new Map(pilot.competition_catalog.map(row=>[row.family_id,row]));
  const configs = pilot.config_feed;
  const items = (pilot.atlas_catalog || pilot.catalog).map(metadata => {
    const id = metadata.family_id, row = {...metadata,...releases.get(id)};
    const entry = pilot.official_feed?.families[id];
    const family = {...(pilot.families[id] || {results:{},author_leaderboard:[]})};
    if (entry) {
      family.results = entry.results;
      family.author_leaderboard = entry.author_leaderboard;
      family.baselines = {...family.baselines,tiers:entry.baselines.tiers};
    }
    const config = pilot.config_feeds?.[id] || (configs?.family_id === id ? configs : null);
    const configBest = config && configPilotStanding(config,'community')[0];
    const history = Boolean(configs && !config);
    const best = pilot.loadingScores ? null : configs ? config ? configBest?.total ?? null : null : family.author_leaderboard[0]?.score ?? null;
    // Use the same field label as the static catalogue and the filter, even for older aliases.
    if (!areas.has(row.area)) areas.set(row.area,{key:row.area,zh:row.area_name||row.area,en:row.area_en||row.area,count:0});
    const area = areas.get(row.area);
    area.count++;
    const official = entry ? {...entry,score:entry.model?.score ?? null} : null;
    const first = config?.configurations[0];
    const construction = first && !first.geometry ? configPilotScene(row,first) :
      (first && window.atlasOpening?.scenes[id]) || mergePublicScenes(row,family,official);
    if (construction) {
      for (const frame of construction.frames) {
        // Archived elements are shared with the historical reference. Keep its geometry immutable.
        frame.els = frame.els.map(el => el.t === 'dot' && el.c === 'on' ? {...el,ink:scoreInk(best)} : el);
      }
      frames[id] = construction;
    }
    return {id,zh:row.title_zh,en:row.title_en,briefZh:row.description,track:row.track,
      area:row.area,areaZh:area.zh,areaEn:area.en,direction:row.direction,score:best,official,row,family,config,history};
  });
  return {items,areas:[...areas.values()],frames};
}
