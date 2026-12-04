// Experimental ranking only: not imported by production. Compare against the v0.6.6 baseline.
import {uuid,fold,baseTitle,groupedResults,normalize} from '../functions/lib/music-ranking.js';
const arr=x=>Array.isArray(x)?x:[];
const cap=(n,m,max)=>Math.min(max,m*Math.log2(1+Math.max(0,n)));
export function parseQuery(raw,kind){
 const field=kind==='song'?'recording':kind==='album'?'releasegroup':'artist';
 const parts=kind==='artist'?[raw]:raw.split(/\s+\/\s+|\s+\|\s*|\s+-\s+/);
 const clean=s=>s.replace(/[+\-!(){}\[\]^"~*?:\\\/&|]/g,' ').replace(/\s+/g,' ').trim();
 const q=clean(parts[0]||''),artist=clean(parts.slice(1).join(' '));
 const title=kind==='song'?'('+field+':"'+q+'"^4 OR '+field+':('+q+'))':field+':('+q+')';
 const scoped=artist?' AND artistname:('+artist+')':'';
 const exact=field+':"'+q+'"';
 const variant=kind==='song'?'('+title+' OR ('+exact+' AND status:official AND (primarytype:album OR primarytype:single))^2)':kind==='album'?'('+title+' OR ('+exact+' AND primarytype:album)^2)':title;
 return {q,artist,baseline:title+scoped,candidate:variant+scoped};
}
function credits(x){return arr(x['artist-credit']).flatMap(a=>[a.name,a.artist?.name]).filter(Boolean)}
function exactArtist(x,artist){return !!artist&&credits(x).some(n=>fold(n)===fold(artist))}
function groupKey(x){const a=arr(x['artist-credit']).map(a=>a.artist?.id||fold(a.artist?.name||a.name)).join('|');return a?baseTitle(x.title)+'|'+a:x.id}
export function sampleIds(rows,kind){return [...new Set(arr(rows).map(x=>x.id).filter(uuid))].slice(0,100)}
export function rankCandidate(rows,kind,q,artist='',counts=new Map()){
 if(kind==='artist')return groupedResults(rows,kind,q,artist);
 if(kind==='album'){
  const a=arr(rows).filter(x=>uuid(x.id)).map(x=>{
   const item=normalize(x,kind),score=(fold(item.title)===fold(q)?40:0)+(x['primary-type']==='Album'?10:0)+cap(arr(x.releases).length,3,15)+cap(counts.get(x.id)||0,3,36)+Math.min(5,Math.max(0,Number(x.score)||0)/20);
   return {item,score,exact:exactArtist(x,artist)};
  });return a.sort((a,b)=>Number(b.exact)-Number(a.exact)||b.score-a.score||(a.item.year||9999)-(b.item.year||9999)||a.item.id.localeCompare(b.item.id)).slice(0,15).map(x=>x.item);
 }
 // Reuse the proven baseline grouping/representative logic. Pass the group-wide maximum
 // listener count to both sampled representative IDs, including for recordings outside the old top-25.
 const maxByGroup=new Map(),byId=new Map();
 for(const x of arr(rows).filter(x=>uuid(x.id))){const key=groupKey(x);byId.set(x.id,key);maxByGroup.set(key,Math.max(maxByGroup.get(key)||0,counts.get(x.id)||0))}
 // Existing ranker boosts only the top 25. Partition all candidates into complete groups,
 // score each independently with its original baseline features, then use the exposed score path below.
 const candidates=arr(rows).filter(x=>uuid(x.id));
 const grouped=new Map();
 for(const x of candidates){const key=groupKey(x);if(!grouped.has(key))grouped.set(key,[]);grouped.get(key).push(x)}
 // Prefer groups matching the requested title; popularity must not elevate unrelated songs.
 const ranked=[];
 for(const [key,group] of grouped){
  const item=groupedResults(group,'song',q,artist)[0];if(!item)continue;
  const releases=new Set(),releaseGroups=new Set(),recordings=new Set();let officialPrimary=false;
  for(const x of group){recordings.add(x.id);for(const r of arr(x.releases)){if(uuid(r.id))releases.add(r.id);const g=r['release-group']||{};if(uuid(g.id))releaseGroups.add(g.id);if(fold(r.status)==='official'&&['Album','Single','EP'].includes(g['primary-type'])&&!arr(g['secondary-types']).some(t=>['Compilation','Live','Remix','DJ-mix','Mixtape/Street'].includes(t)))officialPrimary=true}}
  const title=baseTitle(item.title),wanted=baseTitle(q),rel=title===wanted?40:title.includes(wanted)?15:wanted.split(/\s+/).every(w=>title.includes(w))?8:0;
  const penalty=group.every(x=>/\b(?:karaoke|tribute|in the style of|originally performed(?: by)?|made famous(?: by)?)\b/i.test(x.title+' '+credits(x).join(' ')+' '+(x.disambiguation||'')))?30:0;
  const original=group.find(x=>x.id===item.id),score=rel+cap(releaseGroups.size||releases.size,10,32)+cap(recordings.size,5,15)+(officialPrimary?8:0)-penalty+Math.min(5,Math.max(0,Number(original?.score)||0)/20)+cap(maxByGroup.get(key)||0,3,36);
  ranked.push({key,item,score,exact:group.some(x=>exactArtist(x,artist)),rel});
 }
 return ranked.sort((a,b)=>Number(b.exact)-Number(a.exact)||Number(b.rel===40)-Number(a.rel===40)||b.score-a.score||(a.item.year||9999)-(b.item.year||9999)||a.key.localeCompare(b.key)).slice(0,15).map(x=>x.item);
}
