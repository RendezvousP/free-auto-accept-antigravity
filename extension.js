const vscode = require('vscode');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');

let statusBarItem;
let ipcServer;

function activate(context) {
    console.log('AG Quantum Dashboard 9.9.12 Active');

    statusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
    statusBarItem.command = 'free-auto-accept.openSettings';
    statusBarItem.text = `$(rocket) SYNC`;
    statusBarItem.tooltip = 'AG Quantum: Open Dashboard';
    statusBarItem.show();
    context.subscriptions.push(statusBarItem);

    // Command: Open Dashboard
    let openSettings = vscode.commands.registerCommand('free-auto-accept.openSettings', () => {
        const panel = vscode.window.createWebviewPanel(
            'quantumDashboard',
            'AG Quantum Dashboard',
            vscode.ViewColumn.One,
            { enableScripts: true, retainContextWhenHidden: true }
        );
        panel.webview.html = getWebviewContent();
    });

    // Command: Toggle
    let toggle = vscode.commands.registerCommand('free-auto-accept.toggle', () => {
        vscode.window.showInformationMessage('Quantum Sync Toggled!');
    });

    context.subscriptions.push(openSettings, toggle);

    // Khởi tạo main_scripts nếu chưa có
    const scriptDir = path.join(context.extensionPath, 'main_scripts');
    if (!fs.existsSync(scriptDir)) {
        fs.mkdirSync(scriptDir);
    }
}

function getWebviewContent() {
    return `<!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <style>
            body { 
                background: linear-gradient(135deg, #020024 0%, #090979 35%, #00d4ff 100%);
                color: white; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
                height: 100vh; display: flex; justify-content: center; align-items: center; margin: 0;
            }
            .glass {
                background: rgba(255, 255, 255, 0.1);
                backdrop-filter: blur(20px);
                border-radius: 24px; border: 1px solid rgba(255, 255, 255, 0.2);
                padding: 50px; width: 400px; text-align: center;
                box-shadow: 0 8px 32px rgba(0,0,0,0.5);
            }
            h1 { font-weight: 300; letter-spacing: 2px; margin-bottom: 30px; }
            .btn {
                background: #00d4ff; color: #020024; border: none; padding: 15px 40px;
                border-radius: 50px; cursor: pointer; font-weight: bold; transition: 0.3s;
            }
            .btn:hover { transform: translateY(-3px); box-shadow: 0 5px 15px rgba(0,212,255,0.4); }
        </style>
    </head>
    <body>
        <div class="glass">
            <h1>FREE AUTO<br>ACCEPT</h1>
            <p>V9.9.12 ELITE STATUS</p>
            <button class="btn" onclick="sync()">FORCE SYSTEM SYNC</button>
        </div>
        <script>
            const vscode = acquireVsCodeApi();
            function sync() {
                vscode.postMessage({ command: 'sync' });
            }
        </script>
    </body>
    </html>`;
}

function deactivate() {}

module.exports = { activate, deactivate };
