#!/usr/bin/env node
// Diagnose executable discovery only. This does not start the editor or MCP
// server; a successful result means lceda-pro.exe was found on this machine.
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { ENV_VAR, resolveLcedaExecutable } = require('../lib/discover.cjs');

try {
  const executable = resolveLcedaExecutable();
  console.log('JLCEDA Pro executable found: ' + executable);
  console.log('Next: start JLCEDA Pro, sign in, and enable its MCP connection switch.');
} catch (error) {
  console.error('JLCEDA Pro executable was not found.');
  console.error(error instanceof Error ? error.message : String(error));
  console.error('You can set ' + ENV_VAR + ' to the full path of lceda-pro.exe and run this check again.');
  process.exitCode = 1;
}
