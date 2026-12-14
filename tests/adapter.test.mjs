import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
test('install, repeat and remove preserve the native template and server code',async()=>{
 const reports=fileURLToPath(new URL('../reports/',import.meta.url));
 await mkdir(reports,{recursive:true});
 const temp=await mkdtemp(path.join(reports,'adapter-test-'));
 const app=path.join(temp,'resources/app');
 const source='export default class JoinView { async handleGet(request, response) { return response.render("join",{bodyClass:"auth join",scripts:[],styles:{core:[],modules:[]}}); } async handleSocket(session, respond) { return respond({world:{id:"other"}}); } handlePost() { return "native-authentication"; } }\n';
 const template='<template id="join-game"></template>\n<!-- another customization -->\n';
 await mkdir(path.join(app,'dist/server/views'),{recursive:true});await mkdir(path.join(app,'templates/views'),{recursive:true});
 await writeFile(path.join(app,'package.json'),JSON.stringify({version:'14.368.0'}));
 const server=path.join(app,'dist/server/views/join.mjs'),view=path.join(app,'templates/views/join.hbs');await writeFile(server,source);await writeFile(view,template);
 const installer=fileURLToPath(new URL('../tools/install-adapter.mjs',import.meta.url));
 const run=mode=>execFileSync(process.execPath,[installer,'--foundry-root',temp,'--backup-dir',path.join(temp,'backups'),'--mode',mode],{stdio:'pipe'});
 try{
  run('install');const once=await readFile(server,'utf8');assert(once.startsWith(source));assert((await readFile(view,'utf8')).startsWith(template));
  run('install');assert.equal(await readFile(server,'utf8'),once);
  execFileSync(process.execPath,['--check',server],{stdio:'pipe'});
  const savedDb=globalThis.db; const savedGame=globalThis.game,savedExpress=globalThis.express;
  try{
    globalThis.db={Setting:{getValue:async key=>key==='core.moduleConfiguration'?{'kailers-living-login':true}:({version:1,characters:[]})}};globalThis.game={world:{id:'example'}};globalThis.express={routePrefix:'vtt'};
    const {default:JoinView}=await import(pathToFileURL(server).href);
    const view=new JoinView(),rendered=[];
    const response={render(name,options){rendered.push({name,options});return 'native-render';}};
    const originalRender=response.render;
    assert.equal(await view.handleGet({query:{}},response),'native-render');
    assert.equal(rendered[0].options.kllRoster,'[]');assert.equal(response.render,originalRender);assert.match(rendered[0].options.bodyClass,/kll-early/);
    assert.ok(rendered[0].options.scripts[0].src.startsWith('/vtt/modules/'));
    await view.handleGet({query:{kll:'off'}},response);assert.equal(rendered[1].options.bodyClass,'auth join');
    globalThis.db.Setting.getValue=async key=>key==='core.moduleConfiguration'?{'kailers-living-login':true}:({version:1,characters:[],background:"@data/worlds/example/my winter.webp",customBackgrounds:["@data/ignored.png"]});
    await view.handleGet({query:{}},response);
    assert.match(rendered[2].options.inlineStyles,/\/vtt\/worlds\/example\/my%20winter.webp/);
    assert.doesNotMatch(JSON.stringify(rendered[2].options),/ignored.png|rift-ui/);
    assert.equal(rendered[2].options.kllRoster,'[]');
    globalThis.game.world={id:"another",title:"New world"};
    globalThis.db.Setting.getValue=async key=>key==="core.moduleConfiguration"?{"kailers-living-login":true}:null;
    await view.handleGet({query:{}},response);
    assert.equal(JSON.parse(rendered[3].options.kllScreen).setup,true);
    assert.equal(rendered[3].options.kllRoster,"[]");
    assert.doesNotMatch(JSON.stringify(rendered[3].options),/rift-ui|previously-on/);
    globalThis.db.Setting.getValue=async()=>({});
    await view.handleGet({query:{}},response);
    assert.equal(rendered[4].options.bodyClass,"auth join");
    assert.equal(view.handlePost(),'native-authentication');
    let data;await view.handleSocket({},value=>{data=value;});assert.deepEqual(data,{world:{id:'other'}});
  }finally{globalThis.db=savedDb;globalThis.game=savedGame;globalThis.express=savedExpress;}
  run('remove');assert.equal((await readFile(server,'utf8')).trim(),source.trim());assert.equal((await readFile(view,'utf8')).trim(),template.trim());
 }finally{
  const resolved=path.resolve(temp);if(!resolved.startsWith(path.resolve(reports)+path.sep))throw new Error('Unsafe test cleanup');
  await rm(resolved,{recursive:true,force:true});
 }
});
