// Read-only Open Library adapter. No API key required.
const ROOT='https://openlibrary.org',COV='https://covers.openlibrary.org';
const UA='YearInTaste/0.5.6 (https://github.com/chaeyoung-lab/year-in-taste)';
function userAgent(env){const contact=typeof env?.OPENLIBRARY_CONTACT_EMAIL==='string'?env.OPENLIBRARY_CONTACT_EMAIL.trim():'';return /^[^\s@()<>\x00-\x1f]+@[^\s@()<>\x00-\x1f]+\.[^\s@()<>\x00-\x1f]+$/.test(contact)&&contact.length<=254?'YearInTaste/0.5.6 ('+contact+')':UA}
const workId=x=>/^OL[1-9]\d{0,11}W$/.test(x||''),authorId=x=>/^OL[1-9]\d{0,11}A$/.test(x||'');
const idOf=x=>String(x||'').split('/').pop();
const str=(x,n=160)=>typeof x==='string'?x.slice(0,n):'';
const yr=x=>{let y=Number(x);return Number.isInteger(y)&&y>=1000&&y<=2200?y:null};
const cover=x=>Number.isSafeInteger(x)&&x>0?'book:'+x:null;
const json=(x,status=200)=>new Response(JSON.stringify(x),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':status===200?'public, max-age=300':'no-store','x-content-type-options':'nosniff'}});
const QUEUE_WAIT=4000,MIN_INTERVAL=1100;
let last=0,pending=0;const cache=new Map();
async function safe(url,options,consume,onDispatch){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);let res;
 try{const flight=fetch(url,{...options,redirect:'manual',signal:controller.signal});onDispatch?.();res=await flight;return await consume(res)}
 catch(e){if(controller.signal.aborted)throw {code:'upstream_timeout'};if(!res)throw {code:'upstream_network_error'};throw e}
 finally{clearTimeout(timer);if(res?.body&&!res.bodyUsed&&!res.body.locked){try{await res.body.cancel()}catch(e){}}}
}
async function readImage(res,mime){
 const limit=5000000;
 if(Number(res.headers.get('content-length'))>limit)return json({error:'image_too_large'},413);
 if(!res.body)return json({error:'image_unavailable'},502);
 const reader=res.body.getReader(),parts=[];let total=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>limit){await reader.cancel();return json({error:'image_too_large'},413)}parts.push(value)}}finally{reader.releaseLock()}
 return new Response(new Blob(parts),{headers:{'content-type':mime,'cache-control':'public, max-age=86400','x-content-type-options':'nosniff'}});
}
async function ol(path,params={},env={},signal){
 const url=ROOT+path+'?'+new URLSearchParams(params),hit=cache.get(url);if(hit&&hit.until>Date.now())return hit.data;
 if(signal?.aborted)throw {code:'upstream_timeout'};
 if(pending>=8)throw {status:429};pending++;
 try{
 // Recheck actual dispatch spacing after wake-up, not merely reserved slots.
 const deadline=Date.now()+QUEUE_WAIT;
 while(true){
  if(signal?.aborted)throw {code:'upstream_timeout'};
  const now=Date.now(),again=cache.get(url);
  if(again&&again.until>now)return again.data;
  if(now>=deadline)throw {status:429};
  const wait=Math.max(0,last+MIN_INTERVAL-now);
  if(!wait)break;
  await new Promise(r=>setTimeout(r,Math.min(wait,deadline-now)));
 }
 const data=await safe(url,{headers:{'User-Agent':userAgent(env),Accept:'application/json'}},async res=>{
 if(!res.ok)throw {status:res.status,code:res.status>=300&&res.status<400?'upstream_redirect':res.status===401||res.status===403?'upstream_forbidden':undefined};
 let value;try{value=await res.json()}catch(e){throw {code:'upstream_invalid_json',status:res.status}}
 if(!value||typeof value!=='object'||Array.isArray(value))throw {code:'upstream_invalid_json',status:res.status};return value;
 },()=>{last=Date.now()});
 if(cache.size>=128)cache.delete(cache.keys().next().value);cache.set(url,{data,until:Date.now()+300000});return data;
 }finally{pending--}
}
function book(x){let id=idOf(x.key);return {id,title:str(x.title),originalTitle:str(x.title),creator:(x.author_name||[]).slice(0,4).map(a=>str(a,80)).join(' / ').slice(0,160),year:yr(x.first_publish_year),poster:cover(x.cover_i),kind:'book'}}
function author(x){let id=idOf(x.key);return {id,title:str(x.name),originalTitle:str(x.name),creator:'',year:null,poster:authorId(id)?'author:'+id:null,kind:'author',description:str(x.top_work||x.birth_date||'')}}
function allowed(u){return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&(u.hostname==='covers.openlibrary.org'||u.hostname==='archive.org'||u.hostname.endsWith('.archive.org'))}
async function image(path,size){
 let m=/^(book|author):(.+)$/.exec(path||'');if(!m||!(m[1]==='book'?/^[1-9]\d{0,11}$/.test(m[2]):authorId(m[2])))return json({error:'invalid_image'},400);
 let url=new URL(COV+(m[1]==='book'?'/b/id/':'/a/olid/')+m[2]+'-'+(size==='thumb'?'M':'L')+'.jpg?default=false');
 for(let i=0;i<4;i++){
 const result=await safe(url.toString(),{},async res=>{
 if(res.status>=300&&res.status<400)return {location:res.headers.get('location')};
 if(!res.ok)return {response:json({error:'image_unavailable'},res.status===404?404:502)};
 const mime=(res.headers.get('content-type')||'').split(';')[0];
 if(!['image/jpeg','image/png','image/webp'].includes(mime))return {response:json({error:'image_unavailable'},502)};
 return {response:await readImage(res,mime)};
 });
 if(result.response)return result.response;if(!result.location)break;url=new URL(result.location,url);if(!allowed(url))break;
 }
 return json({error:'image_unavailable'},502)
}
export async function onRequestGet({request,env={}}){
 const u=new URL(request.url),op=u.searchParams.get('op')||'search',kind=u.searchParams.get('kind')||'book';
 if(!['book','author'].includes(kind))return json({error:'invalid_kind'},400);
 try{
 if(op==='image')return await image(u.searchParams.get('path'),u.searchParams.get('size'));
 if(op==='search'){let raw=(u.searchParams.get('q')||'').trim();if(!raw||raw.length>120)return json({error:'invalid_query'},400);
 const isbn=raw.replace(/[\s-]/g,''),isISBN=/^(?:\d{9}[\dXx]|\d{13})$/.test(isbn);
 const q=raw.replace(/[+\-!(){}\[\]^"~*?:\\\/&|]/g,' ').replace(/\s+/g,' ').trim();if(!q)return json({error:'invalid_query'},400);
 const data=kind==='author'?await ol('/search/authors.json',{q,limit:'15'},env,request.signal):await ol('/search.json',{q:isISBN?'isbn:'+isbn:q,fields:'key,title,author_name,first_publish_year,cover_i',limit:'15'},env,request.signal);
 if(!Array.isArray(data.docs))throw {code:'upstream_invalid_json',status:200};
 return json({items:data.docs.map(kind==='author'?author:book).filter(x=>kind==='author'?authorId(x.id):workId(x.id)).slice(0,15)})}
 if(op==='detail'){const id=u.searchParams.get('id');if(!(kind==='author'?authorId(id):workId(id)))return json({error:'invalid_id'},400);
 if(kind==='author'){const data=await ol('/authors/'+id+'.json',{},env,request.signal);const item=author({...data,key:id});return json({item,posters:item.poster?[item.poster]:[]})}
 const data=await ol('/works/'+id+'.json',{},env,request.signal);const authors=[];
 for(const entry of (data.authors||[]).slice(0,3)){const aid=idOf(entry.author?.key||entry.key);if(!authorId(aid))continue;try{const a=await ol('/authors/'+aid+'.json',{},env,request.signal);if(a.name)authors.push(str(a.name,80))}catch(e){/* Search result can retain author metadata. */}}
 const posters=[...new Set((data.covers||[]).map(cover).filter(Boolean))].slice(0,12);
 const item=book({key:id,title:data.title,author_name:authors,cover_i:(data.covers||[]).find(x=>cover(x)),first_publish_year:yr(data.first_publish_year)||yr(String(data.first_publish_date||'').match(/\b\d{4}\b/)?.[0])});
 return json({item,posters})}
 return json({error:'invalid_operation'},400)
 }catch(e){const code=e?.status===429||e?.status===503?'rate_limited':e?.status===404?'not_found':e?.code||'upstream_unavailable';const upstreamStatus=Number.isInteger(e?.status)?e.status:null;console.warn('Open Library request failed',JSON.stringify({op,kind,error:code,upstreamStatus}));return json({error:code,upstreamStatus},code==='rate_limited'?429:code==='not_found'?404:502)}
}
