/**
 * Detect the Antigravity language server process running locally.
 * 
 * Approach (same as CodexBar):
 * 1. Run `ps -ax -o pid=,command=`
 * 2. Find processes matching `language_server_macos` with Antigravity markers
 * 3. Extract `--csrf_token` and `--extension_server_port` from CLI flags
 */
import { exec } from 'child_process';
import { promisify } from 'util';
import { ProcessInfo } from './types';

const execAsync = promisify(exec);

/**
 * Detect the Antigravity language server process
 * @returns ProcessInfo if found, null otherwise
 */
export async function detectProcess(): Promise<ProcessInfo | null> {
    try {
        const { stdout } = await execAsync('ps -ax -o pid=,command=', {
            timeout: 5000,
            maxBuffer: 1024 * 1024,
        });

        const lines = stdout.split('\n');

        for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed) { continue; }

            // Match Antigravity language server process
            const isLanguageServer = trimmed.includes('language_server_macos');
            const isAntigravity =
                trimmed.includes('--app_data_dir antigravity') ||
                trimmed.includes('/antigravity/');

            if (!isLanguageServer || !isAntigravity) { continue; }

            // Extract PID (first whitespace-delimited token)
            const pidMatch = trimmed.match(/^\s*(\d+)\s/);
            if (!pidMatch) { continue; }
            const pid = parseInt(pidMatch[1], 10);

            // Extract CSRF token
            const csrfMatch = trimmed.match(/--csrf_token\s+(\S+)/);
            if (!csrfMatch) { continue; }
            const csrfToken = csrfMatch[1];

            // Extract extension server port (optional)
            const portMatch = trimmed.match(/--extension_server_port\s+(\d+)/);
            const extensionServerPort = portMatch
                ? parseInt(portMatch[1], 10)
                : undefined;

            return { pid, csrfToken, extensionServerPort };
        }

        return null;
    } catch (error) {
        console.error('[Token Guard] Process detection error:', error);
        return null;
    }
}
