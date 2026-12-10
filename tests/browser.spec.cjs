const {test,expect}=require('@playwright/test');
const fs=require('node:fs/promises');
async function ready(page){
 await page.goto('/');
 await expect(page.locator('.layout')).not.toHaveAttribute('inert','');
 await expect(page.locator('#year-open')).toBeVisible();
}
async function saved(page){await expect(page.locator('#saved')).toContainText('已保存在本机')}
async function tab(page,name){let b=page.locator('[data-tab="'+name+'"]');if(await b.isVisible())await b.click()}
async function edit(page){await tab(page,'edit')}
async function openManagement(page,id){const d=page.locator('#'+id+'-dialog');if(await d.isVisible())return;const trigger=page.locator('#'+id+'-open');if(!await trigger.isVisible())await leaveAward(page);await trigger.click();await expect(d).toBeVisible()}
async function closeManagement(page,id){if(await page.locator('#'+id+'-dialog').isVisible())await page.locator('#'+id+'-close').click()}
async function fillName(page,value){await openManagement(page,'year');await page.locator('#name').fill(value);await closeManagement(page,'year')}
async function chooseTheme(page,name){await openManagement(page,'year');await page.locator('#themes').getByRole('button',{name}).click();await closeManagement(page,'year')}
async function leaveAward(page){const back=page.locator('#award-list-back');if(await back.isVisible())await back.click()}
async function showRank(a,n){const b=a.locator('[data-rank="'+n+'"] .rank-summary');if(await b.count()&&await b.getAttribute('aria-expanded')!=='true')await b.click()}
async function showAdvanced(a){const d=a.locator('.award-advanced');if(await d.getAttribute('open')===null)await d.locator('summary').click()}
async function exportTab(page){await tab(page,'export')}
async function openAdd(page){if(await page.locator('#create-dialog').isVisible())return;const mobile=page.locator('#mobile-add');await (await mobile.isVisible()?mobile:page.locator('#award-create-open')).click();await expect(page.locator('#create-dialog')).toBeVisible()}
async function addAward(page,title){await edit(page);await openAdd(page);await page.locator('#add').click();await page.locator('.award').last().getByPlaceholder('获奖作品 / 人物',{exact:true}).fill(title)}
async function download(page,id){const active=id==='#backup'&&await page.locator('#award-list-back').isVisible()?await page.locator('.award.editing').getAttribute('data-id'):null;if(active)await leaveAward(page);if(id==='#backup')await openManagement(page,'data');let d=page.waitForEvent('download');await page.locator(id).click();let file=await d;const bytes=await fs.readFile(await file.path());if(id==='#backup')await closeManagement(page,'data');if(active)await page.locator('.award[data-id="'+active+'"]').locator('.award-summary').click();return bytes}
test('draft persists after reload; award CRUD and reorder',async({page})=>{
 await ready(page);await fillName(page,'QA 年鉴');await addAward(page,'FIRST');await addAward(page,'SECOND');
 await leaveAward(page);await page.locator('#award-sort').click();await page.locator('.award').last().getByRole('button',{name:'上移奖项'}).click();await page.locator('#award-sort').click();
 await saved(page);await page.reload();await expect(page.locator('#name')).toHaveValue('QA 年鉴');
 await expect(page.locator('.award')).toHaveCount(2);
 await expect(page.locator('.award').first().getByPlaceholder('获奖作品 / 人物',{exact:true})).toHaveValue('SECOND');
 await page.locator('.award').first().locator('.award-summary').click();await page.locator('.award').first().locator('.award-more summary').click();page.once('dialog',d=>d.accept());await page.locator('.award').first().getByRole('button',{name:'删除',exact:true}).click();await saved(page);
 await expect(page.locator('.award')).toHaveCount(1);await expect(page.locator('.award').first().getByPlaceholder('获奖作品 / 人物',{exact:true})).toHaveValue('FIRST');
});
test('legacy LocalStorage draft migration',async({page})=>{
 await page.addInitScript(()=>{if(!localStorage.getItem('qa-seeded')){localStorage.setItem('year-in-taste-v1',JSON.stringify({name:'旧版 QA',year:2025,theme:'night',awards:[{label:'旧奖项',title:'旧作品',fit:'crop'}]}));localStorage.setItem('qa-seeded','1')}});
 await ready(page);await expect(page.locator('#name')).toHaveValue('旧版 QA');await expect(page.locator('.award').first().getByPlaceholder('获奖作品 / 人物',{exact:true})).toHaveValue('旧作品');
 await fillName(page,'新版 QA');await saved(page);await page.reload();await expect(page.locator('#name')).toHaveValue('新版 QA');
});
test('previous successful version can be restored',async({page})=>{
 await ready(page);await fillName(page,'Version A');await saved(page);await fillName(page,'Version B');await saved(page);
 await openManagement(page,'data');page.once('dialog',d=>d.accept());await page.locator('#restoreprevious').click();await closeManagement(page,'data');await expect(page.locator('#name')).toHaveValue('Version A');await saved(page);
});
test('two tabs do not silently overwrite a newer draft',async({page,context})=>{
 await ready(page);await fillName(page,'Initial');await saved(page);
 const other=await context.newPage();await ready(other);await expect(other.locator('#name')).toHaveValue('Initial');
 await fillName(page,'Remote saved');await saved(page);
 await expect(other.locator('#saved')).toContainText('存在冲突');
 await fillName(other,'Stale tab');await expect(other.locator('#recoverybar')).toBeVisible();await other.close();
 await page.reload();await expect(page.locator('#name')).toHaveValue('Remote saved');
});
test('image upload, manual layout and valid PNG export',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await ready(page);await addAward(page,'Image QA');
 const image=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=300;c.height=500;const ctx=c.getContext('2d');ctx.fillStyle='#52795b';ctx.fillRect(0,0,c.width,c.height);return c.toDataURL('image/png').split(',')[1]});
 await page.locator('.award input[type=file]').setInputFiles({name:'portrait.png',mimeType:'image/png',buffer:Buffer.from(image,'base64')});
 await expect(page.locator('.award .coverthumb')).toHaveAttribute('src',/^data:image\/jpeg/);
 await showAdvanced(page.locator('.award'));await page.locator('.award').getByLabel('海报排版').selectOption('portrait');await saved(page);
 await exportTab(page);await page.locator('#export-panel .export details').evaluate(e=>e.open=true);
 const b=await download(page,'#png');expect(b.subarray(0,8).toString('hex')).toBe('89504e470d0a1a0a');expect(b.readUInt32BE(16)).toBe(1080);expect(b.readUInt32BE(20)).toBe(1350);
 expect(errors).toEqual([]);
});
test('JSON export and import round trip',async({page})=>{
 await ready(page);await fillName(page,'Backup QA');await addAward(page,'Saved Award');await saved(page);
 const b=await download(page,'#backup');const json=JSON.parse(b.toString());expect(json.schemaVersion).toBe(2);expect(json.awards[0].title).toBe('Saved Award');
 await leaveAward(page);await fillName(page,'Temporary');await saved(page);
 await openManagement(page,'data');page.once('dialog',d=>d.accept());await page.locator('#importfile').setInputFiles({name:'backup.json',mimeType:'application/json',buffer:b});await expect(page.locator('#name')).toHaveValue('Backup QA');await closeManagement(page,'data');
 await expect(page.locator('#name')).toHaveValue('Backup QA');await saved(page);
});
test('group gallery, collage and ZIP',async({page})=>{
 await ready(page);await addAward(page,'Gallery QA');await exportTab(page);
 await page.locator('#galleryopen').click();await page.locator('#galleryprepare').click();await expect(page.locator('#galleryimages img')).toHaveCount(3);await expect(page.locator('#gallerystatus')).toContainText('已生成 3 张');await page.locator('#galleryclose').click();
 await page.locator('#collageopen').click();await page.locator('#galleryprepare').click();await expect(page.locator('#collageimage')).toBeVisible();
 const png=await download(page,'#collagedownload');expect(png.subarray(0,8).toString('hex')).toBe('89504e470d0a1a0a');await page.locator('#galleryclose').click();
 await page.locator('#export-panel .export details').evaluate(e=>e.open=true);const zip=await download(page,'#zip');expect(zip.readUInt32LE(0)).toBe(0x04034b50);expect(zip.readUInt32LE(zip.length-22)).toBe(0x06054b50);expect(zip.readUInt16LE(zip.length-12)).toBe(3);
});
test('slideshow manual navigation and automatic playback',async({page})=>{
 await ready(page);await addAward(page,'Motion QA');await exportTab(page);await page.locator('#motionopen').click();
 await expect(page.locator('#motionstatus')).toContainText('1 / 3');await page.locator('#motionnext').click();await expect(page.locator('#motionstatus')).toContainText('2 / 3');
 await page.locator('#motionseconds').selectOption('2');await page.locator('#motionplay').click();await expect(page.locator('#motionstatus')).toContainText('3 / 3',{timeout:10000});await page.locator('#motionclose').click();await expect(page.locator('#motion-dialog')).not.toBeVisible();
});

test('Top N editing, ordering, shrink confirmation, reload and PNG',async({page})=>{
 await ready(page);await openAdd(page);await page.locator('#addrank').click();
 const a=page.locator('.award').last();
 await expect(a.getByLabel('榜单类型')).toHaveValue('5');
 await a.getByPlaceholder('获奖作品 / 人物',{exact:true}).fill('Winner');
 await showRank(a,2);await a.getByPlaceholder('第 2 名作品 / 人物',{exact:true}).fill('Second');
 await showRank(a,3);await a.getByPlaceholder('第 3 名作品 / 人物',{exact:true}).fill('Third');
 await showRank(a,3);await a.getByRole('button',{name:'第 3 名上移',exact:true}).click();
 await expect(a.getByPlaceholder('第 2 名作品 / 人物',{exact:true})).toHaveValue('Third');
 await a.getByLabel('榜单类型').selectOption('10');
 await expect(a.locator('.rank-entry')).toHaveCount(9);
 await showRank(a,10);await a.getByPlaceholder('第 10 名作品 / 人物',{exact:true}).fill('Tenth');await saved(page);
 page.once('dialog',d=>d.dismiss());await a.getByLabel('榜单类型').selectOption('3');
 await expect(a.getByLabel('榜单类型')).toHaveValue('10');
 await page.reload();await expect(a.getByLabel('榜单类型')).toHaveValue('10');
 await expect(a.getByPlaceholder('第 10 名作品 / 人物',{exact:true})).toHaveValue('Tenth');
 await a.locator('.award-summary').click();await a.getByRole('button',{name:'预览',exact:true}).click();await exportTab(page);
 await page.locator('#export-panel .export details').evaluate(e=>e.open=true);
 const png=await download(page,'#png');expect(png.subarray(0,8).toString('hex')).toBe('89504e470d0a1a0a');expect(png.readUInt32BE(16)).toBe(1080);
 await edit(page);const json=JSON.parse((await download(page,'#backup')).toString());expect(json.awards[0].ranking).toHaveLength(9);expect(json.awards[0].ranking[0].title).toBe('Third');
});

test('five default categories, manual entry and custom labels',async({page})=>{
 await ready(page);await expect(page.locator('[data-media-category]')).toHaveCount(6);
 await openAdd(page);await page.locator('[data-media-category="series"]').click();await openAdd(page);await page.locator('#media-subtype').selectOption('1');await page.locator('#media-manual').click();
 const a=page.locator('.award').last();await expect(a.getByLabel('作品分类')).toHaveValue('series');await expect(a.getByPlaceholder('奖项名称',{exact:true})).toHaveValue('年度季度');
 await a.getByPlaceholder('获奖作品 / 人物',{exact:true}).fill('Custom season');await showAdvanced(a);await a.getByPlaceholder('奖项名称',{exact:true}).fill('我的自由奖项');await saved(page);
 await page.reload();await expect(a.getByLabel('作品分类')).toHaveValue('series');await expect(a.getByPlaceholder('奖项名称',{exact:true})).toHaveValue('我的自由奖项');
});
test('search-first layout without batch controls and manual-only categories',async({page})=>{
 await ready(page);await expect(page.locator('#batchopen,#media-batch,#batch-dialog')).toHaveCount(0);
 await openAdd(page);await page.locator('[data-media-category="movie"]').click();await expect(page.locator('#media-search')).toBeVisible();await expect(page.locator('#media-manual')).toBeVisible();
 const search=await page.locator('#media-search').boundingBox(),manual=await page.locator('#media-manual').boundingBox();expect(search.width).toBeGreaterThan(180);expect(manual.y).toBeGreaterThanOrEqual(search.y+search.height);
 await openAdd(page);await page.locator('[data-media-category="custom"]').click();await expect(page.locator('#media-search')).toBeHidden();await expect(page.locator('#media-manual')).toHaveClass(/manual-only/);await page.locator('#media-manual').click();await expect(page.locator('.award').last().getByLabel('作品分类')).toHaveValue('custom');
});
test('automatic search debounces input and closing cancels pending searches',async({page})=>{
 await ready(page);let queries=[];await page.route('**/api/tmdb?*',async route=>{queries.push(new URL(route.request().url()).searchParams.get('q'));return route.fulfill({json:{items:[{id:1,title:'Result',originalTitle:'Result',poster:null}]}})});
 await openAdd(page);await page.locator('[data-media-category="movie"]').click();await openAdd(page);await page.locator('#media-search').click();await page.locator('#searchquery').fill('A');await page.locator('#searchquery').fill('AB');await page.locator('.search-result').first().waitFor();expect(queries).toEqual(['AB']);
 await page.locator('#searchquery').fill('ABC');await page.locator('#searchclose').click();await page.waitForTimeout(650);expect(queries).toEqual(['AB']);await expect(page.locator('.award')).toHaveCount(0);
});

test('TMDB search, alternate poster, editable data and persisted PNG',async({page})=>{
 await ready(page);
 const poster=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=30;c.height=45;const x=c.getContext('2d');x.fillStyle='#52795b';x.fillRect(0,0,30,45);return c.toDataURL('image/png').split(',')[1]});
 await page.route('**/api/tmdb?*',async route=>{const u=new URL(route.request().url()),op=u.searchParams.get('op');if(op==='image')return route.fulfill({contentType:'image/png',body:Buffer.from(poster,'base64')});const item={id:42,title:'测试电影',originalTitle:'Test Film',creator:'Director',year:2025,poster:'/first.jpg'};return route.fulfill({json:op==='detail'?{item,posters:['/first.jpg','/second.jpg']}:{items:[item]}})});
 await openAdd(page);await page.locator('[data-media-category="movie"]').click();await openAdd(page);await page.locator('#media-search').click();await page.locator('#searchquery').fill('Test Film');await page.locator('#searchsubmit').click();await page.locator('.search-result').first().click();
 await expect(page.locator('#searchtitle')).toHaveText('测试电影');await page.locator('#searchposters button').nth(2).click();await expect(page.locator('#searchposters button').nth(2)).toHaveAttribute('aria-pressed','true');await page.locator('#searchapply').click();await saved(page);
 const a=page.locator('.award').last();await expect(a.getByPlaceholder('获奖作品 / 人物',{exact:true})).toHaveValue('测试电影');await expect(a.getByPlaceholder('作者 / 品牌 / 补充信息',{exact:true})).toHaveValue('Director · 2025');await expect(a.locator('.coverthumb')).toHaveAttribute('src',/^data:image\/jpeg/);
 await a.getByPlaceholder('获奖作品 / 人物',{exact:true}).fill('My title');await saved(page);await page.reload();await expect(a.getByPlaceholder('获奖作品 / 人物',{exact:true})).toHaveValue('My title');const json=JSON.parse((await download(page,'#backup')).toString());expect(json.awards[0].media.sourceId).toBe('42');
 await expect(a.locator('.awardbody')).toBeHidden();await a.locator('.award-summary').click();await a.getByRole('button',{name:'预览',exact:true}).click();await exportTab(page);await page.locator('#export-panel .export details').evaluate(e=>e.open=true);const png=await download(page,'#png');expect(png.subarray(0,8).toString('hex')).toBe('89504e470d0a1a0a');
});
test('TMDB unconfigured or offline: manual entry stays available',async({page})=>{
 await ready(page);await page.route('**/api/tmdb?*',route=>route.fulfill({status:503,json:{error:'not_configured'}}));
 await openAdd(page);await page.locator('[data-media-category="series"]').click();await openAdd(page);await page.locator('#media-search').click();await page.locator('#searchquery').fill('Series');await page.locator('#searchsubmit').click();await expect(page.locator('#searchstatus')).toContainText('搜索服务尚未配置');
 await page.locator('#searchmanual').click();const a=page.locator('.award').last();await expect(a.getByLabel('作品分类')).toHaveValue('series');await a.getByPlaceholder('获奖作品 / 人物',{exact:true}).fill('Offline Series');await saved(page);
});

test('IGDB game search and editable offline fallback',async({page})=>{
 await ready(page);const item={id:42,title:'Test Game',originalTitle:'Test Game',creator:'Studio',year:2025,poster:null,aliases:['测试游戏']};
 await page.route('**/api/igdb?*',route=>{let op=new URL(route.request().url()).searchParams.get('op');return route.fulfill({json:op==='detail'?{item,posters:[]}:{items:[item]}})});
 await openAdd(page);await page.locator('[data-media-category="game"]').click();await openAdd(page);await page.locator('#media-search').click();await expect(page.locator('#searchsubmit')).toHaveText('搜索');await page.locator('#searchquery').fill('测试游戏');await page.locator('#searchsubmit').click();await page.locator('.search-result').first().click();await expect(page.locator('#searchtitle')).toHaveText('Test Game');await page.locator('#searchapply').click();await saved(page);
 const a=page.locator('.award').last();await expect(a.getByPlaceholder('获奖作品 / 人物',{exact:true})).toHaveValue('Test Game');await expect(a.getByPlaceholder('作者 / 品牌 / 补充信息',{exact:true})).toHaveValue('Studio · 2025');await a.getByPlaceholder('获奖作品 / 人物',{exact:true}).fill('我的游戏');await saved(page);const j=JSON.parse((await download(page,'#backup')).toString());expect(j.awards[0].media.source).toBe('igdb');expect(j.awards[0].title).toBe('我的游戏');
});

 test('music search supports song, album and artist, with legacy band award inference',async({page})=>{
 await ready(page);const id='12345678-1234-1234-1234-123456789abc';let queries=[];
 await page.route('**/api/musicbrainz?*',route=>{const u=new URL(route.request().url()),kind=u.searchParams.get('kind'),op=u.searchParams.get('op');queries.push([op,kind]);const item={id,title:kind==='artist'?'Sade':kind==='album'?'Diamond Life':'Self Control',originalTitle:'Original',creator:kind==='artist'?'':'Artist',year:1984,poster:null};return route.fulfill({json:op==='detail'?{item,posters:[]}:{items:[item]}})});
 await openAdd(page);await page.locator('[data-media-category="music"]').click();await expect(page.locator('#media-subtype option')).toHaveCount(3);
 for(const [i,kind,name] of [['0','song','Self Control'],['1','album','Diamond Life'],['2','artist','Sade']]){
 await openAdd(page);await page.locator('#media-subtype').selectOption(i);await openAdd(page);await page.locator('#media-search').click();await expect(page.locator('#searchkind')).toHaveValue(kind);await page.locator('#searchquery').fill(name);await page.locator('#searchsubmit').click();await page.locator('.search-result').first().click();await expect(page.locator('#searchtitle')).toHaveText(name);await page.locator('#searchapply').click();await saved(page);
 }
 const j=JSON.parse((await download(page,'#backup')).toString());expect(j.awards.map(a=>a.media.kind)).toEqual(['song','album','artist']);expect(queries.filter(x=>x[0]==='detail').map(x=>x[1])).toEqual(['song','album','artist']);
 });

 test('book and author search retain metadata and allow manual edits',async({page})=>{
 await ready(page);const poster=await page.evaluate(()=>{let c=document.createElement('canvas');c.width=20;c.height=30;c.getContext('2d').fillRect(0,0,20,30);return c.toDataURL('image/png').split(',')[1]});
 await page.route('**/api/openlibrary?*',route=>{let u=new URL(route.request().url()),op=u.searchParams.get('op'),kind=u.searchParams.get('kind');if(op==='image')return route.fulfill({contentType:'image/png',body:Buffer.from(poster,'base64')});let item=kind==='author'?{id:'OL1A',title:'Tolkien',creator:'',year:null,poster:null}:{id:'OL1W',title:'The Hobbit',creator:op==='detail'?'':'Tolkien',year:op==='detail'?null:1937,poster:'book:123'};return route.fulfill({json:op==='detail'?{item,posters:[]}:{items:[item]}})});
 await openAdd(page);await page.locator('[data-media-category="book"]').click();await openAdd(page);await page.locator('#media-search').click();await expect(page.locator('#searchkind')).toHaveValue('book');await page.locator('#searchquery').fill('9780261103344');await page.locator('#searchsubmit').click();await page.locator('.search-result').first().click();await expect(page.locator('#searchcreator')).toContainText('1937');await page.locator('#searchapply').click();await saved(page);
 const a=page.locator('.award').last();await expect(a.getByPlaceholder('作者 / 品牌 / 补充信息',{exact:true})).toHaveValue('Tolkien · 1937');await expect(a.locator('.coverthumb')).toHaveAttribute('src',/^data:image\/jpeg/);
 await openAdd(page);await page.locator('#media-subtype').selectOption('2');await openAdd(page);await page.locator('#media-search').click();await expect(page.locator('#searchkind')).toHaveValue('author');await page.locator('#searchquery').fill('Tolkien');await page.locator('#searchsubmit').click();await page.locator('.search-result').first().click();await page.locator('#searchapply').click();await saved(page);
 let j=JSON.parse((await download(page,'#backup')).toString());expect(j.awards.map(a=>a.media.kind)).toEqual(['book','author']);expect(j.awards[0].media.source).toBe('openlibrary');
 });

 test('music recording variants can be expanded and selected',async({page})=>{
 await ready(page);let picked;await page.route('**/api/musicbrainz?*',route=>{let u=new URL(route.request().url());const x={id:'first',title:'Self Control',creator:'Laura Branigan',year:1984,poster:null},y={...x,id:'second',year:1993};if(u.searchParams.get('op')==='detail'){picked=u.searchParams.get('id');return route.fulfill({json:{item:y,posters:[]}})}return route.fulfill({json:{items:[{...x,versions:[y]}]}})});
 await openAdd(page);await page.locator('[data-media-category="music"]').click();await openAdd(page);await page.locator('#media-search').click();await page.locator('#searchquery').fill('Self Control / Laura Branigan');await page.locator('#searchsubmit').click();await page.locator('.search-versions summary').click();await page.locator('.search-versions .search-result').click();await expect(page.locator('#searchcreator')).toContainText('1993');expect(picked).toBe('second');
 });

 test('editorial welcome and new themes preserve local draft and exported dimensions',async({page})=>{
 await ready(page);await expect(page.locator('.editorial-hero')).toBeVisible();await page.locator('#hero-start').click();await expect(page.locator('#name')).toBeFocused();await fillName(page,'Editorial QA');await addAward(page,'A favorite');await leaveAward(page);await chooseTheme(page,'森林年鉴');await saved(page);let j=JSON.parse((await download(page,'#backup')).toString());expect(j.theme).toBe('editorial');expect(j.name).toBe('Editorial QA');expect(j.awards.length).toBe(1);await page.reload();await expect(page.locator('#name')).toHaveValue('Editorial QA');await openManagement(page,'year');await expect(page.locator('#themes').getByRole('button',{name:'森林年鉴'})).toHaveAttribute('aria-pressed','true');await closeManagement(page,'year');await exportTab(page);await expect(page.locator('#preview')).toHaveAttribute('width','1080');await expect(page.locator('#preview')).toHaveAttribute('height','1350');
 });
 test('hero sample cannot overwrite a draft without confirmation',async({page})=>{
 await ready(page);await fillName(page,'Keep my draft');await saved(page);page.once('dialog',d=>d.dismiss());await page.locator('#hero-demo').click();await expect(page.locator('#name')).toHaveValue('Keep my draft');
 });

 test('product copy keeps essential privacy and help without duplicate introductions',async({page})=>{await ready(page);await expect(page.locator('.hero-copy h2')).toHaveText('我的年度最佳');await expect(page.locator('#quickdemo')).toHaveCount(0);await expect(page.locator('#studio-settings .intro')).toHaveCount(0);await expect(page.locator('footer')).toContainText('无需登录');await expect(page.locator('footer')).toContainText('This product uses the TMDB API');await exportTab(page);await expect(page.locator('.export-help')).toBeVisible();await expect(page.locator('.export-help')).not.toHaveAttribute('open','');});

test('every rank can upload and reorder covers, including custom awards and first place',async({page})=>{
 await ready(page);await openAdd(page);await page.locator('#addrank').click();const a=page.locator('.award').last();await a.getByLabel('榜单类型').selectOption('3');await a.getByPlaceholder('获奖作品 / 人物',{exact:true}).fill('One');await showRank(a,2);await a.getByPlaceholder('第 2 名作品 / 人物',{exact:true}).fill('Two');await showRank(a,3);await a.getByPlaceholder('第 3 名作品 / 人物',{exact:true}).fill('Three');
 const image=async color=>Buffer.from(await page.evaluate(color=>{let c=document.createElement('canvas');c.width=90;c.height=120;c.getContext('2d').fillStyle=color;c.getContext('2d').fillRect(0,0,90,120);return c.toDataURL('image/png').split(',')[1]},color),'base64');
 await showRank(a,1);await a.getByLabel('上传封面',{exact:true}).setInputFiles({name:'red.png',mimeType:'image/png',buffer:await image('#ff0000')});await expect(a.locator('.coverthumb')).toHaveAttribute('src',/^data:image\/jpeg/);
 await showRank(a,2);await a.getByLabel('第 2 名上传封面',{exact:true}).setInputFiles({name:'green.png',mimeType:'image/png',buffer:await image('#00ff00')});await expect(a.locator('.rank-entry').first().locator('img.rank-thumb')).toHaveAttribute('src',/^data:image\/jpeg/);
 await showRank(a,3);await a.getByLabel('第 3 名上传封面',{exact:true}).setInputFiles({name:'blue.png',mimeType:'image/png',buffer:await image('#0000ff')});await expect(a.locator('.rank-entry').last().locator('img.rank-thumb')).toHaveAttribute('src',/^data:image\/jpeg/);
 await saved(page);let before=JSON.parse((await download(page,'#backup')).toString()).awards[0];await showRank(a,2);await a.getByRole('button',{name:'第 2 名上移',exact:true}).click();await saved(page);await page.reload();await expect(a.getByPlaceholder('获奖作品 / 人物',{exact:true})).toHaveValue('Two');let after=JSON.parse((await download(page,'#backup')).toString()).awards[0];expect(after.cover).toBe(before.ranking[0].cover);expect(after.ranking[0].cover).toBe(before.cover);expect(after.ranking[1].cover).toBe(before.ranking[1].cover);
 await expect(a.locator('.awardbody')).toBeHidden();await a.locator('.award-summary').click();await a.getByRole('button',{name:'预览',exact:true}).click();await exportTab(page);await page.locator('#export-panel .export details').evaluate(e=>e.open=true);let png=await download(page,'#png');expect(png.readUInt32BE(16)).toBe(1080);expect(png.readUInt32BE(20)).toBe(1350);
 await edit(page);await a.getByLabel('榜单类型').selectOption('10');await expect(a.locator('.rank-entry')).toHaveCount(9);await a.getByRole('button',{name:'预览',exact:true}).click();await exportTab(page);await page.locator('#export-panel .export details').evaluate(e=>e.open=true);png=await download(page,'#png');expect(png.readUInt32BE(16)).toBe(1080);
});
test('rank search selects cover for non-first place in all five media categories',async({page})=>{
 await ready(page);const img=Buffer.from(await page.evaluate(()=>{let c=document.createElement('canvas');c.width=60;c.height=90;c.getContext('2d').fillRect(0,0,60,90);return c.toDataURL('image/png').split(',')[1]}),'base64');
 for(const provider of ['tmdb','igdb','musicbrainz','openlibrary'])await page.route('**/api/'+provider+'?*',route=>{const u=new URL(route.request().url()),op=u.searchParams.get('op'),item={id:42,title:'Second place',originalTitle:'Second place',creator:'Creator',year:2026,poster:'test'};return op==='image'?route.fulfill({contentType:'image/png',body:img}):route.fulfill({json:op==='detail'?{item,posters:['test']}:{items:[item]}})});
 await openAdd(page);await page.locator('#addrank').click();const a=page.locator('.award').last();await a.getByLabel('榜单类型').selectOption('3');
 for(const category of ['movie','series','game','music','book']){await showAdvanced(a);await a.getByLabel('作品分类').selectOption(category);await showRank(a,2);await a.locator('.rank-entry').first().locator('.rank-search').click();await page.locator('#searchquery').fill('Second place');await page.locator('#searchsubmit').click();await page.locator('.search-result').first().click();await expect(page.locator('#searchposters button')).toHaveCount(2);await page.locator('#searchapply').click();await expect(a.locator('.rank-entry').first().locator('img.rank-thumb')).toHaveAttribute('src',/^data:image\/jpeg/);await saved(page)}
 let j=JSON.parse((await download(page,'#backup')).toString());expect(j.awards[0].ranking[0].media.source).toBe('openlibrary');expect(j.awards[0].cover).toBe('');expect(j.awards[0].ranking[0].cover).toMatch(/^data:image\/jpeg/);
});

test('storage manager cleans video and history without deleting current draft, then full reset',async({page})=>{
 await ready(page);await fillName(page,'Old');await saved(page);await fillName(page,'Keep current');await addAward(page,'Keep award');await saved(page);
 await page.evaluate(()=>new Promise((resolve,reject)=>{let r=indexedDB.open('year-in-taste-mobile',1);r.onsuccess=()=>{let db=r.result,tx=db.transaction('drafts','readwrite');tx.objectStore('drafts').put({blob:{size:2048},createdAt:Date.now()},'v2-last-video');tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);};r.onerror=()=>reject(r.error)}));
 await leaveAward(page);await openManagement(page,'data');await page.locator('#storage-panel summary').click();await expect(page.locator('#storage-video')).toHaveText('2 KB');
 await page.locator('#storage-clear-video').click();await expect(page.locator('#storage-video')).toHaveText('0 KB');await expect(page.locator('#name')).toHaveValue('Keep current');
 page.once('dialog',d=>d.accept());await page.locator('#storage-clear-history').click();await expect(page.locator('#restoreprevious')).toBeDisabled();await expect(page.locator('#storage-history')).toHaveText('0 KB');await expect(page.locator('#name')).toHaveValue('Keep current');
 page.once('dialog',d=>d.dismiss());await page.locator('#storage-clear-all').click();await expect(page.locator('#name')).toHaveValue('Keep current');
 const accept=d=>d.accept();page.on('dialog',accept);await page.locator('#storage-clear-all').click();await expect(page.locator('#name')).toHaveValue('我的年度最佳');await expect(page.locator('.award')).toHaveCount(0);page.off('dialog',accept);
 await page.reload();await expect(page.locator('#name')).toHaveValue('我的年度最佳');await expect(page.locator('.award')).toHaveCount(0);await expect(page.locator('#restoreprevious')).toBeDisabled();
});
test('full reset in another tab blocks stale draft overwrite',async({page,context})=>{
 await ready(page);await fillName(page,'Private');await saved(page);const other=await context.newPage();await ready(other);await expect(other.locator('#name')).toHaveValue('Private');
 await openManagement(page,'data');await page.locator('#storage-panel summary').click();const accept=d=>d.accept();page.on('dialog',accept);await page.locator('#storage-clear-all').click();await expect(page.locator('#name')).toHaveValue('我的年度最佳');page.off('dialog',accept);await expect(other.locator('#saved')).toContainText('存在冲突');await fillName(other,'Stale');await other.close();await page.reload();await expect(page.locator('#name')).toHaveValue('我的年度最佳');
});

test.describe('English system language',()=>{
 test.use({locale:'en-US'});
 test('localizes menus, search and new awards without translating existing content',async({page})=>{
  await ready(page);await expect(page.locator('html')).toHaveAttribute('lang','en');await expect(page.locator('.hero-copy h2')).toHaveText('My Year in Review');await expect(page.locator('#name')).toHaveValue('My Year in Review');
  await fillName(page,'我的私人标题');await openAdd(page);await page.locator('[data-media-category="music"]').click();await expect(page.locator('#media-subtype option').nth(1)).toHaveText('Album of the Year');await openAdd(page);await page.locator('#media-subtype').selectOption('1');await page.locator('#media-manual').click();await expect(page.locator('.award').last().getByPlaceholder('Award name',{exact:true})).toHaveValue('Album of the Year');await expect(page.locator('.award').last().getByPlaceholder('Work / Person',{exact:true})).toBeVisible();
  await expect(page.locator('#saved')).toContainText('Saved locally');await page.locator('#settings-open').click();await page.locator('#language-select').selectOption('ja');await page.locator('#language-apply').click();await expect(page.locator('html')).toHaveAttribute('lang','ja');await expect(page.locator('.hero-copy h2')).toHaveText('私の年間ベスト');await expect(page.locator('#name')).toHaveValue('我的私人标题');await expect(page.locator('.award').last().getByPlaceholder('賞の名前',{exact:true})).toHaveValue('年間ベストアルバム');
 });
});
test.describe('Japanese system language',()=>{
 test.use({locale:'ja-JP'});
 test('Japanese category and search error, system dark follows live and poster colors stay fixed',async({page})=>{
  await page.emulateMedia({colorScheme:'light'});await ready(page);await expect(page.locator('html')).toHaveAttribute('lang','ja');await expect(page.locator('html')).toHaveAttribute('data-appearance','light');
  const before=await page.evaluate(async()=>{const p=pages();return (await makeCanvas(p[0],0,p.length)).toDataURL()});
  await page.emulateMedia({colorScheme:'dark'});await expect(page.locator('html')).toHaveAttribute('data-appearance','dark');const after=await page.evaluate(async()=>{const p=pages();return (await makeCanvas(p[0],0,p.length)).toDataURL()});expect(after).toBe(before);
  await page.locator('#settings-open').click();await page.locator('#appearance-select').selectOption('light');await expect(page.locator('html')).toHaveAttribute('data-appearance','light');await page.locator('#settings-close').click();await page.reload();await expect(page.locator('html')).toHaveAttribute('data-appearance','light');
  await openAdd(page);await page.locator('[data-media-category="book"]').click();await expect(page.locator('#media-subtype option').nth(2)).toHaveText('年間ベスト作家');await openAdd(page);await page.locator('#media-subtype').selectOption('2');await page.route('**/api/openlibrary?*',route=>route.fulfill({status:503,json:{error:'not_configured'}}));await openAdd(page);await page.locator('#media-search').click();await expect(page.locator('#searchkind')).toHaveValue('author');await page.locator('#searchquery').fill('Tolkien');await page.locator('#searchsubmit').click();await expect(page.locator('#searchstatus')).toContainText('検索サービスが未設定です。');
 });
});

test('TV search expands only best match, chooses season cover, and preserves metadata on reload and export',async({page})=>{
 await ready(page);const calls=[];const poster=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=30;c.height=45;c.getContext('2d').fillRect(0,0,30,45);return c.toDataURL('image/png').split(',')[1]});
 const series={id:60574,title:'浴血黑帮',originalTitle:'Peaky Blinders',year:2013,poster:'/series.jpg'},other={id:42,title:'其他剧集',year:2020,poster:null};
 const season=n=>({id:60574,kind:'season',seasonNumber:n,title:'浴血黑帮 · 第'+n+'季',originalTitle:'Peaky Blinders · Season '+n,year:n===3?2016:2013,creator:'Creator',episodeCount:6,poster:'/s'+n+'.jpg'});
 await page.route('**/api/tmdb?*',route=>{const p=new URL(route.request().url()).searchParams,op=p.get('op');calls.push(Object.fromEntries(p));if(op==='image')return route.fulfill({contentType:'image/png',body:Buffer.from(poster,'base64')});if(op==='search')return route.fulfill({json:{items:[series,other],requestedSeason:3}});if(op==='seasons')return route.fulfill({json:{items:p.get('id')==='60574'?[season(1),season(3)]:[]}});if(op==='season_detail')return route.fulfill({json:{item:{...season(3),title:'第三季'},posters:['/s3.jpg','/s3alt.jpg']}});return route.fulfill({json:{item:series,posters:['/series.jpg']}})});
 await openAdd(page);await page.locator('[data-media-category="series"]').click();await openAdd(page);await page.locator('#media-subtype').selectOption('1');await openAdd(page);await page.locator('#media-search').click();await page.locator('#searchquery').fill('浴血黑帮 第三季');await page.locator('#searchsubmit').click();
 await expect(page.locator('.season-group').first()).toHaveAttribute('open','');await expect(page.locator('.season-group').nth(1)).not.toHaveAttribute('open','');await expect(page.locator('.season-match')).toContainText('第3季');
 expect(calls.filter(x=>x.op==='seasons').map(x=>x.id)).toEqual(['60574']);expect(calls.find(x=>x.op==='search').language).toBe('zh-CN');
 await page.locator('.season-group').nth(1).locator('summary').click();await expect(page.locator('.season-group').nth(1)).toContainText('暂无季度');
 await page.locator('.season-match').click();await expect(page.locator('#searchtitle')).toHaveText('浴血黑帮 · 第3季');await expect(page.locator('#searchposters button')).toHaveCount(3);
 await page.locator('#searchposters button').nth(2).click();await page.locator('#searchapply').click();await saved(page);await page.reload();
 await expect(page.locator('.award').first().getByPlaceholder('获奖作品 / 人物',{exact:true})).toHaveValue('浴血黑帮 · 第3季');await expect(page.locator('.award .coverthumb')).toHaveAttribute('src',/^data:image\/jpeg/);
 const json=JSON.parse((await download(page,'#backup')).toString());expect(json.awards[0].media).toMatchObject({source:'tmdb',sourceId:'60574',kind:'season',seasonNumber:3,year:2016});
 expect(calls.some(x=>x.op==='season_detail'&&x.seasonNumber==='3'&&x.id==='60574')).toBeTruthy();expect(calls.some(x=>x.op==='image'&&x.path==='/s3alt.jpg'&&x.size==='full')).toBeTruthy();
});
test.describe('Japanese TMDB locale',()=>{
 test.use({locale:'ja-JP'});
 test('passes Japanese locale to movie and season list requests',async({page})=>{
  await ready(page);const calls=[];await page.route('**/api/tmdb?*',route=>{const p=new URL(route.request().url()).searchParams;calls.push(Object.fromEntries(p));return route.fulfill({json:{items:p.get('op')==='search'?[{id:1,title:'テスト',year:2025}]:[]}})});
  await openAdd(page);await page.locator('[data-media-category="series"]').click();await openAdd(page);await page.locator('#media-search').click();await page.locator('#searchquery').fill('テスト シーズン2');await page.locator('#searchsubmit').click();await expect(page.locator('.season-group').first()).toContainText('シーズン情報なし');expect(calls.filter(x=>x.op==='search'||x.op==='seasons').every(x=>x.language==='ja-JP')).toBeTruthy();
 });
});

test('Search thumbnails try backup covers and show stable placeholders on image failure',async({page})=>{
 await ready(page);const poster=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=30;c.height=45;c.getContext('2d').fillRect(0,0,30,45);return c.toDataURL('image/png').split(',')[1]});const paths=[];
 await page.route('**/api/musicbrainz?*',route=>{const p=new URL(route.request().url()).searchParams;if(p.get('op')==='image'){paths.push(p.get('path'));return p.get('path')==='good'?route.fulfill({contentType:'image/png',body:Buffer.from(poster,'base64')}):route.fulfill({status:404,body:'missing'})}const items=[{id:'1',title:'Smooth Operator',creator:'Sade',poster:'missing',posters:['missing','good']},{id:'2',title:'Other',poster:'missing2',posters:['missing2','missing3']},{id:'3',title:'No cover',poster:null}];return route.fulfill({json:{items}})});
 await openAdd(page);await page.locator('[data-media-category="music"]').click();await openAdd(page);await page.locator('#media-search').click();await page.locator('#searchquery').fill('Smooth Operator');await page.locator('#searchsubmit').click();
 const rows=page.locator('.search-result');await expect(rows).toHaveCount(3);await expect(rows.nth(0).locator('.search-thumb')).toHaveClass(/has-image/);await expect(rows.nth(1).locator('.search-thumb img')).toHaveCount(0);await expect(rows.nth(2).locator('.search-thumb img')).toHaveCount(0);await expect(rows.nth(1).locator('.search-thumb-fallback')).toHaveText('♪');expect(paths).toContain('good');expect(paths).toContain('missing3');
 const sizes=await rows.locator('.search-thumb').evaluateAll(es=>es.map(e=>[e.offsetWidth,e.offsetHeight]));expect(sizes.every(x=>x[0]===sizes[0][0]&&x[1]===sizes[0][1])).toBeTruthy();
});
test('Non-music failed result cover uses shared placeholder',async({page})=>{
 await ready(page);await page.route('**/api/tmdb?*',route=>new URL(route.request().url()).searchParams.get('op')==='image'?route.fulfill({status:404,body:'missing'}):route.fulfill({json:{items:[{id:1,title:'Test Film',poster:'/missing.jpg'}]}}));
 await openAdd(page);await page.locator('[data-media-category="movie"]').click();await openAdd(page);await page.locator('#media-search').click();await page.locator('#searchquery').fill('Test Film');await page.locator('#searchsubmit').click();await expect(page.locator('.search-thumb-fallback')).toHaveText('T');await expect(page.locator('.search-thumb img')).toHaveCount(0);
});

test('Language round trip preserves content and view while localizing system presets',async({page})=>{
 await ready(page);await openAdd(page);await page.locator('[data-media-category="music"]').click();await openAdd(page);await page.locator('#media-subtype').selectOption('1');await page.locator('#media-manual').click();let a=page.locator('.award').first();await a.getByPlaceholder('获奖作品 / 人物',{exact:true}).fill('Diamond Life');await a.getByLabel('榜单类型').selectOption('3');await showRank(a,3);await a.getByPlaceholder('第 3 名作品 / 人物',{exact:true}).fill('Promise');await saved(page);
 await openAdd(page);await page.locator('[data-media-category="game"]').click();await page.locator('#media-manual').click();let custom=page.locator('.award').last();await showAdvanced(custom);await custom.getByPlaceholder('奖项名称',{exact:true}).fill('我的私有名称');await custom.getByPlaceholder('获奖作品 / 人物',{exact:true}).fill('Game');await saved(page);
 const before=await page.locator('#page').inputValue();await page.locator('#settings-open').click();await page.locator('#language-select').selectOption('en');await page.locator('#language-apply').click();await expect(page.locator('html')).toHaveAttribute('lang','en');await expect(page.locator('#name')).toHaveValue('My Year in Review');await expect(page.locator('#page')).toHaveValue(before);await expect(a.getByPlaceholder('Award name',{exact:true})).toHaveValue('Album of the Year');await expect(a.getByPlaceholder('Work / Person',{exact:true})).toHaveValue('Diamond Life');await expect(custom.getByPlaceholder('Award name',{exact:true})).toHaveValue('我的私有名称');
 await page.locator('#settings-open').click();await page.locator('#language-select').selectOption('ja');await page.locator('#language-apply').click();await expect(page.locator('html')).toHaveAttribute('lang','ja');await expect(page.locator('#name')).toHaveValue('私の年間ベスト');await expect(a.getByPlaceholder('賞の名前',{exact:true})).toHaveValue('年間ベストアルバム');await expect(custom.getByPlaceholder('賞の名前',{exact:true})).toHaveValue('我的私有名称');
 const json=JSON.parse((await download(page,'#backup')).toString());expect(json.awards[0]).toMatchObject({awardType:'album',labelMode:'preset',title:'Diamond Life'});expect(json.awards[0].ranking.map(x=>x.title)).toEqual(['','Promise']);expect(json.awards[1]).toMatchObject({labelMode:'custom',label:'我的私有名称',title:'Game'});
});
test('Category and subtype update preset labels without overwriting customized titles; person awards use manual entry',async({page})=>{
 await ready(page);await openAdd(page);await page.locator('#addrank').click();const a=page.locator('.award').first();await a.getByPlaceholder('获奖作品 / 人物',{exact:true}).fill('Kept work');await showAdvanced(a);await a.getByLabel('作品分类').selectOption('series');await expect(a.getByPlaceholder('奖项名称',{exact:true})).toHaveValue('年度剧集');await a.getByLabel('奖项类型').selectOption('season');await expect(a.getByPlaceholder('奖项名称',{exact:true})).toHaveValue('年度季度');await a.getByPlaceholder('奖项名称',{exact:true}).fill('自定义名称');await a.getByLabel('作品分类').selectOption('movie');await a.getByLabel('奖项类型').selectOption('actor');await expect(a.getByPlaceholder('奖项名称',{exact:true})).toHaveValue('自定义名称');await expect(a.locator('.award-search')).toHaveCount(0);await expect(a.locator('.rank-search')).toHaveCount(0);await a.getByRole('button',{name:'恢复默认名称'}).click();await expect(a.getByPlaceholder('奖项名称',{exact:true})).toHaveValue('年度演员');await expect(a.getByPlaceholder('获奖作品 / 人物',{exact:true})).toHaveValue('Kept work');await openAdd(page);await page.locator('[data-media-category="movie"]').click();await openAdd(page);await page.locator('#media-subtype').selectOption('1');await expect(page.locator('#media-search')).toBeHidden();await page.locator('#media-manual').click();await expect(page.locator('.award').last().getByPlaceholder('奖项名称',{exact:true})).toHaveValue('年度导演');
});

test('Adaptive posters render all six themes, sparse and full rankings, summary covers and long mixed-language text',async({page},testInfo)=>{
 test.setTimeout(90000);await ready(page);const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const result=await page.evaluate(async()=>{
  const original=state;const originalPage=selected;const samples=[];
  const cover=(w,h)=>{let c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');x.fillStyle='#13b75c';x.fillRect(0,0,w,h);return c.toDataURL('image/png')};
  const portrait=cover(300,450),square=cover(400,400),wide=cover(600,300),name='浴血黑帮 第 6 季 / Grand Theft Auto VI / ロングタイトル',note='A long mixed-language note. 这是测试长文排版。日本語の説明。 '.repeat(4);
  const make=(i)=>({...award('年度奖项 '+i,'ANNUAL AWARD',name,'Creator / 2026',note),cover:[portrait,square,wide,''][i%4],fit:'contain'});
  const pixel=(c,x,y)=>Array.from(c.getContext('2d').getImageData(Math.floor(x),Math.floor(y),1,1).data).join(',');
  const verify=(c)=>{if(c.width!==1080||c.height!==1350)throw Error('bad poster dimensions');if(pixel(c,0,0)===pixel(c,36,36))throw Error('missing border')};
  const capture=(c,name)=>{samples.push({name,data:c.toDataURL('image/png').split(',')[1]})};
  try{
   for(const theme of Object.keys(THEMES)){
    state={...blank(),theme,awards:Array.from({length:8},(_,i)=>make(i))};
    let p=pages();const summary=await makeCanvas(p[1],1,p.length);verify(summary);const g=posterRows(8,308,1170,330),h=g.height-20;if(pixel(summary,132+Math.min(160,h*.70)/2,g.top+10+h/2)!=='19,183,92,255')throw Error(theme+' missing summary cover');
    if(theme==='vintage')capture(summary,'summary-eight-vintage');summary.width=1;
    for(let i=0;i<4;i++){let c=await makeCanvas(p[i+2],i+2,p.length);verify(c);if(theme==='editorial')capture(c,'award-layout-'+i);c.width=1}
    for(const count of [1,3,5,10]){const a=make(0);resizeRanking(a,10);a.ranking=a.ranking.map((_,i)=>i<count-1?{title:name,by:'Creator / 2026',cover:i%2?square:portrait,fit:'contain'}:{title:'',by:''});state.awards=[a];p=pages();let c=await makeCanvas(p[2],2,p.length);verify(c);if(theme==='terracotta'&&[1,10].includes(count))capture(c,'ranking-'+count);c.width=1}
    state.awards=[make(0),make(1),make(2)];p=pages();let c=await makeCanvas(p[1],1,p.length);verify(c);if(theme==='night')capture(c,'summary-three-night');c.width=1;
   }
   return {themes:Object.keys(THEMES),samples};
  }finally{state=original;selected=originalPage}
 });
 expect(result.themes).toHaveLength(6);expect(errors).toEqual([]);
 for(const sample of result.samples)await testInfo.attach(sample.name,{body:Buffer.from(sample.data,'base64'),contentType:'image/png'});
});
test('Summary preview and downloaded PNG contain identical pixels',async({page})=>{
 await ready(page);await addAward(page,'浴血黑帮 第 6 季');
 const cover=Buffer.from(await page.evaluate(()=>{let c=document.createElement('canvas');c.width=120;c.height=180;let x=c.getContext('2d');x.fillStyle='#13b75c';x.fillRect(0,0,120,180);return c.toDataURL('image/png').split(',')[1]}),'base64');
 await page.locator('.award input[type=file]').setInputFiles({name:'season.png',mimeType:'image/png',buffer:cover});await expect(page.locator('.coverthumb')).toHaveAttribute('src',/^data:image\/jpeg/);await saved(page);
 await page.evaluate(()=>selectPage(1));await exportTab(page);await page.waitForFunction(()=>!!readyImage&&selected===1);await page.locator('#export-panel .export details').evaluate(e=>e.open=true);
 const png=await download(page,'#png');
 const equal=await page.evaluate(async base64=>{let im=new Image();im.src='data:image/png;base64,'+base64;await im.decode();let c=document.createElement('canvas');c.width=1080;c.height=1350;c.getContext('2d').drawImage(im,0,0);let a=c.getContext('2d').getImageData(0,0,1080,1350).data,b=document.querySelector('#preview').getContext('2d').getImageData(0,0,1080,1350).data;return a.every((x,i)=>x===b[i])},png.toString('base64'));expect(equal).toBe(true);
});



test('iOS install guide is dismissible, recoverable in settings, and hidden in standalone',async({page})=>{
 await page.addInitScript(()=>{
  Object.defineProperty(navigator,'userAgent',{configurable:true,value:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)'});
  Object.defineProperty(navigator,'standalone',{configurable:true,get:()=>sessionStorage.getItem('qa-standalone')==='1'});
 });
 await ready(page);
 await expect(page.locator('#install-guide')).toBeVisible();
 await expect(page.locator('#install-guide')).toContainText('JSON');
 await page.locator('#install-dismiss').click();
 await expect(page.locator('#install-guide')).not.toBeVisible();
 await page.reload();await expect(page.locator('#install-guide')).not.toBeVisible();
 await page.locator('#settings-open').click();await expect(page.locator('#install-help')).toBeVisible();
 await page.locator('#settings-close').click();
 await page.evaluate(()=>{sessionStorage.setItem('qa-standalone','1');localStorage.removeItem(installDismissKey)});
 await page.reload();await expect(page.locator('#install-guide')).not.toBeVisible();
 await page.locator('#settings-open').click();await expect(page.locator('#install-help')).not.toBeVisible();
});
test('Keyboard viewport guard affects focused input only and resets after blur',async({page})=>{
 await ready(page);
 await page.setViewportSize({width:390,height:844});
 await openManagement(page,'year');await page.locator('#name').focus();
 const result=await page.evaluate(()=>{
  const root=document.documentElement;
  const state=()=>({open:root.hasAttribute('data-keyboard-open'),height:root.style.getPropertyValue('--keyboard-height')});
  syncKeyboardViewport({scale:1,height:500,offsetTop:12},844);
  const keyboard=state();
  syncKeyboardViewport({scale:2,height:500,offsetTop:12},844);
  const zoom=state();
  syncKeyboardViewport({scale:1,height:500,offsetTop:12},844);
  document.activeElement.blur();
  syncKeyboardViewport({scale:1,height:500,offsetTop:12},844);
  return {keyboard,zoom,blur:state()};
 });
 expect(result).toEqual({keyboard:{open:true,height:'500px'},zoom:{open:false,height:''},blur:{open:false,height:''}});
});

test('High resolution image dialog ignores superseded requests and changed pages',async({page})=>{
 await ready(page);await addAward(page,'Image race');await exportTab(page);
 await page.evaluate(()=>{
  const pending=[];window.qaImagePending=pending;
  currentImage=()=>new Promise(resolve=>pending.push(name=>{const blob=new Blob([name],{type:'image/png'});resolve({blob,file:new File([blob],name+'.png',{type:'image/png'})})}));
  document.querySelector('#imageview').click();document.querySelector('#imageview').click();
 });
 await page.evaluate(()=>window.qaImagePending[1]('new'));
 await expect(page.locator('#image-dialog')).toBeVisible();
 expect(await page.evaluate(()=>dialogImage.file.name)).toBe('new.png');
 await page.evaluate(()=>window.qaImagePending[0]('old'));
 expect(await page.evaluate(()=>dialogImage.file.name)).toBe('new.png');
 await page.locator('#closeimage').click();await expect(page.locator('#image-dialog')).not.toBeVisible();
 await page.waitForFunction(()=>dialogImage===null);
 await page.evaluate(()=>{document.querySelector('#imageview').click();selectPage(selected===0?1:0);window.qaImagePending[2]('stale-page')});
 await page.evaluate(()=>new Promise(resolve=>setTimeout(resolve,0)));
 await expect(page.locator('#image-dialog')).not.toBeVisible();
 expect(await page.evaluate(()=>dialogImage)).toBeNull();
 await page.evaluate(()=>{document.querySelector('#imageview').click();window.qaImagePending[3]('current-page')});
 await expect(page.locator('#image-dialog')).toBeVisible();
 expect(await page.evaluate(()=>dialogImage.file.name)).toBe('current-page.png');
 await page.locator('#closeimage').click();await page.waitForFunction(()=>dialogImage===null&&imageUrl===null);
});

test('Rapid search cancellation and reopen reject stale results and late cover application',async({page})=>{
 await ready(page);
 await page.evaluate(()=>{
  const original=window.fetch.bind(window),pending=[];
  window.qaSearchPending=pending;
  window.fetch=(url,opts)=>{const p=new URL(url,location.href).searchParams;if(!String(url).includes('/api/tmdb?'))return original(url,opts);
   if(p.get('op')==='search'||p.get('op')==='image'&&p.get('size')==='full')return new Promise(resolve=>pending.push({op:p.get('op'),q:p.get('q'),resolve}));
   return Promise.resolve(new Response(JSON.stringify({item:{id:2,title:'New work',year:2025,creator:'Creator'},posters:['/test.jpg']}),{headers:{'Content-Type':'application/json'}}))
  };
 });
 const open=async()=>{await openAdd(page);await page.locator('[data-media-category="movie"]').click();await openAdd(page);await page.locator('#media-search').click()};
 await open();await page.locator('#searchquery').fill('Old');await page.locator('#searchsubmit').click();await page.waitForFunction(()=>window.qaSearchPending.some(x=>x.q==='Old'));
 await page.locator('#searchclose').click();await open();await page.locator('#searchquery').fill('New');await page.locator('#searchsubmit').click();await page.waitForFunction(()=>window.qaSearchPending.some(x=>x.q==='New'));
 await page.evaluate(()=>{window.qaSearchPending.find(x=>x.q==='New').resolve(new Response(JSON.stringify({items:[{id:2,title:'New work'}]})));window.qaSearchPending.find(x=>x.q==='Old').resolve(new Response(JSON.stringify({items:[{id:1,title:'Old work'}]})))});
 await expect(page.locator('.search-result')).toHaveCount(1);await expect(page.locator('.search-result')).toContainText('New work');
 // Cancel a cover application even when the provider ignores AbortSignal.
 await page.route('**/api/tmdb?*',r=>r.fulfill({status:200,contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jf1sAAAAASUVORK5CYII=','base64')}));
 await page.locator('.search-result').click();await expect(page.locator('#searchtitle')).toHaveText('New work');
 // Force a candidate for the controlled full-image request, independently of thumbnail decoding.
 await page.evaluate(()=>{searchPoster='/test.jpg'});await page.locator('#searchapply').click();await page.waitForFunction(()=>window.qaSearchPending.some(x=>x.op==='image'));
 await page.locator('#searchclose').click();await open();await page.locator('#searchquery').fill('Latest');await page.locator('#searchsubmit').click();await page.waitForFunction(()=>window.qaSearchPending.some(x=>x.q==='Latest'));
 await page.evaluate(()=>window.qaSearchPending.find(x=>x.op==='image').resolve(new Response('invalid image')));
 await expect(page.locator('#searchsubmit')).toBeDisabled();await expect(page.locator('.award')).toHaveCount(0);
 await page.evaluate(()=>window.qaSearchPending.find(x=>x.q==='Latest').resolve(new Response(JSON.stringify({items:[{id:3,title:'Latest work'}]}))));
 await expect(page.locator('.search-result')).toContainText('Latest work');await page.locator('#searchclose').click();
});
test('Combined draft workflow: five categories, rank promotion, locale, appearance, backup restore and export',async({page})=>{
 test.setTimeout(90000);await ready(page);
 const cover=Buffer.from(await page.evaluate(()=>{let c=document.createElement('canvas');c.width=80;c.height=120;c.getContext('2d').fillRect(0,0,80,120);return c.toDataURL('image/png').split(',')[1]}),'base64');
 for(const [category,title] of [['movie','Film'],['series','剧集'],['game','Game'],['music','Song'],['book','本']]){
  await openAdd(page);await page.locator('[data-media-category="'+category+'"]').click();await page.locator('#media-manual').click();const a=page.locator('.award').last();await a.getByPlaceholder('获奖作品 / 人物',{exact:true}).fill(title);
 }
 const a=page.locator('.award').last();await a.getByLabel('榜单类型').selectOption('3');await showRank(a,2);await a.getByPlaceholder('第 2 名作品 / 人物',{exact:true}).fill('Second book');await a.locator('.rank-entry').first().locator('input[type=file]').setInputFiles({name:'cover.png',mimeType:'image/png',buffer:cover});await expect(a.locator('.rank-entry').first().locator('img.rank-thumb')).toHaveAttribute('src',/^data:image\/jpeg/);await showRank(a,2);await a.getByLabel('第 2 名上移').click();await expect(a.getByPlaceholder('获奖作品 / 人物',{exact:true})).toHaveValue('Second book');await saved(page);
 await leaveAward(page);await fillName(page,'我的私人年鉴');await chooseTheme(page,'森林年鉴');await saved(page);
 await page.locator('#settings-open').click();await page.locator('#appearance-select').selectOption('dark');await page.locator('#language-select').selectOption('en');await page.locator('#language-apply').click();await expect(page.locator('html')).toHaveAttribute('lang','en');await expect(page.locator('html')).toHaveAttribute('data-appearance','dark');await expect(page.locator('#name')).toHaveValue('我的私人年鉴');
 const before=await download(page,'#backup');const doc=JSON.parse(before.toString());expect(doc.awards.map(a=>a.category)).toEqual(['movie','series','game','music','book']);expect(doc.awards[4].title).toBe('Second book');expect(doc.awards[4].ranking[0].title).toBe('本');expect(doc.awards[4].cover).toMatch(/^data:image\/jpeg/);expect(doc.theme).toBe('editorial');
 await fillName(page,'Temporary');await openManagement(page,'data');page.once('dialog',d=>d.accept());await page.locator('#importfile').setInputFiles({name:'backup.json',mimeType:'application/json',buffer:before});await expect(page.locator('#name')).toHaveValue('我的私人年鉴');await closeManagement(page,'data');await expect(page.locator('#name')).toHaveValue('我的私人年鉴');await expect(page.locator('#saved')).toContainText('Saved locally');
 await page.reload();await expect(page.locator('#name')).toHaveValue('我的私人年鉴');await exportTab(page);await page.locator('#export-panel .export details').evaluate(e=>e.open=true);const zip=await download(page,'#zip');expect(zip.readUInt16LE(zip.length-12)).toBe(7);
});
test('In-flight summary uses a fixed draft even if the active draft changes',async({page})=>{
 await ready(page);const result=await page.evaluate(async()=>{
 const previous=state,origLoad=loadImage;let release,started;const wait=new Promise(r=>release=r),loading=new Promise(r=>started=r);
 try{const canvas=document.createElement('canvas');canvas.width=40;canvas.height=60;canvas.getContext('2d').fillRect(0,0,40,60);const image=await origLoad(canvas.toDataURL('image/png'));
 const a=award('Original','AWARD','Original work','Creator');a.cover=canvas.toDataURL('image/png');state={...blank(),theme:'night',awards:[a]};
 const doc=snapshotDraft(),p=pages(doc);loadImage=async()=>{started();await wait;return image};const rendering=makeCanvas(p[1],1,p.length,doc);await loading;state.theme='vintage';state.awards=[];a.title='Changed';release();const rendered=await rendering;const ctx=rendered.getContext('2d');return {pixel:Array.from(ctx.getImageData(0,0,1,1).data),title:p[2].a.title,count:p.length};
 }finally{state=previous;loadImage=origLoad;release()}
 });expect(result.pixel).toEqual([19,27,34,255]);expect(result.title).toBe('Original work');expect(result.count).toBe(3);
});


test('IME composition cancels stale searches and submits only committed text',async({page})=>{
 await ready(page);
 await page.evaluate(()=>{
  const original=window.fetch.bind(window),pending=[];
  window.qaImePending=pending;
  window.fetch=(url,opts)=>{const p=new URL(url,location.href).searchParams;if(!String(url).includes('/api/tmdb?')||p.get('op')!=='search')return original(url,opts);
   return new Promise(resolve=>pending.push({q:p.get('q'),signal:opts.signal,resolve}));
  };
 });
 await openAdd(page);await page.locator('[data-media-category="movie"]').click();await openAdd(page);await page.locator('#media-search').click();
 const input=page.locator('#searchquery'),submit=page.locator('#searchsubmit'),rows=page.locator('.search-result');
 await input.fill('Old');await submit.click();await page.waitForFunction(()=>window.qaImePending.length===1);
 await input.evaluate(el=>{el.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true}));el.value='にほ';el.dispatchEvent(new InputEvent('input',{bubbles:true,isComposing:true,data:'にほ'}))});
 await expect(submit).toBeDisabled();
 expect(await page.evaluate(()=>window.qaImePending[0].signal.aborted)).toBe(true);
 await page.evaluate(()=>window.qaImePending[0].resolve(new Response(JSON.stringify({items:[{id:1,title:'Stale'}]}))));
 await page.evaluate(()=>document.querySelector('#searchform').requestSubmit());
 await page.waitForTimeout(650);
 await expect(rows).toHaveCount(0);expect(await page.evaluate(()=>window.qaImePending.map(x=>x.q))).toEqual(['Old']);
 await input.evaluate(el=>{el.value='日本語';el.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true,data:'日本語'}));el.dispatchEvent(new InputEvent('input',{bubbles:true,isComposing:false,data:'日本語'}))});
 await page.waitForFunction(()=>window.qaImePending.length===2);
 expect(await page.evaluate(()=>window.qaImePending.map(x=>x.q))).toEqual(['Old','日本語']);
 await page.evaluate(()=>window.qaImePending[1].resolve(new Response(JSON.stringify({items:[{id:2,title:'Committed'}]}))));
 await expect(rows).toHaveCount(1);await expect(rows).toContainText('Committed');
 // An already scheduled debounce must also be canceled at composition start.
 await input.fill('Pending');await input.dispatchEvent('compositionstart');await page.waitForTimeout(650);
 expect(await page.evaluate(()=>window.qaImePending.length)).toBe(2);
 await page.locator('#searchclose').click();await openAdd(page);await page.locator('#media-search').click();await expect(submit).toBeEnabled();
});


test('Temporary image canvases release backing stores on success and failure',async({page})=>{
 await ready(page);
 const result=await page.evaluate(async()=>{
  // Isolate the explicitly tested operations from the initial debounced preview.
  clearTimeout(previewTimer);renderSeq++;
  const original=document.createElement.bind(document),created=[];
  let fail=null;
  document.createElement=function(tag,...args){
   const node=original(tag,...args);
   if(String(tag).toLowerCase()==='canvas'){
    created.push(node);
    if(fail==='encode')node.toBlob=callback=>callback(null);
    if(fail==='draw')node.getContext=()=>{throw Error('test draw failure')};
   }
   return node;
  };
  const doc=snapshotDraft(),p=pages(doc);
  async function check(operation,shouldFail=false){
   const before=created.length;let failed=false;
   try{await operation()}catch(e){failed=true}
   const canvases=created.slice(before);
   return {failed,shouldFail,count:canvases.length,sizes:canvases.map(c=>[c.width,c.height]),released:canvases.every(c=>c.width===1&&c.height===1)};
  }
  try{
   const output=[];
   for(let i=0;i<3;i++)output.push(await check(()=>renderPageBlob(p[0],0,p.length,doc)));
   const source=original('canvas');source.width=24;source.height=32;source.getContext('2d').fillRect(0,0,24,32);
   const blob=await new Promise(resolve=>source.toBlob(resolve,'image/png'));
   output.push(await check(()=>resizeImage(blob)));
   fail='encode';output.push(await check(()=>renderPageBlob(p[0],0,p.length,doc),true));
   fail='draw';output.push(await check(()=>makeCanvas(p[0],0,p.length,doc),true));
   output.push(await check(()=>resizeImage(blob),true));
   return output;
  }finally{document.createElement=original}
 });
 expect(result).toHaveLength(7);
 for(const r of result){expect(r.count).toBeGreaterThan(0);expect(r.failed).toBe(r.shouldFail);expect(r.released,JSON.stringify(r)).toBe(true)}
});


test('Video cancel without stop event and frame failure unlock controls and stop tracks',async({page})=>{
 await ready(page);await addAward(page,'Video lifecycle');await exportTab(page);
 await page.evaluate(()=>{
  window.qaVideo={started:0,stopped:0,tracks:0,failFrame:false};
  HTMLCanvasElement.prototype.captureStream=function(){return {getTracks:()=>[{stop(){window.qaVideo.tracks++}}]}};
  window.MediaRecorder=class {
   static isTypeSupported(){return true}
   constructor(){this.state='inactive';this.mimeType='video/mp4'}
   start(){this.state='recording';window.qaVideo.started++}
   stop(){this.state='inactive';window.qaVideo.stopped++} // intentionally never dispatch stop
  };
  const original=motionScene;
  motionScene=function(...args){if(window.qaVideo.failFrame&&window.qaVideo.started===2)throw Error('injected frame error');return original(...args)};
 });
 await page.locator('#motionopen').click();
 await expect(page.locator('#motionstatus')).toContainText('1 / 3');
 await page.locator('#videostart').click();
 await page.waitForFunction(()=>window.qaVideo.started===1);
 await page.locator('#videocancel').click();
 await expect(page.locator('#videostatus')).toContainText('已取消视频生成');
 await expect(page.locator('#videostart')).toBeEnabled();
 expect(await page.evaluate(()=>window.qaVideo.tracks)).toBe(1);
 await page.evaluate(()=>window.qaVideo.failFrame=true);
 await page.locator('#videostart').click();
 await expect(page.locator('#videostatus')).toContainText('视频生成失败');
 await expect(page.locator('#videostart')).toBeEnabled();
 expect(await page.evaluate(()=>({tracks:window.qaVideo.tracks,stopped:window.qaVideo.stopped,job:motionJob===null}))).toEqual({tracks:2,stopped:2,job:true});
 await expect(page.locator('#videodownload')).toBeDisabled();
 await page.locator('#motionclose').click();
});

test('PWA install assets load without changing normal browser editing',async({page})=>{
 await ready(page);
 const result=await page.evaluate(async()=>{
  const manifestUrl=document.querySelector('link[rel="manifest"]').href;
  const manifest=await (await fetch(manifestUrl)).json();
  const images=[...manifest.icons.map(i=>({url:new URL(i.src,manifestUrl).href,size:Number(i.sizes.split('x')[0])})),{url:document.querySelector('link[rel="apple-touch-icon"]').href,size:180}];
  const decoded=await Promise.all(images.map(async entry=>{const im=new Image();im.src=entry.url;await im.decode();return [im.naturalWidth,im.naturalHeight,entry.size]}));
  return {display:manifest.display,start:new URL(manifest.start_url,manifestUrl).href,decoded,viewport:document.querySelector('meta[name="viewport"]').content};
 });
 expect(result.display).toBe('standalone');expect(result.start).toBe(new URL('/',page.url()).href);
 expect(result.viewport).toContain('viewport-fit=cover');
 for(const [w,h,size] of result.decoded){expect(w).toBe(size);expect(h).toBe(size)}
 await fillName(page,'PWA browser editing');await saved(page);await page.reload();
 await expect(page.locator('#name')).toHaveValue('PWA browser editing');
});

test.describe('Service Worker integration (network outage at server)',()=>{
 test.use({serviceWorkers:'allow'});
 test('Offline shell reload preserves and edits local draft, exports PNG, and never caches search',async({page,context})=>{
  test.setTimeout(90000);
  const http=require('node:http');
  const shell=await fs.readFile('index.html');let worker=await fs.readFile('sw.js','utf8');
  let available=true,networkAttempts=0;
  const server=http.createServer((req,res)=>{
   if(!available){networkAttempts++;req.socket.destroy();return}
   const url=new URL(req.url,'http://127.0.0.1');
   if(url.pathname==='/'||url.pathname==='/index.html'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});res.end(shell)}
   else if(url.pathname==='/sw.js'){res.writeHead(200,{'Content-Type':'application/javascript','Cache-Control':'no-store'});res.end(worker)}
   else{res.writeHead(404);res.end()}
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
  const root='http://127.0.0.1:'+server.address().port+'/';
  try{
   await page.goto(root,{waitUntil:'domcontentloaded'});
   await expect(page.locator('#year-open')).toBeVisible();
   await page.waitForFunction(()=>!!navigator.serviceWorker?.controller,{},{timeout:20000});
   await fillName(page,'Offline QA');await saved(page);
   available=false;
   await page.reload({waitUntil:'domcontentloaded'});await expect(page.locator('#name')).toHaveValue('Offline QA');
   expect(networkAttempts).toBeGreaterThan(0);
   await addAward(page,'Offline work');await saved(page);
   await openAdd(page);await page.locator('[data-media-category="movie"]').click();await openAdd(page);await page.locator('#media-search').click();
   await page.locator('#searchquery').fill('private offline query');await page.locator('#searchsubmit').click();
   await expect(page.locator('#searchstatus')).toContainText(/离线状态|网络连接不可用/);
   await page.locator('#searchclose').click();
   await exportTab(page);
   await page.locator('#export-panel .export details > summary').click();
   await expect(page.locator('#png')).toBeVisible();
   const png=await download(page,'#png');expect(png.subarray(0,8).toString('hex')).toBe('89504e470d0a1a0a');expect(png.readUInt32BE(16)).toBe(1080);expect(png.readUInt32BE(20)).toBe(1350);
   await page.reload({waitUntil:'domcontentloaded'});await expect(page.locator('#name')).toHaveValue('Offline QA');
   await expect(page.locator('.award').first().getByPlaceholder('获奖作品 / 人物',{exact:true})).toHaveValue('Offline work');
   const cached=await page.evaluate(async()=>{const names=(await caches.keys()).filter(k=>k.startsWith('year-in-taste-shell:'));return (await Promise.all(names.map(async n=>(await (await caches.open(n)).keys()).map(r=>r.url)))).flat()});
   expect(cached).toEqual([root]);
   available=true;await page.reload({waitUntil:'domcontentloaded'});await expect(page.locator('#name')).toHaveValue('Offline QA');
   await expect(page.locator('.award').first().getByPlaceholder('获奖作品 / 人物',{exact:true})).toHaveValue('Offline work');
   // A new worker installs into a separate cache and waits; it must not reload an open editor.
   await openManagement(page,'year');await page.locator('#name').fill('Editing during update');
   await page.evaluate(()=>{window.qaOpenSession='unchanged'});
   worker=worker.replace("CACHE=PREFIX+'v2'","CACHE=PREFIX+'qa-next'");
   await page.evaluate(async()=>{const registration=await navigator.serviceWorker.getRegistration();await registration.update()});
   await page.waitForFunction(async()=>!!(await navigator.serviceWorker.getRegistration())?.waiting,{},{timeout:20000});
   expect(await page.evaluate(()=>window.qaOpenSession)).toBe('unchanged');
   await expect(page.locator('#name')).toHaveValue('Editing during update');await saved(page);
   await page.close();
   const next=await context.newPage();
   await next.goto(root,{waitUntil:'domcontentloaded'});await expect(next.locator('#name')).toHaveValue('Editing during update');
   // Cache cleanup happens before clients.claim(); wait for an activated, controlling worker too.
   await next.waitForFunction(async()=>{const keys=await caches.keys(),r=await navigator.serviceWorker.getRegistration();return keys.some(k=>k.endsWith(':qa-next'))&&!keys.some(k=>k.endsWith(':v2'))&&r?.active?.state==='activated'&&navigator.serviceWorker.controller?.state==='activated'&&!r.waiting&&!r.installing},{},{timeout:20000});
   await expect(next.locator('.layout')).not.toHaveAttribute('inert','');
   const diagnostics=()=>next.evaluate(async()=>({url:location.href,initialized,readStatus:$('#saved').textContent,name:state.name,input:$('#name').value,local:readLocal(LOCAL_CURRENT)?.data?.name,db:(await dbRead(DB_CURRENT).catch(()=>null))?.data?.name,controller:navigator.serviceWorker.controller?.state,recovery:$('#recoverymsg').textContent}));
   const beforeOffline=await diagnostics();const errors=[];next.on('pageerror',e=>errors.push(e.message));
   expect(beforeOffline.name).toBe('Editing during update');
   available=false;
   await next.reload({waitUntil:'domcontentloaded'});
   try{await expect(next.locator('.layout')).not.toHaveAttribute('inert','');await expect(next.locator('#name')).toHaveValue('Editing during update')}catch(e){console.error('Worker transition diagnostic',JSON.stringify({before:beforeOffline,after:await diagnostics().catch(e=>({error:e.message})),errors}));throw e}
   await expect(next.locator('.award').first().getByPlaceholder('获奖作品 / 人物',{exact:true})).toHaveValue('Offline work');

  }finally{server.closeAllConnections?.();await new Promise(resolve=>server.close(resolve))}
 });
});

test('Compact awards and add-next workflow preserve edits, category and rank size',async({page})=>{
 await ready(page);
 await openAdd(page);await page.locator('[data-media-category="game"]').click();
 await page.locator('#create-size').selectOption('3');await page.locator('#media-manual').click();
 const first=page.locator('.award').first();await expect(first.getByLabel('榜单类型')).toHaveValue('3');
 await first.getByPlaceholder('获奖作品 / 人物',{exact:true}).fill('First game');await saved(page);
 await expect(first.locator('.award-summary-title')).toHaveText('First game');
 await first.getByRole('button',{name:'完成并添加下一个',exact:true}).click();
 await expect(page.locator('#create-dialog')).toBeVisible();await expect(page.locator('[data-media-category="game"]')).toHaveAttribute('aria-pressed','true');
 await expect(page.locator('#create-size')).toHaveValue('1');
 await page.locator('#media-manual').click();
 const second=page.locator('.award').last();await expect(first.locator('.awardbody')).toBeHidden();await expect(second.locator('.awardbody')).toBeVisible();
 await second.getByPlaceholder('获奖作品 / 人物',{exact:true}).fill('Second game');await saved(page);
 await second.getByRole('button',{name:'完成编辑',exact:true}).click();
 await expect(page.locator('.award.editing')).toHaveCount(0);
 await first.locator('.award-summary').click();await expect(first.getByPlaceholder('获奖作品 / 人物',{exact:true})).toHaveValue('First game');
 await page.reload();await expect(page.locator('.award.editing')).toHaveCount(0);await expect(page.locator('.award-summary-title')).toHaveText(['First game','Second game']);
 await openAdd(page);await page.locator('#create-close').click();await expect(page.locator('.award')).toHaveCount(2);
});

test('A delayed cover upload preserves a different active award and focused field',async({page})=>{
 await ready(page);await addAward(page,'First');await addAward(page,'Second');await saved(page);
 const first=page.locator('.award').first(),second=page.locator('.award').last();
 const jpeg=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=20;c.height=30;c.getContext('2d').fillRect(0,0,20,30);return c.toDataURL('image/jpeg')});
 await leaveAward(page);await first.locator('.award-summary').click();
 await page.evaluate(()=>{resizeImage=()=>new Promise(resolve=>{window.qaFinishCover=resolve})});
 await first.getByLabel('上传封面',{exact:true}).setInputFiles({name:'cover.jpg',mimeType:'image/jpeg',buffer:Buffer.from(jpeg.split(',')[1],'base64')});
 await page.waitForFunction(()=>typeof window.qaFinishCover==='function');
 await first.getByRole('button',{name:'下一个奖项 ›',exact:true}).click();
 const title=second.getByPlaceholder('获奖作品 / 人物',{exact:true});await title.fill('Second edited');await title.focus();
 await page.evaluate(jpeg=>window.qaFinishCover(jpeg),jpeg);
 await expect(first.locator('.award-summary-cover')).toHaveAttribute('src',/^data:image\/jpeg/);
 await expect(first.locator('.awardbody')).toBeHidden();await expect(second.locator('.awardbody')).toBeVisible();
 await expect(title).toBeFocused();await expect(title).toHaveValue('Second edited');await saved(page);
});

test('Focused award editor keeps work first, advanced settings collapsed and switches awards without losing draft',async({page})=>{
 await ready(page);await openAdd(page);await page.locator('[data-media-category="movie"]').click();await page.locator('#media-manual').click();
 const first=page.locator('.award').first();
 await expect(first.locator('.award-advanced')).not.toHaveAttribute('open','');
 await expect(first.getByLabel('作品分类')).toBeHidden();
 await first.getByPlaceholder('获奖作品 / 人物',{exact:true}).fill('First film');
 await showAdvanced(first);await first.getByPlaceholder('英文标题（可选）',{exact:true}).fill('FILM');
 await first.getByRole('button',{name:'完成并添加下一个',exact:true}).click();await page.locator('#media-manual').click();
 const second=page.locator('.award').last();await second.getByPlaceholder('获奖作品 / 人物',{exact:true}).fill('Second film');
 if(await page.locator('#award-list-back').isVisible()){await expect(page.locator('#studio-settings')).toBeHidden();await expect(first).toBeHidden()}
 await second.getByRole('button',{name:'‹ 上一个奖项',exact:true}).click();
 await expect(first.getByPlaceholder('获奖作品 / 人物',{exact:true})).toHaveValue('First film');
 await expect(first.getByPlaceholder('英文标题（可选）',{exact:true})).toHaveValue('FILM');
 await first.getByRole('button',{name:'下一个奖项 ›',exact:true}).click();await expect(second.getByPlaceholder('获奖作品 / 人物',{exact:true})).toHaveValue('Second film');
 await second.getByRole('button',{name:'完成编辑',exact:true}).click();await expect(page.locator('.award.editing')).toHaveCount(0);await expect(page.locator('#year-open')).toBeVisible();await expect(page.locator('#studio-settings')).toBeHidden();await saved(page);
 const data=JSON.parse((await download(page,'#backup')).toString());expect(data.awards.map(a=>a.title)).toEqual(['First film','Second film']);expect(data.awards[0].en).toBe('FILM');
});

test('Top 10 compact ranks, completion count, next rank and collapse preserve inputs',async({page})=>{
 await ready(page);await openAdd(page);await page.locator('#addrank').click();const a=page.locator('.award').last();
 await a.getByLabel('榜单类型').selectOption('10');await expect(a.locator('.rank-compact')).toHaveCount(10);
 await expect(a.locator('.rank-fields:visible')).toHaveCount(1);
 await a.getByPlaceholder('获奖作品 / 人物',{exact:true}).fill('Winner');
 await expect(a.locator('.rank-progress')).toHaveText('已填写 1 / 10');
 await a.locator('[data-rank="1"]').getByRole('button',{name:'编辑下一名'}).click();
 await expect(a.locator('[data-rank="1"] .rank-fields')).toBeHidden();await expect(a.locator('[data-rank="2"] .rank-fields')).toBeVisible();
 await a.getByPlaceholder('第 2 名作品 / 人物',{exact:true}).fill('Second');await expect(a.locator('.rank-progress')).toHaveText('已填写 2 / 10');
 await showRank(a,10);await a.getByPlaceholder('第 10 名作品 / 人物',{exact:true}).fill('Tenth');
 await a.locator('[data-rank="10"]').getByRole('button',{name:'收起名次'}).click();await expect(a.locator('.rank-fields:visible')).toHaveCount(0);
 await showRank(a,2);await expect(a.getByPlaceholder('第 2 名作品 / 人物',{exact:true})).toHaveValue('Second');await saved(page);
 const json=JSON.parse((await download(page,'#backup')).toString());expect(json.awards[0].title).toBe('Winner');expect(json.awards[0].ranking[8].title).toBe('Tenth');
});
test('Late secondary-rank cover updates summary without interrupting another rank',async({page})=>{
 await ready(page);await openAdd(page);await page.locator('#addrank').click();const a=page.locator('.award').last();await showRank(a,2);
 const jpeg=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=20;c.height=30;c.getContext('2d').fillRect(0,0,20,30);return c.toDataURL('image/jpeg')});
 await page.evaluate(()=>{resizeImage=()=>new Promise(resolve=>{window.qaRankCover=resolve})});
 await a.getByLabel('第 2 名上传封面',{exact:true}).setInputFiles({name:'rank.jpg',mimeType:'image/jpeg',buffer:Buffer.from(jpeg.split(',')[1],'base64')});await page.waitForFunction(()=>typeof window.qaRankCover==='function');
 await showRank(a,3);const title=a.getByPlaceholder('第 3 名作品 / 人物',{exact:true});await title.fill('Third');await title.focus();
 await page.evaluate(jpeg=>window.qaRankCover(jpeg),jpeg);await expect(a.locator('[data-rank="2"] .rank-summary-cover')).toHaveAttribute('src',/^data:image\/jpeg/);await expect(a.locator('[data-rank="2"] .rank-fields')).toBeHidden();await expect(title).toBeFocused();await expect(title).toHaveValue('Third');await saved(page);
 await showRank(a,2);await expect(a.locator('[data-rank="2"] img.rank-thumb')).toHaveAttribute('src',/^data:image\/jpeg/);
});

test('Category filters do not alter poster order; sorting always operates on all awards',async({page})=>{
 await ready(page);
 for(const [category,title] of [['movie','Film A'],['game','Game B'],['movie','Film C']]){
  await openAdd(page);await page.locator('[data-media-category="'+category+'"]').click();await page.locator('#media-manual').click();
  const a=page.locator('.award').last();await a.getByPlaceholder('获奖作品 / 人物',{exact:true}).fill(title);await a.getByRole('button',{name:'完成编辑',exact:true}).click();
 }
 await saved(page);const filter=page.locator('[data-award-filter="movie"]');await filter.click();
 await expect(page.locator('.award:visible .award-summary-title')).toHaveText(['Film A','Film C']);
 await expect(page.locator('[data-award-filter="movie"]')).toHaveAttribute('aria-pressed','true');
 let data=JSON.parse((await download(page,'#backup')).toString());expect(data.awards.map(x=>x.title)).toEqual(['Film A','Game B','Film C']);
 await page.locator('#award-sort').click();await expect(page.locator('.award:visible .award-summary-title')).toHaveText(['Film A','Game B','Film C']);
 await expect(filter).toBeDisabled();await page.locator('.award').last().getByRole('button',{name:'上移奖项'}).click();await page.locator('#award-sort').click();
 await expect(page.locator('.award:visible .award-summary-title')).toHaveText(['Film A','Film C']);
 await page.locator('[data-award-filter="all"]').click();await expect(page.locator('.award:visible .award-summary-title')).toHaveText(['Film A','Film C','Game B']);await saved(page);
 data=JSON.parse((await download(page,'#backup')).toString());expect(data.awards.map(x=>x.title)).toEqual(['Film A','Film C','Game B']);
 await page.locator('[data-award-filter="music"]').click();await expect(page.locator('.award:visible')).toHaveCount(0);await expect(page.locator('#awards .empty')).toHaveText('此分类暂无奖项');
 await openAdd(page);await expect(page.locator('[data-media-category="music"]')).toHaveAttribute('aria-pressed','true');await page.locator('#media-manual').click();
 const song=page.locator('.award.editing');await song.getByPlaceholder('获奖作品 / 人物',{exact:true}).fill('Song D');await song.getByRole('button',{name:'完成编辑',exact:true}).click();await expect(page.locator('.award:visible .award-summary-title')).toHaveText(['Song D']);await saved(page);
 await page.reload();await expect(page.locator('.award:visible .award-summary-title')).toHaveText(['Film A','Film C','Game B','Song D']);
});

test('Workspace management is separate from award list; metadata, backup and close are preserved',async({page})=>{
 await ready(page);await expect(page.locator('#studio-settings')).toBeHidden();await expect(page.locator('#studio-data')).toBeHidden();
 await openManagement(page,'year');await page.locator('#name').fill('My collection');await page.locator('#year').fill('2027');await closeManagement(page,'year');await saved(page);
 await expect(page.locator('#workspace-name')).toHaveText('My collection');await expect(page.locator('#workspace-year')).toHaveText('2027');
 await addAward(page,'A work');await page.locator('.award.editing').getByRole('button',{name:'完成编辑',exact:true}).click();await saved(page);
 await expect(page.locator('#studio-settings')).toBeHidden();await expect(page.locator('#studio-data')).toBeHidden();
 const json=JSON.parse((await download(page,'#backup')).toString());expect(json.name).toBe('My collection');expect(json.year).toBe(2027);expect(json.awards[0].title).toBe('A work');
 await expect(page.locator('#data-dialog')).toBeHidden();await expect(page.locator('.award-summary-title')).toHaveText('A work');
 await page.reload();await expect(page.locator('#workspace-name')).toHaveText('My collection');await expect(page.locator('#year-dialog')).toBeHidden();await expect(page.locator('#data-dialog')).toBeHidden();
});

test('Wide desktop workspace separates list, editor and live poster without duplicating forms',async({page},info)=>{
 test.skip(info.project.name!=='desktop-chromium','desktop wide layout only');
 await page.setViewportSize({width:1600,height:1000});await ready(page);
 await expect(page.locator('.desktop-editor-empty')).toBeVisible();
 await addAward(page,'First work');await addAward(page,'Second work');
 const first=page.locator('.award').first(),second=page.locator('.award').last();
 await expect(first.locator('.awardbar')).toBeVisible();await expect(second.locator('.awardbody')).toBeVisible();await expect(first.locator('.awardbody')).toBeHidden();
 const boxes=await Promise.all([first.locator('.awardbar').boundingBox(),second.locator('.awardbody').boundingBox(),page.locator('#preview').boundingBox()]);
 expect(boxes.every(Boolean)).toBe(true);expect(boxes[0].x+boxes[0].width).toBeLessThan(boxes[1].x);expect(boxes[1].x+boxes[1].width).toBeLessThan(boxes[2].x);
 await first.locator('.award-summary').click();const input=first.getByPlaceholder('获奖作品 / 人物',{exact:true});await input.fill('Edited first');await input.focus();
 const original=await input.elementHandle();
 await page.setViewportSize({width:1200,height:900});await expect(input).toBeVisible();expect(await original.evaluate(e=>e.isConnected&&document.activeElement===e)).toBe(true);
 await page.setViewportSize({width:390,height:844});await expect(first.locator('.awardbody')).toBeVisible();await expect(second.locator('.awardbar')).toBeHidden();await expect(input).toHaveValue('Edited first');
 await page.setViewportSize({width:1600,height:1000});await expect(second.locator('.awardbar')).toBeVisible();await expect(input).toHaveValue('Edited first');
 await first.getByRole('button',{name:'完成编辑',exact:true}).click();await expect(page.locator('.desktop-editor-empty')).toBeVisible();
 await page.locator('#award-sort').click();await second.getByRole('button',{name:'上移奖项'}).click();await page.locator('#award-sort').click();await expect(page.locator('.award-summary-title')).toHaveText(['Second work','Edited first']);
 await saved(page);const json=JSON.parse((await download(page,'#backup')).toString());expect(json.awards.map(a=>a.title)).toEqual(['Second work','Edited first']);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1)).toBe(true);
});
