const fs=require('fs'),crypto=require('crypto');
const knowledge=JSON.parse(fs.readFileSync('Knowledge/assistant-kb.json','utf8'));
const sourcePaths=[...new Set(knowledge.entries.flatMap(e=>e.evidence.map(ref=>ref.slice(0,ref.lastIndexOf(':')))))];
const hashes=Object.fromEntries(sourcePaths.map(path=>[path,crypto.createHash('sha256').update(fs.readFileSync(path)).digest('hex')]));
const routes=fs.readdirSync('Controllers').filter(p=>p.endsWith('.cs')).flatMap(p=>[...fs.readFileSync('Controllers/'+p,'utf8').matchAll(/HttpGet\("([^"]+)"/g)].map(m=>m[1]));
for(const e of knowledge.entries){if(!routes.includes(e.href.split('#')[0]))throw Error('Unverified page route: '+e.id+' '+e.href);for(const ref of e.evidence){const i=ref.lastIndexOf(':'),path=ref.slice(0,i),method=ref.slice(i+1);if(!fs.readFileSync(path,'utf8').includes(method))throw Error('Missing evidence anchor '+ref);}}
if(process.argv.includes('--record'))fs.writeFileSync('Knowledge/source-manifest.json',JSON.stringify({reviewed:new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Amman'}),files:hashes},null,2));
else{const prior=JSON.parse(fs.readFileSync('Knowledge/source-manifest.json','utf8')).files;const changed=sourcePaths.filter(p=>prior[p]!==hashes[p]);if(changed.length)throw Error('Review knowledge after source changes: '+changed.join(', '));}
console.log('PASS: '+knowledge.entries.length+' reviewed knowledge entries, '+sourcePaths.length+' evidence files, valid GET routes and source fingerprints.');
