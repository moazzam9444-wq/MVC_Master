/* Build homepage assets from their sources; do not hand-edit the generated files. */
const {execFileSync}=require('node:child_process');
const {readFileSync,writeFileSync}=require('node:fs');
function minify(input){
 const options={input,encoding:'utf8'};
 return process.platform==='win32'
  ?execFileSync('cmd.exe',['/d','/s','/c','npx --yes --package=terser terser --compress --mangle'],options)
  :execFileSync('npx',['--yes','--package=terser','terser','--compress','--mangle'],options);
}
writeFileSync('wwwroot/js/home-v2/store.min.js',minify(readFileSync('wwwroot/js/data-store.js','utf8')));
const homepageSources=['formatters.js','config.js','motion.js','navbar.js','intro.js','search.js'];
const dataSources=['../opendesign-home.js','sections.js','finish.js'];
const read=name=>readFileSync('wwwroot/js/home-v2/'+name,'utf8');
const presentation=dataSources.map(read).join('\n;\n');
// Give the already-visible hero a paint before reconciling live record widgets.
// The fallback also initialises background tabs where animation frames are suspended.
const afterPaint='(()=>{let started=false;const init=()=>{if(started)return;started=true;'+presentation+'};requestAnimationFrame(()=>setTimeout(init,0));setTimeout(init,300);})();';
writeFileSync('wwwroot/js/home-v2/home.min.js',minify(homepageSources.map(read).join('\n;\n')+'\n;\n'+afterPaint));
console.log('Built homepage runtime and unchanged shared store.');
