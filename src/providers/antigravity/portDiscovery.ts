/**
 * Discover the Connect port for the Antigravity language server.
 * 
 * Approach:
 * 1. Run `lsof` to find all listening ports for the PID
 * 2. Probe ports + extension_server_port fallback
 * 3. FALLBACK: Scan ports [extension_server_port + 1 ... + 20] if detection fails
 *    (Commonly ports are assigned sequentially: 63178 -> 63179, 63180)
 */
import { exec } from 'child_process';
import { promisify } from 'util';
import * as https from 'https';
import * as http from 'http';
import { ProcessInfo } from './types';

const execAsync = promisify(exec);

/** Result of port discovery */
export interface PortInfo {
    connectPort: number;
    useHttps: boolean;
}

/**
 * Get all listening TCP ports for a given PID using lsof
 */
async function getListeningPorts(pid: number): Promise<number[]> {
    try {
        // Try /usr/sbin/lsof (standard macOS location) or just lsof
        const cmd = `/usr/sbin/lsof -nP -iTCP -sTCP:LISTEN -p ${pid} || lsof -nP -iTCP -sTCP:LISTEN -p ${pid}`;

        const { stdout } = await execAsync(cmd, {
            timeout: 2000,
        });

        const ports: Set<number> = new Set();
        const lines = stdout.split('\n');

        for (const line of lines) {
            // Matches: 127.0.0.1:63179 (LISTEN) or *:3000 (LISTEN)
            const portMatch = line.match(/:(\d+)\s+\(LISTEN\)/);
            if (portMatch) {
                ports.add(parseInt(portMatch[1], 10));
            }
        }

        return Array.from(ports);
    } catch (error) {
        console.warn('[Token Guard] lsof failed:', error);
        return [];
    }
}

/**
 * Probe a port to check if it responds to the Connect protocol
 */
function probePort(port: number, csrfToken: string, useHttps: boolean): Promise<boolean> {
    return new Promise((resolve) => {
        const payload = JSON.stringify({
            metadata: {
                ideName: 'antigravity',
                extensionName: 'antigravity',
                locale: 'en',
                ideVersion: 'unknown',
            },
        });

        const options = {
            hostname: '127.0.0.1',
            port,
            path: '/exa.language_server_pb.LanguageServerService/GetUnleashData',
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Codeium-Csrf-Token': csrfToken,
                'Connect-Protocol-Version': '1',
                'Content-Length': Buffer.byteLength(payload),
            },
            timeout: 1000, // Short timeout for probing
            rejectUnauthorized: false, // Self-signed certs are expected
        };

        const protocol = useHttps ? https : http;

        const req = protocol.request(options, (res) => {
            // We accept 200 OK (Connect success)
            if (res.statusCode === 200) {
                resolve(true);
            } else {
                // Any response means the port is open and talking HTTP, but maybe not Connect?
                // Actually 404 means "endpoint not found", so it IS an HTTP server but wrong path?
                // We strictly want 200 for "yes this is the Connect server"
                resolve(false);
            }
            res.resume(); // consume data to free memory
        });

        req.on('error', () => resolve(false));
        req.on('timeout', () => {
            req.destroy();
            resolve(false);
        });

        req.write(payload);
        req.end();
    });
}

/**
 * Discover the Connect port for the Antigravity language server
 */
export async function discoverPort(processInfo: ProcessInfo): Promise<PortInfo | null> {
    const candidates: Set<number> = new Set();

    // 1. Ports from lsof
    const lsofPorts = await getListeningPorts(processInfo.pid);
    lsofPorts.forEach(p => candidates.add(p));

    // 2. The announced extension port
    if (processInfo.extensionServerPort) {
        candidates.add(processInfo.extensionServerPort);

        // 3. Heuristic: Scan ports immediately following the extension port
        // Antigravity often binds ports sequentially (e.g. 63178 -> 63179, 63180)
        for (let i = 1; i <= 10; i++) {
            candidates.add(processInfo.extensionServerPort + i);
        }
    }

    const sortedCandidates = Array.from(candidates).sort((a, b) => a - b);
    console.log(`[Token Guard] Probing candidates: ${sortedCandidates.join(', ')}`);

    // Probe candidates
    // Try HTTPS first (preferred for local connect), then HTTP

    for (const port of sortedCandidates) {
        if (await probePort(port, processInfo.csrfToken, true)) {
            console.log(`[Token Guard] Found HTTPS Connect port: ${port}`);
            return { connectPort: port, useHttps: true };
        }
    }

    for (const port of sortedCandidates) {
        if (await probePort(port, processInfo.csrfToken, false)) {
            console.log(`[Token Guard] Found HTTP Connect port: ${port}`);
            return { connectPort: port, useHttps: false };
        }
    }

    return null;
}
