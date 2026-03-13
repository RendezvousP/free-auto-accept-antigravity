const vscode = require('vscode');

// --- CONSTANTS ---
const GLOBAL_STATE_KEY = 'free-auto-accept-enabled';
const POLL_FREQUENCY = 1000;

// --- STATE ---
let isEnabled = true;
let pollTimer;
let statusBarItem;
let outputChannel;
let _settingsPanel = null;

// --- HANDLERS ---
let cdpHandler;
let relauncher;
let ipcServer;

function log(message) {
    try {
        const timestamp = new Date().toISOString().split('T')[1].split('.')[0];
        outputChannel ? outputChannel.appendLine(`[${timestamp}] ${message}`) : console.log(`[${timestamp}] ${message}`);
    } catch (e) { console.error(e); }
}

async function activate(context) {
    log('Quantum Engine: Ignition');
    
    outputChannel = vscode.window.createOutputChannel('Free Auto Accept');
    context.subscriptions.push(outputChannel);

    // 1. Register Commands
    context.subscriptions.push(
        vscode.commands.registerCommand('free-auto-accept.toggle', () => {
            log('[CMD] Toggle called');
            handleToggle(context);
        }),
        vscode.commands.registerCommand('free-auto-accept.relaunch', () => {
            log('[CMD] Relaunch called');
            handleRelaunch();
        }),
        vscode.commands.registerCommand('free-auto-accept.openSettings', () => {
            log('[CMD] Open Dashboard called');
            openSettingsPanel(context);
        })
    );

    // 2. Create Single Status Bar Item
    statusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
    statusBarItem.command = 'free-auto-accept.openSettings';
    context.subscriptions.push(statusBarItem);
    updateStatusBar();
    statusBarItem.show();

    // 3. Init State
    isEnabled = true;
    await context.globalState.update(GLOBAL_STATE_KEY, true);

    // 4. Load Core Modules
    try {
        const path = require('path');
        const { CDPHandler } = require('./main_scripts/cdp-handler');
        const { Relauncher } = require('./main_scripts/relauncher');
        const { IPCServer } = require('./main_scripts/ipc-server');
        const { StealthPatcher } = require('./main_scripts/stealth-patcher');

        cdpHandler = new CDPHandler(log);
        relauncher = new Relauncher(log);
        ipcServer = new IPCServer(log);
        ipcServer.start();

        const patcher = new StealthPatcher(log, vscode.env.appRoot);
        patcher.applyPatch().catch(e => log(`[Stealth] Patch error: ${e.message}`));

        if (process.platform === 'win32') {
            const { execFile } = require('child_process');
            const psPath = path.join(context.extensionPath, 'main_scripts', 'native-clicker.ps1');
            setInterval(() => {
                if (!isEnabled) return;
                execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-File', psPath], { timeout: 5000 }, (err, stdout) => {
                    if (stdout && stdout.trim() === 'CLICKED') log('[Native] Clicked');
                });
            }, 3000);
        }
    } catch (e) {
        log(`Core load fail: ${e.message}`);
    }

    startPolling();
    updateStatusBar();
    if (ipcServer) ipcServer.updateConfig({ enabled: isEnabled });
}

function updateStatusBar() {
    const status = isEnabled ? 'ON' : 'OFF';
    const icon = isEnabled ? '$(rocket)' : '$(circle-slash)';
    statusBarItem.text = `${icon} QUANTUM: ${status}`;
    statusBarItem.tooltip = 'Click to open QUANTUM DASHBOARD';
}

async function handleToggle(context) {
    isEnabled = !isEnabled;
    await context.globalState.update(GLOBAL_STATE_KEY, isEnabled);
    updateStatusBar();
    if (ipcServer) ipcServer.updateConfig({ enabled: isEnabled });
    if (isEnabled) startPolling(); else stopPolling();
}

async function handleRelaunch() {
    if (relauncher) await relauncher.ensureCDPAndRelaunch();
}

function openSettingsPanel(context) {
    if (_settingsPanel) {
        _settingsPanel.reveal(vscode.ViewColumn.One);
        return;
    }

    _settingsPanel = vscode.window.createWebviewPanel(
        'antigravitySettings',
        'AG QUANTUM DASHBOARD',
        vscode.ViewColumn.One,
        { enableScripts: true, retainContextWhenHidden: true }
    );

    _settingsPanel.onDidDispose(() => { _settingsPanel = null; });

    const updateWebview = () => {
        if (_settingsPanel) {
            _settingsPanel.webview.html = getSettingsHtml({ 
                ...ipcServer.config, 
                stats: ipcServer.stats,
                version: '9.9.12'
            });
        }
    };

    updateWebview();

    _settingsPanel.webview.onDidReceiveMessage(async (msg) => {
        if (msg.command === 'save') {
            ipcServer.updateConfig(msg.config);
            isEnabled = msg.config.enabled;
            updateStatusBar();
            if (isEnabled) startPolling(); else stopPolling();
        }
    });

    const timer = setInterval(updateWebview, 3000);
    _settingsPanel.onDidDispose(() => clearInterval(timer));
}

function getSettingsHtml(config) {
    const patterns = config.clickPatterns.join(', ');
    const stats = config.stats || { totalClicks: 0, byPattern: {} };
    const statsHtml = Object.entries(stats.byPattern).map(([p, c]) => {
        const percent = stats.totalClicks > 0 ? Math.round((c / stats.totalClicks) * 100) : 0;
        return `
        <div class="stat-row">
            <div class="stat-info"><span class="stat-label">${p}</span><span class="stat-value">${c}</span></div>
            <div class="stat-bar-bg"><div class="stat-bar-fill" style="width: ${percent}%;"></div></div>
        </div>`;
    }).join('');

    return `<!DOCTYPE html>
<html lang="vi">
<head>
    <style>
        :root { --p: #00f2fe; --s: #4facfe; --gl: rgba(255,255,255,0.05); }
        body { font-family: sans-serif; background: #0b0e14; color: #fff; padding: 40px; display: flex; justify-content: center; }
        .app { width: 100%; max-width: 800px; display: grid; grid-template-columns: 320px 1fr; gap: 20px; }
        .card { background: var(--gl); backdrop-filter: blur(20px); border: 1px solid rgba(255,255,255,0.1); border-radius: 20px; padding: 25px; }
        h1 { font-size: 20px; background: linear-gradient(to right, #00f2fe, #4facfe); -webkit-background-clip: text; -webkit-text-fill-color: transparent; margin: 0 0 20px 0; }
        .group { margin-bottom: 20px; }
        label { font-size: 12px; color: #888; display: block; margin-bottom: 8px; }
        input, textarea { width: 100%; background: #000; border: 1px solid #333; border-radius: 8px; color: #fff; padding: 10px; box-sizing: border-box; }
        .btn { background: linear-gradient(to right, #00f2fe, #4facfe); color: #000; border: none; padding: 12px; border-radius: 10px; width: 100%; font-weight: bold; cursor: pointer; margin-top: 10px; }
        .stat-row { margin-bottom: 15px; }
        .stat-info { display: flex; justify-content: space-between; font-size: 12px; margin-bottom: 5px; }
        .stat-bar-bg { height: 4px; background: #222; border-radius: 2px; }
        .stat-bar-fill { height: 100%; background: var(--p); border-radius: 2px; transition: 1s; }
    </style>
</head>
<body>
    <div class="app">
        <div class="card">
            <h1>QUANTUM CORE</h1>
            <div class="group">
                <label>MASTER TOGGLE</label>
                <input type="checkbox" id="enabled" ${config.enabled ? 'checked' : ''} style="width: auto;">
            </div>
            <div class="group">
                <label>CLICK PATTERNS (comma separated)</label>
                <textarea id="patterns" rows="3">${patterns}</textarea>
            </div>
            <button class="btn" onclick="save()">APPLY SYNC</button>
        </div>
        <div class="card">
            <h1>ANALYTICS</h1>
            <div style="font-size: 40px; font-weight: bold; margin-bottom: 20px;">${stats.totalClicks}</div>
            <div class="stats-list">${statsHtml}</div>
        </div>
    </div>
    <script>
        const vscode = acquireVsCodeApi();
        function save() {
            const config = {
                enabled: document.getElementById('enabled').checked,
                clickPatterns: document.getElementById('patterns').value.split(',').map(s=>s.trim()).filter(s=>s),
                clickIntervalMs: 1000,
                scrollIntervalMs: 500,
                scrollEnabled: true
            };
            vscode.postMessage({ command: 'save', config });
        }
    </script>
</body> </html>`;
}

async function startPolling() {
    if (pollTimer) clearInterval(pollTimer);
    syncSessions();
    pollTimer = setInterval(() => { if (isEnabled) syncSessions(); }, POLL_FREQUENCY);
}

async function stopPolling() {
    if (pollTimer) clearInterval(pollTimer);
    if (cdpHandler) await cdpHandler.stop();
}

async function syncSessions() {
    if (cdpHandler) await cdpHandler.start({ isPro: true, isBackgroundMode: true, pollInterval: POLL_FREQUENCY, ide: 'antigravity' });
}

function deactivate() { stopPolling(); }

module.exports = { activate, deactivate };
