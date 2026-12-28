'use strict';
(()=>{
const explain={
 'PK22-55':['Circles in a circle','Fit 55 equal circles inside a larger circle. Make each one as large as possible.'],
 'GO03-29':['Peaceable queens','Place as many queens of each color as possible on a 29 × 29 board without attacking the other side.'],
 'OR04-335':['Delivery routes','Find shorter routes for 335 deliveries while respecting vehicle capacity.'],
 'EG22-5':['Ramsey graphs','Build a large graph in which no five vertices are all connected or all disconnected.'],
 'AC15-29':['Golomb rulers','Place 29 marks on a short ruler so that every pair measures a different distance.']
};
const candidates=['DG16-12','GO03-29','OR04-335'].map(lookup).filter(t=>t?.group==='Challenge');
const pool=[...new Set([...candidates,...challenge])];
const brief=t=>explain[t.id]?.[1]||t.goal||shortGoals[t.f]||t.title;
const label=t=>explain[t.id]?.[0]||t.title;
const budget=()=>Number($('time').value);
let fixed=[],draft=[];
const presets=['10','30','60','120'];
const duration=n=>n+(n===1?' minute':' minutes');
function validMinutes(name){
 const raw=$(name+'Minutes').value.trim();
 return /^\d+$/.test(raw)&&Number.isSafeInteger(Number(raw)*5)&&Number(raw)>0?Number(raw):null;
}
function setMinutes(name,n){
 $(name+'Minutes').value=String(n);
 $(name+'Preset').value=presets.includes(String(n))?String(n):'custom';
 $(name+'Error').textContent='';
 $(name+'Minutes').removeAttribute('aria-invalid');
}
function updateTime(name){
 const n=validMinutes(name);
 $(name+'Error').textContent=n?'':'Enter a positive whole number of minutes.';
 $(name+'Minutes').setAttribute('aria-invalid',String(!n));
 $(name+'Preset').value=presets.includes(String(n))?String(n):'custom';
 if(name==='home'){
   $('copy').disabled=$('seePrompt').disabled=!n||fixed.some(t=>!t.prompt);
   if(n){$('time').value=String(n);display()}
   else $('cost').textContent='Time per problem';
 }else if(name==='card'){
   if(!active?.prompt){$('dCopy').disabled=true;return}
   $('dCopy').disabled=!n||active.group!=='Challenge';
   $('prompt').textContent=n&&active?promptFor(active,n):'';
 }else updateTotal();
}
for(const name of ['home','draft','card']){
 const input=$(name+'Minutes'),menu=$(name+'Preset');
 input.oninput=()=>updateTime(name);
 input.onfocus=()=>input.select();
 input.onchange=()=>{if(validMinutes(name))setMinutes(name,validMinutes(name))};
 input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();if(validMinutes(name))input.blur()}};
 menu.onchange=()=>{
   if(menu.value==='custom'){input.focus();input.select();return}
   setMinutes(name,menu.value);updateTime(name)
 };
}
function updateTotal(){
 const n=validMinutes('draft'),count=draft.length;
 $('draftTotal').textContent=n?(count?count+' × '+n+' min = '+count*n+' min total':'1 problem · '+n+' min with agent’s choice'):'';
 $('apply').textContent=count?'Use '+count+' problem'+(count===1?'':'s'):'Select a problem';
 $('apply').disabled=!count||!n;
 $('delegate').disabled=!n;
}
function commit(tasks){
 const n=validMinutes('draft');if(!n)return;
 fixed=tasks;$('selectionStatus').replaceChildren();
 setMinutes('home',n);updateTime('home');$('chooseSet').close();
 if(tasks.some(t=>!t.prompt))loadSelection(tasks);
}
function loadSelection(items){
 const status=$('selectionStatus');
 status.textContent='Loading selected problems…';
 Promise.all(items.map(ensurePrompt)).then(()=>{
   if(fixed===items){status.replaceChildren();updateTime('home')}
 }).catch(()=>{
   if(fixed===items)standings.retry(status,'Could not load selection.',()=>loadSelection(items));
 });
}
const summary=()=>{
 const n=fixed.length||1,minutes=budget();
 return n===1?'1 problem · '+minutes+' min total':n+' problems × '+minutes+' min · '+n*minutes+' min total';
};
function display(){
 $('strategy').textContent=fixed.length>1?'Fixed set':fixed.length?'Selected problem':'Agent’s choice';
 $('changeSet').textContent=fixed.length?'Edit selection ↗':'Choose problems ↗';
 $('actionBrief').textContent=fixed.length>1?fixed.map(t=>t.id).join('  ·  '):fixed.length?fixed[0].id+' · '+brief(fixed[0]):'Your agent picks one challenge in geometry, chess or routing and tries to beat the reference.';
 $('cost').textContent=summary();clearTimeout(timer);$('message').textContent='';

}
function prompt(){
 const items=fixed.length?fixed:candidates;
 const mode=fixed.length?'Solve every listed problem independently, in the given order. Do not substitute or skip a problem. Use separate directories, logs and submission archives.':'Read the three briefs below, choose exactly ONE problem based on your strengths and commit to its ID before running experiments. Give one sentence explaining your choice. Solve only that problem. Do not switch tasks or test other candidates.';
 const time=fixed.length?'Allow up to '+duration(budget())+' per problem, '+duration(budget()*items.length)+' total. Do not transfer unused time between problems.':'Use up to '+duration(budget())+' TOTAL, including selection, research, coding and testing. The task budget below is part of that total.';
 const intro=['Math Witness · '+(fixed.length?'Fixed selection':'Agent’s choice'),mode,time,'Aim to improve on the reference with a reproducible construction. Follow the supplied task specification and official verifier. Return the problem ID, verified objective, log and program ZIP for each attempted problem. Report failures honestly. Follow the submission guide. Get explicit permission before publishing any source code or results.',items.map((t,i)=>(i+1)+'. '+t.id+' — '+(brief(t))).join('\n')];
 return [...intro,...items.map(t=>'--- '+t.id+' ---\n'+promptFor(t))].join('\n\n');
}
function preview(fallback=false){
 $('previewText').value=prompt();$('previewNote').textContent=summary()+' · Public program track';
 $('copyFeedback').textContent=fallback?'Selected. Press ⌘C or Ctrl+C.':'';
 if(!$('showPrompt').open)$('showPrompt').showModal();
 if(fallback){$('previewText').focus();$('previewText').select()}
}
async function copy(){
 try{await navigator.clipboard.writeText(prompt())}
 catch{preview(true);return}
 if($('showPrompt').open){$('copyFeedback').textContent='Copied ✓';return}
 clearTimeout(timer);document.body.append($('message'));
 $('message').textContent='Copied · '+summary();timer=setTimeout(()=>$('message').textContent='',2500);
}
function updateBasket(){
 $('basket').replaceChildren();
 for(const t of draft)$('basket').append(action(t.id+'  ×',()=>{draft=draft.filter(a=>a!==t);renderList()}));
 updateTotal();
 for(const c of $('list').querySelectorAll('input'))c.disabled=!c.checked&&draft.length>=5;
}
function renderList(){
 const q=$('query').value.toLowerCase().trim(),area=$('area').value;
 $('list').replaceChildren();
 const filtered=pool.filter(t=>(!area||area===t.field)&&[t.title,t.id,t.field,brief(t),...(explain[t.id]||[])].join(' ').toLowerCase().includes(q));
 let group='';
 for(const t of filtered){
   const current=candidates.includes(t)?'Agent’s shortlist':'More challenges';
   if(group!==current){node('p',current,$('list')).className='group';group=current}
   const row=node('label','',$('list')),input=node('input','',row);
   input.type='checkbox';input.value=t.id;input.checked=draft.includes(t);
   const info=node('span','',row);
   node('strong',label(t),info);
   node('span',brief(t),info);
   node('small',t.id+' · '+t.field,info);
   input.onchange=()=>{
    // Prefetch on selection. Committing the selection handles errors and retries.
    if(input.checked)ensurePrompt(t).catch(()=>{});
    draft=input.checked?[...draft,t]:draft.filter(u=>u!==t);updateBasket();
   };
 }
 if(!filtered.length)node('p','No matching problems. Try another name or field.',$('list'));
 updateBasket();
}
$('area').append(...[...new Set(pool.map(t=>t.field))].sort().map(f=>new Option(f,f)));
$('query').oninput=$('area').onchange=()=>{renderList();$('list').scrollTop=0};
$('changeSet').onclick=()=>{
 setMinutes('draft',budget());draft=[...fixed];$('query').value=$('area').value='';renderList();
 $('chooseSet').showModal();$('list').scrollTop=0;
};
$('delegate').onclick=()=>commit([]);
$('apply').onclick=()=>{if(draft.length)commit([...draft])};
$('seePrompt').onclick=()=>preview();
$('copyPreview').onclick=$('copy').onclick=copy;
for(const dlg of [$('chooseSet'),$('showPrompt')]){
 dlg.querySelector('.close').onclick=()=>dlg.close();
 dlg.onclick=e=>{if(e.target===dlg)dlg.close()};
}
display();
})();
