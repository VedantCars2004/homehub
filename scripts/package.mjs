import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const version = JSON.parse(readFileSync('package.json', 'utf8')).version;
const changed = execFileSync('git', ['status', '--porcelain', '--untracked-files=no'], {
  encoding: 'utf8',
}).trim();
if (changed)
  throw new Error(
    'Commit source changes before packaging so the archive matches the reviewed release.',
  );
const commit = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
mkdirSync('dist', { recursive: true });
const filename = `HomeHub-${version}.zip`;
execFileSync('git', [
  'archive',
  '--format=zip',
  '--prefix=homehub/',
  '-o',
  `dist/${filename}`,
  'HEAD',
]);
const sha256 = createHash('sha256')
  .update(readFileSync(`dist/${filename}`))
  .digest('hex');
writeFileSync(`dist/${filename}.sha256`, `${sha256}  ${filename}\n`);
writeFileSync(
  'dist/RELEASE.json',
  JSON.stringify({ application: 'HomeHub', version, commit, archive: filename, sha256 }, null, 2) +
    '\n',
);
console.log(`Packaged dist/${filename}\nSource commit: ${commit}\nSHA-256: ${sha256}`);
