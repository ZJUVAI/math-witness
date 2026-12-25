const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=name=>fs.readFileSync(__dirname+'/../docs/'+name,'utf8');
const tasks=JSON.parse(read('data.js').split(' = ').slice(1).join(' = ').trim().slice(0,-1)).tasks.filter(t=>t.group==='Challenge');
const app=read('app.js');
const promptFor=vm.runInNewContext(app.slice(app.indexOf('const promptFor='),app.indexOf('const options='))+'\npromptFor');
assert(tasks.length);
for(const t of tasks)for(const n of [1,10,37,60]){
 const p=promptFor(t,n),header='Research budget: '+n+' '+(n===1?'minute':'minutes')+' for research, coding and testing.';
 assert(p.includes(header),t.id);
 for(const text of ['Research budget:', 'globally optimal','alternative approaches','best verified construction','Do not deliberately idle'])assert.equal(p.split(text).length,2,t.id);
 assert.equal(p.replace(/Research budget:[\s\S]*?consume time\.\n/,'Research budget: 10 minutes for research, coding and testing.'),t.prompt,t.id);
}
console.log('MW-2 passed',tasks.length,'challenges × 4 budgets');
