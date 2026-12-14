import {access, readFile, writeFile, mkdir, copyFile} from 'node:fs/promises';
import {resolve, join} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
const args = process.argv.slice(2);
const option = (key, fallback) => args.includes(key) ? args[args.indexOf(key) + 1] : fallback;
const mode = option('--mode', 'check').toLowerCase();
if (!['check','install','remove'].includes(mode)) throw new Error('Expected --mode check, install, or remove');
const root = fileURLToPath(new URL('../', import.meta.url));

const rootOption = option('--foundry-root');
if (!rootOption || rootOption.startsWith('--')) throw new Error('Provide --foundry-root with the installation or Node.js application directory');
const foundry = resolve(rootOption);
// Desktop distributions nest the app. A Node.js distribution may be the app itself.
let app = join(foundry, 'resources/app');
try { await access(join(app, 'package.json')); }
catch (error) {
  if (error.code !== 'ENOENT') throw error;
  app = foundry;
}
const version = JSON.parse(await readFile(join(app, 'package.json'), 'utf8')).version;
const entries = [
  {file:join(app,'templates/views/join.hbs'), name:'join-template', start:'<!-- kailers-living-login:start -->', end:'<!-- kailers-living-login:end -->', block:`<!-- kailers-living-login:start -->\n{{#if kllScreen}}<template id="kll-screen">{{kllScreen}}</template>\n<template id="kll-roster">{{kllRoster}}</template>{{/if}}\n<!-- kailers-living-login:end -->`},
  {file:join(app,'dist/server/views/join.mjs'), name:'join-server', start:'/* kailers-living-login-server:start */', end:'/* kailers-living-login-server:end */', block:`/* kailers-living-login-server:start */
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
// Check the native sources, never the contents of a previous adapter block.
const issues = [];
const generation = typeof version === 'string' && /^(\d+)(?:\.\d+){0,2}(?:[-+][\w.-]+)?$/.exec(version);
if (!generation || Number(generation[1]) < 14) issues.push('Foundry VTT 14 or newer is required');
for (const entry of entries) {
  entry.text = await readFile(entry.file, 'utf8');
  const start = entry.text.indexOf(entry.start), end = entry.text.indexOf(entry.end);
  entry.present = start !== -1;
  if (entry.present !== (end !== -1) || end < start ||
      start !== entry.text.lastIndexOf(entry.start) || end !== entry.text.lastIndexOf(entry.end)) {
    throw new Error('Invalid adapter markers in ' + entry.name);
  }
  entry.clean = !entry.present ? entry.text : entry.text.slice(0,start) + entry.text.slice(end + entry.end.length);
}
const [template, server] = entries;
if (!/<template\b[^>]*\sid\s*=\s*["']join-game["'][^>]*>/i.test(template.clean)) {
  issues.push('Missing join-game template');
}
if (!/\bclass\s+JoinView\b/.test(server.clean) || !/\bhandleGet\s*\(/.test(server.clean) ||
    !/\bhandleSocket\s*\(/.test(server.clean) || !/\.render\s*\(/.test(server.clean)) {
  issues.push('Expected JoinView with handleGet, render and handleSocket');
}
const compatible = issues.length === 0;
if (mode === 'check') {
  const appearanceInstalled = server.text.includes('kailersFeed.readAppearance');
  console.log(JSON.stringify({
    version, compatible, issues,
    screenInstalled: compatible && entries.every(e => e.text.includes(e.block)),
    templateInstalled: template.present, serverInstalled: server.present,
    rosterInstalled: template.text.includes('id="kll-roster"') &&
      (appearanceInstalled || server.text.includes('kailersFeed.readRoster')),
    appearanceInstalled, earlyViewInstalled: server.text.includes('kailersFeed.decorateJoinView')
  }, null, 2));
  if (!compatible) process.exitCode = 1;
} else {
  // Removal must remain available if a core update changes the page or version.
  if (mode === 'install' && !compatible) {
    throw new Error('Cannot install on Foundry ' + version + ': ' + issues.join('. '));
  }
  const stamp = new Date().toISOString().replace(/[:.]/g,'-');
  const backupDir = resolve(option('--backup-dir',join(root,'backups')));
  const changes = [];
  for (const entry of entries) {
    const next = mode === 'install' ? entry.clean.trimEnd() + '\n\n' + entry.block + '\n' : entry.clean;
    if (entry.text.trim() === next.trim()) {console.log(entry.name+': unchanged'); continue;}
    changes.push({...entry, next});
  }
  if (changes.length) await mkdir(backupDir,{recursive:true});
  for (const entry of changes) {
    const safeVersion = String(version).replace(/[^\w.-]/g, '_');
    await copyFile(entry.file,join(backupDir,entry.name+'-'+safeVersion+'-'+stamp+'.backup'));
  }
  const attempted = [];
  try {
    for (const entry of changes) {
      attempted.push(entry);
      await writeFile(entry.file,entry.next,'utf8');
    }
  } catch (error) {
    for (const entry of attempted.reverse()) {
      try { await writeFile(entry.file,entry.text,'utf8'); }
      catch { console.error('Restore ' + entry.name + ' from ' + backupDir); }
    }
    throw error;
  }
  for (const entry of changes) console.log(entry.name+': '+mode+' complete');
}
