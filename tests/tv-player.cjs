const { chromium }=require('playwright');
const assert=require('node:assert/strict');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const fixture=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'echoes-tv-hls-'));
const built=require('node:child_process').spawnSync('ffmpeg',['-hide_banner','-loglevel','error','-i',path.join(root,'assets/media/tv/echoes-tv-test.mp4'),'-c:v','libx264','-preset','fast','-g','50','-c:a','aac','-f','hls','-hls_time','2','-hls_playlist_type','vod','-hls_segment_filename',path.join(fixture,'seg%d.ts'),path.join(fixture,'stream.m3u8')]);
assert.equal(built.status,0,built.stderr?.toString());
const server=http.createServer((req,res)=>{
 const file=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)){res.writeHead(404).end();return}
 const size=fs.statSync(file).size,type={'.html':'text/html','.js':'text/javascript','.mp4':'video/mp4','.m3u8':'application/vnd.apple.mpegurl','.ts':'video/mp2t'}[path.extname(file)]||'application/octet-stream';
 const range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
 if(range){const start=Number(range[1]),end=range[2]?Number(range[2]):size-1;res.writeHead(206,{'Content-Type':type,'Content-Range':`bytes ${start}-${end}/${size}`,'Accept-Ranges':'bytes','Content-Length':end-start+1});fs.createReadStream(file,{start,end}).pipe(res)}
 else {res.writeHead(200,{'Content-Type':type,'Content-Length':size});fs.createReadStream(file).pipe(res)}
});
(async()=>{
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const base='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const page=await browser.newPage({viewport:{width:390,height:844}});let errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.goto(base+'/tv.html');
await page.waitForFunction(()=>document.querySelector('#player').currentTime>0.3);
assert.equal(await page.locator('#player').evaluate(v=>v.loop&&v.muted&&!v.hidden),true);
assert.match(await page.locator('#tvMode').innerText(),/Test/);
assert.equal(await page.locator('.is-live').count(),0);
await page.locator('#player').evaluate(v=>{v.currentTime=7.7});
await page.waitForFunction(()=>document.querySelector('#player').currentTime<2);
for(const lang of ['en','tr','de','fr','es','pt','ru','zh','ar']){
await page.selectOption('#language',lang);
assert.equal(await page.locator('html').getAttribute('dir'),lang==='ar'?'rtl':'ltr');
assert.ok((await page.locator('#tvMode').innerText()).length>0);
assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
}
await page.screenshot({path:'/tmp/echoes-tv-mobile-ar.png'});
await page.reload();assert.equal(await page.locator('#language').inputValue(),'ar');
await page.setViewportSize({width:1440,height:900});
assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
await page.selectOption('#language','en');
await page.locator('#player').evaluate(v=>v.pause());
await page.waitForFunction(()=>document.querySelector('#status').textContent==='Paused');
await page.locator('#player').evaluate(v=>v.play());
await page.waitForFunction(()=>document.querySelector('#player').currentTime>0.3&&!document.querySelector('#player').paused);
// Exercise real source failure without touching any external server.
await page.route('**/tv.html',async route=>{const response=await route.fetch();let body=await response.text();body=body.replace('"hls":null','"hls":"https://synthetic.invalid/stream.m3u8"');await route.fulfill({response,body})});
await page.route('**/assets/vendor/hls-1.6.13.min.js',route=>route.abort());
await page.goto(base+'/tv.html');
await page.waitForFunction(()=>document.querySelector('#player').dataset.mode==='test'&&document.querySelector('#player').currentTime>0.3);
assert.equal(await page.locator('#tvRetry').isVisible(),true);
assert.equal(await page.locator('.is-live').count(),0);
assert.equal(errors.length,0,errors.join('\n'));
await page.screenshot({path:'/tmp/echoes-tv-tested.png'});
await page.unroute('**/assets/vendor/hls-1.6.13.min.js');
await page.route('https://synthetic.invalid/**',async route=>{const file=path.join(fixture,new URL(route.request().url()).pathname.split('/').pop());await route.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*','Content-Type':file.endsWith('.m3u8')?'application/vnd.apple.mpegurl':'video/mp2t'},body:fs.readFileSync(file)})});
await page.goto(base+'/tv.html');
await page.waitForFunction(()=>document.querySelector('#player').dataset.mode==='live'&&document.querySelector('#player').currentTime>0.5);
assert.equal(await page.locator('.is-live').count(),1);
assert.equal(await page.locator('#player').evaluate(v=>v.loop),false);
assert.equal(errors.length,0,errors.join('\n'));
console.log('PASS: actual synthetic HLS decoding and live status.');
console.log('PASS: actual MP4 playback, loop boundary, muted autoplay, pause/resume, nine languages, Arabic RTL, language persistence, mobile/desktop overflow, failed HLS library fallback, retry control, no JS errors.');
await browser.close();server.close();
})().catch(e=>{console.error(e);server.close();process.exit(1)});
