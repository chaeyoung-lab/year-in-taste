const {test,expect}=require('@playwright/test');
const fs=require('node:fs/promises');
async function ready(page){
 await page.goto('/');
 await expect(page.locator('.layout')).not.toHaveAttribute('inert','');
 await expect(page.locator('#name')).toBeEditable();
}
async function saved(page){await expect(page.locator('#saved')).toContainText('已保存在本机')}
async function tab(page,name){let b=page.locator('[data-tab="'+name+'"]');if(await b.isVisible())await b.click()}
async function edit(page){await tab(page,'edit')}
async function exportTab(page){await tab(page,'export')}
async function addAward(page,title){await edit(page);await page.locator('#add').click();await page.locator('.award').last().getByPlaceholder('获奖作品 / 人物',{exact:true}).fill(title)}
async function download(page,id){let d=page.waitForEvent('download');await page.locator(id).click();let file=await d;return fs.readFile(await file.path())}
test('draft persists after reload; award CRUD and reorder',async({page})=>{
 await ready(page);await page.locator('#name').fill('QA 年鉴');await addAward(page,'FIRST');await addAward(page,'SECOND');
 await page.locator('.award').last().getByRole('button',{name:'上移奖项'}).click();
 await saved(page);await page.reload();await expect(page.locator('#name')).toHaveValue('QA 年鉴');
 await expect(page.locator('.award')).toHaveCount(2);
 await expect(page.locator('.award').first().getByPlaceholder('获奖作品 / 人物',{exact:true})).toHaveValue('SECOND');
 page.once('dialog',d=>d.accept());await page.locator('.award').first().getByRole('button',{name:'删除',exact:true}).click();await saved(page);
 await expect(page.locator('.award')).toHaveCount(1);await expect(page.locator('.award').first().getByPlaceholder('获奖作品 / 人物',{exact:true})).toHaveValue('FIRST');
});
test('legacy LocalStorage draft migration',async({page})=>{
 await page.addInitScript(()=>{if(!localStorage.getItem('qa-seeded')){localStorage.setItem('year-in-taste-v1',JSON.stringify({name:'旧版 QA',year:2025,theme:'night',awards:[{label:'旧奖项',title:'旧作品',fit:'crop'}]}));localStorage.setItem('qa-seeded','1')}});
 await ready(page);await expect(page.locator('#name')).toHaveValue('旧版 QA');await expect(page.locator('.award').first().getByPlaceholder('获奖作品 / 人物',{exact:true})).toHaveValue('旧作品');
 await page.locator('#name').fill('新版 QA');await saved(page);await page.reload();await expect(page.locator('#name')).toHaveValue('新版 QA');
});
test('previous successful version can be restored',async({page})=>{
 await ready(page);await page.locator('#name').fill('Version A');await saved(page);await page.locator('#name').fill('Version B');await saved(page);
 page.once('dialog',d=>d.accept());await page.locator('#restoreprevious').click();await expect(page.locator('#name')).toHaveValue('Version A');await saved(page);
});
test('two tabs do not silently overwrite a newer draft',async({page,context})=>{
 await ready(page);await page.locator('#name').fill('Initial');await saved(page);
 const other=await context.newPage();await ready(other);await expect(other.locator('#name')).toHaveValue('Initial');
 await page.locator('#name').fill('Remote saved');await saved(page);
 await expect(other.locator('#saved')).toContainText('存在冲突');
 await other.locator('#name').fill('Stale tab');await expect(other.locator('#recoverybar')).toBeVisible();await other.close();
 await page.reload();await expect(page.locator('#name')).toHaveValue('Remote saved');
});
test('image upload, manual layout and valid PNG export',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await ready(page);await addAward(page,'Image QA');
 const image=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=300;c.height=500;const ctx=c.getContext('2d');ctx.fillStyle='#52795b';ctx.fillRect(0,0,c.width,c.height);return c.toDataURL('image/png').split(',')[1]});
 await page.locator('.award input[type=file]').setInputFiles({name:'portrait.png',mimeType:'image/png',buffer:Buffer.from(image,'base64')});
 await expect(page.locator('.award .coverthumb')).toHaveAttribute('src',/^data:image\/jpeg/);
 await page.locator('.award').getByLabel('海报排版').selectOption('portrait');await saved(page);
 await exportTab(page);await page.locator('#export-panel details').evaluate(e=>e.open=true);
 const b=await download(page,'#png');expect(b.subarray(0,8).toString('hex')).toBe('89504e470d0a1a0a');expect(b.readUInt32BE(16)).toBe(1080);expect(b.readUInt32BE(20)).toBe(1350);
 expect(errors).toEqual([]);
});
test('JSON export and import round trip',async({page})=>{
 await ready(page);await page.locator('#name').fill('Backup QA');await addAward(page,'Saved Award');await saved(page);
 const b=await download(page,'#backup');const json=JSON.parse(b.toString());expect(json.schemaVersion).toBe(2);expect(json.awards[0].title).toBe('Saved Award');
 await page.locator('#name').fill('Temporary');await saved(page);
 page.once('dialog',d=>d.accept());await page.locator('#importfile').setInputFiles({name:'backup.json',mimeType:'application/json',buffer:b});
 await expect(page.locator('#name')).toHaveValue('Backup QA');await saved(page);
});
test('group gallery, collage and ZIP',async({page})=>{
 await ready(page);await addAward(page,'Gallery QA');await exportTab(page);
 await page.locator('#galleryopen').click();await page.locator('#galleryprepare').click();await expect(page.locator('#galleryimages img')).toHaveCount(3);await expect(page.locator('#gallerystatus')).toContainText('已生成 3 张');await page.locator('#galleryclose').click();
 await page.locator('#collageopen').click();await page.locator('#galleryprepare').click();await expect(page.locator('#collageimage')).toBeVisible();
 const png=await download(page,'#collagedownload');expect(png.subarray(0,8).toString('hex')).toBe('89504e470d0a1a0a');await page.locator('#galleryclose').click();
 await page.locator('#export-panel details').evaluate(e=>e.open=true);const zip=await download(page,'#zip');expect(zip.readUInt32LE(0)).toBe(0x04034b50);expect(zip.readUInt32LE(zip.length-22)).toBe(0x06054b50);expect(zip.readUInt16LE(zip.length-12)).toBe(3);
});
test('slideshow manual navigation and automatic playback',async({page})=>{
 await ready(page);await addAward(page,'Motion QA');await exportTab(page);await page.locator('#motionopen').click();
 await expect(page.locator('#motionstatus')).toContainText('1 / 3');await page.locator('#motionnext').click();await expect(page.locator('#motionstatus')).toContainText('2 / 3');
 await page.locator('#motionseconds').selectOption('2');await page.locator('#motionplay').click();await expect(page.locator('#motionstatus')).toContainText('3 / 3',{timeout:10000});await page.locator('#motionclose').click();await expect(page.locator('#motion-dialog')).not.toBeVisible();
});

test('Top N editing, ordering, shrink confirmation, reload and PNG',async({page})=>{
 await ready(page);await page.locator('#addrank').click();
 const a=page.locator('.award').last();
 await expect(a.getByLabel('榜单类型')).toHaveValue('5');
 await a.getByPlaceholder('获奖作品 / 人物',{exact:true}).fill('Winner');
 await a.getByPlaceholder('第 2 名作品 / 人物',{exact:true}).fill('Second');
 await a.getByPlaceholder('第 3 名作品 / 人物',{exact:true}).fill('Third');
 await a.getByRole('button',{name:'第 3 名上移',exact:true}).click();
 await expect(a.getByPlaceholder('第 2 名作品 / 人物',{exact:true})).toHaveValue('Third');
 await a.getByLabel('榜单类型').selectOption('10');
 await expect(a.locator('.rank-entry')).toHaveCount(9);
 await a.getByPlaceholder('第 10 名作品 / 人物',{exact:true}).fill('Tenth');await saved(page);
 page.once('dialog',d=>d.dismiss());await a.getByLabel('榜单类型').selectOption('3');
 await expect(a.getByLabel('榜单类型')).toHaveValue('10');
 await page.reload();await expect(a.getByLabel('榜单类型')).toHaveValue('10');
 await expect(a.getByPlaceholder('第 10 名作品 / 人物',{exact:true})).toHaveValue('Tenth');
 await a.getByRole('button',{name:'预览',exact:true}).click();await exportTab(page);
 await page.locator('#export-panel details').evaluate(e=>e.open=true);
 const png=await download(page,'#png');expect(png.subarray(0,8).toString('hex')).toBe('89504e470d0a1a0a');expect(png.readUInt32BE(16)).toBe(1080);
 await edit(page);const json=JSON.parse((await download(page,'#backup')).toString());expect(json.awards[0].ranking).toHaveLength(9);expect(json.awards[0].ranking[0].title).toBe('Third');
});

test('five default categories, manual entry and custom labels',async({page})=>{
 await ready(page);await expect(page.locator('[data-media-category]')).toHaveCount(6);
 await page.locator('[data-media-category="series"]').click();await page.locator('#media-subtype').selectOption('1');await page.locator('#media-manual').click();
 const a=page.locator('.award').last();await expect(a.getByLabel('作品分类')).toHaveValue('series');await expect(a.getByPlaceholder('奖项名称',{exact:true})).toHaveValue('年度季度');
 await a.getByPlaceholder('获奖作品 / 人物',{exact:true}).fill('Custom season');await a.getByPlaceholder('奖项名称',{exact:true}).fill('我的自由奖项');await saved(page);
 await page.reload();await expect(a.getByLabel('作品分类')).toHaveValue('series');await expect(a.getByPlaceholder('奖项名称',{exact:true})).toHaveValue('我的自由奖项');
});
test('batch paste previews limits, appends, and persists ranking',async({page})=>{
 await ready(page);await addAward(page,'Existing');await page.locator('[data-media-category="game"]').click();await page.locator('#media-batch').click();
 await expect(page.locator('#batchcategory')).toHaveValue('game');await page.locator('#batchtext').fill(Array.from({length:11},(_,i)=>'Game '+i).join('\n'));await expect(page.locator('#batchapply')).toBeDisabled();
 await page.locator('#batchtext').fill('1. First | Studio A\n2、Second\n3. Third\n4. Fourth');
 await expect(page.locator('#batchpreview div')).toHaveCount(4);await expect(page.locator('#batchstatus')).toContainText('新增 1 个奖项');await page.locator('#batchapply').click();await saved(page);
 await expect(page.locator('.award')).toHaveCount(2);const a=page.locator('.award').last();await expect(a.getByPlaceholder('获奖作品 / 人物',{exact:true})).toHaveValue('First');await expect(a.getByLabel('榜单类型')).toHaveValue('4');await expect(a.getByPlaceholder('第 4 名作品 / 人物',{exact:true})).toHaveValue('Fourth');
 const json=JSON.parse((await download(page,'#backup')).toString());expect(json.awards[0].title).toBe('Existing');expect(json.awards[1].category).toBe('game');expect(json.awards[1].ranking).toHaveLength(3);
 await page.reload();await expect(page.locator('.award')).toHaveCount(2);
});
test('batch individual items and cancellation',async({page})=>{
 await ready(page);await page.locator('#batchopen').click();await page.locator('#batchcategory').selectOption('book');await page.locator('#batchmode').selectOption('individual');await page.locator('#batchtext').fill('A | Author A\nB | Author B');await page.locator('#batchclose').click();await expect(page.locator('.award')).toHaveCount(0);
 await page.locator('#batchopen').click();await page.locator('#batchcategory').selectOption('book');await page.locator('#batchmode').selectOption('individual');await page.locator('#batchtext').fill('A | Author A\nB | Author B');await page.locator('#batchapply').click();await saved(page);await expect(page.locator('.award')).toHaveCount(2);
 const json=JSON.parse((await download(page,'#backup')).toString());expect(json.awards.map(a=>[a.category,a.title,a.by])).toEqual([['book','A','Author A'],['book','B','Author B']]);
});

test('TMDB search, alternate poster, editable data and persisted PNG',async({page})=>{
 await ready(page);
 const poster=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=30;c.height=45;const x=c.getContext('2d');x.fillStyle='#52795b';x.fillRect(0,0,30,45);return c.toDataURL('image/png').split(',')[1]});
 await page.route('**/api/tmdb?*',async route=>{const u=new URL(route.request().url()),op=u.searchParams.get('op');if(op==='image')return route.fulfill({contentType:'image/png',body:Buffer.from(poster,'base64')});const item={id:42,title:'测试电影',originalTitle:'Test Film',creator:'Director',year:2025,poster:'/first.jpg'};return route.fulfill({json:op==='detail'?{item,posters:['/first.jpg','/second.jpg']}:{items:[item]}})});
 await page.locator('[data-media-category="movie"]').click();await page.locator('#media-search').click();await page.locator('#searchquery').fill('Test Film');await page.locator('#searchsubmit').click();await page.locator('.search-result').first().click();
 await expect(page.locator('#searchtitle')).toHaveText('测试电影');await page.locator('#searchposters button').nth(2).click();await expect(page.locator('#searchposters button').nth(2)).toHaveAttribute('aria-pressed','true');await page.locator('#searchapply').click();await saved(page);
 const a=page.locator('.award').last();await expect(a.getByPlaceholder('获奖作品 / 人物',{exact:true})).toHaveValue('测试电影');await expect(a.getByPlaceholder('作者 / 品牌 / 补充信息',{exact:true})).toHaveValue('Director · 2025');await expect(a.locator('.coverthumb')).toHaveAttribute('src',/^data:image\/jpeg/);
 await a.getByPlaceholder('获奖作品 / 人物',{exact:true}).fill('My title');await saved(page);await page.reload();await expect(a.getByPlaceholder('获奖作品 / 人物',{exact:true})).toHaveValue('My title');const json=JSON.parse((await download(page,'#backup')).toString());expect(json.awards[0].media.sourceId).toBe('42');
 await a.getByRole('button',{name:'预览',exact:true}).click();await exportTab(page);await page.locator('#export-panel details').evaluate(e=>e.open=true);const png=await download(page,'#png');expect(png.subarray(0,8).toString('hex')).toBe('89504e470d0a1a0a');
});
test('TMDB unconfigured or offline: manual entry stays available',async({page})=>{
 await ready(page);await page.route('**/api/tmdb?*',route=>route.fulfill({status:503,json:{error:'not_configured'}}));
 await page.locator('[data-media-category="series"]').click();await page.locator('#media-search').click();await page.locator('#searchquery').fill('Series');await page.locator('#searchsubmit').click();await expect(page.locator('#searchstatus')).toContainText('服务尚未配置');
 await page.locator('#searchmanual').click();const a=page.locator('.award').last();await expect(a.getByLabel('作品分类')).toHaveValue('series');await a.getByPlaceholder('获奖作品 / 人物',{exact:true}).fill('Offline Series');await saved(page);
});

test('IGDB game search and editable offline fallback',async({page})=>{
 await ready(page);const item={id:42,title:'Test Game',originalTitle:'Test Game',creator:'Studio',year:2025,poster:null,aliases:['测试游戏']};
 await page.route('**/api/igdb?*',route=>{let op=new URL(route.request().url()).searchParams.get('op');return route.fulfill({json:op==='detail'?{item,posters:[]}:{items:[item]}})});
 await page.locator('[data-media-category="game"]').click();await page.locator('#media-search').click();await expect(page.locator('#searchsubmit')).toHaveText('搜索 IGDB');await page.locator('#searchquery').fill('测试游戏');await page.locator('#searchsubmit').click();await page.locator('.search-result').first().click();await expect(page.locator('#searchtitle')).toHaveText('Test Game');await page.locator('#searchapply').click();await saved(page);
 const a=page.locator('.award').last();await expect(a.getByPlaceholder('获奖作品 / 人物',{exact:true})).toHaveValue('Test Game');await expect(a.getByPlaceholder('作者 / 品牌 / 补充信息',{exact:true})).toHaveValue('Studio · 2025');await a.getByPlaceholder('获奖作品 / 人物',{exact:true}).fill('我的游戏');await saved(page);const j=JSON.parse((await download(page,'#backup')).toString());expect(j.awards[0].media.source).toBe('igdb');expect(j.awards[0].title).toBe('我的游戏');
});
