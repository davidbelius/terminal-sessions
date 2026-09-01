#!/usr/bin/env bash
set -euo pipefail

port=${1:-19623}
count=${CONCURRENT_PROFILE_COUNT:-8}
base=${CONCURRENT_PROFILE_BASE:-$HOME/terminal-sessions-concurrent-profile-stress-$(date +%Y%m%d-%H%M%S)}
binary=${VSCODE_BINARY:?Set VSCODE_BINARY to the packaged code-oss executable}
vsix=${TERMINAL_SESSIONS_VSIX:?Set TERMINAL_SESSIONS_VSIX to the packaged extension}
driver_vsix=${CONCURRENT_DRIVER_VSIX:?Set CONCURRENT_DRIVER_VSIX to the packaged test driver}
driver=${VSCODE_CDP_DRIVER:-$HOME/vscode-source-terminal-restore-test/cdp_driver.py}
profile=$base/user-data
extensions=$base/extensions
workspace=$base/workspace
test_home=$base/home
prefix=concurrenttest

export DISPLAY=${DISPLAY:-:2}
export XAUTHORITY=${XAUTHORITY:-$HOME/.Xauthority}
export TERMINAL_SESSIONS_TEST_COUNT=$count

mkdir -p "$profile/User" "$extensions" "$workspace" "$test_home" "$base/artifacts"
printf '# concurrent profile allocation stress\n' >"$workspace/README.md"
printf '%s\n' \
  '{' \
  '  "terminal.integrated.defaultProfile.linux": "Persistent Session",' \
  '  "terminal.integrated.enablePersistentSessions": true,' \
  '  "terminal.integrated.persistentSessionReviveProcess": "onExitAndWindowClose",' \
  "  \"terminalSessions.sessionPrefix\": \"$prefix\"," \
  '  "terminalSessions.pruneAfterDays": 0,' \
  '  "security.workspace.trust.enabled": false,' \
  '  "update.mode": "none"' \
  '}' >"$profile/User/settings.json"

HOME="$test_home" "$binary" --user-data-dir="$profile" --extensions-dir="$extensions" \
  --install-extension "$vsix" --force
HOME="$test_home" "$binary" --user-data-dir="$profile" --extensions-dir="$extensions" \
  --install-extension "$driver_vsix" --force

launch() {
  HOME="$test_home" nohup "$binary" --log=trace --disable-updates --no-proxy-server \
    --user-data-dir="$profile" --extensions-dir="$extensions" \
    --remote-debugging-address=127.0.0.1 --remote-debugging-port="$port" \
    --new-window "$workspace" >"$base/artifacts/launch.log" 2>&1 </dev/null &
  launch_pid=$!
  local ready=false
  for _ in $(seq 1 400); do
    if curl --max-time 1 -fsS "http://127.0.0.1:$port/json/version" >/dev/null 2>&1; then
      ready=true
      break
    fi
    sleep .05
  done
  [[ $ready == true ]] || {
    printf 'FAIL: VS Code did not expose DevTools port %s\n' "$port" |
      tee -a "$base/artifacts/results.log"
    return 1
  }
  sleep 4
}

stop() {
  ps -u "$(id -u)" -o pid=,args= | awk -v profile="$profile" \
    'index($0, "--user-data-dir=" profile) {print $1}' |
    xargs -r kill -KILL 2>/dev/null || true
  fuser -k "$port/tcp" >/dev/null 2>&1 || true
}
trap stop EXIT

session_names() {
  [[ -f "$test_home/.terminal-sessions/index.json" ]] || return 0
  jq -r '[.workspaces[]?.sessions | keys[]] | sort | .[]' \
    "$test_home/.terminal-sessions/index.json"
}

live_count() {
  tmux list-sessions -F '#{session_name}' 2>/dev/null |
    grep -c "^$prefix-" || true
}

run_concurrent_command() {
  local title='Stress: Create Concurrent Default Terminals'
  local opened=false
  "$driver" --port "$port" shortcut escape >/dev/null 2>&1 || true
  for _ in 1 2 3; do
    "$driver" --port "$port" shortcut f1
    sleep .3
    if "$driver" --port "$port" eval \
      '!!document.querySelector(".quick-input-widget")?.offsetParent' 2>/dev/null |
      grep -q '"value": true'; then
      opened=true
      break
    fi
  done
  [[ $opened == true ]] || {
    printf 'FAIL: command palette did not open\n' | tee -a "$base/artifacts/results.log"
    return 1
  }
  "$driver" --port "$port" type "$title"
  sleep 1
  "$driver" --port "$port" clicktext "$title" >/dev/null 2>&1 || {
    "$driver" --port "$port" eval \
      '[...document.querySelectorAll(".quick-input-list .monaco-list-row")].map(e=>e.textContent.trim())' \
      >"$base/artifacts/command-results.json" 2>&1 || true
    "$driver" --port "$port" shortcut enter
  }
}

assert_distinct() {
  local phase=$1 indexed live duplicates
  indexed=$(session_names | wc -l)
  live=$(live_count)
  duplicates=$(session_names | sort | uniq -d)
  printf '%s indexed=%s live=%s\n' "$phase" "$indexed" "$live" |
    tee -a "$base/artifacts/results.log"
  [[ -z "$duplicates" && "$indexed" -eq "$count" && "$live" -eq "$count" ]] || {
    printf 'FAIL: expected %s distinct indexed/live sessions; duplicates=%s\n' \
      "$count" "${duplicates:-none}" | tee -a "$base/artifacts/results.log"
    HOME="$test_home" tmux list-sessions -F \
      'name=#{session_name} clients=#{session_attached}' >"$base/artifacts/tmux.txt" 2>&1 || true
    exit 1
  }
}

stop
launch
run_concurrent_command
for _ in $(seq 1 100); do
  [[ -f "$test_home/.terminal-sessions/index.json" ]] &&
    [[ $(session_names | wc -l) -eq "$count" ]] &&
    [[ $(live_count) -eq "$count" ]] && break
  sleep .1
done
assert_distinct before-hard-restart

stop
launch
sleep 3
assert_distinct after-hard-restart
printf 'PASS: concurrent profile creation retained %s distinct sessions\n' "$count" |
  tee -a "$base/artifacts/results.log"
printf 'artifacts=%s\n' "$base"
