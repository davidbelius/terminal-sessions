# Save Workspace As drops persistent panel terminals

## Invariant

Starting from a folder workspace containing three live persistent terminals in
the terminal panel, using **File > Save Workspace As...** and reopening the
resulting `.code-workspace` must restore all three terminals in the panel.

The GUI regression is `test/save-workspace-panel-layout.gui.sh`. It drives the
visible VS Code UI and does not mutate VS Code storage. The external harness is
kept in the workspace issue directory because it is shared by the VS Code and
extension test matrices.

## Red evidence

- Terminal Sessions Native First 0.22.0, based on commit `c7277d6`.
- Current VS Code Insiders source commit `0fb6ef6a82a8695f03c655b5941a6799811fbe4c`.
- Linux GUI on ArchSurface, isolated profile, 2026-09-04.
- Before conversion: three panel terminals.
- After reopening the saved workspace: one panel terminal (`panel=4`).
- The old folder-workspace database contains terminal IDs 1, 2, and 3. The new
  file-workspace database contains only newly created ID 4 and an empty revived
  buffer state.

Control reductions on the same clean Insiders build all pass:

- Native VS Code terminals using tmux retain all three panel terminals.
- A minimal extension using `vscode.window.createTerminal` retains all three.
- A minimal `registerTerminalProfileProvider` extension using tmux retains all
  three, including when activated only by `onStartupFinished`.

Therefore the failure is specific to Terminal Sessions behavior, not tmux, the
terminal API generally, or the profile-provider API generally.

## First upstream issue and PR search

No issue or pull request in `visul/terminal-sessions` was found for this
workspace-conversion failure, and no claimed fix exists to test.

- problem: VS Code issue #301793 loses Copilot chat history when an untitled workspace is saved as a workspace file.
  similarity: Both failures cross the workspace-identity transition caused by Save Workspace As.
  difference: It concerns Copilot chat storage, not terminal topology or extension-created tmux terminals.
  verdict: not same bug
- problem: VS Code issue #243162 restores terminals in the wrong working directory.
  similarity: It concerns persisted terminals reopened in a workspace.
  difference: Its terminals return but with the wrong cwd; our panel terminals disappear.
  verdict: not same bug
- problem: VS Code issue #327326 requests a stable public terminal identity across reloads.
  similarity: Terminal Sessions also needs to associate restored terminal objects with logical sessions.
  difference: The present failure loses panel terminals during workspace conversion before identity association can help.
  verdict: not same bug

No merely topical reports were added beyond these mechanism-adjacent controls.
