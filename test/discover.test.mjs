import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { ENV_VAR, LcedaDiscoveryError, resolveLcedaExecutable } = require('../lib/discover.cjs');

const noRegistry = () => [];
const windowsOnly = { skip: process.platform !== 'win32' };

function fakeExecutable(t, relativeDirectory = 'bin') {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'jlceda-discover-'));
  const installDir = path.join(root, ...relativeDirectory.split('/'));
  fs.mkdirSync(installDir, { recursive: true });
  const executable = path.join(installDir, 'lceda-pro.exe');
  fs.writeFileSync(executable, '');
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return { root, installDir, executable: path.win32.normalize(executable) };
}

test('an explicit JLCEDA_PRO_PATH takes precedence and surrounding quotes are tolerated', windowsOnly, (t) => {
  const { executable } = fakeExecutable(t, 'My Eda');
  const env = { JLCEDA_PRO_PATH: '"' + executable + '"', ProgramFiles: 'Z:\\nowhere' };
  assert.equal(resolveLcedaExecutable({ env, platform: 'win32', readRegistry: noRegistry }), executable);
});

test('an invalid explicit override fails instead of silently falling back', windowsOnly, (t) => {
  const { root } = fakeExecutable(t);
  const missing = path.join(root, 'missing', 'lceda-pro.exe');
  assert.throws(
    () => resolveLcedaExecutable({ env: { [ENV_VAR]: missing, ProgramFiles: root }, platform: 'win32', readRegistry: noRegistry }),
    (error) => error instanceof LcedaDiscoveryError && error.code === 'JLCEDA_PATH_INVALID' && error.message.includes(ENV_VAR) && error.message.includes(missing),
  );
});

test('a registry InstallLocation is used for a custom install directory', windowsOnly, (t) => {
  const { installDir, executable } = fakeExecutable(t, '嘉立创/lceda-pro');
  const result = resolveLcedaExecutable({ env: {}, platform: 'win32', readRegistry: () => [installDir + '\\'] });
  assert.equal(result, executable);
});

test('a Program Files fallback resolves the vendor subdirectory', windowsOnly, (t) => {
  const { root, executable } = fakeExecutable(t, '嘉立创/lceda-pro');
  const result = resolveLcedaExecutable({ env: { ProgramFiles: root }, platform: 'win32', readRegistry: noRegistry });
  assert.equal(result, executable);
});

test('PATH directories are searched and surrounding quotes are removed', windowsOnly, (t) => {
  const { installDir, executable } = fakeExecutable(t);
  const env = { PATH: 'R:\\not-there;"' + installDir + '"' };
  const result = resolveLcedaExecutable({ env, platform: 'win32', readRegistry: noRegistry });
  assert.equal(result, executable);
});

test('a plain executable on PATH is also accepted', windowsOnly, (t) => {
  const { executable } = fakeExecutable(t);
  const result = resolveLcedaExecutable({ env: { PATH: executable }, platform: 'win32', readRegistry: noRegistry });
  assert.equal(result, executable);
});

test('missing installs report JLCEDA_NOT_FOUND and mention the override', windowsOnly, (t) => {
  const { root } = fakeExecutable(t);
  assert.throws(
    () => resolveLcedaExecutable({ env: { ProgramFiles: root, PATH: '' }, platform: 'win32', readRegistry: noRegistry }),
    (error) => error instanceof LcedaDiscoveryError && error.code === 'JLCEDA_NOT_FOUND' && error.message.includes(ENV_VAR),
  );
});

test('a registry failure is treated as unavailable rather than fatal', windowsOnly, (t) => {
  const { root, executable } = fakeExecutable(t, '嘉立创/lceda-pro');
  const result = resolveLcedaExecutable({ env: { ProgramFiles: root }, platform: 'win32', readRegistry: () => { throw new Error('registry unavailable'); } });
  assert.equal(result, executable);
});

test('non-Windows platforms are rejected clearly', () => {
  assert.throws(
    () => resolveLcedaExecutable({ env: {}, platform: 'linux' }),
    (error) => error instanceof LcedaDiscoveryError && error.code === 'JLCEDA_UNSUPPORTED_PLATFORM',
  );
});
