# Restored terminal live-tracking diagnosis

Problem: after VS Code restores a persistent terminal, a subsequent in-place
rename may not be recorded in `index.json`, so the custom name is lost later.

Cause: `TerminalTracker.maybeTrack` accepts only terminals whose public
`creationOptions.shellArgs` still contain the tmux `-s` or `-t` argument. VS
Code can expose trimmed creation options for a revived terminal, so startup and
`onDidOpenTerminal` both discard it permanently. Other commands already solve
this ambiguity with `resolveTmuxNameForTerminalLive`, which falls back to the
terminal process command line via `Terminal.processId`; the tracker does not.

Required fix: make tracker enrollment asynchronous and use the existing live
resolver. Schedule enrollment for both terminals present at activation and
terminals reported later by `onDidOpenTerminal`. Before inserting the result,
verify that the terminal has not closed while PID resolution was pending.
