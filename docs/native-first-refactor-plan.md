# Native-first restoration refactor plan

## Objective

Let VS Code own terminal process and layout restoration while tmux owns process
survival. Terminal Sessions observes native restored terminals and creates or
attaches terminals only in direct response to a user action.

After a machine or WSL reboot, VS Code may recreate a terminal from its saved
launch configuration. Terminal Sessions will not reconstruct missing tmux
sessions from its index or inject AI resume commands during startup.

## Required invariants

1. Never dispose a native restored terminal automatically.
2. Never create a replacement while native restoration may still be pending.
3. Missing `creationOptions.shellArgs` does not mean a terminal is disconnected.
4. A terminal and tmux session must be matched using more than one signal when
   the result is ambiguous.
5. Native terminal position, editor group, tab order, splits and focus belong to
   VS Code and must remain untouched.
6. Startup must not recreate a tmux session that no longer exists merely because
   the extension index remembers it.
7. Explicit Attach, Start, Restart and New Persistent Terminal commands remain
   allowed to create terminals or sessions.
8. Ambiguous state is reported and preserved, not repaired destructively.

## Scope

### Keep

- Persistent Session terminal profile and tmux launch command
- workspace-scoped tmux naming
- session index and metadata
- sidebar/status bar
- explicit creation, attach, stop, start, restart, kill and prune commands
- naming, grouping, icons and colors
- agent observation, notifications, transcripts and manual resume commands
- detached-session picker
- local Linux, WSL and Remote-SSH operation

### Remove from automatic startup

- rebuilding tmux sessions from index after reboot
- automatic AI conversation assignment/resume after reboot
- settlement timers and startup detached-session prompts
- every automatic terminal create, attach, show, move and dispose operation

### Strict startup boundary

Activation registers the tmux-backed terminal profile, commands and read-only
observers. It does not perform restoration or reconciliation. The profile wires
tmux into a terminal at original creation; VS Code subsequently persists and
replays that launch configuration while restoring its native layout.
- disposing ghost terminals and recreating them in the terminal panel
- treating absent restored shell arguments as proof of disconnection
- attaching every apparently detached tmux session after a fixed 1.5-second delay

### Remove or demote

- `Terminal Sessions: Recreate Sessions from Index (after reboot)`
- reboot-recovery marketing and settings text
- the current destructive implementation of `Re-attach All Ghost Terminals`

Stop/Start remains separate: a user explicitly requesting Start may recreate a
stopped session.

## Proposed architecture

### 1. Native restoration observer

Add `src/native-reconciler.ts`. It observes rather than mutates:

- `vscode.window.terminals`
- `onDidOpenTerminal`
- `onDidCloseTerminal`
- `onDidChangeActiveTerminal`
- `Terminal.processId`
- current workspace/index entries
- live tmux sessions and clients

Reconciliation is event-driven with a quiet-period timer. Each relevant event
restarts a short debounce. A maximum startup deadline prevents indefinite
waiting. Suggested defaults:

```text
debounce:             500 ms
local startup limit:   8 s
remote startup limit: 20 s
```

The limits control when detached-session prompts are allowed; they never trigger
destructive repair.

### 2. Matching pipeline

For every VS Code terminal, gather evidence in this order:

1. Fresh `creationOptions.shellArgs` containing `-s` or `-t`.
2. Managed terminal title suffix (`#<tabId>`) plus current workspace hash/index.
3. `Terminal.processId` and the live process command line.
4. tmux client PID/TTY/session information.
5. Unique remaining candidate within the current workspace.

Produce one of:

```text
matched       one VS Code terminal ↔ one indexed/live tmux session
pending       native process restoration has not settled
unmanaged     ordinary non-Terminal-Sessions terminal
ambiguous     multiple plausible sessions
dead          native tab exists but no live/revivable process was observed
```

Matching must be one-to-one. A low-confidence or conflicting match remains
ambiguous.

### 3. Adoption

For a matched terminal:

- register it with the tracker/status/sidebar;
- update last-attached/last-active metadata;
- verify that the expected tmux session is attached;
- leave the terminal object and UI placement untouched.

No `createTerminal`, `dispose`, `show` or editor-moving command is used during
adoption.

### 4. Detached sessions

Only after the reconciliation deadline may a live tmux session with no matched
native terminal be classified as detached.

Retain the existing policy, but rename it for clarity:

```jsonc
"terminalSessions.restoreDetachedSessions": "ask"
```

Values remain `auto`, `ask`, and `off`. Migration reads the old
`terminalSessions.autoRestore` value when the new setting is unset.

- `off`: leave detached sessions in the sidebar.
- `ask`: offer Attach All / Pick / Ignore.
- `auto`: create terminal tabs only for confirmed unmatched live sessions.

Default should be `ask` during initial rollout. Native restored candidates are
never included in this list.

### 5. Failed native revival

The first version will not attempt automatic in-place repair.

Expose an explicit command:

```text
Terminal Sessions: Diagnose/Repair Restored Terminals
```

It displays the match evidence and offers, per terminal:

- wait/rescan;
- run VS Code's Relaunch Active Terminal command in place (experimental);
- attach the tmux session in a new terminal;
- leave unchanged.

No fallback disposes the native tab automatically. In-place relaunch should be
added only after local, WSL and Remote-SSH tests show it targets the correct tab
reliably.

### 6. Reboot behavior

When the tmux server is gone:

- If VS Code revives a saved Persistent Session terminal, its saved
  `tmux new-session -A` command may create a fresh session in the original
  creation folder. The reconciler adopts it after it appears.
- If an index entry has no native terminal and no live tmux session, display it
  as unavailable/stopped history. Do not create it automatically.
- Do not inject `claude --resume`, `codex resume`, or another AI command.

The retained tab name is sufficient for the user to choose a directory and
start `ai-container` manually.

## Implementation sequence

### Phase 1: establish a testable baseline

1. Record current behavior for local Linux and Remote-SSH using the isolated
   ArchSurface setup.
2. Add a small pure model for terminal/session observations so reconciliation
   rules can be unit tested without launching VS Code.
3. Add Node-based tests and scripts (`test`, `test:unit`) to `package.json`.

### Phase 2: stop destructive startup restoration

1. Remove the startup call to `maybeOfferRestore`.
2. Do not call `maybePromptResume` at a fixed 1.5-second point.
3. Register the native reconciler and let it control when detached sessions are
   eligible for prompting.
4. Keep old manual commands temporarily for comparison, but ensure none run on
   activation.

### Phase 3: implement matching and adoption

1. Extract the existing shell-argument, title and PID matching helpers into a
   matcher module.
2. Add tmux client PID/TTY inspection.
3. Implement one-to-one confidence-scored matching.
4. Feed adopted mappings into `TerminalTracker`, sidebar refresh and agent
   ownership tracking.
5. Add diagnostic logging guarded by `terminalSessions.debugNativeRestore`.

### Phase 4: detached-session policy

1. Add `restoreDetachedSessions` and compatibility migration.
2. Prompt only after reconciliation settles.
3. Recheck state immediately before creating each requested attachment to avoid
   races with late native revival.
4. Make attachment idempotent: never open a second terminal when a match or live
   client appeared since the prompt.

### Phase 5: remove reboot reconstruction

1. Remove `src/restore.ts` and its imports once no command depends on it.
2. Remove the Recreate Sessions from Index command and contribution metadata.
3. Remove reboot AI-resume planning code that is not shared by explicit
   Stop/Start/Restart.
4. Preserve index metadata and explicit agent-resume features.
5. Update README, changelog and setting descriptions.

### Phase 6: optional explicit repair

1. Add the diagnostic/repair command.
2. Test in-place relaunch on a single selected terminal.
3. Keep new-terminal attachment as an explicit fallback.
4. Do not add automatic disposal/replacement.

## Test matrix

For every scenario, verify tab location/order, tmux identity, process survival,
sidebar count and absence of duplicates.

| Host path | Restart type | Placement |
|---|---|---|
| Linux local | Reload Window | panel and editor |
| Linux local | full VS Code exit/reopen | panel and editor |
| Windows → WSL | full VS Code exit/reopen | panel and editor |
| Windows → WSL | `wsl --shutdown` then reopen | panel and editor |
| VS Code Linux → Remote-SSH | reload | panel and editor |
| VS Code Linux → Remote-SSH | client exit/reopen | panel and editor |
| Remote-SSH | temporary disconnect/slow revival | panel and editor |

Also cover:

- drag/reorder terminal among document tabs;
- move terminal between panel and editor;
- multiple editor groups;
- renamed terminal;
- duplicate human-readable labels;
- deliberately closed tab with surviving tmux session;
- late native attachment after 2, 5 and 15 seconds;
- missing tmux server after reboot;
- stale index entry;
- extension disabled during one restart and re-enabled later.

## Acceptance criteria

1. A terminal moved into an editor document tab returns to the same native
   position after restart and remains the terminal associated with its tmux
   session.
2. No duplicate terminal is created during normal native revival.
3. No native restored terminal is automatically disposed.
4. A deliberately detached live tmux session remains attachable from the
   sidebar.
5. Reboot does not trigger automatic index reconstruction or AI resume.
6. Local Linux, WSL and Remote-SSH pass the restart matrix.
7. Ambiguous matches are visible in diagnostics and never repaired
   destructively.
8. Existing index data and explicit session-management commands continue to
   work.

## Rollout

1. Develop on the `native-first` branch under a distinct prerelease version.
2. Package a VSIX and test with an isolated VS Code profile first.
3. Run the ArchSurface local and Remote-SSH matrix.
4. Install into the user's WSL profile only after isolated tests pass.
5. Keep the upstream extension/index data backed up before replacing it.
