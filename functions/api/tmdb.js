// Cloudflare Pages Function; credentials are never returned to the browser.
const ROOT='https://api.themoviedb.org/3';
const IMAGE='https://image.tmdb.org/t/p/';
const pathOK=p=>typeof p==='string'&&/^\/[A-Za-z0-9_-]{1,100}\.(jpg|jpeg|png|webp)$/i.test(p);
const str=(v,n=200)=>typeof v==='string'?v.slice(0,n):'';
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':status===200?'public, max-age=120':'no-store','x-content-type-options':'nosniff'}});
function normalize(x,type){return {id:Number(x.id),title:str(type==='movie'?x.title:x.name),originalTitle:str(type==='movie'?x.original_title:x.original_name),year:Number(String(type==='movie'?x.release_date:x.first_air_date).slice(0,4))||null,poster:pathOK(x.poster_path)?x.poster_path:null}}
// Older Workers compatibility dates reject redirect:"error" before networking.
async function safeFetch(url,options={}){const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);try{const res=await fetch(String(url),{...options,redirect:'manual',signal:controller.signal});if(res.status>=300&&res.status<400)throw {code:'upstream_redirect',status:res.status};return res}catch(e){if(controller.signal.aborted)throw {code:'upstream_timeout'};throw e}finally{clearTimeout(timer)}}
async function requestTMDB(path,params,token){const u=new URL(ROOT+path);for(const [k,v] of Object.entries(params))u.searchParams.set(k,v);const res=await safeFetch(u,{headers:{Authorization:'Bearer '+token.trim(),Accept:'application/json'}});if(!res.ok)throw {status:res.status};return res.json()}
export async function onRequestGet({request,env}){
 const u=new URL(request.url),op=u.searchParams.get('op')||'search';
 const token=env.TMDB_ACCESS_TOKEN;
 if(typeof token!=='string'||!token.trim())return json({error:'not_configured'},503);
 const type=u.searchParams.get('type')==='series'?'tv':u.searchParams.get('type')==='movie'?'movie':null;
 try{
  if(op==='image'){
   const path=u.searchParams.get('path'),size=u.searchParams.get('size')==='thumb'?'w185':'w780';
   if(!pathOK(path))return json({error:'invalid_image'},400);
   const res=await safeFetch(IMAGE+size+path);
   const mime=(res.headers.get('content-type')||'').split(';')[0];
   if(!res.ok||!['image/jpeg','image/png','image/webp'].includes(mime))return json({error:'image_unavailable'},502);
   if(Number(res.headers.get('content-length'))>5000000)return json({error:'image_too_large'},413);
   const bytes=await res.arrayBuffer();if(bytes.byteLength>5000000)return json({error:'image_too_large'},413);
   return new Response(bytes,{headers:{'content-type':mime,'cache-control':'public, max-age=86400','x-content-type-options':'nosniff'}});
  }
  if(!type)return json({error:'invalid_type'},400);
  if(op==='search'){
   const q=(u.searchParams.get('q')||'').trim();if(!q||q.length>120)return json({error:'invalid_query'},400);
   const data=await requestTMDB('/search/'+type,{query:q,language:'zh-CN',include_adult:'false',page:'1'},token);
   return json({items:(data.results||[]).filter(x=>x.id>0&&x.adult!==true).slice(0,15).map(x=>normalize(x,type))});
  }
  if(op==='detail'){
   const id=u.searchParams.get('id')||'';if(!/^[1-9]\d{0,9}$/.test(id))return json({error:'invalid_id'},400);
   const data=await requestTMDB('/'+type+'/'+id,{language:'zh-CN',append_to_response:'credits,images',include_image_language:'zh,en,ja,null'},token);
   if(data.adult===true)return json({error:'unavailable'},404);
   let item=normalize(data,type);
   let creators=type==='movie'?(data.credits?.crew||[]).filter(x=>x.job==='Director'):(data.created_by||[]);
   item.creator=creators.slice(0,4).map(x=>str(x.name,80)).filter(Boolean).join(' / ').slice(0,100);
   let paths=[item.poster,...(data.images?.posters||[]).map(x=>x.file_path)].filter(pathOK);
   return json({item,posters:[...new Set(paths)].slice(0,12)});
  }
  return json({error:'invalid_operation'},400);
  }catch(e){const error=e?.status===401||e?.status===403?'authentication_failed':e?.status===429?'rate_limited':e?.status===404?'not_found':e?.code==='upstream_redirect'?'upstream_redirect':e?.code==='upstream_timeout'?'upstream_timeout':'upstream_unavailable';const upstreamStatus=Number.isInteger(e?.status)?e.status:null;console.warn('TMDB request failed',JSON.stringify({op,error,upstreamStatus}));return json({error,upstreamStatus},e?.status===429?429:e?.status===404?404:502)}
}
