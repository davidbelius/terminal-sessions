# Native-first implementation status

Version: `0.21.0` (`codex-local.terminal-sessions-native-first`)

## Implemented

- Removed automatic index-based tmux reconstruction after reboot.
- Removed startup AI conversation injection/reassignment.
- Removed all startup restoration, settlement timers and detached-session
  prompts. Startup never creates, attaches, moves, shows or disposes terminals.
- VS Code exclusively restores terminal processes and layout. Terminal Sessions
  wires tmux into the original terminal profile only when a terminal is created.
- Detached sessions remain available in the sidebar and can be opened only by
  an explicit user action.
- Legacy ghost replacement is never automatic and now requires a modal warning.
- Removed the Recreate Sessions from Index command and the unused
  `autoResumeClaude` setting.

## Verification

- TypeScript compilation passes.
- Native restore policy unit tests pass.
- VSIX packaging passes.
- Isolated ArchSurface local test passes:
  1. create `tsnative-df9dfbf6-1`;
  2. move it into an editor/document tab;
  3. exit VS Code fully (tmux becomes detached);
  4. reopen the same workspace;
  5. VS Code restores the same editor tab and tmux becomes attached;
  6. no replacement terminal appears in the bottom panel.

## Build artifact

`terminal-sessions-native-first-0.21.0.vsix`

Disable the upstream `visul.terminal-sessions` extension before installing the
fork because both intentionally retain the same settings, commands, view and
terminal-profile identifiers for data compatibility.
