// Offline application shell only. Bump the cache version when changing cache policy.
// HTML contains the editor and renderer; no private drafts, uploads or API results belong here.
const SCOPE=new URL(self.registration.scope);
const INDEX=new URL('index.html',SCOPE);
const PREFIX='year-in-taste-shell:'+SCOPE.href+':';
const CACHE=PREFIX+'v2';
const NAVIGATION_TIMEOUT=5000;
function shellURL(value){
 const url=new URL(value,SCOPE);
 return url.origin===SCOPE.origin&&!url.search&&!url.hash&&(url.pathname===SCOPE.pathname||url.pathname===INDEX.pathname);
}
function validShell(response){
 return response.status===200&&shellURL(response.url)&&
 /^text\/html(?:\s*;|$)/i.test(response.headers.get('content-type')||'');
}
self.addEventListener('install',event=>{
 event.waitUntil((async()=>{
  const response=await fetch(SCOPE.href,{cache:'reload'});
  if(!validShell(response))throw Error('Invalid application shell');
  const cache=await caches.open(CACHE);
  await cache.put(SCOPE.href,response);
 })());
 // Do not call skipWaiting: keep the current session running until its clients close.
});
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith(PREFIX)&&key!==CACHE)await caches.delete(key);
  await self.clients.claim();
 })());
});
async function navigation(request){
 const controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),NAVIGATION_TIMEOUT);
 try{
  const response=await fetch(request,{cache:'no-store',signal:controller.signal});
  // Complete the HTML body within the same deadline before replacing a working shell.
  if(validShell(response))await response.clone().arrayBuffer();
  if(validShell(response)){
   // Cache failure must never prevent the user from opening the online editor.
   try{const cache=await caches.open(CACHE);await cache.put(SCOPE.href,response.clone())}catch(e){}
  }
  if(response.status<500)return response;
 }catch(e){}finally{clearTimeout(timer)}
 try{
  const cache=await caches.open(CACHE);
  const cached=await cache.match(SCOPE.href);
  if(cached)return cached;
 }catch(e){}
 return new Response('Year in Taste is unavailable offline. Reconnect and open the app once.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}});
}
self.addEventListener('fetch',event=>{
 const request=event.request;
 // Deliberately ignore all non-navigation requests (including same-origin API and image URLs).
 if(request.method!=='GET'||request.mode!=='navigate'||!shellURL(request.url))return;
 event.respondWith(navigation(request));
});
