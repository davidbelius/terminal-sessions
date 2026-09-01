'use strict';

const assert = require('node:assert/strict');
const Module = require('node:module');
const path = require('node:path');
const test = require('node:test');

test('concurrent persistent-profile requests allocate distinct tmux sessions', async () => {
  const out = path.resolve(__dirname, '../out');
  const recorded = [];
  let provider;

  const vscode = {
    window: {
      registerTerminalProfileProvider(_id, value) {
        provider = value;
        return { dispose() {} };
      },
    },
    TerminalProfile: class TerminalProfile {
      constructor(options) { this.options = options; }
    },
    ThemeIcon: class ThemeIcon {},
    ThemeColor: class ThemeColor {},
  };

  const fakes = new Map([
    [path.join(out, 'config.js'), {
      PROFILE_ID: 'terminal-sessions.persistent',
      getConfig: () => ({ tmuxPath: '/usr/bin/tmux', sessionPrefix: 'ts' }),
    }],
    [path.join(out, 'tmux.js'), {
      detectTmuxPath: async () => '/usr/bin/tmux',
      // Yield at the same point as the real tmux subprocess. Without an
      // allocation critical section, all callers read the index first.
      listSessions: async () => new Promise(resolve => setImmediate(() => resolve([]))),
      buildAttachOrCreateArgs: name => ['new-session', '-A', '-s', name],
    }],
    [path.join(out, 'workspace-id.js'), {
      currentWorkspace: () => ({ hash: 'abcdef12', path: '/tmp/ws', label: 'ws' }),
      sessionName: (prefix, hash, id) => `${prefix}-${hash}-${id}`,
      parseSessionName: () => undefined,
    }],
  ]);

  const originalLoad = Module._load;
  Module._load = function(request, parent, isMain) {
    if (request === 'vscode') return vscode;
    const resolved = Module._resolveFilename(request, parent, isMain);
    if (fakes.has(resolved)) return fakes.get(resolved);
    return originalLoad.call(this, request, parent, isMain);
  };

  try {
    delete require.cache[path.join(out, 'profile-provider.js')];
    const { registerPersistentProfile } = require(path.join(out, 'profile-provider.js'));
    const index = {
      recordWorkspace() {},
      getNextTabId() { return recorded.length + 1; },
      recordSession(_hash, name) { recorded.push(name); },
      getSessionMeta() { return undefined; },
    };
    registerPersistentProfile(index);

    const profiles = await Promise.all([
      provider.provideTerminalProfile(),
      provider.provideTerminalProfile(),
      provider.provideTerminalProfile(),
    ]);
    const names = profiles.map(profile => profile.options.shellArgs.at(-1));

    assert.deepEqual(names, ['ts-abcdef12-1', 'ts-abcdef12-2', 'ts-abcdef12-3']);
    assert.deepEqual(recorded, names);
  } finally {
    Module._load = originalLoad;
  }
});

test('a rejected allocation does not block later profile requests', async () => {
  const { AsyncQueue } = require('../out/async-queue');
  const queue = new AsyncQueue();

  await assert.rejects(queue.run(async () => {
    throw new Error('expected allocation failure');
  }));
  assert.equal(await queue.run(async () => 'next allocation'), 'next allocation');
});
