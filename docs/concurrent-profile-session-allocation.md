# Concurrent persistent-profile session allocation

## Observed failure

During a Windows VS Code reload connected to ArchSurface over Remote SSH,
three terminals created through the Terminal Sessions persistent profile all
attached to `ts-d46fd9df-10`. The tmux snapshot reported that session with three
attached clients. Other native-restored terminals retained distinct sessions.

## Minimal reproduction

`test/concurrent-profile-allocation.test.js` calls the registered terminal
profile provider three times concurrently. Its fake tmux query yields once,
matching the asynchronous boundary in the real `listSessions` call.

On the unfixed `native-first` base, the test produces:

```text
actual:   ts-abcdef12-1, ts-abcdef12-1, ts-abcdef12-1
expected: ts-abcdef12-1, ts-abcdef12-2, ts-abcdef12-3
```

## Root cause

`provideTerminalProfile` performs allocation as a read followed later by a
write:

1. `nextSafeTabId` reads the current index.
2. It awaits `tmux.listSessions`.
3. `index.recordSession` records the chosen name.

VS Code is allowed to invoke a terminal profile provider concurrently. All
three invocations can therefore read the same index state before any invocation
reaches `recordSession`. The tmux command uses `new-session -A`, so duplicate
names attach every terminal to the same already-created session rather than
failing visibly.

## Fix boundary

This is a Terminal Sessions allocation race, not a VS Code restoration defect.
VS Code's concurrent profile requests are valid. The extension must make the
entire read/query/reserve operation atomic with respect to other profile
requests. Serializing only the index write or only the tmux query would leave
the stale-read window open. A failed allocation must also release the queue so
later profile requests are not permanently blocked.

This diagnosis branch intentionally contains no production fix.
