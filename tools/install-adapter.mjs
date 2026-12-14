import {readFile, writeFile, mkdir, copyFile} from 'node:fs/promises';
import {resolve, join} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
const args = process.argv.slice(2);
const option = (key, fallback) => args.includes(key) ? args[args.indexOf(key) + 1] : fallback;
const mode = option('--mode', 'check').toLowerCase();
if (!['check','install','remove'].includes(mode)) throw new Error('Expected --mode check, install, or remove');
const root = fileURLToPath(new URL('../', import.meta.url));

const rootOption = option('--foundry-root');
if (!rootOption || rootOption.startsWith('--')) throw new Error('Provide --foundry-root with the path containing resources/app');
const foundry = resolve(rootOption);
const app = join(foundry, 'resources/app');
const version = JSON.parse(await readFile(join(app, 'package.json'), 'utf8')).version;
const entries = [
  {file:join(app,'templates/views/join.hbs'), name:'join-template', start:'<!-- kailers-living-login:start -->', end:'<!-- kailers-living-login:end -->', anchor:'<template id="join-game"></template>', block:`<!-- kailers-living-login:start -->\n{{#if kllScreen}}<template id="kll-screen">{{kllScreen}}</template>\n<template id="kll-roster">{{kllRoster}}</template>{{/if}}\n<!-- kailers-living-login:end -->`},
  {file:join(app,'dist/server/views/join.mjs'), name:'join-server', start:'/* kailers-living-login-server:start */', end:'/* kailers-living-login-server:end */', anchor:'class JoinView', block:`/* kailers-living-login-server:start */
try {
  const kailersFeed = await import(${JSON.stringify(pathToFileURL(join(root,'server/site-feed.mjs')).href)});
  let feedEnabled = false;
  const kailersOriginalGet = JoinView.prototype.handleGet;
  JoinView.prototype.handleGet = async function(request, response) {
    const originalRender = response.render;
    const worldId = globalThis.game?.world?.id;
    const appearance = await kailersFeed.readAppearance(worldId, request.query?.kll === 'off');
    if (appearance.view) feedEnabled=appearance.view.screen.widgets.some(w=>w.type==="announcement" && !w.hidden);
    else if (request.query?.kll !== 'off') feedEnabled=false;
    response.render = function(view, options, ...args) {
      let output = options;
      try {
        if (view === 'join' && appearance.view && globalThis.game?.world?.id === worldId) output = kailersFeed.decorateJoinView(options, {
          worldId: globalThis.game?.world?.id, routePrefix: globalThis.express?.routePrefix ?? '', plain: request.query?.kll === 'off',
          ...appearance
        });
        if (appearance.roster && output !== options && globalThis.game?.world?.id === worldId) output.kllRoster = appearance.roster;
      } catch { /* Leave the native page usable if early artwork cannot be prepared. */ }
      return originalRender.call(this, view, output, ...args);
    };
    try { return await kailersOriginalGet.call(this, request, response); }
    finally { response.render = originalRender; }
  };
  const kailersOriginalSocket = JoinView.prototype.handleSocket;
  JoinView.prototype.handleSocket = function(session, respond) {
    return kailersOriginalSocket.call(this, session, data => {
      let output = data;
      try { if (feedEnabled) output = kailersFeed.decorateJoinData(data); } catch { /* Preserve core authentication and login data. */ }
      return respond(output);
    });
  };
} catch (error) { console.warn('Living Login Screen announcement feed unavailable; native login preserved.'); }
/* kailers-living-login-server:end */`}
];
for (const entry of entries) {
  entry.text = await readFile(entry.file, 'utf8');
  entry.present = entry.text.includes(entry.start);
  if (entry.present && !entry.text.includes(entry.end)) throw new Error('Incomplete adapter marker: '+entry.name);
  if (!entry.text.includes(entry.anchor)) throw new Error('Unexpected Foundry source: '+entry.name);
}
if (mode === 'check') {
  const appearanceInstalled=entries[1].text.includes('kailersFeed.readAppearance');
  console.log(JSON.stringify({version,screenInstalled:entries.every(e=>e.text.includes(e.block)),templateInstalled:entries[0].present,serverInstalled:entries[1].present,rosterInstalled:entries[0].text.includes('id="kll-roster"') && (appearanceInstalled || entries[1].text.includes('kailersFeed.readRoster')),appearanceInstalled,earlyViewInstalled:entries[1].text.includes('kailersFeed.decorateJoinView')},null,2));
} else {
  if (mode === 'install' && version !== '14.368.0') throw new Error('This adapter is verified only for Foundry 14.368.0');
  const stamp = new Date().toISOString().replace(/[:.]/g,'-');
  const backupDir = resolve(option('--backup-dir',join(root,'backups'))); await mkdir(backupDir,{recursive:true});
  for (const entry of entries) {
    const start = entry.text.indexOf(entry.start), end = entry.text.indexOf(entry.end);
    const clean = start < 0 ? entry.text : entry.text.slice(0,start) + entry.text.slice(end + entry.end.length);
    const next = mode === 'install' ? clean.trimEnd() + '\n\n' + entry.block + '\n' : clean;
    if (entry.text.trim() === next.trim()) {console.log(entry.name+': unchanged'); continue;}
    await copyFile(entry.file,join(backupDir,`${entry.name}-${version}-${stamp}.backup`));
    await writeFile(entry.file,next,'utf8');
    console.log(entry.name+': '+mode+' complete');
  }
}
