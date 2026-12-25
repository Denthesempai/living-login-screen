import {t} from "./i18n.mjs?v=0.7.0";
/** Pure binding logic. No actor ownership or game mechanics are consulted. */
export function resolveEntry(entry, snapshot) {
  if (!Array.isArray(snapshot?.users) || !Array.isArray(snapshot?.activeUsers)) {
    return {state: "unknown", accounts: []};
  }
  const accounts = snapshot.users.filter(u => entry.usernames.includes(u.name));
  if (!accounts.length) return {state: "unavailable", accounts: []};
  const active = new Set(snapshot.activeUsers);
  return {state: accounts.some(u => active.has(u._id ?? u.id)) ? "online" : "offline", accounts};
}

export function validateConfig(config) {
  if (!config || typeof config.worldId !== "string" || !Array.isArray(config.characters)
      || typeof config.title !== "string") {
    throw new Error("Invalid login configuration");
  }
  if (config.logo) artURL(config.logo,new URL("../",import.meta.url));
  validateCharacters(config.characters);
  return config;
}

export function artURL(src, baseURL) {
  const data = src.startsWith("@data/");
  const path = data ? src.slice(6) : src;
  const decoded = decodeURIComponent(path);
  if ((!data && !path.startsWith("assets/")) || !/\.(png|webp|jpe?g|avif)$/i.test(decoded)
      || decoded.split("/").some(part => !part || part === "." || part === "..")
      || /[\\%:?#\x00-\x1f]/.test(decoded)) throw new Error(t("localArt"));
  const base = data ? new URL("../../",baseURL) : new URL(baseURL);
  const url = new URL(decoded.split("/").map(encodeURIComponent).join("/"),base);
  if (!url.href.startsWith(base.href)) throw new Error(t("invalidPath"));
  return url.href;
}

const nameOK = s => typeof s === "string" && s.trim() && s.length <= 128;
export function validateCharacters(characters) {
  if (!Array.isArray(characters) || characters.length > 100) throw new Error(t("invalidRoster"));
  const ids = new Set();
  for (const e of characters) {
    if (!nameOK(e.id) || !/^[\w-]+$/.test(e.id) || ids.has(e.id) || !nameOK(e.label)
        || !Array.isArray(e.usernames) || !e.usernames.length || !e.usernames.every(nameOK)
        || !e.usernames.includes(e.primaryUsername) || !Array.isArray(e.art) || !e.art.length
        || (e.accent != null && !/^#[a-f0-9]{6}$/i.test(e.accent))
        ) throw new Error(t("invalidCharacter"));
    ids.add(e.id);
    if (e.displayScale !== undefined && (!Number.isFinite(e.displayScale) || e.displayScale <= 0 || e.displayScale > 2)) throw new Error(t("invalidScale"));
    for (const art of e.art) {
      artURL(art.src, "https://local.invalid/modules/kailers-living-login/");
      if ((art.placement !== undefined && !["x","y"].every(k=>Number.isFinite(art.placement?.[k]) && art.placement[k]>=0 && art.placement[k]<=100))
          || (art.sharedHeight !== undefined && typeof art.sharedHeight !== "boolean")
          || (art.widthScale !== undefined && (!Number.isFinite(art.widthScale) || art.widthScale < .25 || art.widthScale > 3))
          || (art.positionCm !== undefined && (!Number.isFinite(art.positionCm) || art.positionCm < 0 || art.positionCm > 600))
          || (art.z !== undefined && !Number.isInteger(art.z))
          || !Number.isFinite(art.heightCm) || art.heightCm < 20 || art.heightCm > 300
          || (art.displayScale !== undefined && (!Number.isFinite(art.displayScale) || art.displayScale <= 0 || art.displayScale > 2))
          || !art.bounds || !['x','y','width','height','imageWidth','imageHeight'].every(k => Number.isFinite(art.bounds[k]))
          || art.bounds.width <= 0 || art.bounds.height <= 0 || art.bounds.x < 0 || art.bounds.y < 0
          || art.bounds.x + art.bounds.width > art.bounds.imageWidth || art.bounds.y + art.bounds.height > art.bounds.imageHeight) throw new Error(t("invalidSize"));
    }
  }
  return characters;
}

// Only these display fields are used on the unauthenticated join page.
export function publicRoster(roster) {
  if (roster?.version !== 1) throw new Error(t("badVersion"));
  return validateCharacters(roster.characters.map(({id,label,usernames,primaryUsername,accent,displayScale,art}) => ({
    id,label,usernames,primaryUsername,accent,displayScale,
    art: art.map(({src,z,heightCm,sharedHeight,displayScale,widthScale,positionCm,placement,bounds}) => {
      const {x,y,width,height,imageWidth,imageHeight} = bounds;
      return {src,z,heightCm,sharedHeight,displayScale,widthScale,positionCm,placement:placement===undefined?undefined:{x:placement?.x,y:placement?.y},bounds:{x,y,width,height,imageWidth,imageHeight}};
    })
  })));
}
