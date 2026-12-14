import {readFileSync} from 'node:fs';
import {writeFile, rename, mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
export {decorateJoinView, readAppearance, readRoster} from './early-view.mjs';

const root = new URL('../', import.meta.url);
const readJSON = (url, fallback) => {try {return JSON.parse(readFileSync(url, 'utf8'));} catch {return fallback;}};
const decode = text => text.replace(/<[^>]*>/g, '').replace(/&(?:amp|lt|gt|quot|apos|#39);|&#(?:x[0-9a-f]+|[0-9]+);/gi, entity => {
  const map = {'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&apos;':"'",'&#39;':"'"};
  if (map[entity]) return map[entity];
  const n = entity.toLowerCase().startsWith('&#x') ? parseInt(entity.slice(3), 16) : parseInt(entity.slice(2), 10);
  return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
}).replace(/\s+/g, ' ').trim().slice(0, 250);

/** Reads the site's explicit announcement, never guesses the next number from its archive. */
export function parseAnnouncement(html, siteURL) {
  const source = new URL(siteURL);
  const section = html.match(/<section\b[^>]*\bid=["']next["'][^>]*>([\s\S]*?)<\/section>/i)?.[1];
  if (!section) throw new Error('Next-session announcement not found');
  const title = section.match(/<h[1-6]\b[^>]*class=["'][^"']*\bfeature-title\b[^"']*["'][^>]*>([\s\S]*?)<\/h[1-6]>/i)?.[1];
  const label = section.match(/<p\b[^>]*class=["'][^"']*\bfeature-kicker\b[^"']*["'][^>]*>([\s\S]*?)<\/p>/i)?.[1];
  const image = section.match(/<img\b[^>]*\bsrc=["']([^"']+)["']/i)?.[1];
  if (!title || !label || !image) throw new Error('Incomplete next-session announcement');
  const imageURL = new URL(decode(image), source);
  if (imageURL.origin !== source.origin || !imageURL.pathname.startsWith(source.pathname + 'assets/')) throw new Error('Unexpected announcement image location');
  return {title: decode(title), label: decode(label), imageUrl: imageURL.href, url: new URL('#next', source).href};
}

export function createSiteFeed({config, initial = null, fetchImpl = globalThis.fetch, now = Date.now, persist = async () => {}}) {
  let cached = initial, pending, nextAttempt = 0, lastError = null;
  async function refresh(force = false) {
    if (pending) return pending;
    if (!force && now() < nextAttempt) return cached;
    nextAttempt = now() + Math.max(60000, config.site?.refreshMs ?? 300000);
    pending = (async () => {
      const response = await fetchImpl(config.site.url, {signal: AbortSignal.timeout(6000)});
      if (!response.ok) throw new Error('Announcement request failed');
      const html = await response.text();
      if (html.length > 1024 * 1024) throw new Error('Announcement document too large');
      const announcement = parseAnnouncement(html, config.site.url);
      const imageResponse = await fetchImpl(announcement.imageUrl, {signal: AbortSignal.timeout(6000), redirect: 'error'});
      if (!imageResponse.ok) throw new Error('Announcement image unavailable');
      const mime = imageResponse.headers.get('content-type')?.split(';')[0];
      const extension = {'image/webp':'webp','image/png':'png','image/jpeg':'jpg'}[mime];
      if (!extension) throw new Error('Unexpected announcement image format');
      const bytes = Buffer.from(await imageResponse.arrayBuffer());
      if (!bytes.length || bytes.length > 10 * 1024 * 1024) throw new Error('Invalid announcement image size');
      const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 16);
      const next = {...announcement, image: `assets/sessions/next-${hash}.${extension}`, fetchedAt: new Date(now()).toISOString()};
      await persist(next, bytes);
      cached = next; lastError = null;
      return cached;
    })().catch(error => {lastError = error.message; nextAttempt = now() + 60000; return cached;}).finally(() => {pending = null;});
    return pending;
  }
  function decorate(data) {
    if (!config.enabled || data?.world?.id !== config.worldId) return data;
    void refresh();
    return {...data, kailersLivingLogin: {nextSession: cached}};
  }
  return {refresh, decorate, get cached() {return cached;}, get lastError() {return lastError;}};
}

let defaultFeed;
function getDefaultFeed() {
  if (!defaultFeed) {
    const config = readJSON(new URL('config/kailers.json', root), {enabled:false});
    defaultFeed = createSiteFeed({config, initial: readJSON(new URL('config/next-session.json', root), null), persist: async (info, bytes) => {
      const asset = new URL(info.image, root);
      await mkdir(new URL('assets/sessions/', root), {recursive:true});
      await writeFile(asset, bytes);
      const target = new URL('config/next-session.json', root), temp = new URL('config/next-session.tmp', root);
      await writeFile(temp, JSON.stringify(info, null, 2) + '\n', 'utf8');
      await rename(temp, target);
    }});
  }
  return defaultFeed;
}
export function decorateJoinData(data) {return getDefaultFeed().decorate(data);}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1]) && process.argv.includes('--sync')) {
  const feed = getDefaultFeed();
  const result = await feed.refresh(true);
  console.log(JSON.stringify({nextSession: result, error: feed.lastError}, null, 2));
  if (feed.lastError) process.exitCode = 1;
}
