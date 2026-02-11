/**
 * Fetch quota/usage data from the Antigravity language server.
 * 
 * Approach (same as CodexBar):
 * 1. Primary: POST to GetUserStatus endpoint
 * 2. Fallback: POST to GetCommandModelConfigs endpoint
 * 3. Parse model configs for remainingFraction and resetTime
 * 4. Map models: Claude → Gemini Pro Low → Gemini Flash → fallback
 */
import * as https from 'https';
import * as http from 'http';
import { PortInfo } from './portDiscovery';
import { ModelQuota, QuotaData } from './types';

/** Make a Connect-protocol POST request */
function connectPost(
    port: number,
    path: string,
    csrfToken: string,
    useHttps: boolean,
    body: object
): Promise<any> {
    return new Promise((resolve, reject) => {
        const payload = JSON.stringify(body);

        const options = {
            hostname: '127.0.0.1',
            port,
            path,
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Codeium-Csrf-Token': csrfToken,
                'Connect-Protocol-Version': '1',
                'Content-Length': Buffer.byteLength(payload),
            },
            timeout: 10000,
            rejectUnauthorized: false,
        };

        const protocol = useHttps ? https : http;

        const req = protocol.request(options, (res) => {
            let data = '';
            res.on('data', (chunk: Buffer) => {
                data += chunk.toString();
            });
            res.on('end', () => {
                if (res.statusCode === 200) {
                    try {
                        resolve(JSON.parse(data));
                    } catch {
                        resolve(data);
                    }
                } else {
                    reject(new Error(`HTTP ${res.statusCode}: ${data.substring(0, 200)}`));
                }
            });
        });

        req.on('error', reject);
        req.on('timeout', () => {
            req.destroy();
            reject(new Error('Request timeout'));
        });

        req.write(payload);
        req.end();
    });
}

const REQUEST_BODY = {
    metadata: {
        ideName: 'antigravity',
        extensionName: 'antigravity',
        locale: 'en',
        ideVersion: 'unknown',
    },
};

/**
 * Parse a reset time value (ISO-8601 or epoch seconds)
 */
function parseResetTime(value: any): Date | null {
    if (!value) { return null; }

    if (typeof value === 'string') {
        const date = new Date(value);
        if (!isNaN(date.getTime())) { return date; }

        // Try parsing as numeric string (epoch seconds)
        const epoch = parseInt(value, 10);
        if (!isNaN(epoch)) { return new Date(epoch * 1000); }
    }

    if (typeof value === 'number') {
        // Assume epoch seconds if > 1e9
        if (value > 1e9) { return new Date(value * 1000); }
        return new Date(value);
    }

    return null;
}

/**
 * Map model label to a display priority.
 * Lower = higher priority.
 */
function modelPriority(label: string): number {
    const lower = label.toLowerCase();
    if (lower.includes('claude') && !lower.includes('thinking')) { return 1; }
    if (lower.includes('pro') && lower.includes('low')) { return 2; }
    if (lower.includes('gemini') && lower.includes('flash')) { return 3; }
    return 100;
}

/**
 * Map model label to a display name
 */
function modelDisplayLabel(label: string): string {
    const lower = label.toLowerCase();
    if (lower.includes('claude') && !lower.includes('thinking')) { return 'Claude'; }
    if (lower.includes('pro') && lower.includes('low')) { return 'Gemini Pro'; }
    if (lower.includes('gemini') && lower.includes('flash')) { return 'Gemini Flash'; }
    // Clean up the label
    return label
        .replace(/_/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase())
        .trim() || 'Unknown';
}

/**
 * Extract quota data from a GetUserStatus or GetCommandModelConfigs response
 */
function parseQuotaResponse(response: any): QuotaData {
    const models: ModelQuota[] = [];
    let accountEmail: string | null = null;
    let planName: string | null = null;

    // Try to extract from userStatus
    const userStatus = response?.userStatus || response;

    // Account info
    accountEmail = userStatus?.accountEmail || null;
    planName = userStatus?.planName || null;

    // Model configs
    const cascadeData = userStatus?.cascadeModelConfigData;
    const clientConfigs = cascadeData?.clientModelConfigs || [];

    for (const config of clientConfigs) {
        const quotaInfo = config?.quotaInfo;
        if (!quotaInfo) { continue; }

        const modelName = config?.modelName || config?.model || 'unknown';
        const label = config?.label || config?.displayName || modelName;
        const remainingFraction = typeof quotaInfo.remainingFraction === 'number'
            ? quotaInfo.remainingFraction
            : parseFloat(quotaInfo.remainingFraction) || 0;
        const resetTime = parseResetTime(quotaInfo.resetTime);

        models.push({
            modelName,
            label: modelDisplayLabel(label),
            remainingFraction,
            resetTime,
        });
    }

    // Sort by priority
    models.sort((a, b) => {
        const pa = modelPriority(a.label);
        const pb = modelPriority(b.label);
        return pa - pb;
    });

    // Find lowest remaining
    const lowestRemaining = models.length > 0
        ? models.reduce((min, m) => m.remainingFraction < min.remainingFraction ? m : min)
        : null;

    return {
        models,
        accountEmail,
        planName,
        fetchedAt: new Date(),
        lowestRemaining,
    };
}

/**
 * Fetch quota data from the Antigravity language server
 */
export async function fetchQuota(
    portInfo: PortInfo,
    csrfToken: string
): Promise<QuotaData> {
    const basePath = '/exa.language_server_pb.LanguageServerService';

    // Primary: GetUserStatus
    try {
        const response = await connectPost(
            portInfo.connectPort,
            `${basePath}/GetUserStatus`,
            csrfToken,
            portInfo.useHttps,
            REQUEST_BODY
        );
        const quota = parseQuotaResponse(response);
        if (quota.models.length > 0) {
            return quota;
        }
    } catch (err) {
        console.warn('[Token Guard] GetUserStatus failed, trying fallback:', err);
    }

    // Fallback: GetCommandModelConfigs
    try {
        const response = await connectPost(
            portInfo.connectPort,
            `${basePath}/GetCommandModelConfigs`,
            csrfToken,
            portInfo.useHttps,
            REQUEST_BODY
        );
        return parseQuotaResponse(response);
    } catch (err) {
        console.error('[Token Guard] GetCommandModelConfigs failed:', err);
        throw new Error('Failed to fetch quota from Antigravity language server');
    }
}
