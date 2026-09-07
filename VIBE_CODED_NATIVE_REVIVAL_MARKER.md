# Native persistent-profile marker: issue and PR review

This branch is a vibe-coded simplification of Terminal Sessions. It relies on
VS Code's native terminal-layout and process restoration, and omits recovery
after a machine reboot. It makes only the extension's tmux profile terminals
explicitly persistent through an invisible non-executing input; it does not
recreate, move, attach or dispose terminals on startup.

## Research after the red regression

### microsoft/vscode#189431

problem: A persistent hidden terminal can be terminated after reload because VS Code only retains a process whose persistent interaction state has been established.

similarity: It documents the same `ptyService` interaction-state predicate that distinguishes ordinary untouched terminals from terminals that must survive a reload.

difference: That issue concerns a hidden extension-created terminal and a later grace-timer shutdown; this change concerns a visible tmux profile terminal and native process revival.

verdict: not same bug (strong confirmation that the interaction-state distinction is intentional).

### microsoft/vscode#327326

problem: Extensions lack a stable public terminal-session identity across native reload and process revival.

similarity: Terminal Sessions must recognize its existing tmux-backed terminal without creating a replacement after VS Code restores it.

difference: This branch uses the known profile launch arguments only while the terminal is originally opened; it does not attempt to solve stable cross-reload identity.

verdict: not same bug (related missing API, no replacement PR found).

## Candidate PR review

No upstream VS Code pull request was found that claims to alter the native
interaction-state persistence rule for this scenario. A broad local VS Code
experiment that serialized every untouched process was rejected because it
created a second tmux client after Reload Window. The correct scope is the
extension profile that knows the terminal is deliberately tmux-backed.
