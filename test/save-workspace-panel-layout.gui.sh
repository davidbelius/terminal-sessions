#!/usr/bin/env bash
set -euo pipefail

# End-to-end regression driver. The shared GUI harness creates three persistent
# panel terminals through the extension command, uses File > Save Workspace As,
# closes the test-owned VS Code process, reopens the resulting .code-workspace,
# and requires all three panel terminals to return.
: "${VSCODE_TS_GUI_HARNESS:?Set this to terminal-sessions-bidirectional-restart.sh}"
: "${VSCODE_TS_HANDOFF_BASE:?Use a fresh isolated test directory}"
: "${TERMINAL_SESSIONS_VSIX:?Point this at the VSIX built from this branch}"

export VSCODE_TS_TEST_MODE=save-workspace-panel-layout
export VSCODE_RESTART_MODE=graceful
exec "$VSCODE_TS_GUI_HARNESS" "${VSCODE_CDP_PORT:-19517}"
