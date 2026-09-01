'use strict';

const vscode = require('vscode');

function activate(context) {
  context.subscriptions.push(vscode.commands.registerCommand(
    'terminalSessionsTest.createConcurrent',
    async () => {
      const count = Number(process.env.TERMINAL_SESSIONS_TEST_COUNT || 8);
      await Promise.all(Array.from({ length: count }, () =>
        vscode.commands.executeCommand('workbench.action.terminal.new')));
    },
  ));
}

exports.activate = activate;
