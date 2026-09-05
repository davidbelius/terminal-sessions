# Windows Remote-SSH mixed-terminal close/reopen loss

## Demonstrated regression

With the native-first integration extension installed in a Windows Insiders
client connected to ArchSurface through Remote SSH, create three persistent
terminals, rename them, move one into the editor area, save the folder as a
workspace, reload, close the window through the GUI, and reopen it.  The
accepted extension base can restore only one of the two panel terminals while
the editor terminal survives.  The equivalent extension-free VS Code GUI test,
including three distinct tmux processes, restores two panel terminals and one
editor terminal.

Regression branch: `test/windows-remote-mixed-close-reopen`

## Regression-stage upstream research

Search date: 2026-09-05

Search scope:

- GitHub issue and pull-request search in `visul/terminal-sessions` for
  `restore`, `reload`, `restart`, `Save Workspace As`, and terminal loss.
- GitHub issue and pull-request search in `microsoft/vscode` and
  `microsoft/vscode-remote-release` for mixed terminal restoration, workspace
  migration, window reload/close, and Remote SSH.

No upstream Terminal Sessions pull request claims to fix this failure.  The
upstream Terminal Sessions repository has no restoration-related issue that
matches the demonstrated workflow; its two search hits concern sidebar reveal
behavior and the sidebar contribution disappearing.

### microsoft/vscode#301793

problem: Saving an untitled workspace as a `.code-workspace` file makes Copilot Chat history inaccessible under the newly assigned workspace storage identity.

similarity: It exercises the same Save Workspace As identity transition and reports workspace-scoped state missing after the automatic reload.

difference: It concerns Copilot Chat storage migration rather than live terminal instances, and our terminal failure occurs only with Terminal Sessions while the equivalent native VS Code workflow passes.

verdict: not same bug (useful evidence about the workspace-identity boundary).

### microsoft/vscode#237007

problem: The requester wanted declarative persistent terminal layouts and terminal-editor positions as workspace-template functionality.

similarity: It discusses restoring terminal counts, layout, and editor-area placement with a workspace.

difference: It is a feature request for predefined layouts, not loss of already persisted live terminals during close/reopen.

verdict: not same bug.

## Candidate pull requests

No credible candidate pull request was found at this gate, so there is no
upstream patch to test before diagnosis.
