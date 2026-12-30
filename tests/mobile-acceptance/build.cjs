// Build a LOCAL isolated QA preview outside the candidate repository.
// Usage: node tests/mobile-acceptance/build.cjs /absolute/new-empty-directory
const fs=require('node:fs'),path=require('node:path');
const src=path.resolve(__dirname,'../..'),out=path.resolve(process.argv[2]||'');
if(!process.argv[2]||out===src||out.startsWith(src+path.sep)||fs.existsSync(out)&&fs.readdirSync(out).length)throw Error('Choose a new, empty directory outside the repository');
const dist=path.join(out,'dist');fs.mkdirSync(dist,{recursive:true});fs.mkdirSync(path.join(out,'.openai'));fs.mkdirSync(path.join(dist,'qa-tests'));fs.mkdirSync(path.join(dist,'assets/js'),{recursive:true});
for(const n of ['admin-v3','volunteer'])fs.cpSync(path.join(src,n),path.join(dist,n),{recursive:true});fs.copyFileSync(path.join(src,'volunteer-application.html'),path.join(dist,'volunteer-application.html'));
function sanitize(dir){for(const f of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,f.name);if(f.isDirectory())sanitize(p);else if(f.name.endsWith('.html')){let s=fs.readFileSync(p,'utf8');s=s.replace(/<script[^>]*src="https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase\/supabase-js@[^"]+"[^>]*><\/script>/g,'').replaceAll("connect-src https://nlawhidxubnmoxtcxbiq.supabase.co","connect-src 'none'");fs.writeFileSync(p,s)}}}sanitize(dist);
for(const [a,b] of [['harness.html','index.html'],['super-shell.html','admin-v3/qa-super.html'],['fixture-config.js','assets/js/supabase-config.js'],['fixture.js','qa-tests/fixture.js'],['run.js','qa-tests/run.js']])fs.copyFileSync(path.join(__dirname,a),path.join(dist,b));
const sql=fs.readFileSync(path.join(src,'security/admin-v3-integration/scoped-appointments-entry.REVIEW.sql'),'utf8');
const catalog=[...sql.matchAll(/\('([^']+)','([^']+)',array\[([^\]]+)\],(true|false)\)/g)].map(m=>({code:m[1],label:m[2],areas:[...m[3].matchAll(/P\d\d/g)].map(x=>x[0]),assignable:m[4]==='true'}));
if(catalog.length!==24||catalog.flatMap(c=>c.areas).length!==38)throw Error('Catalog contract changed');
fs.writeFileSync(path.join(dist,'qa-tests/catalog.js'),'window.QACatalog='+JSON.stringify(catalog)+';');
fs.writeFileSync(path.join(out,'.openai/hosting.json'),JSON.stringify({static:{directory:'dist'}}));
console.log('LOCAL QA ONLY: '+out+' — do not publish or copy this dist into production.');
