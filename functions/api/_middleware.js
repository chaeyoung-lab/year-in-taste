// Same-data-center response caching and best-effort per-instance miss throttling.
// Does not require KV or Durable Objects bindings. Never caches personal drafts.
const allowed=new Set(['tmdb','igdb','musicbrainz','openlibrary']);
const buckets=new Map();
function keyFor(request){
 const u=new URL(request.url),provider=u.pathname.split('/').pop();
 if(request.method!=='GET'||!allowed.has(provider)||request.headers.has('Authorization')||request.headers.has('Range'))return null;
 const op=u.searchParams.get('op')||'search';if(!['search','detail',...(provider==='tmdb'?['seasons','season_detail']:[])].includes(op))return null;
 const known=new Set(['op','type','kind',op==='search'?'q':'id',...(provider==='tmdb'?['language',...(op==='season_detail'?['seasonNumber']:[])]:[])]);
 for(const k of u.searchParams.keys())if(!known.has(k)||u.searchParams.getAll(k).length!==1)return null;
 const value=u.searchParams.get(op==='search'?'q':'id');if(!value||value.length>160)return null;
 u.searchParams.set('op',op);u.searchParams.sort();u.searchParams.set('_cache_schema',provider==='tmdb'?'064a':provider==='musicbrainz'&&op==='search'?'066a':provider==='musicbrainz'?'065a':'056a');
 return new Request(u.toString(),{method:'GET'})
}
function throttle(ip,provider,now=Date.now()){
 if(!ip)return true;
 const k=provider+'|'+ip,prev=buckets.get(k),capacity=12,refill=now-(prev?.at??now);
 const tokens=Math.min(capacity,(prev?.tokens??capacity)+Math.max(0,refill)/1000);
 if(buckets.size>=2048&&!buckets.has(k))buckets.delete(buckets.keys().next().value);
 buckets.delete(k);buckets.set(k,{at:now,tokens:Math.max(0,tokens-1)});
 return tokens>=1
}
function eligible(res){return res.status===200&&/^application\/json\b/i.test(res.headers.get('content-type')||'')&&!res.headers.has('Set-Cookie')&&/\bpublic\b/i.test(res.headers.get('cache-control')||'')&&!/\b(?:private|no-store)\b/i.test(res.headers.get('cache-control')||'')}
function marked(res,hit){let headers=new Headers(res.headers);headers.set('X-YIT-Cache',hit);return new Response(res.body,{status:res.status,statusText:res.statusText,headers})}
export async function onRequest(context){
 const u=new URL(context.request.url),provider=u.pathname.split('/').pop();
 if(context.request.method!=='GET'||!allowed.has(provider))return context.next();
 const op=u.searchParams.get('op')||'search';if(!['search','detail','image',...(provider==='tmdb'?['seasons','season_detail']:[])].includes(op))return context.next();
 const key=keyFor(context.request),cache=globalThis.caches?.default;
 if(key&&cache){try{const hit=await cache.match(key);if(hit&&eligible(hit))return marked(hit,'HIT')}catch(e){/* degrade to upstream */}}
 // Unknown cache parameters still count toward the miss budget. No persistent IP logging.
 const ip=context.request.headers.get('CF-Connecting-IP');
 if(op!=='image'&&!throttle(ip,provider))return new Response(JSON.stringify({error:'rate_limited',rateLimitSource:'site_miss_budget',retryAfter:1}),{status:429,headers:{'content-type':'application/json','cache-control':'no-store','retry-after':'1'}});
 const response=await context.next();
 if(key&&cache&&eligible(response)){try{await cache.put(key,response.clone())}catch(e){/* caching is optional */}}
 return key?marked(response,'MISS'):response
}
export {keyFor,eligible,throttle};
