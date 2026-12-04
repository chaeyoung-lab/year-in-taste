// Compare baseline and candidate using actual upstream rows, not mocked popularity.
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {baseTitle,fold,groupedResults} from '../functions/lib/music-ranking.js';
import {parseQuery,sampleIds,rankCandidate} from './music-ranking-candidate.mjs';
const cases=JSON.parse(await fs.readFile(new URL('./fixtures/music-search-benchmark.json',import.meta.url),'utf8'));
const id=n=>'12345678-1234-1234-1234-'+String(n).padStart(12,'0');
const row=(n,name,title='Creep')=>({id:id(n),title,'artist-credit':[{name}],score:100});
function selfTest(){
 const rows=[...Array.from({length:70},(_,i)=>row(i+1,'Noise '+i)),row(99,'Example'),row(100,'Example','Unrelated song')];
 const counts=new Map([[id(99),100000],[id(100),1000000]]);
 assert.equal(rankCandidate(rows,'song','Creep','',counts)[0].creator,'Example');
 assert.equal(rankCandidate(rows,'song','Creep','Noise 1',counts)[0].creator,'Noise 1');
 assert.equal(sampleIds(rows,'song').length,72);
 assert(parseQuery('Creep / Radiohead','song').candidate.endsWith(' AND artistname:(Radiohead)'));
 assert(parseQuery('Creep','song').candidate.includes('status:official'));
 assert.equal(rankCandidate([{...row(1,'Other','Diamond Life'),'primary-type':'Album'},{...row(2,'Sade','Diamond Life'),'primary-type':'Album'}],'album','Diamond Life','',new Map([[id(2),100000]]))[0].creator,'Sade');
 console.log('Candidate ranking self-test passed.');
}
selfTest();if(process.argv.includes('--self-test'))process.exit(0);
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const UA='YearInTaste/0.6.7-evaluation (https://github.com/chaeyoung-lab/year-in-taste)';
let last=0;
async function request(url,options={}){
 const elapsed=Date.now()-last;if(elapsed<1600)await pause(1600-elapsed);last=Date.now();
 const start=performance.now(),controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
 try{const r=await fetch(url,{...options,headers:{'User-Agent':UA,Accept:'application/json',...options.headers},signal:controller.signal,redirect:'error'});
 let body=null;try{body=await r.json()}catch(e){}
 return {status:r.status,ms:Math.round(performance.now()-start),retryAfter:r.headers.get('Retry-After'),body};
 }catch(e){return {status:null,ms:Math.round(performance.now()-start),error:e.name==='AbortError'?'timeout':'network_error'}}finally{clearTimeout(timer)}
}
async function withRetry(url,options){let r=await request(url,options);if([429,503].includes(r.status)){const delay=Math.max(3,Number(r.retryAfter)||3);if(delay<=15){await pause(delay*1000);const retry=await request(url,options);return {...retry,firstStatus:r.status,firstMs:r.ms}}}return r}
const compact=x=>({status:x.status,ms:x.ms,firstStatus:x.firstStatus,firstMs:x.firstMs,error:x.error,retryAfter:x.retryAfter});
async function mb(kind,query,limit){
 const entity=kind==='song'?'recording':kind==='album'?'release-group':'artist';
 const r=await withRetry('https://musicbrainz.org/ws/2/'+entity+'?'+new URLSearchParams({query,limit:String(limit),fmt:'json'}));
 return {...compact(r),rows:r.status===200&&Array.isArray(r.body?.[entity+'s'])?r.body[entity+'s']:null};
}
async function listeners(kind,ids){
 if(kind==='artist'||!ids.length)return {status:null,counts:new Map()};
 const type=kind==='song'?'recording':'release-group',key=kind==='song'?'recording_mbids':'release_group_mbids',itemKey=kind==='song'?'recording_mbid':'release_group_mbid';
 const r=await withRetry('https://api.listenbrainz.org/1/popularity/'+type,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({[key]:ids})});
 const wanted=new Set(ids),counts=new Map();if(r.status===200&&Array.isArray(r.body))for(const x of r.body)if(wanted.has(x?.[itemKey])&&Number.isSafeInteger(x.total_user_count)&&x.total_user_count>=0)counts.set(x[itemKey],x.total_user_count);
 return {...compact(r),counts};
}
const norm=s=>fold(s).replace(/[・·]/g,'').replace(/\s+/g,' ');
function match(x,t,kind){return t.title.some(y=>norm(kind==='song'?baseTitle(y):y)===norm(kind==='song'?baseTitle(x.title):x.title))&&(kind==='artist'||t.artist.some(a=>norm(a)===norm(x.creator)))}
const ranks=(items,c)=>c.targets.map(t=>{const i=items.findIndex(x=>match(x,t,c.kind));return i<0?null:i+1});
const rows=[];
for(const c of cases){
 const q=parseQuery(c.q,c.kind),b=await mb(c.kind,q.baseline,c.kind==='song'?100:15),v=q.candidate===q.baseline?b:await mb(c.kind,q.candidate,c.kind==='song'?100:50);
 const ids=[...new Set([...sampleIds(b.rows,c.kind),...sampleIds(v.rows,c.kind)])];const counts=new Map(),pop=[];
 // Keep each upstream batch bounded to 100; at most two batches per case.
 for(let i=0;i<ids.length&&i<200;i+=100){const r=await listeners(c.kind,ids.slice(i,i+100));for(const [k,n] of r.counts)counts.set(k,n);pop.push({...r,counts:undefined,known:r.counts.size})}
 const baseline=b.rows?groupedResults(b.rows,c.kind,q.q,q.artist,c.kind==='song'?counts:null):[],wider=b.rows?rankCandidate(b.rows,c.kind,q.q,q.artist,counts):[],candidate=v.rows?rankCandidate(v.rows,c.kind,q.q,q.artist,counts):[];
 const rr={q:c.q,kind:c.kind,baseline:ranks(baseline,c),wider:ranks(wider,c),candidate:ranks(candidate,c),baselineStatus:b.status,candidateStatus:v.status,baselineMs:b.ms,candidateMs:v.ms,baselineRecall:b.rows?ranks(b.rows.map(x=>({title:x.title||x.name,creator:(x['artist-credit']||[]).map(a=>(a.name||a.artist?.name||'')+(a.joinphrase||'')).join('')})),c).map(x=>x!==null):null,candidateRecall:v.rows?ranks(v.rows.map(x=>({title:x.title||x.name,creator:(x['artist-credit']||[]).map(a=>(a.name||a.artist?.name||'')+(a.joinphrase||'')).join('')})),c).map(x=>x!==null):null,popularity:pop,top3:{baseline:baseline.slice(0,3).map(x=>[x.title,x.creator]),candidate:candidate.slice(0,3).map(x=>[x.title,x.creator])}};
 console.log('COMPARE '+JSON.stringify(rr));rows.push({...rr,rawBaseline:b,rawCandidate:v,counts:[...counts],baselineItems:baseline,candidateItems:candidate});
}
const comparable=rows.filter(r=>r.baselineStatus===200&&r.candidateStatus===200&&r.rawBaseline.rows&&r.rawCandidate.rows);
const metrics=key=>{const a=comparable.flatMap(r=>r[key]);return {targets:a.length,hit1:a.filter(x=>x===1).length,hit3:a.filter(x=>x!==null&&x<=3).length,hit15:a.filter(x=>x!==null).length}};
const summary={queries:rows.length,comparable:comparable.length,baseline:metrics('baseline'),widerSameRows:metrics('wider'),candidate:metrics('candidate'),baseline429:rows.filter(r=>r.baselineStatus===429).length,candidate429:rows.filter(r=>r.candidateStatus===429).length,popularitySuccess:rows.flatMap(r=>r.popularity).filter(r=>r.status===200).length};
console.log('COMPARISON_SUMMARY '+JSON.stringify(summary));
await fs.writeFile('music-ranking-comparison.json',JSON.stringify({measuredAt:new Date().toISOString(),summary,rows},null,2)+'\n');
if(!comparable.length)process.exitCode=1;
