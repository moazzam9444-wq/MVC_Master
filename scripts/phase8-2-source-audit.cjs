'use strict';
// Verify the presentation boundary against the recorded Phase 8.1 commit.
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');process.chdir(root);
const readJson=p=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,''));
const baseline=readJson('.local/phase8-2/baseline.json');
const git=(...args)=>cp.execFileSync('git',args,{encoding:'utf8',windowsHide:true,maxBuffer:16*1024*1024});
const tracked=git('ls-tree','-r','--name-only',baseline.Commit).trim().split(/\r?\n/);
const controls=source=>(source.match(/<(?:form|input|select|textarea|button)\b(?:[^"'>]|"[^"]*"|'[^']*')*>/gi)||[]).map(tag=>tag.replace(/\s+(?:class|style|title|placeholder)\s*=\s*(?:"[^"]*"|'[^']*')/gi,'').replace(/\s+/g,' ').trim()).sort();
const hooks=source=>{
 const list=source.match(/\b(?:id|name|data-[\w-]+)\s*=\s*(?:"[^"]*"|'[^']*')/gi)||[],map=new Map();
 for(const item of list)map.set(item,(map.get(item)||0)+1);return map;
};
const views=[];
for(const file of tracked.filter(p=>/^Views\/.*\.cshtml$/.test(p))){
 const before=git('show',baseline.Commit+':'+file),after=fs.readFileSync(file,'utf8');
 assert.deepEqual(controls(after),controls(before),'Form/validation contract changed: '+file);
 assert.equal((after.match(/@Html\.AntiForgeryToken\(\)/g)||[]).length,(before.match(/@Html\.AntiForgeryToken\(\)/g)||[]).length,'Antiforgery token changed: '+file);
 assert.deepEqual(after.match(/^@model\s+[^\r\n]+/gm)||[],before.match(/^@model\s+[^\r\n]+/gm)||[],'Model binding changed: '+file);
 const oldHooks=hooks(before),newHooks=hooks(after);for(const [hook,count]of oldHooks)assert((newHooks.get(hook)||0)>=count,'Existing hook removed: '+file+' '+hook);
 views.push({file,controls:controls(before).length,bindingsPreserved:true});
}
const allowedBehaviorEdits=new Set(['wwwroot/js/site-polish.js','wwwroot/assets/opendesign-football/js/main.js']);
let unchangedApplicationScripts=0;
for(const file of tracked.filter(p=>/^wwwroot\/js\/.*\.js$/.test(p)&&!allowedBehaviorEdits.has(p))){
 assert.equal(fs.readFileSync(file,'utf8').replace(/\r\n/g,'\n'),git('show',baseline.Commit+':'+file).replace(/\r\n/g,'\n'),'Application JavaScript changed: '+file);unchangedApplicationScripts++;
}
const scripts=tracked.filter(p=>/^wwwroot\/js\/.*\.js$/.test(p));scripts.push('wwwroot/assets/opendesign-football/js/main.js');
for(const file of scripts){const result=cp.spawnSync('node',['--check',file],{encoding:'utf8',windowsHide:true});assert.equal(result.status,0,'JavaScript syntax error: '+file+' '+result.stderr);}
const report={baseline:baseline.Commit,viewCount:views.length,controls:views.reduce((n,v)=>n+v.controls,0),formActionsMethodsNamesValidationAndAntiforgeryPreserved:true,existingIdNameDataHooksPreserved:true,unchangedApplicationScripts,syntaxCheckedScripts:scripts.length,views};
fs.writeFileSync('.local/phase8-2/source-audit.json',JSON.stringify(report,null,2));
console.log(JSON.stringify({views:report.viewCount,controls:report.controls,unchangedApplicationScripts,syntaxCheckedScripts:scripts.length,contractsPreserved:true}));
