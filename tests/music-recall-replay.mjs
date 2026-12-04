// Offline comparison of A+B candidate pools captured by the recall probe.
// No upstream requests, no production imports of this experiment.
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {baseTitle,fold,groupedResults,uuid} from '../functions/lib/music-ranking.js';
import {parseQuery} from './music-ranking-candidate.mjs';
const methods=['baseline','officialExact','union','fusion'];
const norm=s=>fold(s).replace(/[・·]/g,'');
const key=x=>baseTitle(x.title)+'|'+fold(x.creator);
const match=(x,t)=>t.title.some(v=>norm(baseTitle(v))===norm(baseTitle(x.title)))&&t.artist.some(v=>norm(v)===norm(x.creator));
function union(a,b){const m=new Map();for(const x of [...a,...b])if(uuid(x.id)&&!m.has(x.id))m.set(x.id,x);return [...m.values()]}
function fusion(a,b){
 const m=new Map();
 for(const items of [a,b])items.forEach((x,i)=>{const k=key(x),v=m.get(k)||{item:x,score:0};v.score+=1/(10+i+1);m.set(k,v)});
 return [...m.values()].sort((x,y)=>y.score-x.score||key(x.item).localeCompare(key(y.item))).slice(0,15).map(x=>x.item);
}
function evaluate(a,b,c){
 const {q,artist}=parseQuery(c.q,'song'),u=union(a,b);
 const baseline=groupedResults(a,'song',q,artist),officialExact=groupedResults(b,'song',q,artist);
 const sets={baseline,officialExact,union:groupedResults(u,'song',q,artist),fusion:fusion(baseline,officialExact)};
 const credits=x=>(x['artist-credit']||[]).map(v=>(v.name||v.artist?.name||'')+(v.joinphrase||'')).join('');
 const recall=rows=>c.targets.map(t=>rows.some(x=>match({title:x.title,creator:credits(x)},t)));
 const ranks=Object.fromEntries(methods.map(m=>[m,c.targets.map(t=>{const i=sets[m].findIndex(x=>match(x,t));return i<0?null:i+1})]));
 return {q:c.q,set:c.set,explicit:!!artist,counts:[a.length,b.length,u.length],recall:{baseline:recall(a),officialExact:recall(b),union:recall(u)},ranks,top3:Object.fromEntries(methods.map(m=>[m,sets[m].slice(0,3).map(x=>[x.title,x.creator])]))};
}
function summarize(rows){return {queries:rows.length,methods:Object.fromEntries(methods.map(m=>{
 const a=rows.flatMap(r=>r.ranks[m]),baseline=rows.flatMap(r=>r.ranks.baseline);
 return [m,{targets:a.length,hit1:a.filter(x=>x===1).length,hit3:a.filter(x=>x!==null&&x<=3).length,hit15:a.filter(x=>x!==null).length,gainedTop3:a.filter((x,i)=>x!==null&&x<=3&&(baseline[i]===null||baseline[i]>3)).length,lostTop3:a.filter((x,i)=>baseline[i]!==null&&baseline[i]<=3&&(x===null||x>3)).length}];
 })),recall:Object.fromEntries(['baseline','officialExact','union'].map(m=>[m,rows.flatMap(r=>r.recall[m]).filter(Boolean).length]))}}
function selfTest(){
 const a={id:'12345678-1234-1234-1234-123456789012',title:'Hurt','artist-credit':[{name:'Nine Inch Nails'}]},b={...a,id:'12345678-1234-1234-1234-123456789013','artist-credit':[{name:'Johnny Cash'}]};
 assert.equal(union([a],[a,b]).length,2);
 const r=evaluate([a],[b],{q:'Hurt',targets:[{title:['Hurt'],artist:['Nine Inch Nails']},{title:['Hurt'],artist:['Johnny Cash']}]});
 assert.deepEqual(r.recall.union,[true,true]);assert.equal(summarize([r]).methods.union.hit3,2);
 console.log('Recall replay self-test passed');
}
selfTest();if(process.argv.includes('--self-test'))process.exit(0);
const file=process.argv[2];if(!file)throw Error('Pass captured music-recall-probe.json');
const data=JSON.parse(await fs.readFile(file,'utf8'));
const fixed=JSON.parse(await fs.readFile(new URL('./fixtures/music-search-benchmark.json',import.meta.url),'utf8')).filter(c=>c.kind==='song').map(c=>({...c,set:'fixed'}));
const holdout=[['One','U2','Metallica'],['Hello','Adele','Lionel Richie'],['Dreams','Fleetwood Mac','The Cranberries'],['Yesterday','The Beatles']].map(([q,...artists])=>({q,set:'holdout',targets:artists.map(artist=>({title:[q],artist:[artist]}))}));
const rows=[];
for(const c of [...fixed,...holdout]){
 const r=data.rows.find(x=>x.q===c.q&&x.set===c.set),a=r?.methods?.baseline,b=r?.methods?.officialExact;
 if(a?.status!==200||b?.status!==200||!Array.isArray(a.rows)||!Array.isArray(b.rows))continue;
 const result=evaluate(a.rows,b.rows,c);rows.push(result);console.log('RECALL_REPLAY '+JSON.stringify(result));
}
const summary={sourceMeasuredAt:data.measuredAt,excludedQueries:fixed.length+holdout.length-rows.length,all:summarize(rows),fixed:summarize(rows.filter(r=>r.set==='fixed')),holdout:summarize(rows.filter(r=>r.set==='holdout')),explicit:summarize(rows.filter(r=>r.explicit)),unqualified:summarize(rows.filter(r=>!r.explicit))};
console.log('RECALL_REPLAY_SUMMARY '+JSON.stringify(summary));
await fs.writeFile('music-recall-replay.json',JSON.stringify({summary,rows},null,2)+'\n');
if(!rows.length)process.exitCode=1;
