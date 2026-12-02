#!/usr/bin/env node
/**
 * Builds the static asset registries the bundler needs and validates every
 * file against docs/ASSET_GUIDE.md.
 *
 *   assets/avatars/<rarity>/<key>.svg             -> SVG_AVATARS[key], SVG_AVATAR_RARITY[key]
 *   assets/themes/backgrounds/<rarity>/<key>.svg  -> SVG_BACKGROUNDS[key], SVG_BACKGROUND_RARITY[key]
 *   assets/music/<key>.<m4a|aac|mp3|wav|caf>      -> MUSIC_TRACKS[key] (require())
 *
 * <rarity> is one of common, rare, epic, legendary. The folder IS the
 * rarity: move a file to another folder to change it. SVGs are inlined.
 *
 * Output: src/assets/generated/svgRegistry.ts, src/assets/generated/musicRegistry.ts
 * Run: npm run assets:build      Check only (CI): npm run assets:check
 */
import { readdirSync, readFileSync, statSync, writeFileSync, existsSync } from 'node:fs';
import { basename, extname, join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const checkOnly = process.argv.includes('--check');
const errors = [];
const warnings = [];

const KEY_RE = /^[a-z0-9_]+$/;
/** SVG art keys may also use hyphens (e.g. sun-guardian). */
const ART_KEY_RE = /^[a-z0-9_-]+$/;
const RARITIES = ['common', 'rare', 'epic', 'legendary'];
const MUSIC_EXT = ['.m4a', '.aac', '.mp3', '.wav', '.caf'];
const SVG_MAX_BYTES = 150 * 1024;
const MUSIC_WARN_BYTES = 4 * 1024 * 1024;

function list(dir, exts) {
  const abs = join(root, dir);
  if (!existsSync(abs)) return [];
  return readdirSync(abs)
    .filter((f) => exts.includes(extname(f).toLowerCase()))
    .sort()
    .map((f) => ({ file: f, rel: `${dir}/${f}`, abs: join(abs, f), key: basename(f, extname(f)) }));
}

/** Validate and minify one SVG; returns the cleaned XML. */
function readSvg(entry, { square }) {
  const where = entry.rel;
  if (!ART_KEY_RE.test(entry.key)) errors.push(`${where}: file name must be lowercase a-z, 0-9, _ and - only`);
  const size = statSync(entry.abs).size;
  if (size > SVG_MAX_BYTES) errors.push(`${where}: ${Math.round(size / 1024)} KB exceeds ${SVG_MAX_BYTES / 1024} KB`);
  let xml = readFileSync(entry.abs, 'utf8')
    .replace(/<\?xml[^>]*\?>/g, '')
    .replace(/<!DOCTYPE[^>]*>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<metadata[\s\S]*?<\/metadata>/gi, '')
    // Editor/provenance namespaces (Inkscape, Sodipodi, C2PA, ...) are not rendered.
    .replace(/<([a-z][\w-]*):[\w-]+\b[^>]*\/>/gi, '')
    .replace(/<([a-z][\w-]*):([\w-]+)\b[^>]*>[\s\S]*?<\/\1:\2>/gi, '')
    .replace(/\s+xmlns:(?!xlink\b)[\w-]+="[^"]*"/gi, '')
    .replace(/>\s+</g, '><')
    .replace(/\s+/g, ' ')
    .trim();
  if (!xml.startsWith('<svg')) errors.push(`${where}: root element must be <svg>`);
  const vb = /viewBox="\s*([-\d.]+)[ ,]+([-\d.]+)[ ,]+([-\d.]+)[ ,]+([-\d.]+)\s*"/.exec(xml);
  if (!vb) errors.push(`${where}: missing viewBox`);
  else if (square && Number(vb[3]) !== Number(vb[4])) errors.push(`${where}: avatar viewBox must be square`);
  if (/<script/i.test(xml)) errors.push(`${where}: <script> is not allowed`);
  if (/\son[a-z]+=/i.test(xml)) errors.push(`${where}: event handler attributes are not allowed`);
  if (/(xlink:)?href="(https?:|\/\/)/i.test(xml)) errors.push(`${where}: external references are not allowed (offline)`);
  if (/<image[^>]+href="(?!data:)/i.test(xml)) errors.push(`${where}: <image> must embed data, not link a file`);
  if (/<foreignObject/i.test(xml)) errors.push(`${where}: <foreignObject> is not supported by react-native-svg`);
  if (/<style/i.test(xml)) errors.push(`${where}: <style> blocks are not supported; use presentation attributes`);
  if (/<text/i.test(xml)) warnings.push(`${where}: <text> depends on device fonts; convert text to paths`);
  if (/<filter/i.test(xml)) warnings.push(`${where}: <filter> support is partial on Android; test on device`);
  return xml;
}

/** All SVGs under <dir>/<rarity>/, sorted by key; loose SVGs and unknown folders are errors. */
function listByRarity(dir, opts) {
  const abs = join(root, dir);
  if (!existsSync(abs)) return [];
  for (const f of readdirSync(abs)) {
    if (f.startsWith('.') || f.endsWith('.md')) continue;
    const isDir = statSync(join(abs, f)).isDirectory();
    if (!isDir) errors.push(`${dir}/${f}: put art in a rarity folder (${RARITIES.join(', ')})`);
    else if (!RARITIES.includes(f)) errors.push(`${dir}/${f}/: unknown rarity folder (use ${RARITIES.join(', ')})`);
  }
  const out = [];
  const seenKeys = new Map();
  for (const rarity of RARITIES) {
    for (const e of list(`${dir}/${rarity}`, ['.svg'])) {
      if (seenKeys.has(e.key)) errors.push(`${e.rel}: duplicate key "${e.key}" (also in ${seenKeys.get(e.key)})`);
      seenKeys.set(e.key, e.rel);
      out.push({ key: e.key, rarity, xml: readSvg(e, opts) });
    }
  }
  return out.sort((a, b) => (a.key < b.key ? -1 : 1));
}

const avatars = listByRarity('assets/avatars', { square: true });
const backgrounds = listByRarity('assets/themes/backgrounds', { square: false });

const music = list('assets/music', MUSIC_EXT);
const seen = new Set();
for (const m of music) {
  if (!KEY_RE.test(m.key)) errors.push(`${m.rel}: file name must be lowercase a-z, 0-9 and _ only`);
  if (seen.has(m.key)) errors.push(`${m.rel}: duplicate music key "${m.key}" (two formats of one track?)`);
  seen.add(m.key);
  const ext = extname(m.file).toLowerCase();
  if (ext !== '.m4a') warnings.push(`${m.rel}: prefer AAC in .m4a (see docs/AUDIO.md)`);
  const size = statSync(m.abs).size;
  if (size > MUSIC_WARN_BYTES) warnings.push(`${m.rel}: ${(size / 1048576).toFixed(1)} MB is large for a loop`);
}
const rejected = readdirSync(join(root, 'assets/music')).filter(
  (f) => !f.startsWith('.') && !MUSIC_EXT.includes(extname(f).toLowerCase()) && !f.endsWith('.md'),
);
for (const f of rejected) errors.push(`assets/music/${f}: unsupported format (use ${MUSIC_EXT.join(', ')})`);

const header = '/* AUTO-GENERATED by scripts/buildAssetRegistry.mjs. Do not edit. Run `npm run assets:build`. */\n';
const record = (name, type, rows) =>
  `export const ${name}: Readonly<Record<string, ${type}>> = {\n${rows
    .map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)},`)
    .join('\n')}\n};\n`;
const svgOut =
  header +
  "export type ArtRarity = 'common' | 'rare' | 'epic' | 'legendary';\n\n" +
  record('SVG_AVATARS', 'string', avatars.map((a) => [a.key, a.xml])) +
  '\n/** Rarity of each avatar, from its folder (assets/avatars/<rarity>/). */\n' +
  record('SVG_AVATAR_RARITY', 'ArtRarity', avatars.map((a) => [a.key, a.rarity])) +
  '\n' +
  record('SVG_BACKGROUNDS', 'string', backgrounds.map((b) => [b.key, b.xml])) +
  '\n/** Rarity of each background, from its folder (assets/themes/backgrounds/<rarity>/). */\n' +
  record('SVG_BACKGROUND_RARITY', 'ArtRarity', backgrounds.map((b) => [b.key, b.rarity]));
const musicOut =
  header +
  `export const MUSIC_TRACKS: Readonly<Record<string, number>> = {\n${music
    .map((m) => `  ${JSON.stringify(m.key)}: require('../../../${m.rel}'),`)
    .join('\n')}\n};\n`;

for (const w of warnings) console.warn(`warning: ${w}`);
if (errors.length) {
  for (const e of errors) console.error(`error: ${e}`);
  process.exit(1);
}

const targets = [
  ['src/assets/generated/svgRegistry.ts', svgOut],
  ['src/assets/generated/musicRegistry.ts', musicOut],
];
let stale = false;
for (const [rel, content] of targets) {
  const abs = join(root, rel);
  const current = existsSync(abs) ? readFileSync(abs, 'utf8') : '';
  if (current !== content) {
    stale = true;
    if (!checkOnly) writeFileSync(abs, content);
  }
}
if (checkOnly && stale) {
  console.error('error: generated registries are out of date; run `npm run assets:build`');
  process.exit(1);
}
console.log(
  `${checkOnly ? 'checked' : 'built'}: ${avatars.length} avatar SVGs, ${backgrounds.length} background SVGs, ${music.length} music tracks` +
    (warnings.length ? `, ${warnings.length} warning(s)` : ''),
);
