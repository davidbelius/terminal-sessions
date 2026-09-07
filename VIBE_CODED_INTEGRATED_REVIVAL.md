# Vibe coded Terminal Sessions simplification: integrated revival candidate

Branch: `integration/native-first-all-fixes-revival-marker`.
Version: 0.22.2 (candidate, not yet accepted).

This combines the previously accepted concurrent-profile allocation and
restored-terminal live tracking fixes (`integration/native-first-all-fixes`,
ef8f4cd) with the independent native-revival marker
(`fix/mark-native-profile-terminals-for-revival`, 0c1ed25). Independent test,
diagnosis and fix branches are preserved. The marker-only 0.22.0 package
omitted the two accepted fixes; it must not replace this combined candidate
in final acceptance testing.

This vibe coded simplification depends on fixes for the apparent VS Code
terminal-restoration bugs. VS Code owns placement, names and restoration;
the extension supplies tmux wiring. After-reboot process resumability is
deliberately omitted. The marker does not recreate or move restored terminals.

The existing regressions run together, including actual concurrent allocation
and a behavioral marker test for configured/foreign prefixes and ordinary
shells. Required next gates: compilation, unit tests, versioned package,
local and Windows → Remote SSH GUI integration/stress with the complete VS
Code candidate, then the master workflow's fresh Windows freestyle gate.
Linux → Remote SSH remains user-disabled. No candidate pass is implied here.
