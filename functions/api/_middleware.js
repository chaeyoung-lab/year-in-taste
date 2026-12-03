// Same-data-center response caching and best-effort per-instance miss throttling.
// Does not require KV or Durable Objects bindings. Never caches personal drafts.
const allowed=new Set(['tmdb','igdb','musicbrainz','openlibrary']);
const buckets=new Map(), flights=new Map();
function keyFor(request){
 const u=new URL(request.url),provider=u.pathname.split('/').pop();
 if(request.method!=='GET'||!allowed.has(provider)||request.headers.has('Authorization')||request.headers.has('Range'))return null;
 const op=u.searchParams.get('op')||'search';if(!['search','detail'].includes(op))return null;
 const known=new Set(['op','type','kind',op==='search'?'q':'id']);
 for(const k of u.searchParams.keys())if(!known.has(k)||u.searchParams.getAll(k).length!==1)return null;
 const value=u.searchParams.get(op==='search'?'q':'id');if(!value||value.length>160)return null;
 u.searchParams.set('op',op);u.searchParams.sort();u.searchParams.set('_cache_schema','056a');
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
 const key=keyFor(context.request);if(!key)return context.next();
 const provider=new URL(context.request.url).pathname.split('/').pop(),cache=globalThis.caches?.default;
 if(cache){try{const hit=await cache.match(key);if(hit&&eligible(hit))return marked(hit,'HIT')}catch(e){/* degrade to upstream */}}
 const ip=context.request.headers.get('CF-Connecting-IP');
 if(!throttle(ip,provider))return new Response(JSON.stringify({error:'rate_limited'}),{status:429,headers:{'content-type':'application/json','cache-control':'no-store','retry-after':'1'}});
 const k=key.url,existing=flights.get(k);
 if(existing){try{return marked((await existing).clone(),'COALESCED')}catch(e){return context.next()}}
 // Keep a clone for other concurrent callers; bound in-flight map.
 if(flights.size>=64)return context.next();
 const task=(async()=>{const response=await context.next();if(cache&&eligible(response)){try{await cache.put(key,response.clone())}catch(e){/* caching is optional */}}return response})();
 flights.set(k,task);try{return marked((await task).clone(),'MISS')}finally{if(flights.get(k)===task)flights.delete(k)}
}
export {keyFor,eligible,throttle};
