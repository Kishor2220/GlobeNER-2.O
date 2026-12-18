import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { once } from 'node:events';
import { createServer } from 'node:net';

const socket = createServer().listen(0,'127.0.0.1');
await once(socket,'listening');
const address = socket.address();
assert(address && typeof address === 'object');
const port = address.port;
await new Promise<void>(resolve => socket.close(()=>resolve()));
const url = 'http://127.0.0.1:'+port;
const child = spawn(process.execPath, ['--import','tsx','server.ts','--production'], {
  env:{...process.env, PORT:String(port), DB_PATH:':memory:',HOST_BIND:'127.0.0.1'}, stdio:'inherit'
});
async function api(path:string, body?:any, expected=200) {
  const response = await fetch(url+'/api/'+path, {
    ...(body instanceof FormData ? {method:'POST', body} :
      body ? {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)} : {}),
    signal: AbortSignal.timeout(30000)
  });
  const result = await response.json();
  assert.equal(response.status,expected,path+' '+JSON.stringify(result).slice(0,180));
  return result;
}
try {
  for(let i=0;i<180;i++){
    assert.equal(child.exitCode, null,'server exited early');
    const health=await fetch(url+'/health').then(r=>r.json()).catch(()=>null);
    if(health?.status==='healthy') break;
    if(health?.services.model==='FAIL') throw Error('Model missing. Run npm run download:model');
    await delay(250);
  }
  assert.equal((await api('health')).services.model,'OK');
  assert.match(await (await fetch(url)).text(),/GlobeNER/);
  const text='Barack Obama visited Berlin. Apple Inc. opened a store in Mumbai. Contact demo@example.com';
  const sample=await api('analyze',{text});
  console.log('Entities:',sample.entities.map((e:any)=>[e.text,e.label]));
  for(const label of ['PER','ORG','LOC','EMAIL']) assert(sample.entities.some((e:any)=>e.label===label),label);
  for(const e of sample.entities) assert.equal(text.slice(e.start,e.end),e.text);
  await api('analyze',{text:'  '},400);
  const batch=await api('batch-extract',{texts:['Total: ₹೧೨೫೦','Total: ₹१२५०']});
  for(const row of batch.results) assert(row.entities.some((e:any)=>e.label==='MONEY' && e.text.includes('1250')));
  await api('batch-extract',{texts:Array(51).fill('test')},400);
  for(const [name,data] of [['sample.txt',text],['sample.csv','name,email\nAli,demo@example.com'],['sample.json',JSON.stringify([text])]]){
    const body=new FormData();
    body.set('file',new Blob([data]),name);
    const upload=await api('upload',body);
    assert(upload.entities.some((e:any)=>e.label==='EMAIL'),name);
  }
  const report=await api('analytics');
  assert.equal(report.total_processed,6);
  assert(report.relationships.nodes.length && report.relationships.links.length);
  assert((await api('alerts')).length && (await api('behavior')).length);
  const indic=await api('analyze',{text:'Narendra Modi visited New Delhi.',confidenceThreshold:0});
  assert(indic.entities.some((e:any)=>e.label==='PER' && e.text==='Narendra Modi'));
  assert(indic.entities.some((e:any)=>e.label==='LOC' && e.text==='New Delhi'));
  const repeated=await api('analyze',{text:'London is a city. London hosted the event.'});
  assert.deepEqual(repeated.entities.filter((e:any)=>e.text==='London').map((e:any)=>e.start),[0,18]);
  const evaluation=await api('evaluate',{dataset:[]});
  assert.equal(evaluation.metrics.documents,4);
  assert(Number.isFinite(evaluation.metrics.f1));
  console.log('Sample metrics:',evaluation.metrics);
  console.log('PASS: UI entry, offline NER, Unicode digits, validation, batch, files, SQLite, analytics, graph, alerts and evaluation');
} finally {
  child.kill();
}
