// Live benchmark against the deployed public API. No credentials, private drafts, or personal listening history.
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {baseTitle,fold} from '../functions/lib/music-ranking.js';
const CASES=new URL('./fixtures/music-search-benchmark.json',import.meta.url);
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const normalize=x=>fold(x).replace(/[・·]/g,'').replace(/\s+/g,' ');
function matches(item,target,kind){
 const title=kind==='song'?baseTitle(item.title):item.title;
 return target.title.some(x=>normalize(kind==='song'?baseTitle(x):x)===normalize(title))
 &&(kind==='artist'||target.artist.some(x=>normalize(x)===normalize(item.creator)));
}
function rank(items,target,kind){const i=items.findIndex(x=>matches(x,target,kind));return i<0?null:i+1}
function percentile(values,p){if(!values.length)return null;const sorted=[...values].sort((a,b)=>a-b);return sorted[Math.max(0,Math.ceil(sorted.length*p)-1)]}
function summarize(rows){
 const ok=rows.filter(r=>r.ok),targets=ok.flatMap(r=>r.targets),all=rows.reduce((n,r)=>n+r.targets.length,0),ranked=targets.filter(t=>t.rank!=null);
 const checks=rows.flatMap(r=>r.covers||[]),measured=checks.filter(c=>c.state==='available'||c.state==='unavailable'),pct=(n,d)=>d?Math.round(10000*n/d)/100:null;
 return {queries:rows.length,successfulQueries:ok.length,failedQueries:rows.length-ok.length,targetCount:all,scoredTargets:targets.length,hit1:pct(targets.filter(t=>t.rank===1).length,targets.length),hit3:pct(targets.filter(t=>t.rank!=null&&t.rank<=3).length,targets.length),hit15:pct(ranked.length,targets.length),endToEndHit3:pct(targets.filter(t=>t.rank!=null&&t.rank<=3).length,all),queryAnyHit3:pct(ok.filter(r=>r.targets.some(t=>t.rank!=null&&t.rank<=3)).length,ok.length),queryAllHit3:pct(ok.filter(r=>r.targets.every(t=>t.rank!=null&&t.rank<=3)).length,ok.length),latencyMs:{p50:percentile(ok.map(r=>r.ms),.5),p95:percentile(ok.map(r=>r.ms),.95)},rateLimits:Object.fromEntries([...new Set(rows.filter(r=>r.status===429).map(r=>r.rateLimitSource||'unknown'))].map(k=>[k,rows.filter(r=>r.status===429&&(r.rateLimitSource||'unknown')===k).length])),cover:{checked:checks.length,conclusive:measured.length,available:measured.filter(c=>c.state==='available').length,availablePct:pct(measured.filter(c=>c.state==='available').length,measured.length),inconclusive:checks.length-measured.length}};
}
function selfTest(){
 assert(matches({title:'Smooth Operator (Live)',creator:'Sade'},{title:['Smooth Operator'],artist:['Sade']},'song'));
 assert(!matches({title:'Smooth Operator',creator:'Other'},{title:['Smooth Operator'],artist:['Sade']},'song'));
 assert(matches({title:'プラスティック・ラブ',creator:'竹内まりや'},{title:['プラスティックラブ'],artist:['竹内まりや']},'song'));
 assert.equal(rank([{title:'X',creator:'A'}],{title:['Y'],artist:['A']},'song'),null);
 assert.equal(percentile([9,1,5],.95),9);
 const r=summarize([{ok:true,ms:100,targets:[{rank:1},{rank:null}],covers:[{state:'available'},{state:'inconclusive'}]},{ok:false,targets:[{rank:null}]}]);
 assert.equal(r.hit3,50);assert.equal(r.endToEndHit3,33.33);assert.equal(r.cover.availablePct,100);assert.equal(summarize([]).hit3,null);
 console.log('Benchmark metric self-test passed.');
}
if(process.argv.includes('--self-test')){selfTest();process.exit(0)}
selfTest();
const cases=JSON.parse(await fs.readFile(CASES,'utf8'));
const base=new URL(process.env.YIT_BENCHMARK_BASE||'https://year-in-taste.pages.dev/');
if(base.protocol!=='https:'&&base.hostname!=='localhost'&&base.hostname!=='127.0.0.1')throw Error('HTTPS required for non-local benchmarks');
const output=process.env.YIT_BENCHMARK_OUTPUT||'music-search-benchmark-result.json';
async function request(params,timeout=20000){
 const url=new URL('/api/musicbrainz',base);url.search=new URLSearchParams(params);
 const start=performance.now(),controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout);
 try{const r=await fetch(url,{signal:controller.signal,redirect:'error',headers:{Accept:params.op==='image'?'image/*':'application/json'}});
 const mime=(r.headers.get('content-type')||'').split(';')[0];let body=null,validImage=false;
 if(params.op==='image'){if(r.ok&&['image/jpeg','image/png','image/webp'].includes(mime)){const b=new Uint8Array(await r.arrayBuffer());validImage=mime==='image/jpeg'?b[0]===255&&b[1]===216:mime==='image/png'?b[0]===137&&b[1]===80&&b[2]===78&&b[3]===71:b.length>=12&&String.fromCharCode(...b.slice(0,4))==='RIFF'&&String.fromCharCode(...b.slice(8,12))==='WEBP'}else await r.body?.cancel()}else{try{body=await r.json()}catch(e){}}
 return {status:r.status,ms:Math.round(performance.now()-start),cache:r.headers.get('X-YIT-Cache'),mime,body,validImage};
 }catch(e){return {status:null,ms:Math.round(performance.now()-start),error:e.name==='AbortError'?'timeout':'network_error'}}finally{clearTimeout(timer)}
}
const coverCache=new Map();
async function coverCheck(item){
 const paths=[...new Set([item.poster,...(Array.isArray(item.posters)?item.posters:[])].filter(x=>typeof x==='string'&&/^(group|release):[0-9a-f-]{36}$/i.test(x)))].slice(0,3);
 const attempts=[];let uncertain=false;
 for(const path of paths){
  let r=coverCache.get(path);if(!r){r=await request({op:'image',path,size:'thumb'},10000);coverCache.set(path,r);await pause(300)}
  attempts.push({path,status:r.status,ms:r.ms,validImage:r.validImage||false,error:r.error});
  if(r.validImage)return {id:item.id,state:'available',attempts};
  if(r.status!==404&&r.status!==410&&!(r.status===200&&!r.validImage))uncertain=true;
 }
 return {id:item.id,state:uncertain?'inconclusive':'unavailable',attempts};
}
const rows=[];
for(const c of cases){
 const r=await request({op:'search',kind:c.kind,q:c.q,type:'music'});const ok=r.status===200&&Array.isArray(r.body?.items),items=ok?r.body.items:[];
 const targets=c.targets.map(t=>({...t,rank:rank(items,t,c.kind)})),covers=[];
 // Probe the first returned work and the first matched target; artist photos are unsupported.
 if(ok&&c.kind!=='artist'){const indices=new Set([0,...targets.filter(t=>t.rank!=null).map(t=>t.rank-1)]);for(const i of [...indices].slice(0,3)){if(items[i])covers.push(await coverCheck(items[i]))}}
 const row={...c,targets,ok,status:r.status,ms:r.ms,cache:r.cache,error:ok?null:r.error||r.body?.error||'invalid_response',rateLimitSource:r.body?.rateLimitSource||null,upstreamStatus:r.body?.upstreamStatus||null,retryAfter:r.body?.retryAfter||null,items,covers};rows.push(row);
 console.log(JSON.stringify({q:c.q,kind:c.kind,ok,status:r.status,ms:r.ms,cache:r.cache,rateLimitSource:row.rateLimitSource,upstreamStatus:row.upstreamStatus,retryAfter:row.retryAfter,ranks:targets.map(t=>t.rank),top3:items.slice(0,3).map(x=>[x.title,x.creator]),covers:covers.map(c=>c.state)}));
 await pause(1400);
}
const warm=[];
for(const c of cases.slice(0,3)){const r=await request({op:'search',kind:c.kind,q:c.q,type:'music'});warm.push({q:c.q,status:r.status,ms:r.ms,cache:r.cache});await pause(1400)}
const result={version:1,base:base.origin,measuredAt:new Date().toISOString(),method:'Live public API; cold cache not guaranteed; exact normalized title and artist aliases; target-level metrics among successful requests plus end-to-end denominator; thumb coverage on sampled results',summary:summarize(rows),byKind:Object.fromEntries([...new Set(cases.map(x=>x.kind))].map(k=>[k,summarize(rows.filter(r=>r.kind===k))])),warm,rows};
await fs.writeFile(output,JSON.stringify(result,null,2)+'\n');
console.log('BENCHMARK_SUMMARY '+JSON.stringify(result.summary));console.log('BENCHMARK_BY_KIND '+JSON.stringify(result.byKind));console.log('BENCHMARK_WARM '+JSON.stringify(warm));
if(process.env.GITHUB_STEP_SUMMARY)await fs.appendFile(process.env.GITHUB_STEP_SUMMARY,'## Live music search benchmark\n\n\`\`\`json\n'+JSON.stringify(result.summary,null,2)+'\n\`\`\`\n');
if(!result.summary.successfulQueries)process.exitCode=1;
