'use strict';

// Locate the JLCEDA Pro desktop executable without baking a machine-specific
// path into the published bundle. This module is loaded synchronously by the
// bundle's Loader expression and by the local diagnostic script.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { TextDecoder } = require('node:util');

const EXECUTABLE_NAME = 'lceda-pro.exe';
const ENV_VAR = 'JLCEDA_PRO_PATH';
const WINDOWS_UNINSTALL_ROOTS = [
  'HKCU\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall',
  'HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall',
  'HKLM\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall',
];

class LcedaDiscoveryError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'LcedaDiscoveryError';
    this.code = code;
  }
}

function cleanPath(value) {
  if (typeof value !== 'string') return '';
  let text = value.trim();
  if (text.length >= 2 && text.startsWith('"') && text.endsWith('"')) {
    text = text.slice(1, -1).trim();
  }
  return text;
}

function defaultIsFile(candidate) {
  try {
    return fs.statSync(candidate).isFile();
  } catch {
    return false;
  }
}

function decodeRegistryOutput(buffer) {
  if (!buffer || buffer.length === 0) return '';
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  } catch {
    // reg.exe writes in the active Windows code page when stdout is piped.
    // GBK is a superset of the ASCII values we parse on Chinese systems.
    return new TextDecoder('gbk').decode(buffer);
  }
}

function defaultReadRegistry() {
  if (process.platform !== 'win32') return [];
  const directories = [];
  for (const root of WINDOWS_UNINSTALL_ROOTS) {
    let output;
    try {
      output = execFileSync('reg.exe', ['query', root, '/s', '/f', 'lceda-pro', '/d'], {
        encoding: 'buffer',
        windowsHide: true,
        timeout: 5000,
        maxBuffer: 8 * 1024 * 1024,
        stdio: ['ignore', 'pipe', 'ignore'],
      });
    } catch {
      // A missing registry view returns a non-zero exit status; try the next.
      continue;
    }
    const text = decodeRegistryOutput(output);
    for (const line of text.split(/\r?\n/)) {
      const match = line.match(/^\s*(InstallLocation|Inno Setup: App Path)\s+REG_(?:SZ|EXPAND_SZ)\s+(.+?)\s*$/i);
      if (match) directories.push(cleanPath(match[2]));
    }
  }
  return directories;
}

function resolveLcedaExecutable(options = {}) {
  const env = options.env || process.env;
  const platform = options.platform || process.platform;
  const isFile = options.isFile || defaultIsFile;
  const readRegistry = options.readRegistry || defaultReadRegistry;

  if (platform !== 'win32') {
    throw new LcedaDiscoveryError(
      'JLCEDA_UNSUPPORTED_PLATFORM',
      'This bundle currently supports only the Windows desktop edition of JLCEDA Pro.',
    );
  }

  const override = cleanPath(env[ENV_VAR]);
  if (override) {
    const resolved = path.resolve(override);
    if (!isFile(resolved)) {
      throw new LcedaDiscoveryError(
        'JLCEDA_PATH_INVALID',
        ENV_VAR + ' is set to "' + resolved + '", but no file exists there. Point it to lceda-pro.exe or unset it to enable automatic discovery.',
      );
    }
    return resolved;
  }

  const searched = [];
  const seen = new Set();
  function consider(candidate) {
    if (!candidate) return null;
    const resolved = path.win32.normalize(candidate);
    const key = resolved.toLowerCase();
    if (seen.has(key)) return null;
    seen.add(key);
    searched.push(resolved);
    return isFile(resolved) ? resolved : null;
  }

  let registryDirectories = [];
  try {
    registryDirectories = readRegistry({ env, platform }) || [];
  } catch {
    // Registry lookup is a convenience fallback, never a hard requirement.
  }
  for (const directory of registryDirectories) {
    const value = cleanPath(directory);
    if (!value) continue;
    const hit = consider(path.win32.join(value, EXECUTABLE_NAME));
    if (hit) return hit;
  }

  const installRoots = [
    env.ProgramFiles,
    env['ProgramFiles(x86)'],
    env.ProgramW6432,
  ];
  for (const root of installRoots) {
    const value = cleanPath(root);
    if (!value) continue;
    const hit = consider(path.win32.join(value, '嘉立创', 'lceda-pro', EXECUTABLE_NAME));
    if (hit) return hit;
  }
  const local = cleanPath(env.LOCALAPPDATA);
  if (local) {
    const hit = consider(path.win32.join(local, 'Programs', '嘉立创', 'lceda-pro', EXECUTABLE_NAME));
    if (hit) return hit;
  }

  const pathValue = env.PATH || env.Path || '';
  for (const rawEntry of pathValue.split(';')) {
    const entry = cleanPath(rawEntry);
    if (!entry) continue;
    const candidate = entry.toLowerCase().endsWith(EXECUTABLE_NAME) ? entry : path.win32.join(entry, EXECUTABLE_NAME);
    const hit = consider(candidate);
    if (hit) return hit;
  }

  throw new LcedaDiscoveryError(
    'JLCEDA_NOT_FOUND',
    'Could not locate JLCEDA Pro (' + EXECUTABLE_NAME + '). Install the desktop app on Windows, or set ' + ENV_VAR + ' to the full path of lceda-pro.exe. Searched: ' + searched.join('; '),
  );
}

module.exports = { EXECUTABLE_NAME, ENV_VAR, LcedaDiscoveryError, resolveLcedaExecutable };
