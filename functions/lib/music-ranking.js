// Pure deterministic MusicBrainz ranking. No network or runtime-specific dependencies.
export const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const arr=x=>Array.isArray(x)?x:[];
const text=(x,n=200)=>typeof x==='string'?x.slice(0,n):'';
const year=x=>/^\d{4}/.test(x||'')?Number(x.slice(0,4)):null;
export function fold(x){return String(x||'').normalize('NFKC').toLowerCase().trim().replace(/\s+/g,' ')}
// Only recognized recording/version qualifiers, never arbitrary parentheses.
const qualifier=/^(?:(?:live|acoustic|demo|instrumental|karaoke|remix|radio edit|single version|album version|studio version|extended (?:mix|version)|edit|remaster(?:ed)?)(?:\s+(?:version|recording|mix|edit|at .+|from .+|\d{4}))*|(?:19|20)\d{2}\s+remaster(?:ed)?|.+\s+remix)$/i;
export function baseTitle(value){let s=String(value||'').trim();for(let i=0;i<4;i++){const m=s.match(/\s*(?:\(([^()]+)\)|\[([^\[\]]+)\]|\s+[-–—]\s+(.+))\s*$/u);if(!m||!qualifier.test(m[1]||m[2]||m[3]))break;const next=s.slice(0,m.index).trim();if(!next)break;s=next}return fold(s)}
function credit(x){return arr(x['artist-credit']).map(a=>text(a.name||a.artist?.name,100)+text(a.joinphrase,20)).join('').slice(0,160)}
function artistKey(x){return arr(x['artist-credit']).map(a=>a.artist?.id||fold(a.artist?.name||a.name)).join('|')}
function official(r){return fold(r.status)==='official'}
function primary(r){const g=r['release-group']||{};return ['Album','Single','EP'].includes(g['primary-type'])&&!arr(g['secondary-types']).some(t=>['Compilation','Live','Remix','DJ-mix','Mixtape/Street'].includes(t))}
export function covers(x,kind){if(kind==='artist')return [];if(kind==='album')return uuid(x.id)?['group:'+x.id]:[];
 const releases=arr(x.releases).slice().sort((a,b)=>Number(official(b)&&primary(b))-Number(official(a)&&primary(a))||Number(official(b))-Number(official(a))||String(a.date||'9999').localeCompare(String(b.date||'9999')));
 // Prefer distinct release groups first, then edition-specific images.
 return [...new Set([...releases.map(r=>uuid(r['release-group']?.id)?'group:'+r['release-group'].id:null),...releases.map(r=>uuid(r.id)?'release:'+r.id:null)].filter(Boolean))].slice(0,6)
}
export function normalize(x,kind){const artist=kind==='artist',title=text(artist?x.name:x.title),posters=covers(x,kind);
 return {id:x.id,title,originalTitle:title,creator:artist?'':credit(x),year:year(artist?x['life-span']?.begin:x['first-release-date']),poster:posters[0]||null,posters:posters.slice(0,3),kind,description:artist?[x.type,x.country,x.disambiguation].filter(Boolean).join(' · ').slice(0,160):text(x.disambiguation,160)}}
function coverSignal(s){return /\b(?:karaoke|tribute|in the style of|originally performed(?: by)?|made famous(?: by)?)\b/i.test(s)}
function versionPenalty(x){const title=fold(x.title),base=baseTitle(x.title),d=fold(x.disambiguation),suffix=title===base?'':title.slice(base.length);
 if(coverSignal(title+' '+credit(x)+' '+d))return 30;
 if(/\b(?:live|demo|instrumental|acoustic|remix|karaoke)\b/.test(suffix+' '+d))return 16;
 if(title!==base||/\b(?:radio edit|single version|remaster(?:ed)?)\b/.test(d))return 3;
 return 0}
const boundedLog=(n,mult,cap)=>Math.min(cap,mult*Math.log2(1+n));
function relevance(title,q){if(title===q)return 40;if(title.includes(q))return 15;const words=q.split(/\s+/).filter(Boolean);return words.length&&words.every(w=>title.includes(w))?8:0}
function artistMatch(x,artist){if(!artist)return 0;const wanted=fold(artist);return [credit(x),...arr(x['artist-credit']).flatMap(a=>[a.name,a.artist?.name])].some(n=>fold(n)===wanted)?1:0}
export function groupedResults(rows,kind,q,artist='',listeners=null){
 const query=fold(q),baseQuery=baseTitle(q);
 let items=arr(rows).filter(x=>uuid(x.id)).map(x=>({x,item:normalize(x,kind)}));
 if(kind==='album')items.sort((a,b)=>Number(fold(b.item.title)===query)-Number(fold(a.item.title)===query)||Number(b.x['primary-type']==='Album')-Number(a.x['primary-type']==='Album'));
 if(kind!=='song')return items.slice(0,15).map(x=>x.item);
 const groups=new Map();
 for(const row of items){const {x,item}=row,key=artistKey(x),title=baseTitle(item.title);const k=key&&title?title+'|'+key:item.id;if(!groups.has(k))groups.set(k,new Map());const g=groups.get(k);if(!g.has(item.id))g.set(item.id,row)}
 const ranked=[];
 for(const [key,group] of groups){const all=[...group.values()],releaseGroups=new Set(),releases=new Set();let hasPrimary=false;
  for(const {x} of all)for(const r of arr(x.releases)){if(uuid(r['release-group']?.id))releaseGroups.add(r['release-group'].id);if(uuid(r.id))releases.add(r.id);if(official(r)&&primary(r))hasPrimary=true}
  const representativeScore=({x,item})=>(fold(item.title)===query?20:0)+(arr(x.releases).some(r=>official(r)&&primary(r))?8:0)+boundedLog(arr(x.releases).length,2,8)-versionPenalty(x);
  all.sort((a,b)=>representativeScore(b)-representativeScore(a)||(a.item.year||9999)-(b.item.year||9999)||a.item.id.localeCompare(b.item.id));
  const first=all[0],exactArtist=all.some(r=>artistMatch(r.x,artist)),signals=all.every(r=>coverSignal(r.item.title+' '+r.item.creator+' '+r.item.description));
  const score=relevance(baseTitle(first.item.title),baseQuery)+boundedLog(releaseGroups.size||releases.size,10,32)+boundedLog(all.length,5,15)+(hasPrimary?8:0)-(signals?30:0)+Math.min(5,Math.max(0,Number(first.x.score)||0)/20);
  ranked.push({key,first,all,score,exactArtist});
 }
 const sort=(a,b)=>Number(b.exactArtist)-Number(a.exactArtist)||b.score-a.score||(a.first.item.year||9999)-(b.first.item.year||9999)||a.key.localeCompare(b.key);
 ranked.sort(sort);
 // Only sample a bounded set of plausible groups. Round-robin avoids spending the budget on one artist.
 if(listeners==='candidates'){const top=ranked.slice(0,25),ids=[];for(let i=0;i<2;i++)for(const g of top){const id=g.all[i]?.item.id;if(id)ids.push(id)}return ids}
 if(listeners instanceof Map){for(const g of ranked.slice(0,25)){const count=Math.max(0,...g.all.slice(0,2).map(r=>listeners.get(r.item.id)||0));g.score+=boundedLog(count,2,24)}ranked.sort(sort)}
 return ranked.slice(0,15).map(({first,all})=>({...first.item,...(all.length>1?{versions:all.slice(1,8).map(r=>r.item)}:{})}));
}
