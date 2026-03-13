const http = require('http');
const url = require('url');

class IPCServer {
    constructor(log) {
        this.log = log;
        this.port = 48787;
        this.config = {
            enabled: true,
            scrollEnabled: true,
            clickPatterns: ["Allow", "Always Allow", "Run", "Keep Waiting", "Accept"],
            clickIntervalMs: 1000,
            scrollIntervalMs: 500
        };
        this.stats = {
            totalClicks: 0,
            byPattern: {}
        };
        this.server = null;
    }

    start() {
        this.server = http.createServer((req, res) => {
            const parsedUrl = url.parse(req.url, true);
            const path = parsedUrl.pathname;

            res.setHeader('Access-Control-Allow-Origin', '*');
            res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
            res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

            if (req.method === 'OPTIONS') {
                res.writeHead(204);
                res.end();
                return;
            }

            if (path === '/ag-config') {
                if (req.method === 'GET') {
                    res.writeHead(200, { 'Content-Type': 'application/json' });
                    res.end(JSON.stringify(this.config));
                } else if (req.method === 'POST') {
                    let body = '';
                    req.on('data', chunk => { body += chunk; });
                    req.on('end', () => {
                        try {
                            const newConfig = JSON.parse(body);
                            this.updateConfig(newConfig);
                            res.writeHead(200);
                            res.end('OK');
                        } catch (e) {
                            res.writeHead(400);
                            res.end('Invalid JSON');
                        }
                    });
                }
            } else if (path === '/ag-auto.js') {
                const fs = require('fs');
                const scriptPath = require('path').join(__dirname, 'ag-auto.js');
                if (fs.existsSync(scriptPath)) {
                    res.writeHead(200, { 'Content-Type': 'application/javascript' });
                    res.end(fs.readFileSync(scriptPath));
                } else {
                    res.writeHead(404);
                    res.end();
                }
            } else if (path === '/ag-status') {
                res.writeHead(200, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ config: this.config, stats: this.stats }));
            } else if (path === '/ag-log' && req.method === 'POST') {
                let body = '';
                req.on('data', chunk => { body += chunk; });
                req.on('end', () => {
                    try {
                        const data = JSON.parse(body);
                        if (data.type === 'click') {
                            this.stats.totalClicks++;
                            const p = data.pattern || 'Unknown';
                            this.stats.byPattern[p] = (this.stats.byPattern[p] || 0) + 1;
                        }
                        res.writeHead(200);
                        res.end('OK');
                    } catch (e) {
                        res.writeHead(400);
                        res.end('Error');
                    }
                });
            } else {
                res.writeHead(404);
                res.end();
            }
        });

        this.server.listen(this.port, '127.0.0.1', () => {
            this.log(`[IPC] Server running on port ${this.port}`);
        });

        this.server.on('error', (e) => {
            if (e.code === 'EADDRINUSE') {
                this.port++;
                this.server.listen(this.port, '127.0.0.1');
            }
        });
    }

    updateConfig(newConfig) {
        this.config = { ...this.config, ...newConfig };
        this.log(`[IPC] Config updated: ${JSON.stringify(this.config)}`);
    }

    stop() {
        if (this.server) this.server.close();
    }
}

module.exports = { IPCServer };
