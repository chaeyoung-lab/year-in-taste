import {uuid,covers,normalize,groupedResults} from '../lib/music-ranking.js';
import {createPopularityClient} from '../lib/listenbrainz.js';
const popularity=createPopularityClient();
// Public, read-only MusicBrainz + Cover Art Archive adapter.
const ROOT='https://musicbrainz.org/ws/2/', CAA='https://coverartarchive.org/';
const UA='YearInTaste/0.6.6 (https://github.com/chaeyoung-lab/year-in-taste)';
const kinds={song:'recording',album:'release-group',artist:'artist'};
const json=(x,status=200,extra={})=>new Response(JSON.stringify(x),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':status===200?'public, max-age=300':'no-store','x-content-type-options':'nosniff',...extra}});
let queue=Promise.resolve(),last=0,pending=0,cooldownUntil=0,cooldownStatus=503;const cache=new Map();
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function retryDelay(value,now=Date.now()){if(value==null||!String(value).trim())return 3000;const v=String(value).trim(),ms=/^\d+$/.test(v)?Number(v)*1000:Date.parse(v)-now;return Number.isFinite(ms)?Math.max(1100,ms):3000}
function limited(source,upstreamStatus,retryAfter){return {status:429,code:'rate_limited',source,upstreamStatus,retryAfter:Math.max(1,Math.ceil(retryAfter/1000))}}
function cooling(){return limited('musicbrainz_cooldown',cooldownStatus,cooldownUntil-Date.now())}
async function fetchSafe(url,options={}){const c=new AbortController(),timer=setTimeout(()=>c.abort(),10000);try{return await fetch(url,{...options,redirect:'manual',signal:c.signal})}catch(e){if(c.signal.aborted)throw {code:'upstream_timeout'};throw e}finally{clearTimeout(timer)}}
async function mb(path,params){
 const url=ROOT+path+'?'+new URLSearchParams({...params,fmt:'json'});
 const hit=cache.get(url);if(hit&&hit.until>Date.now())return hit.data;
 if(cooldownUntil>Date.now())throw cooling();if(pending>=8)throw limited('musicbrainz_queue',null,1100);pending++;
 const task=queue.then(async()=>{const again=cache.get(url);if(again&&again.until>Date.now())return again.data;
 if(cooldownUntil>Date.now())throw cooling();
 const wait=Math.max(0,last+1100-Date.now());if(wait)await sleep(wait);last=Date.now();
 let res=await fetchSafe(url,{headers:{'User-Agent':UA,Accept:'application/json'}});
 if([429,503].includes(res.status)){const delay=retryDelay(res.headers.get('Retry-After'));cooldownStatus=res.status;cooldownUntil=Date.now()+delay;
 // Retry once only when explicitly permitted by a short upstream Retry-After, and no other work is queued.
 if(res.headers.has('Retry-After')&&delay<=2500&&pending===1){try{await res.body?.cancel()}catch(e){}await sleep(delay);last=Date.now();res=await fetchSafe(url,{headers:{'User-Agent':UA,Accept:'application/json'}});if(res.ok)cooldownUntil=0;else if([429,503].includes(res.status)){cooldownStatus=res.status;cooldownUntil=Date.now()+retryDelay(res.headers.get('Retry-After'))}}
 if([429,503].includes(res.status))throw limited('musicbrainz_upstream',res.status,cooldownUntil-Date.now());
 }
 if(!res.ok)throw {status:res.status,code:res.status>=300&&res.status<400?'upstream_redirect':undefined};
 const data=await res.json();if(cache.size>=128)cache.delete(cache.keys().next().value);cache.set(url,{data,until:Date.now()+300000});return data;});
 queue=task.catch(()=>{});try{return await task}finally{pending--}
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
 for(let i=0;i<5;i++){const res=await fetchSafe(url.toString());if(res.status>=300&&res.status<400){const loc=res.headers.get('location');if(!loc)break;url=new URL(loc,url);if(url.protocol==='http:')url.protocol='https:';if(!allowedImage(url))break;continue}
 if(!res.ok)return json({error:'image_unavailable'},res.status===404?404:502);
 const mime=(res.headers.get('content-type')||'').split(';')[0];if(!['image/jpeg','image/png','image/webp'].includes(mime))break;
 const limit=5000000;if(Number(res.headers.get('content-length'))>limit)return json({error:'image_too_large'},413);
 if(!res.body)return json({error:'image_unavailable'},502);
 const reader=res.body.getReader(),parts=[];let total=0;while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>limit){await reader.cancel();return json({error:'image_too_large'},413)}parts.push(value)}
 return new Response(new Blob(parts),{headers:{'content-type':mime,'cache-control':'public, max-age=86400','x-content-type-options':'nosniff'}});
 }return json({error:'image_unavailable'},502)
}
export async function onRequestGet({request}){
 const u=new URL(request.url),op=u.searchParams.get('op')||'search',kind=u.searchParams.get('kind')||'song';
 if(!Object.prototype.hasOwnProperty.call(kinds,kind))return json({error:'invalid_kind'},400);
 try{
 if(op==='image')return await image(u.searchParams.get('path'),u.searchParams.get('size'));
 if(op==='search'){const raw=u.searchParams.get('q')||'',parsed=buildQuery(raw,kind);if(!parsed||raw.length>120)return json({error:'invalid_query'},400);
 const data=await mb(kinds[kind],{query:parsed.query,limit:kind==='song'?'100':'15'});const rows=data[kinds[kind]+'s']||[];
 let listeners=null;if(kind==='song'){const ids=groupedResults(rows,kind,parsed.q,parsed.artist,'candidates');if(ids.length>1){try{listeners=await popularity(ids,request.signal)}catch(e){/* Optional signal; preserve baseline search. */}}}
 return json({items:groupedResults(rows,kind,parsed.q,parsed.artist,listeners)})}
 if(op==='detail'){const id=u.searchParams.get('id');if(!uuid(id))return json({error:'invalid_id'},400);
 const inc=kind==='song'?'artist-credits+releases':kind==='album'?'artist-credits':'aliases';
 const data=await mb(kinds[kind]+'/'+id,{inc});return json({item:normalize(data,kind),posters:covers(data,kind)})}
 return json({error:'invalid_operation'},400);
 }catch(e){const code=e?.status===429||e?.status===503?'rate_limited':e?.status===404?'not_found':e?.code||'upstream_unavailable';return json({error:code,...(code==='rate_limited'?{rateLimitSource:e?.source||'musicbrainz_upstream',...(Number.isInteger(e?.upstreamStatus)?{upstreamStatus:e.upstreamStatus}:{}),retryAfter:e?.retryAfter||3}:{})},code==='rate_limited'?429:code==='not_found'?404:502,code==='rate_limited'?{'Retry-After':String(e?.retryAfter||3)}:{})}
}
