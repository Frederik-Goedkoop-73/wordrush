// Copies the SCOWL-derived word lists from the pinned `wordlist-english`
// npm package into data/dictionary/source/ so the dictionary build is
// reproducible without network access. Run: node scripts/vendorScowl.mjs
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
const pkgDir = path.dirname(require.resolve('wordlist-english/package.json'));
const pkg = JSON.parse(readFileSync(path.join(pkgDir, 'package.json'), 'utf8'));
const outDir = path.resolve('data/dictionary/source/scowl');
mkdirSync(outDir, { recursive: true });

const variants = ['english', 'american', 'british'];
const levels = [10, 20, 35, 40, 50, 55, 60, 70];
for (const v of variants) {
  for (const l of levels) {
    const words = JSON.parse(readFileSync(path.join(pkgDir, `${v}-words-${l}.json`), 'utf8'));
    writeFileSync(path.join(outDir, `${v}-${l}.txt`), words.join('\n') + '\n');
  }
}
copyFileSync(path.join(pkgDir, 'Copyright'), path.join(outDir, 'SCOWL-Copyright.txt'));
writeFileSync(
  path.join(outDir, 'SOURCE.json'),
  JSON.stringify({ package: 'wordlist-english', version: pkg.version, license: pkg.license, upstream: 'SCOWL http://wordlist.aspell.net/', variants, levels }, null, 2) + '\n',
);
console.log(`Vendored ${variants.length * levels.length} lists from wordlist-english@${pkg.version} into ${outDir}`);
