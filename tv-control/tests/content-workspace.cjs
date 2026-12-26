// Browser acceptance for device-only TV drafts. No real accounts or services.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../..');
const server=http.createServer((req,res)=>{const file=path.resolve(root,'.'+new URL(req.url,'http://local').pathname.replace(/\/$/,'/index.html'));if(!file.startsWith(root+path.sep)||!fs.existsSync(file)){res.writeHead(404).end();return}const size=fs.statSync(file).size,type={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.mp4':'video/mp4','.png':'image/png'}[path.extname(file)]||'application/octet-stream',range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);if(range){const start=+range[1],end=range[2]?+range[2]:size-1;res.writeHead(206,{'Content-Type':type,'Content-Range':`bytes ${start}-${end}/${size}`,'Content-Length':end-start+1});fs.createReadStream(file,{start,end}).pipe(res)}else{res.writeHead(200,{'Content-Type':type,'Content-Length':size});fs.createReadStream(file).pipe(res)}});
(async()=>{
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const context=await browser.newContext({viewport:{width:390,height:844}}),page=await context.newPage();const errors=[],outside=[];
page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(!r.url().startsWith('http://127.0.0.1:')&&!r.url().startsWith('blob:'))outside.push(r.url())});
await page.goto('http://127.0.0.1:'+server.address().port+'/tv-control/');
await page.locator('#localDraftSave').waitFor();await page.selectOption('#uiLanguage','en');
assert.match(await page.locator('main>section.notice').innerText(),/only in this browser/);
assert.equal(await page.locator('#privateUpload').isDisabled(),true);
await page.locator('#localDraftSave').click();assert.equal(await page.locator('#deviceDraftList li').count(),0);
const video=path.join(root,'assets/media/tv/echoes-tv-test.mp4');
const cover=path.join(fs.mkdtempSync(path.join(require('node:os').tmpdir(),'tv-cover-')),'cover.png');
const made=require('node:child_process').spawnSync('ffmpeg',['-v','error','-i',video,'-frames:v','1',cover]);assert.equal(made.status,0,made.stderr?.toString());
await page.fill('#name','Synthetic episode');await page.fill('#rights','Synthetic test rights');await page.selectOption('#kind','episode');await page.fill('#seriesName','Echoes test series');await page.fill('#season','1');await page.fill('#episode','2');
await page.setInputFiles('#media',video);await page.setInputFiles('#cover',cover);
await page.setInputFiles('#captions',{name:'test.srt',mimeType:'application/x-subrip',buffer:Buffer.from('1\n00:00:00,000 --> 00:00:02,000\nSynthetic caption\n')});
await page.locator('#localMediaPreview').evaluate(v=>v.play());await page.waitForFunction(()=>document.querySelector('#localMediaPreview').currentTime>0.1);
await page.locator('#localDraftSave').click();await page.waitForFunction(()=>document.querySelector('#localDraftState').textContent.includes('Draft and files saved'));
await page.locator('#controlNav button').nth(4).click();assert.equal(await page.locator('#deviceDraftList li').count(),1);
await page.reload();await page.locator('#localDraftSave').waitFor();await page.locator('#controlNav button').nth(4).click();await page.locator('#deviceDraftList button').waitFor();await page.locator('#deviceDraftList button').click();
await page.waitForFunction(()=>document.querySelector('#localDraftState').textContent==='Draft reopened with its files.');
assert.equal(await page.inputValue('#name'),'Synthetic episode');assert.equal(await page.inputValue('#kind'),'episode');assert.equal(await page.inputValue('#season'),'1');assert.equal(await page.inputValue('#episode'),'2');
for(const id of ['media','cover','captions'])assert.equal(await page.locator('#'+id).evaluate(i=>i.files.length),1);
assert.equal(await page.locator('#localCoverPreview').isVisible(),true);assert.equal(await page.locator('#localMediaPreview track').count(),1);
await page.locator('#localMediaPreview').evaluate(v=>v.play());await page.waitForFunction(()=>document.querySelector('#localMediaPreview').currentTime>0.1);
await page.fill('#name','Updated episode');await page.locator('#localDraftSave').click();await page.waitForFunction(()=>document.querySelector('#localDraftState').textContent.includes('Draft and files saved'));
assert.equal(await page.locator('#deviceDraftList li').count(),1);
for(const lang of ['en','tr','de','fr','es','pt','ru','zh','ar']){await page.selectOption('#uiLanguage',lang);assert.equal(await page.locator('html').getAttribute('dir'),lang==='ar'?'rtl':'ltr');assert.ok((await page.locator('#localDraftSave').innerText()).length>0);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);}
await page.screenshot({path:'/tmp/tv-admin-mobile-ar.png',fullPage:true});await page.selectOption('#uiLanguage','en');
await page.locator('#localDraftNew').click();assert.equal(await page.inputValue('#name'),'');assert.equal(await page.locator('#media').evaluate(i=>i.files.length),0);
// Real drop event, with a File created from the owned fixture.
const bytes=fs.readFileSync(video).toString('base64');
await page.locator('#media').evaluate((input,b64)=>{const data=new DataTransfer();data.items.add(new File([Uint8Array.from(atob(b64),c=>c.charCodeAt(0))],'dropped.mp4',{type:'video/mp4'}));input.closest('label').dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:data}))},bytes);
assert.equal(await page.locator('#media').evaluate(i=>i.files[0].name),'dropped.mp4');
await page.fill('#name','Rejected subtitle');await page.fill('#rights','Synthetic test');await page.setInputFiles('#captions',{name:'bad.srt',mimeType:'text/plain',buffer:Buffer.from('not a subtitle')});await page.locator('#localDraftSave').click();await page.waitForFunction(()=>document.querySelector('#localDraftState').textContent.includes('valid VTT or SRT'));
assert.equal(await page.locator('#deviceDraftList li').count(),1);
// Failed writes must retain the previously saved record.
await page.evaluate(async()=>{const {saveDraft,drafts}=await import('./draft-storage.mjs');const rows=await drafts();const old=rows[0];const tooLarge={...old,id:'oversize',files:{media:{blob:new Blob([new Uint8Array(101*1024*1024)])}}};let rejected=false;try{await saveDraft(tooLarge)}catch{rejected=true}if(!rejected||(await drafts()).length!==1)throw Error('invalid draft accepted or prior record lost')});
await page.setViewportSize({width:1440,height:1000});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
assert.equal(outside.length,0,outside.join('\n'));assert.equal(errors.length,0,errors.join('\n'));
console.log('PASS: real IndexedDB video/cover/subtitle persistence across reload, preview playback, SRT track, episode metadata, edit without duplication, new draft, drag/drop, malformed subtitle and oversized-file rejection, previous draft preservation, nine languages/RTL, mobile/desktop overflow, no external requests or JS errors.');
await browser.close();server.close();
})().catch(e=>{console.error(e);server.close();process.exit(1)});
