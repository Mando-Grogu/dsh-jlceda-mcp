import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const patch = fs.readFileSync(path.join(root, 'cordis.patch.yml'), 'utf8');
const line = patch.split(/\r?\n/).find((entry) => entry.trimStart().startsWith('command: !!js '));
const expression = JSON.parse(line.trimStart().slice('command: !!js '.length));

function loadCommand() {
  // The Loader evaluates this expression synchronously in the DSH process.
  return new Function('ctx', 'return (' + expression + ');')();
}

test('the Loader resolves the packaged discovery helper from the active profile', { skip: process.platform !== 'win32' }, () => {
  const previous = process.env.JLCEDA_PRO_PATH;
  const fakeExe = path.join(os.tmpdir(), 'dsh-jlceda-mcp-fake-lceda-pro-' + process.pid + '.exe');
  fs.writeFileSync(fakeExe, '');
  try {
    process.env.JLCEDA_PRO_PATH = fakeExe;
    assert.equal(loadCommand(), path.resolve(fakeExe));
  } finally {
    if (previous === undefined) delete process.env.JLCEDA_PRO_PATH; else process.env.JLCEDA_PRO_PATH = previous;
    fs.rmSync(fakeExe, { force: true });
  }
});

test('discovery errors are not hidden by module lookup fallbacks', { skip: process.platform !== 'win32' }, () => {
  const previous = process.env.JLCEDA_PRO_PATH;
  try {
    process.env.JLCEDA_PRO_PATH = path.join(os.tmpdir(), 'definitely-missing-lceda-pro-' + process.pid + '.exe');
    assert.throws(loadCommand, (error) => error && error.code === 'JLCEDA_PATH_INVALID');
  } finally {
    if (previous === undefined) delete process.env.JLCEDA_PRO_PATH; else process.env.JLCEDA_PRO_PATH = previous;
  }
});
