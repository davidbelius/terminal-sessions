#!/usr/bin/env bash
set -euo pipefail

# GUI regression for a Windows VS Code client connected to a Linux Remote-SSH
# workspace. This deliberately delegates all visible interaction to the shared
# mouse/keyboard harness; no extension command or workbench service is invoked
# internally.
#
# Required environment:
#   TERMINAL_SESSIONS_GUI_HARNESS  terminal-sessions-bidirectional-restart.sh
#   VSCODE_EXTERNAL_LAUNCH         Windows GUI launch hook
#   VSCODE_EXTERNAL_KILL           scoped Windows GUI stop hook
#   VSCODE_EXTERNAL_PUSH_SETTINGS  Windows profile settings hook
#
# The regression is red when the final close/reopen restores fewer than the two
# panel terminals and one terminal editor created before Save Workspace As.

: "${TERMINAL_SESSIONS_GUI_HARNESS:?Set this to terminal-sessions-bidirectional-restart.sh}"
: "${VSCODE_EXTERNAL_LAUNCH:?Set the Windows GUI launch hook}"
: "${VSCODE_EXTERNAL_KILL:?Set the Windows GUI stop hook}"
: "${VSCODE_EXTERNAL_PUSH_SETTINGS:?Set the Windows settings hook}"

# Do not inherit a VSCODE_CDP_DRIVER value retained in a long-lived tmux
# server's global environment.  That can point into a deleted earlier test
# profile and make a connected GUI look permanently unavailable.
export VSCODE_CDP_DRIVER=${TERMINAL_SESSIONS_CDP_DRIVER:-"$(dirname "$TERMINAL_SESSIONS_GUI_HARNESS")/cdp_driver.py"}
export VSCODE_TS_TEST_MODE=exact-gui-workflow
export VSCODE_RESTART_MODE=graceful
export VSCODE_SKIP_CLIENT_SETUP=${VSCODE_SKIP_CLIENT_SETUP:-true}
export VSCODE_TS_COUNT_TMUX_DIRECTLY=${VSCODE_TS_COUNT_TMUX_DIRECTLY:-true}
export VSCODE_TS_HANDOFF_BASE=${VSCODE_TS_HANDOFF_BASE:-$HOME/terminal-sessions-windows-remote-mixed-close-reopen}

exec "$TERMINAL_SESSIONS_GUI_HARNESS" "${VSCODE_TEST_PORT:-19640}"
