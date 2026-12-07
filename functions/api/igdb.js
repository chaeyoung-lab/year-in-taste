// Cloudflare Pages Function: server-only Twitch app credentials.
const TOKEN_URL='https://id.twitch.tv/oauth2/token',ROOT='https://api.igdb.com/v4/',IMAGE='https://images.igdb.com/igdb/image/upload/';
const validImage=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(x);
const str=(x,n=200)=>typeof x==='string'?x.slice(0,n):'';
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':status===200?'public, max-age=120':'no-store','x-content-type-options':'nosniff'}});
const QUEUE_WAIT=4000,MIN_INTERVAL=300;
let cached=null,lastRequest=0,active=false,pending=0;
async function safeFetch(url,options,consume,onDispatch){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);let res;
 try{const flight=fetch(String(url),{...options,redirect:'manual',signal:controller.signal});onDispatch?.();res=await flight;if(res.status>=300&&res.status<400)throw {code:'upstream_redirect',status:res.status};return await consume(res)}
 catch(e){if(controller.signal.aborted)throw {code:'upstream_timeout'};throw e}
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
function checkCanceled(signal){if(signal?.aborted)throw {code:'upstream_timeout'}}
async function tokenFor(env){
 const clientId=env.IGDB_CLIENT_ID.trim(),secret=env.IGDB_CLIENT_SECRET.trim(),key=clientId+'\n'+secret;
 if(cached?.key===key&&cached.expires>Date.now()+60000)return cached.token;
 const data=await safeFetch(TOKEN_URL,{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:clientId,client_secret:secret,grant_type:'client_credentials'}).toString()},async res=>{if(!res.ok)throw {status:res.status,code:'authentication_failed'};return res.json()});
 if(typeof data.access_token!=='string'||!data.access_token)throw {code:'authentication_failed'};
 cached={key,token:data.access_token,expires:Date.now()+Math.max(0,Number(data.expires_in)||0)*1000};return cached.token;
}
async function query(env,endpoint,body,signal){
 checkCanceled(signal);if(pending>=8)throw {status:429};pending++;
 const deadline=Date.now()+QUEUE_WAIT;let acquired=false;
 try{
  while(true){
   checkCanceled(signal);const now=Date.now(),spacing=Math.max(0,lastRequest+MIN_INTERVAL-now);
   if(now>=deadline)throw {status:429};
   if(!active&&!spacing){active=true;acquired=true;break}
   await new Promise(r=>setTimeout(r,Math.min(deadline-now,active?50:spacing)));
  }
  const token=await tokenFor(env);checkCanceled(signal);
  const data=await safeFetch(ROOT+endpoint,{method:'POST',headers:{'Client-ID':env.IGDB_CLIENT_ID.trim(),Authorization:'Bearer '+token,'content-type':'text/plain',Accept:'application/json'},body},async res=>{if(res.status===401){cached=null;throw {status:401}}if(!res.ok)throw {status:res.status};return res.json()},()=>{lastRequest=Date.now()});
  if(!Array.isArray(data))throw {code:'upstream_unavailable'};return data;
 }finally{if(acquired)active=false;pending--}
}
const FIELDS='name,first_release_date,cover.image_id,involved_companies.developer,involved_companies.company.name,alternative_names.name,game_localizations.name,artworks.image_id';
function normalize(g){let year=Number(g.first_release_date)?new Date(Number(g.first_release_date)*1000).getUTCFullYear():null;let names=[...new Set([...(g.alternative_names||[]),...(g.game_localizations||[])].map(x=>str(x.name)).filter(Boolean))];let dev=(g.involved_companies||[]).filter(x=>x.developer).map(x=>str(x.company?.name,80)).filter(Boolean);return {id:Number(g.id),title:str(g.name),originalTitle:str(g.name),year:Number.isFinite(year)?year:null,creator:[...new Set(dev)].slice(0,4).join(' / ').slice(0,100),poster:validImage(g.cover?.image_id)?g.cover.image_id:null,aliases:names.slice(0,20)}}
// Disallow query syntax characters rather than interpolate arbitrary user input.
function searchTerm(q){return String(q||'').normalize('NFKC').replace(/["\\;*\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim()}
function idsOf(rows){return [...new Set(rows.map(x=>Number(x.game?.id||x.game)).filter(x=>Number.isSafeInteger(x)&&x>0))].slice(0,15)}
// Small explicit fallback for known Chinese names; never infer a title from an arbitrary search.
const knownQueries=new Map([
 ['博德之门',"Baldur's Gate"],['博德之門',"Baldur's Gate"],['柏德之門',"Baldur's Gate"],
 ['博德之门3',"Baldur's Gate 3"],['博德之門3',"Baldur's Gate 3"],['柏德之門3',"Baldur's Gate 3"]
]);
async function searchGames(env,q,signal){
 const byName=term=>query(env,'games','fields '+FIELDS+'; search "'+term+'"; limit 15;',signal);
 let rows=await byName(q);
 if(rows.length)return rows;
 // IGDB stores localized names separately from alternative names.
 const filter='fields game; where name ~ *"'+q+'"*; limit 15;';
 let ids=idsOf(await query(env,'alternative_names',filter,signal));
 if(!ids.length)ids=idsOf(await query(env,'game_localizations',filter,signal));
 if(ids.length)rows=await query(env,'games','fields '+FIELDS+'; where id = ('+ids.join(',')+'); limit 15;',signal);
 if(!rows.length){const known=knownQueries.get(q.replace(/\s+/g,''));if(known)rows=await byName(known)}
 return rows;
}
export async function onRequestGet({request,env}){
 const u=new URL(request.url),op=u.searchParams.get('op')||'search';
 if(typeof env.IGDB_CLIENT_ID!=='string'||!env.IGDB_CLIENT_ID.trim()||typeof env.IGDB_CLIENT_SECRET!=='string'||!env.IGDB_CLIENT_SECRET.trim())return json({error:'not_configured'},503);
 try{
 if(op==='image'){const id=u.searchParams.get('path'),size=u.searchParams.get('size')==='thumb'?'cover_small':'cover_big';if(!validImage(id))return json({error:'invalid_image'},400);return await safeFetch(IMAGE+'t_'+size+'/'+id+'.jpg',{},async res=>{const mime=(res.headers.get('content-type')||'').split(';')[0];if(!res.ok||!['image/jpeg','image/png','image/webp'].includes(mime))return json({error:'image_unavailable'},502);return readImage(res,mime)})}
 if(op==='search'){const raw=u.searchParams.get('q')||'',q=searchTerm(raw);if(!q||raw.length>120)return json({error:'invalid_query'},400);let rows=await searchGames(env,q,request.signal);return json({items:rows.filter(x=>Number.isSafeInteger(x.id)&&x.id>0).slice(0,15).map(normalize)})}
 if(op==='detail'){const id=u.searchParams.get('id')||'';if(!/^[1-9]\d{0,9}$/.test(id))return json({error:'invalid_id'},400);const rows=await query(env,'games','fields '+FIELDS+'; where id = '+id+'; limit 1;',request.signal);if(!rows.length)return json({error:'not_found'},404);const g=rows[0],item=normalize(g),posters=[item.poster,...(g.artworks||[]).map(x=>x.image_id)].filter(validImage);return json({item,posters:[...new Set(posters)].slice(0,12)})}
 return json({error:'invalid_operation'},400)
 }catch(e){const error=e?.code==='authentication_failed'||e?.status===401||e?.status===403?'authentication_failed':e?.status===429?'rate_limited':e?.status===404?'not_found':e?.code||'upstream_unavailable';const status=Number.isInteger(e?.status)?e.status:null;console.warn('IGDB request failed',JSON.stringify({op,error,upstreamStatus:status}));return json({error,upstreamStatus:status},status===429?429:status===404?404:502)}
}
