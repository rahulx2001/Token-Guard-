/**
 * Type definitions for Token Guard providers
 */

/** Information about a detected language server process */
export interface ProcessInfo {
    pid: number;
    csrfToken: string;
    extensionServerPort?: number;
}

/** Quota info for a single model */
export interface ModelQuota {
    modelName: string;
    label: string;
    remainingFraction: number;
    resetTime: Date | null;
}

/** Aggregated quota data from a provider */
export interface QuotaData {
    models: ModelQuota[];
    accountEmail: string | null;
    planName: string | null;
    fetchedAt: Date;
    lowestRemaining: ModelQuota | null;
}

/** Provider connection status */
export enum ProviderStatus {
    Connected = 'connected',
    Disconnected = 'disconnected',
    Error = 'error',
    Refreshing = 'refreshing',
}

/** Full state snapshot for a provider */
export interface ProviderState {
    name: string;
    status: ProviderStatus;
    quota: QuotaData | null;
    lastError: string | null;
}
