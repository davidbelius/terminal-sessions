const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = relative => fs.readFileSync(path.join(root, relative), 'utf8');

test('activation delegates restoration entirely to VS Code', () => {
  const extension = read('src/extension.ts');

  assert.match(extension, /registerPersistentProfile\(index\)/);
  assert.doesNotMatch(extension, /NativeReconciler|maybePromptResume|resumeMany/);
  assert.doesNotMatch(extension, /createTerminal\(|moveToEditor|moveTerminal/);
});

test('the contributed profile wires tmux only at original creation', () => {
  const profile = read('src/profile-provider.ts');

  assert.match(profile, /registerTerminalProfileProvider/);
  assert.match(profile, /buildAttachOrCreateArgs/);
});

test('automatic restoration settings are no longer contributed', () => {
  const manifest = JSON.parse(read('package.json'));
  const properties = manifest.contributes.configuration.properties;

  assert.equal(properties['terminalSessions.autoRestore'], undefined);
  assert.equal(properties['terminalSessions.restoreDetachedSessions'], undefined);
  assert.equal(properties['terminalSessions.autoRestoreMaxAgeHours'], undefined);
});
