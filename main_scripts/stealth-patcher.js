const fs = require('fs');
const path = require('path');

class StealthPatcher {
    constructor(log, appRoot) {
        this.log = log;
        this.appRoot = appRoot;
        this.tagStart = '<!-- AG-AUTO-START -->';
        this.tagEnd = '<!-- AG-AUTO-END -->';
    }

    async applyPatch() {
        const workbenchPath = this.getWorkbenchPath();
        if (!workbenchPath) throw new Error('Workbench not found');

        let html = fs.readFileSync(workbenchPath, 'utf8');
        if (html.includes(this.tagStart)) {
            this.log('[Stealth] Already patched');
            return;
        }

        const scriptPath = path.join(__dirname, '..', 'media', 'autoScript.js');
        // If media/autoScript.js doesn't exist, we might need a fallback or create it.
        // For now, let's assume it exists or we will recreate it.
        
        const injection = `\n${this.tagStart}\n<script src="https://localhost:48787/ag-auto.js" async></script>\n${this.tagEnd}\n`;
        // Optimization: Use a local proxy or simple script tag if needed.
        
        html = html.replace('</html>', `${injection}</html>`);
        fs.writeFileSync(workbenchPath, html, 'utf8');
        this.log('[Stealth] Patch applied to workbench.html');
    }

    getWorkbenchPath() {
        const candidates = [
            path.join(this.appRoot, 'out', 'vs', 'code', 'electron-browser', 'workbench', 'workbench.html'),
            path.join(this.appRoot, 'out', 'vs', 'code', 'electron-sandbox', 'workbench', 'workbench.html'),
            path.join(this.appRoot, 'out', 'vs', 'workbench', 'workbench.html')
        ];
        for (const p of candidates) {
            if (fs.existsSync(p)) return p;
        }
        return null;
    }
}

module.exports = { StealthPatcher };
