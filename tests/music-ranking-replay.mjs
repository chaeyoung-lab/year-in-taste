// Offline replay of captured public upstream responses. No network requests.
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {baseTitle,fold,groupedResults} from '../functions/lib/music-ranking.js';
import {parseQuery,rankCandidate} from './music-ranking-candidate.mjs';
const norm=s=>fold(s).replace(/[・·]/g,'').replace(/\s+/g,' ');
function match(item,t,kind){return t.title.some(x=>norm(kind==='song'?baseTitle(x):x)===norm(kind==='song'?baseTitle(item.title):item.title))&&(kind==='artist'||t.artist.some(a=>norm(a)===norm(item.creator)))}
const rank=(items,t,kind)=>{const i=items.findIndex(x=>match(x,t,kind));return i<0?null:i+1};
function union(a,b){const rows=new Map();for(const x of [...a,...b])if(x?.id&&!rows.has(x.id))rows.set(x.id,x);return [...rows.values()]}
function fusion(a,b,kind){
 const scores=new Map();const key=x=>kind==='song'?baseTitle(x.title)+'|'+fold(x.creator):x.id;
 for(const [items,weight] of [[a,1],[b,1]])items.forEach((item,i)=>{const k=key(item),r=scores.get(k)||{item,score:0};r.score+=weight/(10+i+1);scores.set(k,r)});
 return [...scores.values()].sort((x,y)=>y.score-x.score||String(x.item.id).localeCompare(String(y.item.id))).slice(0,15).map(x=>x.item);
}
function selfTest(){
 assert.deepEqual(union([{id:'x',score:10}],[{id:'x',score:20},{id:'y'}]),[{id:'x',score:10},{id:'y'}]);
 const a={id:'a',title:'Hurt',creator:'Nine Inch Nails'},b={id:'b',title:'Hurt',creator:'Johnny Cash'};
 assert.equal(fusion([a,b],[b], 'song')[0].id,'b');
 assert.equal(fusion([a],[{...a,id:'c',title:'Hurt (Live)'}],'song').length,1);
 console.log('Offline replay self-test passed.');
}
selfTest();if(process.argv.includes('--self-test'))process.exit(0);
const input=process.argv[2];if(!input)throw Error('Pass music-ranking-comparison.json from a completed live run');
const data=JSON.parse(await fs.readFile(input,'utf8'));
const cases=JSON.parse(await fs.readFile(new URL('./fixtures/music-search-benchmark.json',import.meta.url),'utf8'));
const rows=[];
for(const r of data.rows){
 const c=cases.find(x=>x.q===r.q&&x.kind===r.kind);if(!c||!Array.isArray(r.rawBaseline?.rows)||!Array.isArray(r.rawCandidate?.rows)||r.baselineStatus!==200||r.candidateStatus!==200)continue;
 const q=parseQuery(c.q,c.kind),counts=new Map(r.counts),a=r.rawBaseline.rows,b=r.rawCandidate.rows,u=union(a,b);
 const baseline=groupedResults(a,c.kind,q.q,q.artist,c.kind==='song'?counts:null);
 const candidate=rankCandidate(b,c.kind,q.q,q.artist,counts);
 const unionBaseline=groupedResults(u,c.kind,q.q,q.artist,c.kind==='song'?counts:null);
 const unionCandidate=rankCandidate(u,c.kind,q.q,q.artist,counts);
 const fused=fusion(baseline,candidate,c.kind);
 const albumOnly=c.kind==='album'?rankCandidate(a,c.kind,q.q,q.artist,counts):baseline;
 const sets={baseline,candidate,unionBaseline,unionCandidate,fused,albumOnly};
 const result={q:c.q,kind:c.kind,candidateCounts:{a:a.length,b:b.length,union:u.length},ranks:Object.fromEntries(Object.entries(sets).map(([k,items])=>[k,c.targets.map(t=>rank(items,t,c.kind))])),top3:Object.fromEntries(Object.entries(sets).map(([k,items])=>[k,items.slice(0,3).map(x=>[x.title,x.creator])]))};
 console.log('REPLAY '+JSON.stringify(result));rows.push(result);
}
const methods=['baseline','candidate','unionBaseline','unionCandidate','fused','albumOnly'];
function summarize(subset){return Object.fromEntries(methods.map(k=>{const a=subset.flatMap(r=>r.ranks[k]);return [k,{targets:a.length,hit1:a.filter(x=>x===1).length,hit3:a.filter(x=>x!==null&&x<=3).length,hit15:a.filter(x=>x!==null).length}]}))}
const summary={sourceMeasuredAt:data.measuredAt,pairedQueries:rows.length,all:summarize(rows),song:summarize(rows.filter(r=>r.kind==='song')),album:summarize(rows.filter(r=>r.kind==='album'))};
console.log('REPLAY_SUMMARY '+JSON.stringify(summary));
await fs.writeFile('music-ranking-replay.json',JSON.stringify({summary,rows},null,2)+'\n');
if(!rows.length)process.exitCode=1;
