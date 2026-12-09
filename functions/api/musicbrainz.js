import {uuid,covers,normalize,groupedResults} from '../lib/music-ranking.js';
import {createPopularityClient} from '../lib/listenbrainz.js';
const popularity=createPopularityClient();
// Public, read-only MusicBrainz + Cover Art Archive adapter.
const ROOT='https://musicbrainz.org/ws/2/', CAA='https://coverartarchive.org/';
const UA='YearInTaste/0.7.0 (https://github.com/chaeyoung-lab/year-in-taste)';
const kinds={song:'recording',album:'release-group',artist:'artist'};
const json=(x,status=200,extra={})=>new Response(JSON.stringify(x),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':status===200?'public, max-age=300':'no-store','x-content-type-options':'nosniff',...extra}});
const MIN_INTERVAL=1100,QUEUE_WAIT=4000,METADATA_TIMEOUT=10000;
let active=false,last=0,pending=0,cooldownUntil=0,cooldownStatus=503;const cache=new Map();
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function retryDelay(value,now=Date.now()){if(value==null||!String(value).trim())return 3000;const v=String(value).trim(),ms=/^\d+$/.test(v)?Number(v)*1000:Date.parse(v)-now;return Number.isFinite(ms)?Math.max(1100,ms):3000}
function limited(source,upstreamStatus,retryAfter){return {status:429,code:'rate_limited',source,upstreamStatus,retryAfter:Math.max(1,Math.ceil(retryAfter/1000))}}
function cooling(){return limited('musicbrainz_cooldown',cooldownStatus,cooldownUntil-Date.now())}
async function fetchSafe(url,options,consume){
 const c=new AbortController(),timer=setTimeout(()=>c.abort(),10000);let res;
 try{res=await fetch(url,{...options,redirect:'manual',signal:c.signal});return await consume(res)}
 catch(e){if(c.signal.aborted)throw {code:'upstream_timeout'};throw e}
 finally{clearTimeout(timer);if(res?.body&&!res.bodyUsed&&!res.body.locked){try{await res.body.cancel()}catch(e){}}}
}
// Only scalar scheduling state is shared. Every request owns its own timers and I/O.
function checkCanceled(signal){if(signal?.aborted)throw {code:'upstream_timeout'}}
async function acquire(signal){
 const deadline=Date.now()+QUEUE_WAIT;
 while(true){
  checkCanceled(signal);
  const now=Date.now();
  if(cooldownUntil>now)throw cooling();
  if(now>=deadline)throw limited('musicbrainz_queue',null,MIN_INTERVAL);
  const spacing=Math.max(0,last+MIN_INTERVAL-now);
  if(!active&&!spacing){active=true;return}
  await sleep(Math.min(deadline-now,active?100:spacing));
 }
}
async function fetchMetadata(url,signal){
 const c=new AbortController(),abort=()=>c.abort();
 if(signal?.aborted)abort();else signal?.addEventListener('abort',abort,{once:true});
 const timer=setTimeout(abort,METADATA_TIMEOUT);
 try{
  checkCanceled(c.signal);
  const flight=fetch(url,{headers:{'User-Agent':UA,Accept:'application/json'},redirect:'manual',signal:c.signal});
  last=Date.now();const res=await flight;
  const retryAfter=res.headers.get('Retry-After'),delay=retryDelay(retryAfter);
  if([429,503].includes(res.status)){
   cooldownStatus=res.status;cooldownUntil=Date.now()+delay;
  }
  if(!res.ok){try{await res.body?.cancel()}catch(e){}return {status:res.status,retryAfter,delay}}
  const data=await res.json();checkCanceled(c.signal);
  return {status:res.status,data};
 }catch(e){if(c.signal.aborted)throw {code:'upstream_timeout'};throw e}
 finally{clearTimeout(timer);signal?.removeEventListener('abort',abort)}
}
async function mb(path,params,signal){
 const url=ROOT+path+'?'+new URLSearchParams({...params,fmt:'json'});
 const hit=cache.get(url);if(hit&&hit.until>Date.now())return hit.data;
 checkCanceled(signal);
 if(cooldownUntil>Date.now())throw cooling();if(pending>=8)throw limited('musicbrainz_queue',null,MIN_INTERVAL);pending++;
 try{
  for(let attempt=0;attempt<2;attempt++){
   await acquire(signal);
   let res;
   try{
    checkCanceled(signal);
    const again=cache.get(url);if(again&&again.until>Date.now())return again.data;
    res=await fetchMetadata(url,signal);
    if(res.status>=200&&res.status<300){
     if(cache.size>=128)cache.delete(cache.keys().next().value);
     cache.set(url,{data:res.data,until:Date.now()+300000});return res.data;
    }
   }finally{active=false}
   if([429,503].includes(res.status)){
    const delay=Math.max(0,cooldownUntil-Date.now());
    // Preserve the existing single short explicit retry policy; reacquire before retrying.
    if(attempt===0&&res.retryAfter!==null&&res.delay<=2500&&pending===1){const retryUntil=cooldownUntil;while(Date.now()<retryUntil){checkCanceled(signal);await sleep(Math.min(100,retryUntil-Date.now()))}continue}
    throw limited('musicbrainz_upstream',res.status,delay);
   }
   throw {status:res.status,code:res.status>=300&&res.status<400?'upstream_redirect':undefined};
  }
 }finally{pending--}
}
function queryText(q){return q.replace(/[+\-!(){}\[\]^"~*?:\\\/&|]/g,' ').replace(/\s+/g,' ').trim()}
function buildQuery(raw,kind){
 const field=kind==='song'?'recording':kind==='album'?'releasegroup':'artist';
 const parts=kind==='artist'?[raw]:raw.split(/\s+\/\s+|\s+\|\s*|\s+-\s+/);
 const q=queryText(parts[0]||'');if(!q)return null;
 const artist=queryText(parts.slice(1).join(' '));const titleQuery=kind==='song'?'('+field+':"'+q+'"^4 OR '+field+':('+q+'))':field+':('+q+')';return {q,artist,query:artist?titleQuery+' AND artistname:('+artist+')':titleQuery}
}
function allowedImage(u){return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&(u.hostname==='coverartarchive.org'||u.hostname==='archive.org'||u.hostname.endsWith('.archive.org'))}
async function image(path,size){
 const m=/^(group|release):(.+)$/.exec(path||'');if(!m||!uuid(m[2]))return json({error:'invalid_image'},400);
 let url=new URL(CAA+(m[1]==='group'?'release-group':'release')+'/'+m[2]+'/front-'+(size==='thumb'?'250':'500'));
 for(let i=0;i<5;i++){
 const result=await fetchSafe(url.toString(),{},async res=>{
 if(res.status>=300&&res.status<400)return {location:res.headers.get('location')};
 if(!res.ok)return {response:json({error:'image_unavailable'},res.status===404?404:502)};
 const mime=(res.headers.get('content-type')||'').split(';')[0];
 if(!['image/jpeg','image/png','image/webp'].includes(mime)||!res.body)return {response:json({error:'image_unavailable'},502)};
 const limit=5000000;if(Number(res.headers.get('content-length'))>limit)return {response:json({error:'image_too_large'},413)};
 const reader=res.body.getReader(),parts=[];let total=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>limit){await reader.cancel();return {response:json({error:'image_too_large'},413)}}parts.push(value)}}finally{reader.releaseLock()}
 return {response:new Response(new Blob(parts),{headers:{'content-type':mime,'cache-control':'public, max-age=86400','x-content-type-options':'nosniff'}})};
 });
 if(result.response)return result.response;if(!result.location)break;url=new URL(result.location,url);if(url.protocol==='http:')url.protocol='https:';if(!allowedImage(url))break;
 }return json({error:'image_unavailable'},502)
}
export async function onRequestGet({request}){
 const u=new URL(request.url),op=u.searchParams.get('op')||'search',kind=u.searchParams.get('kind')||'song';
 if(!Object.prototype.hasOwnProperty.call(kinds,kind))return json({error:'invalid_kind'},400);
 try{
 if(op==='image')return await image(u.searchParams.get('path'),u.searchParams.get('size'));
 if(op==='search'){const raw=u.searchParams.get('q')||'',parsed=buildQuery(raw,kind);if(!parsed||raw.length>120)return json({error:'invalid_query'},400);
 const data=await mb(kinds[kind],{query:parsed.query,limit:kind==='song'?'100':'15'},request.signal);const rows=data[kinds[kind]+'s']||[];
 let listeners=null;if(kind==='song'){const ids=groupedResults(rows,kind,parsed.q,parsed.artist,'candidates');if(ids.length>1){try{listeners=await popularity(ids,request.signal)}catch(e){/* Optional signal; preserve baseline search. */}}}
 return json({items:groupedResults(rows,kind,parsed.q,parsed.artist,listeners)})}
 if(op==='detail'){const id=u.searchParams.get('id');if(!uuid(id))return json({error:'invalid_id'},400);
 const inc=kind==='song'?'artist-credits+releases':kind==='album'?'artist-credits':'aliases';
 const data=await mb(kinds[kind]+'/'+id,{inc},request.signal);return json({item:normalize(data,kind),posters:covers(data,kind)})}
 return json({error:'invalid_operation'},400);
 }catch(e){const code=e?.status===429||e?.status===503?'rate_limited':e?.status===404?'not_found':e?.code||'upstream_unavailable';return json({error:code,...(code==='rate_limited'?{rateLimitSource:e?.source||'musicbrainz_upstream',...(Number.isInteger(e?.upstreamStatus)?{upstreamStatus:e.upstreamStatus}:{}),retryAfter:e?.retryAfter||3}:{})},code==='rate_limited'?429:code==='not_found'?404:502,code==='rate_limited'?{'Retry-After':String(e?.retryAfter||3)}:{})}
}
