// Run: node tests/regression.cjs
const fs=require('node:fs');

// Load the pure ES module using data URLs to keep Node tests compatible with Pages' ESM functions.
const musicRankingUrl='data:text/javascript;base64,'+Buffer.from(fs.readFileSync('functions/lib/music-ranking.js','utf8')).toString('base64');
const popularityUrl='data:text/javascript;base64,'+Buffer.from(fs.readFileSync('functions/lib/listenbrainz.js','utf8')).toString('base64');
const musicAdapterSource=()=>fs.readFileSync('functions/api/musicbrainz.js','utf8').replace("'../lib/music-ranking.js'",JSON.stringify(musicRankingUrl)).replace("'../lib/listenbrainz.js'",JSON.stringify(popularityUrl));
const assert=require('node:assert/strict');
const {test}=require('node:test');
const html=fs.readFileSync('index.html','utf8');
const js=html.slice(html.indexOf('<script>')+8,html.lastIndexOf('</script>'));
const section=(start,end)=>{const i=js.indexOf(start),j=js.indexOf(end,i);assert(i>=0&&j>i);return js.slice(i,j)};
const model=section('const THEMES=','let state=blank()');
const core=section('const SCHEMA=2','function message(');
const init=section('async function init(){','// v0.3 / v0.4:');
test('script syntax and DOM references',()=>{new Function(js);const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);assert.equal(new Set(ids).size,ids.length);for(const m of js.matchAll(/\$\('#([\w-]+)'\)/g))assert(ids.includes(m[1]),m[1])});
const pure=new Function('KEY',model+section('const SCHEMA=2','function readLocal(')+section('function chooseLayout(','function fitText(')+section('function rangeFor(','let galleryToken=')+section('function collageGeometry(',"$('#galleryprepare').onclick=")+section('const CRC_TABLE=',"$('#zip').onclick=")+'return {clean,chooseLayout,rangeFor,collageGeometry,crc32,zipStore,bestRecord,canRecover,isConflict,legacyRecord,validRecord}')('test');
const record=(name,revision,id,writer='other',baseId=null,anchorId=null)=>({schemaVersion:2,id,writer,revision,updatedAt:revision,data:{name,year:2026,awards:[]},baseId,anchorId});
for(const [name,fn] of [
['empty draft',()=>assert.equal(pure.clean({awards:[]}).awards.length,0)],
['award maximum',()=>assert.equal(pure.clean({awards:Array.from({length:101},()=>({}))}).awards.length,100)],
['old schema migration',()=>assert.equal(pure.clean({awards:[{title:'legacy',fit:'crop'}]}).awards[0].layout,'auto')],
['unknown schema',()=>assert.throws(()=>pure.clean({schemaVersion:3,awards:[]}))],
['invalid JSON shape',()=>assert.throws(()=>pure.clean({awards:'bad'}))],
['null award',()=>assert.equal(pure.clean({awards:[null]}).awards[0].title,'')],
['year limits',()=>{for(const y of [1900,2200])assert.equal(pure.clean({year:y,awards:[]}).year,y);for(const y of [1899,2201,2026.5])assert.equal(pure.clean({year:y,awards:[]}).year,2026)}],
['text limits',()=>{const a=pure.clean({awards:[{title:'字'.repeat(101),note:'字'.repeat(221)}]}).awards[0];assert.equal(a.title.length,100);assert.equal(a.note.length,220)}],
['untrusted image and theme',()=>{const x=pure.clean({theme:'__proto__',awards:[{cover:'https://example.com/a.png'},{cover:'data:image/svg+xml;base64,abc'}]});assert.equal(x.theme,'vintage');assert(x.awards.every(a=>!a.cover))}],
['image layouts',()=>{assert.equal(pure.chooseLayout(600,900),'portrait');assert.equal(pure.chooseLayout(800,800),'square');assert.equal(pure.chooseLayout(1920,1080),'wide');assert.equal(pure.chooseLayout(0,0),'text');assert.equal(pure.chooseLayout(600,900,'wide'),'wide')}],
['gallery and video group boundaries',()=>{assert.deepEqual(pure.rangeFor(10,9,9),[9]);assert.deepEqual(pure.rangeFor(21,20,20),[20]);assert.equal(pure.rangeFor(114,108,9).length,6)}],
['collage dimensions',()=>{assert.equal(pure.collageGeometry(9,'grid').height,1478);assert.equal(pure.collageGeometry(9,'long').height,8304)}],
['record ordering and conflict',()=>{const a=record('A',1,'a'),b=record('B',2,'b','a','a','a');assert.equal(pure.bestRecord([a,b]),b);assert(pure.canRecover(b,a));assert(!pure.canRecover(a,b));assert(pure.isConflict(b,a,record('C',2,'c')))}],
['CRC32 known vector',()=>assert.equal(pure.crc32(new TextEncoder().encode('123456789')),0xcbf43926)],
])test(name,fn);
test('ZIP central directory and UTF-8 names',async()=>{const data=new Uint8Array([1,2,3,4]),zip=pure.zipStore([{name:'年度.png',data}]);const b=new Uint8Array(await zip.arrayBuffer()),v=new DataView(b.buffer),e=b.length-22,central=v.getUint32(e+16,true);assert.equal(v.getUint32(0,true),0x04034b50);assert.equal(v.getUint32(central,true),0x02014b50);assert.equal(v.getUint32(e,true),0x06054b50);assert.equal(v.getUint16(e+10,true),1);assert.equal(v.getUint32(14,true),pure.crc32(data));assert.equal(new TextDecoder().decode(b.slice(30,30+v.getUint16(26,true))),'年度.png')});
function harness(){
 const storage=new Map(),idbData=new Map(),failedKeys=new Set(),faults={open:false,read:false,write:false},nodes=new Map();
 const $=s=>{if(!nodes.has(s))nodes.set(s,{textContent:'',disabled:false,classList:{remove(){}},click(){},inert:true});return nodes.get(s)};
 const localStorage={get length(){return storage.size},key(i){return [...storage.keys()][i]},getItem(k){return storage.get(k)||null},setItem(k,v){if(failedKeys.has(k))throw Error('quota');storage.set(k,v)},removeItem(k){storage.delete(k)}};
 const clone=v=>v==null?v:JSON.parse(JSON.stringify(v));
 const handle={close(){},transaction(name,mode){let aborted=false,puts=new Map(),deletes=new Set();const tx={error:null,abort(){aborted=true;Promise.resolve().then(()=>tx.onabort?.())},objectStore(){return {get(k){let req={result:null,error:null};Promise.resolve().then(()=>{if(faults.read){req.error=Error('read failure');req.onerror?.();if(mode==='readwrite'){tx.error=req.error;tx.onabort?.()}return}req.result=clone(idbData.get(k));req.onsuccess?.();if(mode==='readwrite'&&!aborted)Promise.resolve().then(()=>{if(aborted)return;if(faults.write){tx.error=Error('write failed');tx.onabort?.();return}for(const key of deletes)idbData.delete(key);for(const [key,v]of puts)idbData.set(key,clone(v));tx.oncomplete?.()})});return req},put(v,k){deletes.delete(k);puts.set(k,clone(v))},delete(k){puts.delete(k);deletes.add(k)}}}};return tx}};
 const indexedDB={open(){let req={result:handle};Promise.resolve().then(()=>{if(faults.open){req.error=Error('open failed');req.onerror?.()}else req.onsuccess?.()});return req}};
 return new Function('KEY','$','window','document','localStorage','BroadcastChannel','location','confirm','setTimeout','clearTimeout','message','renderAll','storage','idbData','failedKeys','faults','indexedDB',model+'\nlet state=blank(),selected=0,db=null,saveTimer,opened=new Set();\n'+core+init+'\nreturn {init,save,saveNow,readLocal,putLocal,localPreviousOf,dbMaintenance,storageUsage,videoExpired,formatBytes,get state(){return state},get current(){return current},get previous(){return previous},get dirty(){return dirty},get saving(){return saving},get conflicted(){return conflicted},storage,idbData,failedKeys,faults,LOCAL_CURRENT,LOCAL_PREVIOUS,DB_CURRENT,DB_PREVIOUS,JOURNAL,journalKey};')('test',$,{addEventListener(){}},{addEventListener(){}},localStorage,undefined,{},()=>true,()=>0,()=>{},()=>{},()=>{},storage,idbData,failedKeys,faults,indexedDB)
}
async function change(h,name){h.state.name=name;h.save();await h.saveNow()}
test('startup guard',async()=>{const h=harness();h.save();await h.saveNow();assert.equal(h.storage.size,0)});
test('legacy IDB migration',async()=>{const h=harness();h.idbData.set('current',{name:'legacy',awards:[{title:'keep'}]});await h.init();assert.equal(h.state.name,'legacy');assert(!h.idbData.has(h.DB_CURRENT));await change(h,'migrated');assert.equal(h.idbData.get(h.DB_CURRENT).data.name,'migrated');assert.equal(h.idbData.get('current').name,'legacy')});
test('newer fallback selected on startup',async()=>{const h=harness();h.idbData.set(h.DB_CURRENT,record('old',3,'a'));h.putLocal(h.LOCAL_CURRENT,record('new',4,'b'));await h.init();assert.equal(h.state.name,'new')});
test('legacy fallback previous record still readable',async()=>{const h=harness();h.putLocal(h.LOCAL_CURRENT,record('new',2,'b'));h.putLocal(h.LOCAL_PREVIOUS,record('old',1,'a'));await h.init();assert.equal(h.previous.data.name,'old')});
test('recover pending journal',async()=>{const h=harness();const r=record('saved',2,'base');h.idbData.set(h.DB_CURRENT,r);h.putLocal(h.LOCAL_CURRENT,r);h.putLocal(h.JOURNAL+'other',record('pending',3,'next','other','base','base'));await h.init();while(h.saving)await Promise.resolve();assert.equal(h.state.name,'pending');assert.equal(h.idbData.get(h.DB_CURRENT).data.name,'pending');assert(!h.readLocal(h.JOURNAL+'other'))});
test('IDB failure falls back and retry works',async()=>{const h=harness();await h.init();h.faults.write=true;await change(h,'first');assert(!h.dirty);h.failedKeys.add(h.LOCAL_CURRENT);await change(h,'second');assert(h.dirty);h.failedKeys.clear();await h.saveNow();assert(!h.dirty);assert.equal(h.readLocal(h.LOCAL_CURRENT).data.name,'second')});
test('IDB transaction detects conflicting remote',async()=>{const h=harness();await h.init();await change(h,'A');h.idbData.set(h.DB_CURRENT,record('B',h.current.revision+1,'remote'));await change(h,'stale');assert(h.conflicted);assert.equal(h.idbData.get(h.DB_CURRENT).data.name,'B')});
test('edits during save persist newest',async()=>{const h=harness();await h.init();h.state.name='first';h.save();const task=h.saveNow();h.state.name='second';h.save();await task;await h.saveNow();assert.equal(h.idbData.get(h.DB_CURRENT).data.name,'second')});
test('BUG-001: oversized draft removes obsolete pending journal',async()=>{const h=harness();await h.init();await change(h,'saved');h.state.name='small';h.save();assert(h.readLocal(h.journalKey));h.state.awards=[{cover:'x'.repeat(1800001)}];h.save();assert.equal(h.readLocal(h.journalKey),null)});
test('BUG-001: failed journal update removes stale journal',async()=>{const h=harness();await h.init();await change(h,'saved');h.state.name='small';h.save();assert(h.readLocal(h.journalKey));h.failedKeys.add(h.journalKey);h.state.name='new';h.save();assert.equal(h.readLocal(h.journalKey),null)});
test('BUG-002: failed fallback commit preserves current AND previous',async()=>{const h=harness();h.faults.open=true;await h.init();await change(h,'v1');await change(h,'v2');h.failedKeys.add(h.LOCAL_CURRENT);await change(h,'v3');const actual=h.readLocal(h.LOCAL_CURRENT);assert.equal(actual.data.name,'v2');assert.equal(h.localPreviousOf(actual).data.name,'v1');assert(h.dirty)});
test('atomic fallback history stays bounded and reloads',async()=>{const h=harness();h.faults.open=true;await h.init();for(let i=1;i<=5;i++)await change(h,'v'+i);const actual=h.readLocal(h.LOCAL_CURRENT);assert.equal(actual.data.name,'v5');assert.equal(actual.localPrevious.data.name,'v4');assert(!('localPrevious' in actual.localPrevious));const next=harness();next.faults.open=true;next.putLocal(next.LOCAL_CURRENT,actual);await next.init();assert.equal(next.state.name,'v5');assert.equal(next.previous.data.name,'v4')});

const rank=new Function('KEY',model+'return {award,rankedItems,resizeRanking,cleanRanking,clean,swapRank}')('test');
test('Top N presets preserve first place and existing fields',()=>{const a=rank.award('games','GAMES','Winner','Studio','Note');for(const n of [3,5,10]){assert(rank.resizeRanking(a,n));assert.equal(rank.rankedItems(a).length,n);assert.equal(rank.rankedItems(a)[0].title,'Winner');assert.equal(a.note,'Note')}});
test('Top N ranking roundtrip',()=>{const a=rank.award('games');a.title='Winner';rank.resizeRanking(a,10);a.ranking[0]={title:'Runner up',by:'Studio'};const b=rank.clean(JSON.parse(JSON.stringify({schemaVersion:2,awards:[a]}))).awards[0];assert.equal(rank.rankedItems(b).length,10);assert.deepEqual(b.ranking[0],{title:'Runner up',by:'Studio'});assert.equal(b.title,'Winner')});
test('Top N shrink keeps remaining ranks',()=>{const a=rank.award('games');rank.resizeRanking(a,10);a.ranking[0].title='Keep';assert(rank.resizeRanking(a,3));assert.equal(a.ranking.length,2);assert.equal(a.ranking[0].title,'Keep');assert(!rank.resizeRanking(a,999));assert.equal(a.ranking.length,2)});
test('Top N old JSON, invalid entries and upper limit',()=>{assert.deepEqual(rank.clean({awards:[{}]}).awards[0].ranking,[]);assert.equal(rank.cleanRanking(Array(100).fill(null)).length,9);assert.deepEqual(rank.cleanRanking([null]),[{title:'',by:''}]);assert.equal(rank.cleanRanking([{title:'x'.repeat(101)}])[0].title.length,100)});

const media=new Function('KEY',model+'return {MEDIA,mediaCategory,inferCategory,cleanMedia,clean}')('test');
test('five defaults plus custom and legacy category inference',()=>{assert.deepEqual(Object.keys(media.MEDIA),['movie','series','game','music','book','custom']);assert.equal(media.inferCategory({label:'年度剧集'}),'series');assert.equal(media.inferCategory({en:'ALBUM OF THE YEAR'}),'music');assert.equal(media.inferCategory({label:'年度威士忌'}),'custom');assert.equal(media.mediaCategory('__proto__'),'custom')});
test('legacy imported rankings and metadata still restore after removal of batch UI',()=>{const restored=media.clean({schemaVersion:2,awards:[{label:'Games',category:'game',title:'A',by:'Studio',ranking:[{title:'B',by:''},{title:'C',by:''},{title:'D',by:''}]},{label:'Books',category:'book',title:'A',media:{source:'openlibrary',sourceId:'OL1W',originalTitle:'A',year:2020}}]}).awards;assert.equal(restored[0].category,'game');assert.deepEqual(restored[0].ranking.map(x=>x.title),['B','C','D']);assert.equal(restored[1].media.sourceId,'OL1W');assert.equal(restored[1].media.year,2020);assert.equal(media.cleanMedia({source:'unknown',year:99999}).source,'manual');assert.equal(media.cleanMedia({year:99999}).year,null)});


test('TMDB, IGDB and Open Library retain timeout during metadata body read',async()=>{
 const orig=global.fetch;
 const specs=[
  ['tmdb','op=search&type=movie&q=A',{TMDB_ACCESS_TOKEN:'test'}],
  ['igdb','op=search&q=A',{IGDB_CLIENT_ID:'test',IGDB_CLIENT_SECRET:'secret'}],
  ['openlibrary','op=search&q=A',{}]
 ];
 try{for(const [name,q,env] of specs){
  const src=fs.readFileSync('functions/api/'+name+'.js','utf8').replace('setTimeout(()=>controller.abort(),10000)','setTimeout(()=>controller.abort(),30)');
  const {onRequestGet}=await import('data:text/javascript;base64,'+Buffer.from(src+'\n// body deadline').toString('base64'));
  let aborted=false;
  global.fetch=async(url,{signal})=>{
   if(new URL(url).hostname==='id.twitch.tv')return Response.json({access_token:'token',expires_in:3600});
   return new Response(new ReadableStream({start(c){signal.addEventListener('abort',()=>{aborted=true;c.error(Error('aborted'))},{once:true})}}),{headers:{'content-type':'application/json'}});
  };
  const r=await onRequestGet({request:new Request('https://example.test/api/'+name+'?'+q),env});
  assert.equal(r.status,502,name);assert.equal((await r.json()).error,'upstream_timeout',name);assert(aborted,name);
 }}finally{global.fetch=orig}
});
test('Provider image streams reject oversized bodies early without trusting Content-Length',async()=>{
 const orig=global.fetch;
 const specs=[['tmdb','%2Fgood.jpg',{TMDB_ACCESS_TOKEN:'test'}],['igdb','co123',{IGDB_CLIENT_ID:'test',IGDB_CLIENT_SECRET:'secret'}],['openlibrary','book%3A123',{}]];
 try{for(const [name,path,env] of specs){
  const src=fs.readFileSync('functions/api/'+name+'.js','utf8');
  const {onRequestGet}=await import('data:text/javascript;base64,'+Buffer.from(src+'\n// bounded image stream').toString('base64'));
  let pulled=0,canceled=false;
  global.fetch=async()=>new Response(new ReadableStream({pull(c){pulled++;c.enqueue(new Uint8Array(3000000));if(pulled>=4)c.close()},cancel(){canceled=true}}),{headers:{'content-type':'image/jpeg'}});
  const r=await onRequestGet({request:new Request('https://example.test/api/'+name+'?op=image&path='+path),env});
  assert.equal(r.status,413,name);assert.equal((await r.json()).error,'image_too_large',name);assert(canceled,name);assert(pulled<4,name);
 }}finally{global.fetch=orig}
});
test('Provider image body stalls time out after response headers',async()=>{
 const orig=global.fetch;
 const specs=[['tmdb','%2Fgood.jpg',{TMDB_ACCESS_TOKEN:'test'}],['igdb','co123',{IGDB_CLIENT_ID:'test',IGDB_CLIENT_SECRET:'secret'}],['openlibrary','book%3A123',{}]];
 try{for(const [name,path,env] of specs){
  const src=fs.readFileSync('functions/api/'+name+'.js','utf8').replace('setTimeout(()=>controller.abort(),10000)','setTimeout(()=>controller.abort(),30)');
  const {onRequestGet}=await import('data:text/javascript;base64,'+Buffer.from(src+'\n// image body deadline').toString('base64'));
  global.fetch=async(url,{signal})=>new Response(new ReadableStream({start(c){signal.addEventListener('abort',()=>c.error(Error('aborted')),{once:true})}}),{headers:{'content-type':'image/jpeg'}});
  const r=await onRequestGet({request:new Request('https://example.test/api/'+name+'?op=image&path='+path),env});
  assert.equal(r.status,502,name);assert.equal((await r.json()).error,'upstream_timeout',name);
 }}finally{global.fetch=orig}
});

test('IGDB concurrent cold requests use one OAuth token and preserve actual API spacing',async()=>{
 const src=fs.readFileSync('functions/api/igdb.js','utf8');
 const {onRequestGet}=await import('data:text/javascript;base64,'+Buffer.from(src+'\n// concurrent OAuth').toString('base64'));
 const env={IGDB_CLIENT_ID:'test',IGDB_CLIENT_SECRET:'secret'},orig=global.fetch,starts=[];let tokens=0;
 global.fetch=async url=>{if(new URL(url).hostname==='id.twitch.tv'){tokens++;await new Promise(r=>setTimeout(r,30));return Response.json({access_token:'token',expires_in:3600})}if(!starts.length){const until=Date.now()+20;while(Date.now()<until){/* simulate synchronous dispatch overhead */}}starts.push(Date.now());return Response.json([{id:1,name:'Game'}])};
 const call=id=>onRequestGet({request:new Request('https://example.test/api/igdb?op=detail&id='+id),env});
 try{const results=await Promise.all([call(1),call(2),call(3)]);assert(results.every(r=>r.status===200));assert.equal(tokens,1);assert.equal(starts.length,3);for(let i=1;i<starts.length;i++)assert(starts[i]-starts[i-1]>=300)}finally{global.fetch=orig}
});
test('IGDB queue deadline releases pending count and does not send rejected work',async()=>{
 const src=fs.readFileSync('functions/api/igdb.js','utf8').replace('QUEUE_WAIT=4000','QUEUE_WAIT=40').replace('MIN_INTERVAL=300','MIN_INTERVAL=10');
 const {onRequestGet}=await import('data:text/javascript;base64,'+Buffer.from(src+'\n// bounded queue').toString('base64'));
 const env={IGDB_CLIENT_ID:'test',IGDB_CLIENT_SECRET:'secret'},orig=global.fetch;let release,calls=0;
 global.fetch=async url=>{if(new URL(url).hostname==='id.twitch.tv')return Response.json({access_token:'token',expires_in:3600});calls++;if(calls===1)await new Promise(r=>{release=r});return Response.json([{id:1,name:'Game'}])};
 const call=id=>onRequestGet({request:new Request('https://example.test/api/igdb?op=detail&id='+id),env});
 try{const first=call(1);while(!release)await Promise.resolve();assert.equal((await call(2)).status,429);assert.equal(calls,1);release();assert.equal((await first).status,200);assert.equal((await call(3)).status,200);assert.equal(calls,2)}finally{release?.();global.fetch=orig}
});
test('Open Library concurrent metadata requests respect actual dispatch spacing',async()=>{
 const src=fs.readFileSync('functions/api/openlibrary.js','utf8');
 const {onRequestGet}=await import('data:text/javascript;base64,'+Buffer.from(src+'\n// actual spacing').toString('base64'));
 const orig=global.fetch,starts=[];
 global.fetch=async()=>{starts.push(Date.now());return Response.json({docs:[]})};
 const call=q=>onRequestGet({request:new Request('https://example.test/api/openlibrary?q='+q),env:{}});
 try{const results=await Promise.all([call('a'),call('b'),call('c')]);assert(results.every(r=>r.status===200));assert.equal(starts.length,3);for(let i=1;i<starts.length;i++)assert(starts[i]-starts[i-1]>=1100)}finally{global.fetch=orig}
});
test('Open Library rejects queue waits beyond deadline and canceled work without sending',async()=>{
 const src=fs.readFileSync('functions/api/openlibrary.js','utf8').replace('QUEUE_WAIT=4000','QUEUE_WAIT=30').replace('MIN_INTERVAL=1100','MIN_INTERVAL=100');
 const {onRequestGet}=await import('data:text/javascript;base64,'+Buffer.from(src+'\n// queue guards').toString('base64'));
 const orig=global.fetch;let calls=0;global.fetch=async()=>{calls++;return Response.json({docs:[]})};
 const call=(q,signal)=>onRequestGet({request:new Request('https://example.test/api/openlibrary?q='+q,{signal}),env:{}});
 try{assert.equal((await call('a')).status,200);assert.equal((await call('b')).status,429);const c=new AbortController();const waiting=call('c',c.signal);c.abort();assert.equal((await waiting).status,502);assert.equal(calls,1);await new Promise(r=>setTimeout(r,110));assert.equal((await call('d')).status,200);assert.equal(calls,2)}finally{global.fetch=orig}
});
test('TMDB server: no key, validation, normalized search, detail, poster and upstream errors',async()=>{
 const src=fs.readFileSync('functions/api/tmdb.js','utf8');
 const {onRequestGet}=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
 const call=(query,env={TMDB_ACCESS_TOKEN:'test-only-token'})=>onRequestGet({request:new Request('https://example.test/api/tmdb?'+query),env});
 const orig=global.fetch;let requests=[],fail=0;
 global.fetch=async(url,options)=>{const u=new URL(url);requests.push({u,options});if(fail)return new Response('{}',{status:fail});
 if(u.hostname==='image.tmdb.org')return new Response(new Uint8Array([1,2,3]),{headers:{'content-type':'image/jpeg'}});
 if(u.pathname.includes('/search/'))return Response.json({results:[{id:2,title:'Movie',original_title:'Original',release_date:'2024-01-01',poster_path:'/good.jpg'},{id:3,title:'Adult',adult:true}]});
 return Response.json({id:2,title:'Movie',original_title:'Original',release_date:'2024-01-01',poster_path:'/good.jpg',credits:{crew:[{job:'Director',name:'Director'},{job:'Writer',name:'Writer'}]},images:{posters:[{file_path:'/good.jpg'},{file_path:'/alt.png'},{file_path:'https://bad.test'}]}});
 };
 try{
 assert.equal((await call('op=search&type=movie&q=A',{})).status,503);
 assert.equal((await call('op=search&type=bad&q=A')).status,400);
 assert.equal((await call('op=search&type=movie&q=')).status,400);
 assert.equal((await call('op=detail&type=movie&id=../../')).status,400);
 assert.equal((await call('op=image&path=https://bad.test')).status,400);
 assert.equal(requests.length,0);
 let result=await (await call('op=search&type=movie&q=Test')).json();assert.equal(result.items.length,1);assert.equal(result.items[0].title,'Movie');assert.equal(requests[0].u.hostname,'api.themoviedb.org');assert.equal(requests[0].options.headers.Authorization,'Bearer test-only-token');assert.equal(requests[0].options.redirect,'manual');assert(!JSON.stringify(result).includes('test-only-token'));
 let detail=await (await call('op=detail&type=movie&id=2')).json();assert.equal(detail.item.creator,'Director');assert.deepEqual(detail.posters,['/good.jpg','/alt.png']);
 let image=await call('op=image&path=%2Fgood.jpg&size=full');assert.equal(image.headers.get('content-type'),'image/jpeg');assert.equal(requests.at(-1).u.hostname,'image.tmdb.org');assert.equal(requests.at(-1).options.headers,undefined);
 fail=302;let red=await (await call('op=search&type=movie&q=Test')).json();assert.equal(red.error,'upstream_redirect');assert.equal(red.upstreamStatus,302);fail=429;assert.equal((await call('op=search&type=series&q=Test')).status,429);fail=401;assert.equal((await (await call('op=search&type=movie&q=Test')).json()).error,'authentication_failed');
 }finally{global.fetch=orig}
});

test('IGDB OAuth, cache, alias fallback, normalization, safe images and errors',async()=>{
 const src=fs.readFileSync('functions/api/igdb.js','utf8');
 const {onRequestGet}=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
 const env={IGDB_CLIENT_ID:'fake-client',IGDB_CLIENT_SECRET:'fake-secret'},call=(q,e=env)=>onRequestGet({request:new Request('https://example.test/api/igdb?'+q),env:e});
 const orig=global.fetch;let requests=[],fail=0;const game={id:42,name:'Game',first_release_date:1735689600,cover:{image_id:'co123'},involved_companies:[{developer:true,company:{name:'Studio'}},{developer:false,company:{name:'Publisher'}}],alternative_names:[{name:'游戏'}],artworks:[{image_id:'art456'}]};
 global.fetch=async(url,o)=>{let u=new URL(url);requests.push({u,o});if(u.hostname==='id.twitch.tv')return Response.json({access_token:'fake-token',expires_in:3600});if(fail)return new Response('{}',{status:fail});if(u.hostname==='images.igdb.com')return new Response(new Uint8Array([1,2,3]),{headers:{'content-type':'image/jpeg'}});if(u.pathname.endsWith('/alternative_names'))return Response.json([{game:42}]);if(o.body.includes('search "游戏"'))return Response.json([]);return Response.json([game])};
 try{
 assert.equal((await call('op=search&q=A',{})).status,503);assert.equal((await call('op=search&q=')).status,400);assert.equal((await call('op=detail&id=../../')).status,400);assert.equal((await call('op=image&path=https://bad.test')).status,400);assert.equal(requests.length,0);
 let result=await(await call('op=search&q='+encodeURIComponent('游戏'))).json();assert.equal(result.items[0].title,'Game');assert.equal(result.items[0].creator,'Studio');assert.equal(result.items[0].year,2025);assert(requests.some(x=>x.u.pathname.endsWith('/alternative_names')));assert.equal(requests.filter(x=>x.u.hostname==='id.twitch.tv').length,1);assert(!JSON.stringify(result).includes('fake-token'));assert.equal(requests[1].o.redirect,'manual');
 let detail=await(await call('op=detail&id=42')).json();assert.deepEqual(detail.posters,['co123','art456']);assert.equal(requests.filter(x=>x.u.hostname==='id.twitch.tv').length,1);
 let image=await call('op=image&path=co123&size=full');assert.equal(image.headers.get('content-type'),'image/jpeg');assert.equal(requests.at(-1).u.hostname,'images.igdb.com');assert.equal(requests.at(-1).o.headers,undefined);
 fail=429;assert.equal((await call('op=search&q=Game')).status,429);fail=401;assert.equal((await(await call('op=detail&id=42')).json()).error,'authentication_failed');
 }finally{global.fetch=orig}
});

 test('IGDB localized name search and bounded known Chinese fallback',async()=>{
 const src=fs.readFileSync('functions/api/igdb.js','utf8');
 const {onRequestGet}=await import('data:text/javascript;base64,'+Buffer.from(src+'\n// localized test instance').toString('base64'));
 const env={IGDB_CLIENT_ID:'local-test',IGDB_CLIENT_SECRET:'local-secret'},call=q=>onRequestGet({request:new Request('https://example.test/api/igdb?'+new URLSearchParams({op:'search',q})),env});
 const orig=global.fetch;const calls=[];const localized={id:101,name:'Localized Game',game_localizations:[{name:'本地化游戏'}]},bg={id:102,name:"Baldur's Gate 3"};
 global.fetch=async(url,o)=>{let u=new URL(url),p=u.pathname,b=o.body;calls.push({p,b});if(u.hostname==='id.twitch.tv')return Response.json({access_token:'token',expires_in:3600});if(p.endsWith('/alternative_names'))return Response.json([]);if(p.endsWith('/game_localizations'))return Response.json(b.includes('本地化游戏')?[{game:101}]:[]);if(b.includes('where id = (101)'))return Response.json([localized]);if(b.includes('search "Baldur\'s Gate'))return Response.json([bg]);return Response.json([])};
 try{let a=await(await call('本地化游戏')).json();assert.equal(a.items[0].id,101);assert(a.items[0].aliases.includes('本地化游戏'));assert(calls.some(x=>x.p.endsWith('/game_localizations')));
 let b=await(await call('博德之门')).json();assert.equal(b.items[0].originalTitle,"Baldur's Gate 3");let c=await(await call('博德之门 3')).json();assert.equal(c.items[0].id,102);
 let d=await(await call('未知游戏名称')).json();assert.deepEqual(d.items,[]);assert.equal(calls.filter(x=>x.b?.includes('search "Baldur\'s Gate')).length,2);
 }finally{global.fetch=orig}
 });

 test('MusicBrainz search and detail, artist and album types, safe cover redirect',async()=>{
 const src=musicAdapterSource();const {onRequestGet}=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
 const id='12345678-1234-1234-1234-123456789abc',call=q=>onRequestGet({request:new Request('https://example.test/api/musicbrainz?'+q)}),orig=global.fetch,calls=[];
 const album={id,title:'Diamond Life','first-release-date':'1984-01-01','artist-credit':[{name:'Sade'}]},song={id,title:'Self Control','first-release-date':'1984','artist-credit':[{name:'Laura Branigan'}],releases:[{id,'release-group':{id}}]},artist={id,name:'Sade',type:'Group','life-span':{begin:'1982'}};
 global.fetch=async(url,o)=>{let u=new URL(url);calls.push([u,o]);if(u.hostname==='coverartarchive.org')return new Response(null,{status:307,headers:{location:'https://archive.org/download/test/a.jpg'}});if(u.hostname==='archive.org')return new Response(new Uint8Array([1,2,3]),{headers:{'content-type':'image/jpeg'}});const entity=u.pathname.split('/')[3],detail=u.pathname.endsWith(id),x=entity==='artist'?artist:entity==='recording'?song:album;return Response.json(detail?x:{[entity+'s']:[x]})};
 try{assert.equal((await call('op=search&kind=bad&q=x')).status,400);assert.equal((await call('op=detail&id=bad')).status,400);
 let a=await(await call('op=search&kind=song&q=Self+Control')).json();assert.equal(a.items[0].creator,'Laura Branigan');assert.equal(a.items[0].year,1984);assert.equal(a.items[0].poster,'group:'+id);
 let b=await(await call('op=detail&kind=album&id='+id)).json();assert.deepEqual(b.posters,['group:'+id]);assert.equal(b.item.title,'Diamond Life');
 let c=await(await call('op=search&kind=artist&q=Sade')).json();assert.equal(c.items[0].title,'Sade');assert.equal(c.items[0].poster,null);
 assert.equal((await call('op=image&path=group:'+id)).headers.get('content-type'),'image/jpeg');assert.equal(calls[0][1].headers['User-Agent'].includes('YearInTaste'),true);assert.equal(calls.at(-1)[0].hostname,'archive.org');
 assert.equal((await call('op=image&path=https://evil.test')).status,400);
 }finally{global.fetch=orig}
 });

 test('Open Library title, ISBN and author lookup, detail covers and safe image validation',async()=>{
 const src=fs.readFileSync('functions/api/openlibrary.js','utf8');const {onRequestGet}=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
 const call=q=>onRequestGet({request:new Request('https://example.test/api/openlibrary?'+q)}),orig=global.fetch,calls=[];
 global.fetch=async(url,o)=>{let u=new URL(url);calls.push(u);if(u.hostname==='covers.openlibrary.org')return new Response(new Uint8Array([1,2,3]),{headers:{'content-type':'image/jpeg'}});if(u.pathname==='/search/authors.json')return Response.json({docs:[{key:'OL1A',name:'Tolkien'}]});if(u.pathname==='/authors/OL1A.json')return Response.json({name:'Tolkien'});if(u.pathname==='/works/OL1W.json')return Response.json({title:'The Hobbit',authors:[{author:{key:'/authors/OL1A'}}],covers:[123,456,-1]});return Response.json({docs:[{key:'/works/OL1W',title:'The Hobbit',author_name:['Tolkien'],first_publish_year:1937,cover_i:123}]})};
 try{assert.equal((await call('op=detail&id=../')).status,400);assert.equal((await call('op=image&path=https://evil.test')).status,400);let a=await(await call('op=search&q=978-0-261-10334-4')).json();assert.equal(a.items[0].year,1937);assert.equal(calls[0].searchParams.get('q'),'isbn:9780261103344');const count=calls.length;let repeated=await(await call('op=search&q=978-0-261-10334-4')).json();assert.deepEqual(repeated,a);assert.equal(calls.length,count);assert.equal((await call('op=search&kind=unknown&q=x')).status,400);let b=await(await call('op=detail&id=OL1W')).json();assert.deepEqual(b.posters,['book:123','book:456']);assert.equal(b.item.creator,'Tolkien');let c=await(await call('op=search&kind=author&q=Tolkien')).json();assert.equal(c.items[0].id,'OL1A');assert.equal((await call('op=image&path=book:123')).headers.get('content-type'),'image/jpeg');assert.equal(calls.at(-1).searchParams.get('default'),'false');
 }finally{global.fetch=orig}
 });

 test('API cache canonical key, rate budget, and errors are never cached',async()=>{
 const src=fs.readFileSync('functions/api/_middleware.js','utf8');const {onRequest,keyFor,eligible,throttle}=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
 const req=q=>new Request('https://example.test/api/musicbrainz?'+q);
 assert.equal(keyFor(req('q=Sade&kind=artist')).url,keyFor(req('kind=artist&op=search&q=Sade')).url);
 assert.equal(keyFor(req('op=image&path=x')),null);assert.equal(keyFor(req('q=x&q=y')),null);assert.equal(keyFor(req('q=x&unknown=1')),null);
 const data=()=>new Response('{"items":[]}',{headers:{'content-type':'application/json','cache-control':'public, max-age=300'}});
 assert(eligible(data()));assert(!eligible(new Response('{}',{status:429,headers:{'content-type':'application/json','cache-control':'public'}})));
 for(let i=0;i<12;i++)assert(throttle('test','musicbrainz',1000));assert(!throttle('test','musicbrainz',1000));assert(throttle('test','musicbrainz',2000));assert(throttle('test','igdb',1000));
 const old=Object.getOwnPropertyDescriptor(globalThis,'caches'),store=new Map();let hits=0;Object.defineProperty(globalThis,'caches',{configurable:true,value:{default:{match:async key=>store.get(key.url)?.clone(),put:async(key,value)=>store.set(key.url,value.clone())}}});
 try{const context={request:req('q=Sade&kind=artist'),next:async()=>{hits++;return data()}};assert.equal((await onRequest(context)).headers.get('X-YIT-Cache'),'MISS');assert.equal((await onRequest(context)).headers.get('X-YIT-Cache'),'HIT');assert.equal(hits,1);
 const err={request:req('q=fail'),next:async()=>new Response('{}',{status:503,headers:{'content-type':'application/json','cache-control':'no-store'}})};assert.equal((await onRequest(err)).status,503);assert.equal(store.size,1);
 }finally{if(old)Object.defineProperty(globalThis,'caches',old);else delete globalThis.caches}
 });
 test('MusicBrainz explicit artist search and recording variants remain selectable',async()=>{
 const src=musicAdapterSource();const {onRequestGet}=await import('data:text/javascript;base64,'+Buffer.from(src+'\n// grouping test').toString('base64'));
 const orig=global.fetch;let query;const id=n=>'12345678-1234-1234-1234-123456789ab'+n;
 global.fetch=async(url)=>{if(new URL(url).hostname==='api.listenbrainz.org')return Response.json([]);query=new URL(url).searchParams.get('query');return Response.json({recordings:[{id:id(1),title:'Self Control','artist-credit':[{name:'Laura Branigan'}],'first-release-date':'1993'},{id:id(2),title:'Self Control','artist-credit':[{name:'Laura Branigan'}],'first-release-date':'1984'},{id:id(3),title:'Self Control','artist-credit':[{name:'Other'}],'first-release-date':'1983'}]})};
 try{const res=await onRequestGet({request:new Request('https://example.test/api/musicbrainz?'+new URLSearchParams({q:'Self Control / Laura Branigan',kind:'song'}))});let j=await res.json();assert(query.includes('AND artistname:(Laura Branigan)'));assert.equal(j.items.length,2);assert.equal(j.items[0].year,1984);assert.equal(j.items[0].versions[0].id,id(1));assert.equal(j.items[1].creator,'Other')}finally{global.fetch=orig}
 });

 test('Open Library diagnostics distinguish forbidden, invalid JSON and transport errors',async()=>{
 const src=fs.readFileSync('functions/api/openlibrary.js','utf8');const {onRequestGet}=await import('data:text/javascript;base64,'+Buffer.from(src+'\n// diagnostics test').toString('base64'));let mode=403,ua='';const orig=global.fetch;
 global.fetch=async(url,o)=>{ua=o.headers['User-Agent'];if(mode==='network')throw new TypeError('private network detail');if(mode==='html')return new Response('<html>blocked</html>');return new Response('{}',{status:mode})};
 const call=q=>onRequestGet({request:new Request('https://example.test/api/openlibrary?'+new URLSearchParams({q})),env:{OPENLIBRARY_CONTACT_EMAIL:'contact@example.org'}});
 try{let a=await(await call('A')).json();assert.equal(a.error,'upstream_forbidden');assert.equal(a.upstreamStatus,403);assert(ua.includes('contact@example.org'));mode='html';let b=await(await call('B')).json();assert.equal(b.error,'upstream_invalid_json');mode='network';let c=await(await call('C')).json();assert.equal(c.error,'upstream_network_error');assert(!JSON.stringify(c).includes('private network detail'))}finally{global.fetch=orig}
 });

test('rank covers, metadata and fit follow promotion to first place and restore',()=>{const a=rank.award('books','BOOKS','First','A','Keep note');const red='data:image/jpeg;base64,YQ==',blue='data:image/png;base64,Yg==';a.cover=red;a.fit='crop';a.media={source:'openlibrary',sourceId:'OL1W'};a.layout='portrait';rank.resizeRanking(a,3);a.ranking[0]={title:'Second',by:'B',cover:blue,fit:'contain',media:{source:'openlibrary',sourceId:'OL2W'}};assert(rank.swapRank(a,1,0));assert.equal(a.title,'Second');assert.equal(a.cover,blue);assert.equal(a.media.sourceId,'OL2W');assert.equal(a.ranking[0].cover,red);assert.equal(a.ranking[0].fit,'crop');assert.equal(a.ranking[0].media.sourceId,'OL1W');assert.equal(a.note,'Keep note');assert.equal(a.layout,'portrait');const b=rank.clean({schemaVersion:2,awards:[a]}).awards[0];assert.equal(b.cover,blue);assert.equal(b.ranking[0].cover,red);assert.equal(b.ranking[0].media.sourceId,'OL1W');assert(!rank.swapRank(b,0,10));assert.equal(rank.cleanRanking([{cover:'https://evil.test/x.jpg'},{cover:'data:image/svg+xml;base64,YQ=='},{cover:'data:image/png;base64,'+'a'.repeat(2200001)}]).filter(x=>x.cover).length,0)});

test('video cache expires after seven days, current draft unaffected',async()=>{const h=harness();await h.init();await change(h,'Keep');const old=Date.now()-8*86400000;h.idbData.set('v2-last-video',{createdAt:old,blob:{size:1024}});assert(h.videoExpired({createdAt:old}));assert(!h.videoExpired({createdAt:Date.now()-86400000}));await h.dbMaintenance('expire-video');assert(!h.idbData.has('v2-last-video'));assert.equal(h.idbData.get(h.DB_CURRENT).data.name,'Keep');h.idbData.set('v2-last-video',{createdAt:Date.now(),blob:{size:1024}});await h.dbMaintenance('expire-video');assert(h.idbData.has('v2-last-video'));assert.equal((await h.storageUsage()).video,1024);await h.dbMaintenance('video');assert(!h.idbData.has('v2-last-video'))});
test('history cleanup refuses to delete only legacy draft and detects newer remote',async()=>{const h=harness();h.idbData.set('current',{name:'Legacy',awards:[]});await h.init();await assert.rejects(h.dbMaintenance('history',h.current));assert.equal(h.idbData.get('current').name,'Legacy');await change(h,'Saved');await change(h,'Latest');await h.dbMaintenance('history',h.current);assert(!h.idbData.has(h.DB_PREVIOUS));assert(!h.idbData.has('current'));assert.equal(h.idbData.get(h.DB_CURRENT).data.name,'Latest');h.idbData.set(h.DB_CURRENT,record('Remote',h.current.revision+1,'remote'));await assert.rejects(h.dbMaintenance('history',h.current));assert.equal(h.idbData.get(h.DB_CURRENT).data.name,'Remote')});
test('compact mirror keeps current large draft without duplicating previous',async()=>{const h=harness();await h.init();h.state.awards=[{cover:'x'.repeat(950000)}];await change(h,'first');await change(h,'second');assert.equal(h.readLocal(h.LOCAL_CURRENT).data.name,'second');assert.equal(h.readLocal(h.LOCAL_CURRENT).localPrevious,null);assert.equal(h.idbData.get(h.DB_PREVIOUS).data.name,'first');assert.equal(h.formatBytes(1048576),'1.0 MB')});
test('full cleanup retains only a blank revision marker in primary storage',async()=>{const h=harness();await h.init();await change(h,'Old');await change(h,'Private');h.idbData.set('v2-last-video',{createdAt:Date.now(),blob:{size:1}});const marker={...record('',h.current.revision+1,'reset'),reset:true};await h.dbMaintenance('all',h.current,marker);assert.equal(h.idbData.get(h.DB_CURRENT).id,'reset');assert(!h.idbData.has(h.DB_PREVIOUS));assert(!h.idbData.has('v2-last-video'))});

test('TMDB season identity survives cleaning, ranking and legacy compatibility',()=>{
 const media={source:'tmdb',sourceId:'60574',kind:'season',seasonNumber:3,year:2016,originalTitle:'Peaky Blinders · Season 3'};
 const x=pure.clean({awards:[{title:'Season 3',media,ranking:[{title:'Specials',media:{...media,seasonNumber:0}},{title:'Invalid',media:{...media,seasonNumber:-1}}]},{media:{source:'tmdb',sourceId:'60574',year:2013}}]});
 assert.equal(x.awards[0].media.seasonNumber,3);assert.equal(x.awards[0].media.kind,'season');assert.equal(x.awards[0].ranking[0].media.seasonNumber,0);assert(!('seasonNumber' in x.awards[0].ranking[1].media));assert(!('seasonNumber' in x.awards[1].media));assert.equal(pure.clean(JSON.parse(JSON.stringify(x))).awards[0].media.seasonNumber,3);
});
test('TMDB season search, language, validation, independent season posters',async()=>{
 const src=fs.readFileSync('functions/api/tmdb.js','utf8'),{onRequestGet}=await import('data:text/javascript;base64,'+Buffer.from(src+'\n// seasons').toString('base64'));
 const call=p=>onRequestGet({request:new Request('https://example.test/api/tmdb?'+new URLSearchParams(p)),env:{TMDB_ACCESS_TOKEN:'test-only-token'}});
 const old=global.fetch,calls=[];global.fetch=async url=>{const u=new URL(url);calls.push(u);if(u.pathname.endsWith('/search/tv'))return Response.json({results:[{id:60574,name:'Peaky Blinders',original_name:'Peaky Blinders',first_air_date:'2013-01-01'}]});if(u.pathname.endsWith('/season/3'))return Response.json({id:311,season_number:3,name:'Season 3',air_date:'2016-01-01',poster_path:'/s3.jpg',images:{posters:[{file_path:'/s3-alt.jpg'},{file_path:'https://bad.test'}]}});return Response.json({id:60574,name:'Peaky Blinders',original_name:'Peaky Blinders',created_by:[{name:'Creator'}],seasons:[{season_number:0,name:'Specials'},{season_number:3,name:'Season 3',air_date:'2016-01-01',episode_count:6,poster_path:'/s3.jpg'},{season_number:1,name:'Season 1',poster_path:'/s1.jpg'}]})};
 try{
 for(const [q,lang] of [['浴血黑帮 第三季','zh-CN'],['Peaky Blinders Season 3','en-US'],['ピーキー・ブラインダーズ シーズン3','ja-JP'],['Peaky Blinders S03','en-US']]){const data=await(await call({op:'search',type:'series',q,language:lang})).json();assert.equal(data.requestedSeason,3);assert.equal(calls.at(-1).searchParams.get('language'),lang);assert(!/Season 3|第三季|シーズン3|S03/.test(calls.at(-1).searchParams.get('query')))}
 const plain=await(await call({op:'search',type:'series',q:'Peaky Blinders',language:'invalid'})).json();assert(!('requestedSeason' in plain));assert.equal(calls.at(-1).searchParams.get('language'),'zh-CN');
 const list=await(await call({op:'seasons',type:'series',id:'60574',language:'en-US'})).json();assert.deepEqual(list.items.map(s=>s.seasonNumber),[1,3,0]);assert.equal(list.items[1].id,60574);assert.equal(list.items[1].title,'Peaky Blinders · Season 3');assert.equal(list.items[1].year,2016);assert.equal(list.items[1].episodeCount,6);
 const detail=await(await call({op:'season_detail',type:'series',id:'60574',seasonNumber:'3',language:'ja-JP'})).json();assert.equal(detail.item.id,60574);assert.equal(detail.item.seasonNumber,3);assert.deepEqual(detail.posters,['/s3.jpg','/s3-alt.jpg']);assert(calls.at(-1).searchParams.get('include_image_language').startsWith('ja,'));
 const count=calls.length;for(const bad of [{op:'seasons',type:'movie',id:'60574'},{op:'seasons',type:'series',id:'../2'},{op:'season_detail',type:'series',id:'60574',seasonNumber:'-1'},{op:'season_detail',type:'series',id:'60574',seasonNumber:''}])assert.equal((await call(bad)).status,400);assert.equal(calls.length,count);
 }finally{global.fetch=old}
});
test('TMDB cache keys distinguish locale, series id and season number',async()=>{
 const src=fs.readFileSync('functions/api/_middleware.js','utf8'),{keyFor}=await import('data:text/javascript;base64,'+Buffer.from(src+'\n// season key').toString('base64'));
 const key=q=>keyFor(new Request('https://example.test/api/tmdb?'+q))?.url;
 const base='op=season_detail&type=series&id=60574&seasonNumber=3&language=ja-JP';
 assert(key(base));assert.notEqual(key(base),key(base.replace('ja-JP','en-US')));assert.notEqual(key(base),key(base.replace('seasonNumber=3','seasonNumber=4')));assert.notEqual(key(base),key(base.replace('60574','42')));assert(key('op=seasons&type=series&id=60574&language=ja-JP'));assert.notEqual(key('op=search&type=series&q=Peaky&language=ja-JP'),key('op=search&type=series&q=Peaky&language=en-US'));
});

test('Music ranking: deterministic grouping, explicit artist, official releases, conservative qualifiers',async()=>{
 const {baseTitle,groupedResults}=await import(musicRankingUrl);
 const id=n=>'12345678-1234-1234-1234-'+String(n).padStart(12,'0');
 const row=(n,artist,title,year,groups=0,disambiguation='')=>({id:id(n),title,'first-release-date':String(year),'artist-credit':[{name:artist,artist:{id:id(1000+['Sade','Other','Tribute Band','Nine Inch Nails','Johnny Cash'].indexOf(artist)),name:artist}}],disambiguation,score:100,releases:Array.from({length:groups},(_,i)=>({id:id(n*100+i),status:'Official',date:String(year),'release-group':{id:id(50000+n*100+i),'primary-type':'Album','secondary-types':[]}}))});
 assert.equal(baseTitle('Smooth Operator (Live)'),'smooth operator');
 assert.equal(baseTitle('Smooth Operator - Remastered 2011'),'smooth operator');
 assert.equal(baseTitle('Smooth Operator (Radio Edit)'),'smooth operator');
 assert.equal(baseTitle('Song (Part II)'),'song (part ii)');
 assert.equal(baseTitle('Hurt (Instrumental)'),'hurt');
 const noise=Array.from({length:40},(_,i)=>({...row(200+i,'Other','Smooth Operator',2000+i,0),'artist-credit':[{name:'Other '+i,artist:{id:id(900+i)}}]}));
 const original=row(1,'Sade','Smooth Operator',1984,6),live=row(2,'Sade','Smooth Operator (Live)',1983,1),remix=row(3,'Sade','Smooth Operator (Radio Edit)',1985,1),tribute=row(4,'Tribute Band','Smooth Operator',1980,12,'karaoke');
 const candidates=[...noise,tribute,live,remix,original,original];
 const results=groupedResults(candidates,'song','Smooth Operator');assert.equal(results[0].creator,'Sade');assert.equal(results[0].id,original.id);assert.equal(results[0].versions.length,2);assert.equal(results[0].posters.length,3);
 assert.deepEqual(groupedResults([...candidates].reverse(),'song','Smooth Operator'),results);
 assert.equal(groupedResults(candidates,'song','Smooth Operator','Tribute Band')[0].creator,'Tribute Band');
 const hurt=groupedResults([row(7,'Johnny Cash','Hurt',2002,5),row(8,'Nine Inch Nails','Hurt',1994,3),row(9,'Other','Hurt',1992,1)],'song','Hurt');
 assert(hurt.slice(0,3).some(x=>x.creator==='Johnny Cash'));assert(hurt.slice(0,3).some(x=>x.creator==='Nine Inch Nails'));assert.equal(hurt.length,3);
});
test('Music search recall: phrase boost, limit 100, exact artist constraint and no compilation exclusion',async()=>{
 const {onRequestGet}=await import('data:text/javascript;base64,'+Buffer.from(musicAdapterSource()+'\n// recall test').toString('base64'));
 const old=global.fetch;let url;global.fetch=async u=>{url=new URL(u);return Response.json({recordings:[]})};
 try{const res=await onRequestGet({request:new Request('https://example.test/api/musicbrainz?'+new URLSearchParams({kind:'song',q:'Smooth Operator / Sade'}))});assert.equal(res.status,200);assert.equal(url.searchParams.get('limit'),'100');assert.equal(url.searchParams.get('query'),'(recording:"Smooth Operator"^4 OR recording:(Smooth Operator)) AND artistname:(Sade)');assert(!url.searchParams.get('query').includes('NOT secondarytype'))}finally{global.fetch=old}
});

test('Stable award identity: legacy preset recognition across locales, custom text and rank data survive migration',()=>{
 const dictionary=JSON.parse(js.match(/const UI_COPY=(\{[^\n]+\});/)[1]);
 const load=locale=>new Function('UI_LOCALE','UI_COPY',model+'return {clean,blank,changeAwardCategory,changeAwardType,setPreset,activeRankItems,rankingLabel,searchableAward,demo}')(locale,dictionary);
 const zh=load('zh'),ja=load('ja'),en=load('en'),cover='data:image/png;base64,YQ==';
 const legacy={schemaVersion:2,name:'我的年度最佳',awards:[
  {category:'series',label:'年度排行榜',en:'TOP PICKS',title:'浴血黑帮 · 第6季',by:'史蒂文·奈特 · 2022',cover,note:'原文',media:{source:'tmdb',sourceId:'60574',kind:'season',seasonNumber:6},ranking:[{title:'',by:''},{title:'Another season',by:'2020',cover,media:{source:'tmdb',sourceId:'42',kind:'season',seasonNumber:1}}]},
  {category:'music',label:'Album of the Year',en:'ALBUM OF THE YEAR',title:'Diamond Life'},
  {category:'game',label:'我的私有名称',en:'GAME OF THE YEAR',title:'Game',note:'理由'},
  {category:'movie',label:'年度电影',en:'FILM OF THE YEAR',labelMode:'custom',title:'Custom label that equals a preset'}
 ]};
 let a=zh.clean(legacy);assert.equal(a.nameMode,'preset');assert.equal(a.awards[0].awardType,'season');assert.equal(a.awards[0].label,'年度季度');assert.equal(a.awards[1].awardType,'album');assert.equal(a.awards[1].label,'年度专辑');assert.equal(a.awards[2].labelMode,'custom');
 let b=ja.clean(JSON.parse(JSON.stringify(a)));assert.equal(b.name,'私の年間ベスト');assert.equal(b.awards[0].label,'年間ベストシーズン');assert.equal(b.awards[1].label,'年間ベストアルバム');assert.equal(b.awards[2].label,'我的私有名称');assert.equal(b.awards[3].label,'年度电影');assert.equal(b.awards[0].title,legacy.awards[0].title);assert.equal(b.awards[0].cover,cover);assert.equal(b.awards[0].note,'原文');assert.equal(b.awards[0].media.seasonNumber,6);assert.equal(b.awards[0].ranking[1].media.seasonNumber,1);
 assert.deepEqual(ja.activeRankItems(b.awards[0]).map(r=>r.rank),[1,3]);assert.equal(ja.rankingLabel(b.awards[0]),'ランキング');assert.equal(b.awards[0].ranking.length,2);
 let c=en.clean(b);assert.equal(c.awards[0].label,'Season of the Year');assert.equal(c.awards[1].label,'Album of the Year');assert.equal(c.awards[2].label,'我的私有名称');assert.equal(en.clean({name:'我的年度最佳',nameMode:'custom',awards:[]}).name,'我的年度最佳');
 const stale=en.clean({name:'v5',nameMode:'preset',awards:[{category:'movie',awardType:'film',labelMode:'preset',label:'My edited award',en:'FILM OF THE YEAR',title:'Keep me'}]});assert.equal(stale.name,'v5');assert.equal(stale.nameMode,'custom');assert.equal(stale.awards[0].label,'My edited award');assert.equal(stale.awards[0].labelMode,'custom');
 assert(en.changeAwardCategory(c.awards[0],'movie'));assert.equal(c.awards[0].label,'Film of the Year');assert.equal(c.awards[0].media,null);assert(!c.awards[0].ranking[1].media);assert.equal(c.awards[0].cover,cover);assert.equal(c.awards[0].title,legacy.awards[0].title);assert.equal(c.awards[0].ranking[1].cover,cover);
 assert(en.changeAwardCategory(c.awards[2],'music'));assert.equal(c.awards[2].label,'我的私有名称');assert(en.changeAwardType(c.awards[2],'album'));assert.equal(c.awards[2].label,'我的私有名称');assert(en.changeAwardType(c.awards[2],'album',true));assert.equal(c.awards[2].label,'Album of the Year');
 assert(!en.searchableAward('movie','actor'));assert(!en.searchableAward('movie','director'));assert(!en.searchableAward('game','character'));assert(en.searchableAward('series','season'));assert.deepEqual(en.demo().awards.slice(0,3).map(a=>a.category),['movie','music','game']);
});

test('Poster wrapping keeps English words and season labels together, fits long text and graphemes',()=>{
 const layout=new Function("const sans='sans-serif';"+section('function setFont(','function block(')+"return {lines,textMetrics,posterRows,graphemes}")();
 const c={font:'400 20px sans-serif',measureText(s){return {width:layout.graphemes(s).length*Number(this.font.match(/(\d+)px/)[1])*.5}}};
 assert.deepEqual(layout.lines(c,'Grand Theft Auto VI',110),['Grand Theft','Auto VI']);
 assert.deepEqual(layout.lines(c,'浴血黑帮 第 6 季',70),['浴血黑帮','第 6 季']);
 assert.deepEqual(layout.lines(c,'Peaky Season 6',90),['Peaky','Season 6']);
 assert.deepEqual(layout.lines(c,'A\nB',100),['A','B']);
 assert.deepEqual(layout.lines(c,'abcdefghijk',50),['abcde','fghij','k']);
 assert.equal(layout.graphemes('👩‍💻').length,1);
 for(const [w,h] of [[928,130],[452,200],[200,50],[140,28]]){const m=layout.textMetrics(c,'Very long title '+ '年度最佳第 6 季 '.repeat(12),w,h,64,'700',18);assert(m.height<=h+0.001);assert(m.lines.every(l=>c.measureText(l).width<=w));assert(m.lines.length>0)}
 for(let n=1;n<=10;n++){const r=layout.posterRows(n,308,1170,330);assert(r.top>=308);assert(r.end<=1170+0.0001);assert(r.height<=330);assert(Math.abs(r.height*n-(r.end-r.top))<.001)}
});

test('Export snapshot isolates page count, theme, year, labels, rank order and covers from later edits',()=>{
 const api=new Function(model+section('function snapshotDraft(','function pageFor(')+'return {snapshotDraft,pages,blank,award,resizeRanking,swapRank}')();
 const a=api.award('Award','AWARD','Original','Creator');a.cover='data:image/png;base64,YQ==';api.resizeRanking(a,3);a.ranking[0].title='Second';
 const doc={...api.blank(),year:2026,theme:'night',awards:[a]},snap=api.snapshotDraft(doc),p=api.pages(snap);
 doc.year=2027;doc.theme='vintage';a.label='Edited';a.cover='';api.swapRank(a,0,1);a.ranking[0].title='Changed';doc.awards.push(api.award('New'));
 assert.equal(snap.year,2026);assert.equal(snap.theme,'night');assert.equal(p.length,3);assert.equal(p[2].a.label,'Award');assert.equal(p[2].a.title,'Original');assert.equal(p[2].a.cover,'data:image/png;base64,YQ==');assert.equal(p[2].a.ranking[0].title,'Second');assert.equal(api.pages(doc).length,4);
});
test('Cover operations invalidate older uploads and keep independent targets',()=>{
 const api=new Function(section('const coverOperations=','function rankCoverEditor(')+'return {beginCover,invalidateCover,validCover}')();
 const a={},b={},first=api.beginCover(a),other=api.beginCover(b),second=api.beginCover(a);
 assert(!api.validCover(a,first));assert(api.validCover(a,second));assert(api.validCover(b,other));api.invalidateCover(a);assert(!api.validCover(a,second));assert(api.validCover(b,other));
});

test('ListenBrainz: unique listener signal, bounded samples, explicit artist and fallback preserve representative',async()=>{
 const {groupedResults}=await import(musicRankingUrl);const id=n=>'12345678-1234-1234-1234-'+String(n).padStart(12,'0');
 const row=(n,name,year,title='Smooth Operator')=>({id:id(n),title,'first-release-date':String(year),'artist-credit':[{name,artist:{id:id(name==='Sade'?999:1000+n)}}],score:100});
 const original=row(1,'Sade',1984),alternate=row(2,'Sade',2011,'Smooth Operator (Remastered 2011)'),other=row(3,'Other',1980);
 const rows=[other,original,alternate,...Array.from({length:50},(_,i)=>row(10+i,'Noise '+i,1970+i))];
 const baseline=groupedResults(rows,'song','Smooth Operator');const ids=groupedResults(rows,'song','Smooth Operator','','candidates');assert(ids.length<=50);assert(ids.includes(original.id));assert(ids.includes(alternate.id));assert.equal(new Set(ids).size,ids.length);
 assert.deepEqual(groupedResults(rows,'song','Smooth Operator','',new Map()),baseline);
 const counts=new Map([[original.id,100],[alternate.id,500000],[other.id,50]]);const boosted=groupedResults(rows,'song','Smooth Operator','',counts);
 assert.equal(boosted[0].creator,'Sade');assert.equal(boosted[0].id,original.id);assert.equal(boosted[0].versions[0].id,alternate.id);
 assert.equal(groupedResults(rows,'song','Smooth Operator','Other',counts)[0].creator,'Other');
 assert.deepEqual(groupedResults(rows,'album','Smooth Operator','',counts),groupedResults(rows,'album','Smooth Operator'));
});
test('ListenBrainz client batches IDs, caches valid and null counts, ignores unsolicited and invalid data',async()=>{
 const {createPopularityClient}=await import(popularityUrl);const id=n=>'12345678-1234-1234-1234-'+String(n).padStart(12,'0');let now=100000,calls=0;
 const client=createPopularityClient({now:()=>now,fetcher:async(url,o)=>{calls++;assert.equal(url,'https://api.listenbrainz.org/1/popularity/recording');assert.equal(o.method,'POST');assert(o.headers['User-Agent'].includes('YearInTaste'));assert(!o.headers.Authorization);const ids=JSON.parse(o.body).recording_mbids;assert(ids.length<=50);return Response.json([{recording_mbid:ids[0],total_user_count:100,total_listen_count:900000},{recording_mbid:ids[1],total_user_count:null},{recording_mbid:ids[2],total_user_count:-5},{recording_mbid:id(999),total_user_count:999}])}});
 let a=await client([id(1),id(2),id(3),'invalid',id(1)]);assert.deepEqual([...a],[[id(1),100]]);assert.equal(calls,1);
 assert.deepEqual([...await client([id(1),id(2)])],[[id(1),100]]);assert.equal(calls,1);
 now+=1200;await client([id(3),id(4)]);assert.equal(calls,2);
 now+=86400001;await client([id(1),id(2)]);assert.equal(calls,3);
});
test('ListenBrainz timeout, rate limits and bad responses degrade without blocking or caching failure',async()=>{
 const {createPopularityClient}=await import(popularityUrl);const id='12345678-1234-1234-1234-123456789abc';let now=5000,calls=0,mode='timeout';
 const client=createPopularityClient({now:()=>now,timeout:25,fetcher:async(u,o)=>{calls++;if(mode==='timeout')return new Promise(()=>{});if(mode==='limit')return new Response('',{status:429,headers:{'X-RateLimit-Reset-In':'10'}});if(mode==='bad')return new Response('{bad');return Response.json([{recording_mbid:id,total_user_count:11}])}});
 assert.equal((await client([id])).size,0);assert.equal(calls,1);now+=1200;mode='limit';assert.equal((await client([id])).size,0);assert.equal(calls,2);
 now+=2000;assert.equal((await client([id])).size,0);assert.equal(calls,2);now+=11000;mode='bad';assert.equal((await client([id])).size,0);now+=1200;mode='ok';assert.equal((await client([id])).get(id),11);assert.equal(calls,4);
});
test('ListenBrainz canceled search releases wait and ignores late rate-limit response',async()=>{
 const {createPopularityClient}=await import(popularityUrl);const id='12345678-1234-1234-1234-123456789abc';let now=5000,calls=0,release,upstreamSignal;
 const client=createPopularityClient({now:()=>now,timeout:1000,fetcher:async(url,o)=>{calls++;if(calls===1){upstreamSignal=o.signal;return new Promise(r=>{release=r})}return Response.json([{recording_mbid:id,total_user_count:12}])}});
 const c=new AbortController(),first=client([id],c.signal);c.abort();assert.equal((await first).size,0);assert(upstreamSignal.aborted);
 now+=1200;release(new Response('',{status:429,headers:{'Retry-After':'60'}}));await new Promise(r=>setTimeout(r,0));
 assert.equal((await client([id])).get(id),12);assert.equal(calls,2);
 const stopped=new AbortController();stopped.abort();assert.equal((await client(['12345678-1234-1234-1234-123456789abd'],stopped.signal)).size,0);assert.equal(calls,2);
});
test('ListenBrainz deadline ignores late response and does not poison subsequent cooldown',async()=>{
 const {createPopularityClient}=await import(popularityUrl);const id='12345678-1234-1234-1234-123456789abc';let now=5000,calls=0,release,signal;
 const client=createPopularityClient({now:()=>now,timeout:25,fetcher:async(url,o)=>{calls++;if(calls===1){signal=o.signal;return new Promise(r=>{release=r})}return Response.json([{recording_mbid:id,total_user_count:7}])}});
 assert.equal((await client([id])).size,0);assert(signal.aborted);now+=1200;
 release(new Response('',{status:429,headers:{'X-RateLimit-Reset-In':'300'}}));await new Promise(r=>setTimeout(r,0));
 assert.equal((await client([id])).get(id),7);assert.equal(calls,2);
});
test('Song adapter uses public popularity batch and survives upstream failure',async()=>{
 const {onRequestGet}=await import('data:text/javascript;base64,'+Buffer.from(musicAdapterSource()+'\n// popularity integration').toString('base64'));
 const id=n=>'12345678-1234-1234-1234-'+String(n).padStart(12,'0'),rows=[{id:id(1),title:'Hurt','artist-credit':[{name:'Unknown'}],'first-release-date':'1980'},{id:id(2),title:'Hurt','artist-credit':[{name:'Johnny Cash'}],'first-release-date':'2002'}];let calls=0;const orig=global.fetch;
 global.fetch=async(url,o)=>{if(new URL(url).hostname==='api.listenbrainz.org'){calls++;assert.deepEqual(new Set(JSON.parse(o.body).recording_mbids),new Set(rows.map(r=>r.id)));return Response.json([{recording_mbid:id(2),total_user_count:100000}])}return Response.json({recordings:rows})};
 try{const r=await onRequestGet({request:new Request('https://example.test/api/musicbrainz?q=Hurt')});assert.equal(r.status,200);assert.equal((await r.json()).items[0].creator,'Johnny Cash');assert.equal(calls,1);
 const fallback=(await import('data:text/javascript;base64,'+Buffer.from(musicAdapterSource()+'\n// popularity failure').toString('base64'))).onRequestGet;
 global.fetch=async url=>new URL(url).hostname==='api.listenbrainz.org'?new Response('',{status:503}):Response.json({recordings:rows});
 const d=await fallback({request:new Request('https://example.test/api/musicbrainz?q=Hurt')});assert.equal(d.status,200);assert.equal((await d.json()).items[0].creator,'Unknown')
 }finally{global.fetch=orig}
});

test('PWA manifest and icons resolve within both deployment paths',()=>{
 const manifest=JSON.parse(fs.readFileSync('manifest.webmanifest','utf8'));
 assert.equal(manifest.display,'standalone');
 for(const base of ['https://year-in-taste.pages.dev/','https://chaeyoung-lab.github.io/year-in-taste/']){
  const url=new URL('manifest.webmanifest',base);
  assert.equal(new URL(manifest.start_url,url).href,base);
  assert.equal(new URL(manifest.scope,url).href,base);
  // Omitted id defaults to the processed start_url (explicit relative ids use origin as base).
  const start=new URL(manifest.start_url,url);
  assert.equal(manifest.id===undefined?start.href:new URL(manifest.id,start.origin).href,base);
  for(const icon of manifest.icons){
   assert(new URL(icon.src,url).href.startsWith(base+'icons/'));
   const png=fs.readFileSync(icon.src);const [w,h]=icon.sizes.split('x').map(Number);
   assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
   assert.equal(png.readUInt32BE(16),w);assert.equal(png.readUInt32BE(20),h);
  }
 }
 const apple=fs.readFileSync('icons/apple-touch-icon.png');
 assert.equal(apple.readUInt32BE(16),180);assert.equal(apple.readUInt32BE(20),180);
});

test('MusicBrainz distinguishes upstream overload and local cooldown, retries only short explicit Retry-After',async()=>{
 const load=async label=>(await import('data:text/javascript;base64,'+Buffer.from(musicAdapterSource()+'\n// '+label).toString('base64'))).onRequestGet;
 const call=(handler,q)=>handler({request:new Request('https://example.test/api/musicbrainz?'+new URLSearchParams({kind:'artist',q}))});
 const original=global.fetch;
 try{
  const handler=await load('rate limit diagnostics');let calls=0;
  global.fetch=async()=>{calls++;return new Response('',{status:503,headers:{'Retry-After':'20'}})};
  const a=await call(handler,'Sade');assert.equal(a.status,429);assert.equal(a.headers.get('Retry-After'),'20');assert.equal(a.headers.get('Cache-Control'),'no-store');assert.deepEqual(await a.json(),{error:'rate_limited',rateLimitSource:'musicbrainz_upstream',upstreamStatus:503,retryAfter:20});
  const b=await call(handler,'Radiohead');assert.equal(b.status,429);assert.equal((await b.json()).rateLimitSource,'musicbrainz_cooldown');assert.equal(calls,1);
  const retry=await load('short retry');calls=0;
  global.fetch=async()=>{calls++;return calls===1?new Response('',{status:429,headers:{'Retry-After':'1'}}):Response.json({artists:[]})};
  // Timers may wake before their requested wall-clock deadline. Deliberately
  // shorten the request-local cooldown polling timers, without touching network deadlines.
  const realTimer=global.setTimeout;
  try{
   global.setTimeout=(fn,ms,...args)=>realTimer(fn,ms<=1200?Math.max(1,ms-15):ms,...args);
   const c=await call(retry,'Sade');assert.equal(c.status,200);assert.equal(calls,2);assert.deepEqual(await c.json(),{items:[]});
  }finally{global.setTimeout=realTimer}
  const absent=await load('no explicit retry');calls=0;
  global.fetch=async()=>{calls++;return new Response('',{status:503})};
  const d=await call(absent,'Sade');assert.equal(d.status,429);assert.equal((await d.json()).rateLimitSource,'musicbrainz_upstream');assert.equal(calls,1);
 }finally{global.fetch=original}
});
test('Middleware identifies site-side rate limit and bypasses upstream',async()=>{
 const src=fs.readFileSync('functions/api/_middleware.js','utf8');const {onRequest}=await import('data:text/javascript;base64,'+Buffer.from(src+'\n// rate limit source').toString('base64'));
 let calls=0;const context={request:new Request('https://example.test/api/musicbrainz?q=rate-limit-test&unexpected=1',{headers:{'CF-Connecting-IP':'192.0.2.1'}}),next:async()=>{calls++;return new Response('{}',{headers:{'Content-Type':'application/json','Cache-Control':'no-store'}})}};
 let last;for(let i=0;i<13;i++)last=await onRequest(context);assert.equal(last.status,429);assert.equal(last.headers.get('Retry-After'),'1');assert.deepEqual(await last.json(),{error:'rate_limited',rateLimitSource:'site_miss_budget',retryAfter:1});assert.equal(calls,12);
});


test('backup import guards against edits, replacement and storage conflict during file read',async()=>{
 const build=new Function(section('function canImportBackup(){',"$('#restore').onclick=")+`
 let initialized=true,storageBusy=false,conflicted=false,editVersion=0,state={name:'original',awards:[]},selected=2,opened=new Set(['old']),advancedOpened=new Set(['old']),rendered=0,confirmed=true;
 const tr=s=>s,message=()=>{},clean=x=>{if(!Array.isArray(x.awards))throw Error('invalid');return x},confirm=()=>confirmed,renderAll=()=>{rendered++};
 return {importBackup,get state(){return state},get rendered(){return rendered},get selected(){return selected},opened,advancedOpened,edit(){editVersion++;state.name='edited'},replace(){state={name:'replacement',awards:[]}},conflict(){conflicted=true},busy(){storageBusy=true},cancel(){confirmed=false}};
 `);
 const data=JSON.stringify({name:'imported',awards:[{id:'new'}]});
 for(const mutate of ['edit','replace','conflict','busy']){
  const h=build();let resolve;const task=h.importBackup({text:()=>new Promise(r=>{resolve=r})});h[mutate]();resolve(data);
  assert.equal(await task,false,mutate);assert.notEqual(h.state.name,'imported');assert.equal(h.rendered,0);
 }
 const h=build();assert.equal(await h.importBackup({text:async()=>data}),true);assert.equal(h.state.name,'imported');assert.equal(h.selected,0);assert.deepEqual([...h.opened],[]);assert.deepEqual([...h.advancedOpened],[]);assert.equal(h.rendered,1);
 const bad=build();assert.equal(await bad.importBackup({text:async()=>'{bad'}),false);assert.equal(bad.state.name,'original');
 const canceled=build();canceled.cancel();assert.equal(await canceled.importBackup({text:async()=>data}),false);assert.equal(canceled.state.name,'original');
 const blocked=build();blocked.conflict();assert.equal(await blocked.importBackup({text:async()=>{throw Error('must not read')}}),false);assert.equal(blocked.state.name,'original');
});


test('MusicBrainz concurrent requests enforce actual start spacing and serialize metadata reads',async()=>{
 const handler=(await import('data:text/javascript;base64,'+Buffer.from(musicAdapterSource()+'\n// queue spacing').toString('base64'))).onRequestGet;
 const orig=global.fetch,starts=[];let active=0,maxActive=0;
 global.fetch=async()=>{starts.push(Date.now());active++;maxActive=Math.max(maxActive,active);return {ok:true,status:200,headers:new Headers(),json:async()=>{await new Promise(r=>setTimeout(r,30));active--;return {artists:[]}}}};
 try{
  const call=q=>handler({request:new Request('https://example.test/api/musicbrainz?kind=artist&q='+q)});
  const responses=await Promise.all([call('a'),call('b'),call('c')]);assert(responses.every(r=>r.status===200));assert.equal(starts.length,3);assert.equal(maxActive,1);
  for(let i=1;i<starts.length;i++)assert(starts[i]-starts[i-1]>=1100);
 }finally{global.fetch=orig}
});
test('MusicBrainz waiting requests time out without occupying future slots',async()=>{
 const src=musicAdapterSource().replace('QUEUE_WAIT=4000','QUEUE_WAIT=40').replace('MIN_INTERVAL=1100','MIN_INTERVAL=20');
 const handler=(await import('data:text/javascript;base64,'+Buffer.from(src+'\n// queue deadline').toString('base64'))).onRequestGet;
 const orig=global.fetch;let release,calls=0;
 global.fetch=async()=>{calls++;if(calls===1)await new Promise(r=>{release=r});return Response.json({artists:[]})};
 const call=q=>handler({request:new Request('https://example.test/api/musicbrainz?kind=artist&q='+q)});
 try{
  const first=call('a');while(!release)await Promise.resolve();
  const busy=await call('b');assert.equal(busy.status,429);assert.equal((await busy.json()).rateLimitSource,'musicbrainz_queue');assert.equal(calls,1);
  release();assert.equal((await first).status,200);assert.equal((await call('c')).status,200);assert.equal(calls,2);
 }finally{release?.();global.fetch=orig}
});
test('MusicBrainz waiting request rechecks cooldown before sending upstream I/O',async()=>{
 const src=musicAdapterSource().replace('MIN_INTERVAL=1100','MIN_INTERVAL=20');
 const handler=(await import('data:text/javascript;base64,'+Buffer.from(src+'\n// queued cooldown').toString('base64'))).onRequestGet;
 const orig=global.fetch;let release,calls=0;
 global.fetch=async()=>{calls++;await new Promise(r=>{release=r});return new Response('',{status:503,headers:{'Retry-After':'20'}})};
 const call=q=>handler({request:new Request('https://example.test/api/musicbrainz?kind=artist&q='+q)});
 try{
  const first=call('a');while(!release)await Promise.resolve();const second=call('b');release();
  assert.equal((await first).status,429);const blocked=await second;assert.equal(blocked.status,429);assert.equal((await blocked.json()).rateLimitSource,'musicbrainz_cooldown');assert.equal(calls,1);
 }finally{release?.();global.fetch=orig}
});
test('MusicBrainz metadata timeout remains active during response body parsing',async()=>{
 const src=musicAdapterSource().replace('METADATA_TIMEOUT=10000','METADATA_TIMEOUT=30').replace('MIN_INTERVAL=1100','MIN_INTERVAL=20');
 const handler=(await import('data:text/javascript;base64,'+Buffer.from(src+'\n// metadata body timeout').toString('base64'))).onRequestGet;
 const orig=global.fetch;let calls=0;
 global.fetch=async(url,{signal})=>{calls++;if(calls>1)return Response.json({artists:[]});return {ok:true,status:200,headers:new Headers(),json:()=>new Promise((resolve,reject)=>signal.addEventListener('abort',()=>reject(Error('aborted')),{once:true}))}};
 const call=q=>handler({request:new Request('https://example.test/api/musicbrainz?kind=artist&q='+q)});
 try{const response=await call('a');assert.equal(response.status,502);assert.equal((await response.json()).error,'upstream_timeout');assert.equal((await call('b')).status,200)}finally{global.fetch=orig}
});
test('MusicBrainz canceled queued request does not send an upstream request',async()=>{
 const src=musicAdapterSource().replace('MIN_INTERVAL=1100','MIN_INTERVAL=20');
 const handler=(await import('data:text/javascript;base64,'+Buffer.from(src+'\n// queue cancellation').toString('base64'))).onRequestGet;
 const orig=global.fetch;let release,calls=0;
 global.fetch=async()=>{calls++;if(calls===1)await new Promise(r=>{release=r});return Response.json({artists:[]})};
 try{
  const first=handler({request:new Request('https://example.test/api/musicbrainz?kind=artist&q=a')});while(!release)await Promise.resolve();
  const c=new AbortController(),second=handler({request:new Request('https://example.test/api/musicbrainz?kind=artist&q=b',{signal:c.signal})});c.abort();release();
  assert.equal((await first).status,200);assert.equal((await second).status,502);assert.equal(calls,1);
 }finally{release?.();global.fetch=orig}
});


test('MusicBrainz cover stream deadline and oversized response cleanup',async()=>{
 const src=musicAdapterSource().replace('timer=setTimeout(()=>c.abort(),10000)','timer=setTimeout(()=>c.abort(),30)');
 const handler=(await import('data:text/javascript;base64,'+Buffer.from(src+'\n// cover body timeout').toString('base64'))).onRequestGet;
 const orig=global.fetch;let canceled=false,pulled=0;
 const call=()=>handler({request:new Request('https://example.test/api/musicbrainz?op=image&path=group:12345678-1234-1234-1234-123456789abc')});
 try{
  global.fetch=async(url,{signal})=>new Response(new ReadableStream({start(c){signal.addEventListener('abort',()=>c.error(Error('aborted')),{once:true})}}),{headers:{'content-type':'image/jpeg'}});
  const stalled=await call();assert.equal(stalled.status,502);assert.equal((await stalled.json()).error,'upstream_timeout');
  global.fetch=async()=>new Response(new ReadableStream({pull(c){pulled++;c.enqueue(new Uint8Array(3000000));if(pulled>=4)c.close()},cancel(){canceled=true}}),{headers:{'content-type':'image/jpeg'}});
  assert.equal((await call()).status,413);assert(canceled);assert(pulled<4);
 }finally{global.fetch=orig}
});

test('Service Worker caches only scoped HTML navigation, preserves unrelated caches and falls back offline',async()=>{
 const source=fs.readFileSync('sw.js','utf8').replace('NAVIGATION_TIMEOUT=5000','NAVIGATION_TIMEOUT=25');
 for(const scope of ['https://year-in-taste.pages.dev/','https://chaeyoung-lab.github.io/year-in-taste/']){
  const listeners={},stores=new Map(),deleted=[],calls=[];let offline=false,status=200,claimed=false,stall=false,aborted=false;
  const makeResponse=(body,status=200,url=scope,type='text/html')=>{const r=new Response(body,{status,headers:{'Content-Type':type}});Object.defineProperty(r,'url',{value:url});return r};
  const cacheApi={open:async name=>{if(!stores.has(name))stores.set(name,new Map());const store=stores.get(name);return {put:async(k,v)=>store.set(k,v),match:async k=>store.get(k)?.clone()}},keys:async()=>[...stores.keys()],delete:async k=>{deleted.push(k);return stores.delete(k)}};
  const self={registration:{scope},addEventListener:(name,fn)=>listeners[name]=fn,clients:{claim:async()=>{claimed=true}}};
  const fetch=async(input,options)=>{calls.push(typeof input==='string'?input:input.url);if(offline)throw Error('offline');if(stall)return new Promise((resolve,reject)=>options.signal.addEventListener('abort',()=>{aborted=true;reject(Error('timeout'))},{once:true}));return makeResponse('shell '+status,status)};
  const cachePrefix='year-in-taste-shell:'+scope+':';
  stores.set(cachePrefix+'old',new Map());stores.set('unrelated',new Map());
  new Function('self','caches','fetch',source)(self,cacheApi,fetch);
  const life=async name=>{let promise;listeners[name]({waitUntil:p=>promise=p});await promise};
  await life('install');await life('activate');assert(claimed);assert.deepEqual(deleted,[cachePrefix+'old']);assert(stores.has('unrelated'));
  const navigate=(url,mode='navigate',method='GET')=>{let response;listeners.fetch({request:{url,mode,method},respondWith:p=>response=p});return response};
  for(const path of ['api/musicbrainz?q=private','?q=private','icons/icon-192.png','other.html'])assert.equal(navigate(new URL(path,scope).href),undefined);
  assert.equal(navigate(scope,'cors'),undefined);assert.equal(navigate(scope,'navigate','POST'),undefined);
  assert.equal(navigate('https://other.example/'),undefined);
  assert.equal(await (await navigate(scope)).text(),'shell 200');
  stall=true;assert.equal(await (await navigate(scope)).text(),'shell 200');assert(aborted);stall=false;
  status=503;assert.equal(await (await navigate(scope)).text(),'shell 200');
  offline=true;assert.equal(await (await navigate(new URL('index.html',scope).href)).text(),'shell 200');
  assert.deepEqual([...stores.get(cachePrefix+'v2').keys()],[scope]);
  stores.get(cachePrefix+'v2').clear();assert.equal((await navigate(scope)).status,503);
 }
});
