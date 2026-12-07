// Cloudflare Pages Function; credentials are never returned to the browser.
const ROOT='https://api.themoviedb.org/3';
const IMAGE='https://image.tmdb.org/t/p/';
const pathOK=p=>typeof p==='string'&&/^\/[A-Za-z0-9_-]{1,100}\.(jpg|jpeg|png|webp)$/i.test(p);
const str=(v,n=200)=>typeof v==='string'?v.slice(0,n):'';
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':status===200?'public, max-age=120':'no-store','x-content-type-options':'nosniff'}});
function normalize(x,type){return {id:Number(x.id),title:str(type==='movie'?x.title:x.name),originalTitle:str(type==='movie'?x.original_title:x.original_name),year:Number(String(type==='movie'?x.release_date:x.first_air_date).slice(0,4))||null,poster:pathOK(x.poster_path)?x.poster_path:null}}
// Older Workers compatibility dates reject redirect:"error" before networking.
async function safeFetch(url,options,consume){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);let res;
 try{res=await fetch(String(url),{...options,redirect:'manual',signal:controller.signal});if(res.status>=300&&res.status<400)throw {code:'upstream_redirect',status:res.status};return await consume(res)}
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
const LANGS=new Set(['zh-CN','en-US','ja-JP']);
const validSeason=n=>Number.isInteger(n)&&n>=0&&n<=9999;
const idOK=id=>/^[1-9]\d{0,9}$/.test(String(id));
function seasonLabel(n,lang){return lang==='zh-CN'?(n===0?'特别篇':'第'+n+'季'):lang==='ja-JP'?(n===0?'特別編':'シーズン'+n):n===0?'Specials':'Season '+n}
function chineseNumber(v){if(/^\d+$/.test(v))return Number(v);const digits='零一二三四五六七八九';if(v==='两')return 2;if(v.includes('十')){let [a,b]=v.split('十');let tens=a?digits.indexOf(a):1,ones=b?digits.indexOf(b):0;return tens>=0&&ones>=0?tens*10+ones:NaN}return v.length===1?digits.indexOf(v):NaN}
function splitSeasonQuery(q){let m=q.match(/^(.*?)\s*(?:第\s*([0-9零一二三四五六七八九十两]+)\s*季|(?:season|シーズン)\s*([0-9]{1,4})|第\s*([0-9]{1,4})\s*シーズン|\s+s([0-9]{1,4}))\s*$/iu);if(!m||!m[1].trim())return {q,requestedSeason:null};const n=chineseNumber(m[2]||m[3]||m[4]||m[5]);return validSeason(n)?{q:m[1].trim(),requestedSeason:n}:{q,requestedSeason:null}}
function seasonInfo(x,id,lang,parent){let n=x.season_number,label=str(x.name)||seasonLabel(n,lang);return {id:Number(id),kind:'season',seasonNumber:n,seasonName:label,title:parent?str(parent.name+' · '+label):label,originalTitle:parent?str((parent.original_name||parent.name)+' · '+seasonLabel(n,'en-US')):'',year:Number(String(x.air_date||'').slice(0,4))||null,poster:pathOK(x.poster_path)?x.poster_path:null,creator:parent?(parent.created_by||[]).slice(0,4).map(p=>str(p.name,80)).filter(Boolean).join(' / ').slice(0,100):'',episodeCount:Number.isInteger(x.episode_count)?x.episode_count:null}}
async function requestTMDB(path,params,token){const u=new URL(ROOT+path);for(const [k,v] of Object.entries(params))u.searchParams.set(k,v);return safeFetch(u,{headers:{Authorization:'Bearer '+token.trim(),Accept:'application/json'}},async res=>{if(!res.ok)throw {status:res.status};return res.json()})}
export async function onRequestGet({request,env}){
 const u=new URL(request.url),op=u.searchParams.get('op')||'search';
 const token=env.TMDB_ACCESS_TOKEN;
 if(typeof token!=='string'||!token.trim())return json({error:'not_configured'},503);
 const lang=LANGS.has(u.searchParams.get('language'))?u.searchParams.get('language'):'zh-CN';
 const type=u.searchParams.get('type')==='series'?'tv':u.searchParams.get('type')==='movie'?'movie':null;
 try{
  if(op==='image'){
   const path=u.searchParams.get('path'),size=u.searchParams.get('size')==='thumb'?'w185':'w780';
   if(!pathOK(path))return json({error:'invalid_image'},400);
   return await safeFetch(IMAGE+size+path,{},async res=>{
    const mime=(res.headers.get('content-type')||'').split(';')[0];
    if(!res.ok||!['image/jpeg','image/png','image/webp'].includes(mime))return json({error:'image_unavailable'},502);
    return readImage(res,mime);
   });
  }
  if(!type)return json({error:'invalid_type'},400);
  if(op==='search'){
   const q=(u.searchParams.get('q')||'').trim();if(!q||q.length>120)return json({error:'invalid_query'},400);
   const parsed=type==='tv'?splitSeasonQuery(q):{q,requestedSeason:null};
   const data=await requestTMDB('/search/'+type,{query:parsed.q,language:lang,include_adult:'false',page:'1'},token);
   return json({items:(data.results||[]).filter(x=>x.id>0&&x.adult!==true).slice(0,15).map(x=>normalize(x,type)),...(parsed.requestedSeason!==null?{requestedSeason:parsed.requestedSeason}:{})});
  }
  if(op==='seasons'||op==='season_detail'){
   if(type!=='tv')return json({error:'invalid_type'},400);
   const id=u.searchParams.get('id')||'';if(!idOK(id))return json({error:'invalid_id'},400);
   if(op==='seasons'){
    const data=await requestTMDB('/tv/'+id,{language:lang},token);
    if(data.adult===true)return json({error:'not_found'},404);
    const seasons=(Array.isArray(data.seasons)?data.seasons:[]).filter(x=>validSeason(x.season_number)).sort((a,b)=>(a.season_number===0?10000:a.season_number)-(b.season_number===0?10000:b.season_number)).slice(0,200).map(x=>seasonInfo(x,id,lang,data));
    return json({items:seasons});
   }
   const raw=u.searchParams.get('seasonNumber')||'';if(!/^\d{1,4}$/.test(raw)||!validSeason(Number(raw)))return json({error:'invalid_season'},400);
   const n=Number(raw),data=await requestTMDB('/tv/'+id+'/season/'+n,{language:lang,append_to_response:'images',include_image_language:[lang.slice(0,2),'zh','en','ja','null'].filter((v,i,a)=>a.indexOf(v)===i).join(',')},token);
   if(data.season_number!==n)return json({error:'not_found'},404);
   const item=seasonInfo(data,id,lang,null);
   const posters=[item.poster,...(data.images?.posters||[]).map(x=>x.file_path)].filter(pathOK);
   return json({item,posters:[...new Set(posters)].slice(0,12)});
  }
  if(op==='detail'){
   const id=u.searchParams.get('id')||'';if(!/^[1-9]\d{0,9}$/.test(id))return json({error:'invalid_id'},400);
   const data=await requestTMDB('/'+type+'/'+id,{language:lang,append_to_response:'credits,images',include_image_language:[lang.slice(0,2),'zh','en','ja','null'].filter((v,i,a)=>a.indexOf(v)===i).join(',')},token);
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
