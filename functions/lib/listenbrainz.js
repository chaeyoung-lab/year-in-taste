// Optional, public ListenBrainz aggregate counts. No account, token or personal history.
const ENDPOINT='https://api.listenbrainz.org/1/popularity/recording';
const UA='YearInTaste/0.6.6 (https://github.com/chaeyoung-lab/year-in-taste)';
const TTL=86400000,MAX_CACHE=4096,MAX_BATCH=50;
const valid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
export function createPopularityClient({fetcher=(...a)=>fetch(...a),now=()=>Date.now(),timeout=1200}={}){
 const cache=new Map();let nextAt=0,inFlight=false;
 return async function popularity(ids){
  const requested=[...new Set(ids.filter(valid))].slice(0,MAX_BATCH),out=new Map(),missing=[],time=now();
  for(const id of requested){const hit=cache.get(id);if(hit&&hit.until>time){if(hit.count!==null)out.set(id,hit.count)}else missing.push(id)}
  // Skip rather than queue or share request-bound promises across Cloudflare requests.
  if(!missing.length||inFlight||time<nextAt)return out;
  inFlight=true;nextAt=time+1100;const controller=new AbortController();let timer;
  try{
   const task=(async()=>{
    const res=await fetcher(ENDPOINT,{method:'POST',headers:{'User-Agent':UA,'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({recording_mbids:missing}),redirect:'manual',signal:controller.signal});
    const reset=Number(res.headers.get('X-RateLimit-Reset-In')),remaining=res.headers.get('X-RateLimit-Remaining');
    if(res.status===429||remaining==='0'){const retry=Number(res.headers.get('Retry-After'));nextAt=Math.max(nextAt,now()+1000*Math.min(3600,Math.max(1,reset||retry||60)))}
    if(!res.ok)return null;
    const data=await res.json();return Array.isArray(data)?data:null
   })();
   const data=await Promise.race([task,new Promise(resolve=>{timer=setTimeout(()=>{controller.abort();resolve(null)},timeout)})]);
   if(!data)return out;
   const wanted=new Set(missing);
   for(const row of data){const id=row?.recording_mbid,n=row?.total_user_count;if(!wanted.has(id)||!(n===null||Number.isSafeInteger(n)&&n>=0))continue;
    if(cache.size>=MAX_CACHE&&!cache.has(id))cache.delete(cache.keys().next().value);
    cache.set(id,{count:n,until:now()+TTL});if(n!==null)out.set(id,n)
   }
   return out
  }catch(e){return out}finally{clearTimeout(timer);inFlight=false}
 }
}
export const popularity=createPopularityClient();
