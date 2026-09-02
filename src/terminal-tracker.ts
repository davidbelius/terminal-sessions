import * as vscode from 'vscode';
import { SessionIndex } from './session-manager';
import { parseSessionName } from './workspace-id';
import { getConfig } from './config';
import { resolveTmuxNameForTerminalLive } from './profile-provider';

interface TrackedInfo {
  sessionName: string;
  workspaceHash: string;
  lastSeenName: string;
}

/**
 * Watches all persistent terminals for name changes (from tab right-click → Rename)
 * and saves the new name as the session label in our index so it survives restart.
 */
export class TerminalTracker implements vscode.Disposable {
  private tracked = new Map<vscode.Terminal, TrackedInfo>();
  private interval: NodeJS.Timeout | undefined;
  private disposables: vscode.Disposable[] = [];

  constructor(private index: SessionIndex) {
    this.disposables.push(
      vscode.window.onDidOpenTerminal(t => void this.maybeTrack(t)),
      vscode.window.onDidCloseTerminal(t => this.tracked.delete(t)),
    );
    for (const t of vscode.window.terminals) void this.maybeTrack(t);
  }

  start(): void {
    this.interval = setInterval(() => this.checkRenames(), 3000);
  }

  dispose(): void {
    if (this.interval) clearInterval(this.interval);
    this.disposables.forEach(d => d.dispose());
    this.tracked.clear();
  }

  private async maybeTrack(terminal: vscode.Terminal): Promise<void> {
    const opts = terminal.creationOptions;
    if (!opts || typeof opts !== 'object') return;
    // ExtensionTerminalOptions has `pty` field, skip those
    if ('pty' in opts) return;
    const cfg = getConfig();
    const sessionName = await resolveTmuxNameForTerminalLive(terminal, this.index, cfg.sessionPrefix);
    // PID resolution is asynchronous. Do not resurrect tracking for a terminal
    // that closed while its process command line was being inspected.
    if (!vscode.window.terminals.includes(terminal)) return;
    if (!sessionName) return;
    if (!sessionName.startsWith(`${cfg.sessionPrefix}-`)) return;
    const parsed = parseSessionName(sessionName, cfg.sessionPrefix);
    if (!parsed) return;
    this.tracked.set(terminal, {
      sessionName,
      workspaceHash: parsed.hash,
      lastSeenName: terminal.name,
    });
  }

  private checkRenames(): void {
    const cfg = getConfig();
    for (const [term, info] of this.tracked) {
      if (term.name === info.lastSeenName) continue;
      const parsed = parseSessionName(info.sessionName, cfg.sessionPrefix);
      const newLabel = this.extractLabel(term.name, parsed?.tabId);
      if (newLabel) {
        this.index.setSessionLabel(info.workspaceHash, info.sessionName, newLabel);
      }
      info.lastSeenName = term.name;
    }
  }

  private extractLabel(displayName: string, tabId?: number): string {
    // Strip our own "Persistent: " / "Attached: " prefix if present so label stores only user intent.
    let label = displayName.replace(/^(Persistent|Attached):\s*/i, '').trim();
    // Strip the trailing "#<tabId>" the extension itself appends when it builds the
    // tab name (defaultTermName). Without this, an in-place tab rename re-saves the
    // suffix into the label and displayName doubles it ("api-v2 #3 #3"). Only strip
    // when the number matches THIS session's own tabId so a user's own trailing "#7"
    // on an unrelated tab survives.
    if (tabId !== undefined) {
      label = label.replace(new RegExp(`\\s*#${tabId}$`), '').trim();
    }
    return label;
  }
}
