const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');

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

test('revival marking executes only for the configured tmux profile prefix', () => {
  const originalLoad = Module._load;
  const profilePath = path.join(root, 'out/profile-provider.js');
  const calls = [];
  Module._load = function(request, parent, isMain) {
    if (request === 'vscode') return {};
    if (parent?.filename === profilePath && request === './config') {
      return { getConfig: () => ({ sessionPrefix: 'custom' }) };
    }
    return originalLoad.call(this, request, parent, isMain);
  };
  const terminal = (shellPath, shellArgs) => ({
    creationOptions: { shellPath, shellArgs },
    sendText: (...args) => calls.push(args),
  });
  try {
    delete require.cache[profilePath];
    const { markTerminalForNativeRevival } = require(profilePath);
    for (const args of [
      ['/bin/bash', []],
      ['/usr/bin/tmux', ['new-session', '-A', '-s', 'ts-workspace-1']],
      ['/usr/bin/tmux', ['new-session', '-A', '-s', 'customary-workspace-1']],
      ['/usr/bin/tmux', []],
    ]) markTerminalForNativeRevival(terminal(...args));
    assert.deepEqual(calls, []);
    markTerminalForNativeRevival(terminal('/usr/bin/tmux', ['new-session', '-A', '-s', 'custom-workspace-1']));
    assert.deepEqual(calls, [['', false]]);
  } finally {
    Module._load = originalLoad;
    delete require.cache[profilePath];
  }
});
