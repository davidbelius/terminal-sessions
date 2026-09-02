const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const tracker = fs.readFileSync(path.join(root, 'src/terminal-tracker.ts'), 'utf8');

test('restored terminals with trimmed shellArgs are tracked by their live tmux process', () => {
  // A VS Code-restored terminal may no longer expose the -s/-t tmux arguments
  // through creationOptions. The tracker must use the same live PID fallback as
  // the sidebar and commands, otherwise it cannot associate later name changes
  // with the correct ts-... session in index.json.
  assert.match(
    tracker,
    /import\s*\{[^}]*resolveTmuxNameForTerminalLive[^}]*\}\s*from\s*['"]\.\/profile-provider['"]/s,
    'the terminal tracker must import the reload-safe live tmux resolver',
  );
  assert.match(
    tracker,
    /await\s+resolveTmuxNameForTerminalLive\(terminal,\s*this\.index,\s*[^)]+\)/,
    'tracking must fall back to the restored terminal process when shellArgs are trimmed',
  );
});

test('live resolution covers startup-restored and subsequently opened terminals', () => {
  // Resolution is asynchronous because Terminal.processId is a Thenable. Both
  // discovery paths must retain that asynchronous work instead of silently
  // dropping restored terminals before their process identity is available.
  assert.match(
    tracker,
    /onDidOpenTerminal\(t\s*=>\s*void\s+this\.maybeTrack\(t\)\)/,
    'onDidOpenTerminal must schedule reload-safe asynchronous tracking',
  );
  assert.match(
    tracker,
    /for\s*\(const\s+t\s+of\s+vscode\.window\.terminals\)\s+void\s+this\.maybeTrack\(t\)/,
    'terminals already restored before extension activation must also be tracked',
  );
  assert.match(
    tracker,
    /private\s+async\s+maybeTrack\(terminal:\s*vscode\.Terminal\):\s*Promise<void>/,
    'maybeTrack must await live process resolution',
  );
});
