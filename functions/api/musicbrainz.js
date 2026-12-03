// Public, read-only MusicBrainz + Cover Art Archive adapter.
const ROOT='https://musicbrainz.org/ws/2/', CAA='https://coverartarchive.org/';
const UA='YearInTaste/0.5.6 (https://github.com/chaeyoung-lab/year-in-taste)';
const kinds={song:'recording',album:'release-group',artist:'artist'};
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const text=(x,n=200)=>typeof x==='string'?x.slice(0,n):'';
const year=x=>/^\d{4}/.test(x||'')?Number(x.slice(0,4)):null;
const json=(x,status=200)=>new Response(JSON.stringify(x),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':status===200?'public, max-age=300':'no-store','x-content-type-options':'nosniff'}});
let queue=Promise.resolve(),last=0,pending=0;const cache=new Map();
async function fetchSafe(url,options={}){const c=new AbortController(),timer=setTimeout(()=>c.abort(),10000);try{return await fetch(url,{...options,redirect:'manual',signal:c.signal})}catch(e){if(c.signal.aborted)throw {code:'upstream_timeout'};throw e}finally{clearTimeout(timer)}}
async function mb(path,params){
 const url=ROOT+path+'?'+new URLSearchParams({...params,fmt:'json'});
 const hit=cache.get(url);if(hit&&hit.until>Date.now())return hit.data;
 if(pending>=8)throw {status:429};pending++;
 const task=queue.then(async()=>{const again=cache.get(url);if(again&&again.until>Date.now())return again.data;
 const wait=Math.max(0,last+1100-Date.now());if(wait)await new Promise(r=>setTimeout(r,wait));last=Date.now();
 const res=await fetchSafe(url,{headers:{'User-Agent':UA,Accept:'application/json'}});
 if(!res.ok)throw {status:res.status,code:res.status>=300&&res.status<400?'upstream_redirect':undefined};
 const data=await res.json();if(cache.size>=128)cache.delete(cache.keys().next().value);cache.set(url,{data,until:Date.now()+300000});return data;});
 queue=task.catch(()=>{});try{return await task}finally{pending--}
}
function credit(x){return (x['artist-credit']||[]).map(a=>text(a.name||a.artist?.name,100)+text(a.joinphrase,20)).join('').slice(0,160)}
function covers(x,kind){if(kind==='artist')return [];if(kind==='album')return uuid(x.id)?['group:'+x.id]:[];
 const releases=(x.releases||[]).slice().sort((a,b)=>(a.status==='Official'?0:1)-(b.status==='Official'?0:1)||String(a.date||'9999').localeCompare(String(b.date||'9999')));
 return [...new Set(releases.flatMap(r=>[uuid(r['release-group']?.id)?'group:'+r['release-group'].id:null,uuid(r.id)?'release:'+r.id:null]).filter(Boolean))].slice(0,6)}
function normalize(x,kind){const artist=kind==='artist',title=text(artist?x.name:x.title),posters=covers(x,kind);
 return {id:x.id,title,originalTitle:title,creator:artist?'':credit(x),year:year(artist?x['life-span']?.begin:x['first-release-date']),poster:posters[0]||null,kind,description:artist?[x.type,x.country,x.disambiguation].filter(Boolean).join(' · ').slice(0,160):text(x.disambiguation,160)}}
function queryText(q){return q.replace(/[+\-!(){}\[\]^"~*?:\\\/&|]/g,' ').replace(/\s+/g,' ').trim()}
function fold(x){return String(x||'').normalize('NFKC').toLowerCase().trim().replace(/\s+/g,' ')}
function buildQuery(raw,kind){
 const field=kind==='song'?'recording':kind==='album'?'releasegroup':'artist';
 const parts=kind==='artist'?[raw]:raw.split(/\s+\/\s+|\s+\|\s*|\s+-\s+/);
 const q=queryText(parts[0]||'');if(!q)return null;
 const artist=queryText(parts.slice(1).join(' '));return {q,query:artist?field+':('+q+') AND artistname:('+artist+')':field+':('+q+')'}
}
function groupedResults(rows,kind,q){
 let items=rows.filter(x=>uuid(x.id)).map(x=>({x,item:normalize(x,kind)}));
 if(kind==='album')items.sort((a,b)=>Number(fold(b.item.title)===fold(q))-Number(fold(a.item.title)===fold(q))||Number(b.x['primary-type']==='Album')-Number(a.x['primary-type']==='Album'));
 if(kind!=='song')return items.slice(0,15).map(x=>x.item);
 const groups=new Map();for(const {x,item} of items){const credits=(x['artist-credit']||[]).map(a=>a.artist?.id||fold(a.name||a.artist?.name)).join('|');const k=item.creator?fold(item.title)+'|'+credits:item.id;if(!groups.has(k))groups.set(k,[]);groups.get(k).push(item)}
 return [...groups.values()].slice(0,15).map(group=>{const distinct=[...new Map(group.map(x=>[x.id,x])).values()];distinct.sort((a,b)=>(a.year||9999)-(b.year||9999));const [first,...versions]=distinct;return {...first,...(versions.length?{versions:versions.slice(0,7)}:{})}});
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
 const data=await mb(kinds[kind],{query:parsed.query,limit:kind==='song'?'40':'15'});const rows=data[kinds[kind]+'s']||[];
 return json({items:groupedResults(rows,kind,parsed.q)})}
 if(op==='detail'){const id=u.searchParams.get('id');if(!uuid(id))return json({error:'invalid_id'},400);
 const inc=kind==='song'?'artist-credits+releases':kind==='album'?'artist-credits':'aliases';
 const data=await mb(kinds[kind]+'/'+id,{inc});return json({item:normalize(data,kind),posters:covers(data,kind)})}
 return json({error:'invalid_operation'},400);
 }catch(e){const code=e?.status===429||e?.status===503?'rate_limited':e?.status===404?'not_found':e?.code||'upstream_unavailable';return json({error:code},code==='rate_limited'?429:code==='not_found'?404:502)}
}
