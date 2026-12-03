// Run: node tests/regression.cjs
const fs=require('node:fs');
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
 const handle={close(){},transaction(name,mode){let aborted=false,puts=new Map();const tx={error:null,abort(){aborted=true;Promise.resolve().then(()=>tx.onabort?.())},objectStore(){return {get(k){let req={result:null,error:null};Promise.resolve().then(()=>{if(faults.read){req.error=Error('read failure');req.onerror?.();if(mode==='readwrite'){tx.error=req.error;tx.onabort?.()}return}req.result=clone(idbData.get(k));req.onsuccess?.();if(mode==='readwrite'&&!aborted)Promise.resolve().then(()=>{if(aborted)return;if(faults.write){tx.error=Error('write failed');tx.onabort?.();return}for(const [key,v]of puts)idbData.set(key,clone(v));tx.oncomplete?.()})});return req},put(v,k){puts.set(k,clone(v))}}}};return tx}};
 const indexedDB={open(){let req={result:handle};Promise.resolve().then(()=>{if(faults.open){req.error=Error('open failed');req.onerror?.()}else req.onsuccess?.()});return req}};
 return new Function('KEY','$','window','document','localStorage','BroadcastChannel','location','confirm','setTimeout','clearTimeout','message','renderAll','storage','idbData','failedKeys','faults','indexedDB',model+'\nlet state=blank(),selected=0,db=null,saveTimer,opened=new Set();\n'+core+init+'\nreturn {init,save,saveNow,readLocal,putLocal,localPreviousOf,get state(){return state},get current(){return current},get previous(){return previous},get dirty(){return dirty},get saving(){return saving},get conflicted(){return conflicted},storage,idbData,failedKeys,faults,LOCAL_CURRENT,LOCAL_PREVIOUS,DB_CURRENT,DB_PREVIOUS,JOURNAL,journalKey};')('test',$,{addEventListener(){}},{addEventListener(){}},localStorage,undefined,{},()=>true,()=>0,()=>{},()=>{},()=>{},storage,idbData,failedKeys,faults,indexedDB)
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
