const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = relative => fs.readFileSync(path.join(root, relative), 'utf8');

test('native-first profile terminals opt into VS Code process revival without visible shell input', () => {
  const extension = read('src/extension.ts');
  const profile = read('src/profile-provider.ts');

  // An untouched terminal is intentionally eligible for VS Code's seamless
  // relaunch path. A Terminal Sessions terminal instead needs a persistent tmux
  // attachment, so the extension must mark only its own profile terminals as
  // interacted-with. The marker is an empty non-executing input: it is invisible
  // and does not alter the shell, but makes the native persistent-session state
  // include the tmux process on a later window restore.
  assert.match(extension, /onDidOpenTerminal\(.*markTerminalForNativeRevival/s);
  assert.match(profile, /export function markTerminalForNativeRevival/);
  assert.match(profile, /sessionNameForTerminal\(terminal\)/);
  assert.match(profile, /terminal\.sendText\('', false\)/);
});
