import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (relative) => fs.readFileSync(path.join(root, relative), 'utf8');
const pkg = JSON.parse(read('package.json'));

test('the npm manifest is public and has the required distribution metadata', () => {
  assert.equal(pkg.name, 'dsh-jlceda-mcp');
  assert.match(pkg.version, /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/);
  assert.notEqual(pkg.private, true);
  assert.equal(pkg.license, 'MIT');
  assert.equal(pkg.type, 'module');
  assert.equal(pkg.dsh.bundle.patch, './cordis.patch.yml');
  assert.equal(pkg.engines.dsh, '^0.3.0-rc.3');
  assert.deepEqual(pkg.os, ['win32']);
  assert.equal(pkg.exports['./discover'], './lib/discover.cjs');
  assert.equal(pkg.exports['./icon'], './icon.svg');
  assert.deepEqual(pkg.repository, {
    type: 'git',
    url: 'https://github.com/Mando-Grogu/dsh-jlceda-mcp.git'
  });
  assert.equal(pkg.homepage, 'https://github.com/Mando-Grogu/dsh-jlceda-mcp#readme');
  assert.equal(pkg.bugs.url, 'https://github.com/Mando-Grogu/dsh-jlceda-mcp/issues');
});

test('every runtime file is present and no machine-specific command is hard-coded', () => {
  for (const file of ['cordis.patch.yml', 'lib/discover.cjs', 'scripts/doctor.mjs', 'icon.svg', 'locale/en.json', 'locale/zh.json', 'README.md', 'LICENSE']) {
    assert.ok(fs.statSync(path.join(root, file)).isFile(), file + ' should exist');
  }
  const patch = read('cordis.patch.yml');
  assert.match(patch, /id: mcp-jlceda/);
  assert.match(patch, /serverName: jlceda/);
  assert.match(patch, /transport: stdio/);
  assert.match(patch, /command: !!js/);
  assert.doesNotMatch(patch, /[A-Za-z]:[\\/]Program Files/i);
  assert.doesNotMatch(patch, /failOnStartupError:\s*false/);
});

test('localized metadata exists, parses, and uses the package README fallback', () => {
  for (const locale of ['en', 'zh']) {
    const meta = JSON.parse(read('locale/' + locale + '.json')).meta;
    assert.ok(meta.title.length > 5);
    assert.ok(meta.description.length > 40);
    assert.equal(meta.detail, undefined);
  }
  assert.match(JSON.parse(read('locale/zh.json')).meta.title, /嘉立创EDA.*MCP/);
});

test('the icon is a small self-contained SVG without scripts or remote resources', () => {
  const icon = read('icon.svg');
  assert.ok(Buffer.byteLength(icon) <= 256 * 1024);
  assert.match(icon, /^<svg[^>]+xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
  assert.doesNotMatch(icon, /<script|<image|href=|url\(/i);
});
