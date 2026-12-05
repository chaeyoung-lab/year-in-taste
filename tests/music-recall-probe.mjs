// Controlled upstream recall experiment. Never imported by production.
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {baseTitle,fold,groupedResults} from '../functions/lib/music-ranking.js';
import {parseQuery} from './music-ranking-candidate.mjs';

const norm=s=>fold(s).replace(/[・·]/g,'');
const match=(x,t)=>t.title.some(v=>norm(baseTitle(v))===norm(baseTitle(x.title)))&&t.artist.some(v=>norm(v)===norm(x.creator));
const credits=x=>(x['artist-credit']||[]).map(a=>(a.name||a.artist?.name||'')+(a.joinphrase||'')).join('');
const methods=['baseline','officialExact','releaseTitleBoost'];
function queries(raw){
 const {q,artist,baseline}=parseQuery(raw,'song');
 if(!q)throw Error('Empty query');
 const scope=artist?' AND artistname:('+artist+')':'';
 const exact='recording:"'+q+'"';
 return {baseline,officialExact:exact+' AND status:official AND (primarytype:album OR primarytype:single OR primarytype:ep)'+scope,releaseTitleBoost:'('+exact+'^4 OR recording:('+q+') OR ('+exact+' AND release:"'+q+'")^8)'+scope};
}
function measure(rows,c){
 const {q,artist}=parseQuery(c.q,'song'),ranked=groupedResults(rows,'song',q,artist);
 return {recall:c.targets.map(t=>rows.some(x=>match({title:x.title,creator:credits(x)},t))),ranks:c.targets.map(t=>{const i=ranked.findIndex(x=>match(x,t));return i<0?null:i+1}),top3:ranked.slice(0,3).map(x=>[x.title,x.creator])};
}
function summarize(rows){
 const paired=rows.filter(r=>methods.every(m=>r.methods[m].status===200&&r.methods[m].metrics));
 return {queries:rows.length,paired:paired.length,methods:Object.fromEntries(methods.map(m=>{
 const all=paired.flatMap(r=>r.methods[m].metrics.ranks),recall=paired.flatMap(r=>r.methods[m].metrics.recall);
 return [m,{targets:all.length,recalled:recall.filter(Boolean).length,hit1:all.filter(x=>x===1).length,hit3:all.filter(x=>x!==null&&x<=3).length,hit15:all.filter(x=>x!==null).length,failed:rows.filter(r=>!r.methods[m].metrics).length}];
 }))};
}
function selfTest(){
 const q=queries('Creep / Radiohead');assert(q.officialExact.endsWith(' AND artistname:(Radiohead)'));assert(q.releaseTitleBoost.includes('release:"Creep"'));assert(!queries('Creep').officialExact.includes('Radiohead'));
 const target={title:['Creep'],artist:['Radiohead']},row={id:'12345678-1234-1234-1234-123456789012',title:'Creep','artist-credit':[{name:'Radiohead'}]};
 assert.deepEqual(measure([row],{q:'Creep',targets:[target]}).ranks,[1]);
 assert.equal(summarize([]).paired,0);
 console.log('Recall probe self-test passed');
}
selfTest();if(process.argv.includes('--self-test'))process.exit(0);
const fixed=JSON.parse(await fs.readFile(new URL('./fixtures/music-search-benchmark.json',import.meta.url),'utf8')).filter(c=>c.kind==='song');
const target=(title,...artist)=>({title:[title],artist});
const holdout=[
 {q:'One',targets:[target('One','U2'),target('One','Metallica')]},
 {q:'Hello',targets:[target('Hello','Adele'),target('Hello','Lionel Richie')]},
 {q:'Dreams',targets:[target('Dreams','Fleetwood Mac'),target('Dreams','The Cranberries')]},
 {q:'Yesterday',targets:[target('Yesterday','The Beatles')]},
];
const pause=ms=>new Promise(r=>setTimeout(r,ms));
let last=0,cooldown=0;
async function search(query){
 await pause(Math.max(0,last+2200-Date.now(),cooldown-Date.now()));last=Date.now();
 const url='https://musicbrainz.org/ws/2/recording?'+new URLSearchParams({query,limit:'100',fmt:'json'});
 const start=performance.now(),controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
 try{
 const r=await fetch(url,{headers:{Accept:'application/json','User-Agent':'YearInTaste/0.6.7-recall-probe (https://github.com/chaeyoung-lab/year-in-taste)'},signal:controller.signal,redirect:'error'});
 const retry=r.headers.get('Retry-After');
 if([429,503].includes(r.status)){
 const ms=retry&&/^\d+$/.test(retry)?Number(retry)*1000:retry?Date.parse(retry)-Date.now():5000;
 cooldown=Date.now()+Math.max(5000,Number.isFinite(ms)?ms:5000);
 }
 let body=null;try{body=await r.json()}catch{}
 return {status:r.status,ms:Math.round(performance.now()-start),retryAfter:retry,rows:r.ok&&Array.isArray(body?.recordings)?body.recordings:null};
 }catch(e){return {status:null,ms:Math.round(performance.now()-start),error:e.name==='AbortError'?'timeout':'network_error',rows:null}}finally{clearTimeout(timer)}
}
const rows=[];
for(const [i,c] of [...fixed.map(c=>({...c,set:'fixed'})),...holdout.map(c=>({...c,set:'holdout'}))].entries()){
 const variants=queries(c.q),result={q:c.q,set:c.set,methods:{}};
 // Rotate order to reduce systematic request-order bias. Stop the entire probe on a long cooldown.
 for(const m of [...methods.slice(i%3),...methods.slice(0,i%3)]){
 const r=cooldown-Date.now()>30000?{status:null,rows:null,error:'long_cooldown'}:await search(variants[m]);
 result.methods[m]={...r,metrics:r.rows?measure(r.rows,c):null};
 }
 rows.push(result);
 console.log('RECALL '+JSON.stringify({...result,methods:Object.fromEntries(methods.map(m=>{const {rows,...rest}=result.methods[m];return [m,rest]}))}));
}
const summary={all:summarize(rows),fixed:summarize(rows.filter(r=>r.set==='fixed')),holdout:summarize(rows.filter(r=>r.set==='holdout'))};
console.log('RECALL_SUMMARY '+JSON.stringify(summary));
await fs.writeFile('music-recall-probe.json',JSON.stringify({measuredAt:new Date().toISOString(),summary,rows},null,2)+'\n');
if(!summary.all.paired)process.exitCode=1;
