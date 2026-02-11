/**
 * Antigravity provider — orchestrates process detection, port discovery, and quota fetching.
 */
import { Provider } from '../provider';
import { detectProcess } from './processDetector';
import { discoverPort, PortInfo } from './portDiscovery';
import { fetchQuota } from './quotaFetcher';
import { ProcessInfo, ProviderState, ProviderStatus, QuotaData } from './types';

export class AntigravityProvider implements Provider {
    readonly name = 'Antigravity';

    private processInfo: ProcessInfo | null = null;
    private portInfo: PortInfo | null = null;
    private state: ProviderState = {
        name: 'Antigravity',
        status: ProviderStatus.Disconnected,
        quota: null,
        lastError: null,
    };

    async isAvailable(): Promise<boolean> {
        const proc = await detectProcess();
        return proc !== null;
    }

    async fetchQuota(): Promise<QuotaData> {
        this.state.status = ProviderStatus.Refreshing;

        try {
            // Step 1: Detect the process
            this.processInfo = await detectProcess();
            if (!this.processInfo) {
                this.state.status = ProviderStatus.Disconnected;
                this.state.lastError = 'Antigravity language server not running';
                throw new Error(this.state.lastError);
            }

            // Step 2: Discover the connect port
            this.portInfo = await discoverPort(this.processInfo);
            if (!this.portInfo) {
                this.state.status = ProviderStatus.Error;
                this.state.lastError = 'Could not find a working Connect port';
                throw new Error(this.state.lastError);
            }

            // Step 3: Fetch quota data
            const quota = await fetchQuota(this.portInfo, this.processInfo.csrfToken);

            this.state.status = ProviderStatus.Connected;
            this.state.quota = quota;
            this.state.lastError = null;

            return quota;
        } catch (error: any) {
            if (this.state.status === ProviderStatus.Refreshing) {
                this.state.status = ProviderStatus.Error;
            }
            this.state.lastError = error.message || 'Unknown error';
            throw error;
        }
    }

    getState(): ProviderState {
        return { ...this.state };
    }

    getPlanUrl(): string {
        return 'https://codeium.com/pricing';
    }

    getAccountUrl(): string {
        return 'https://codeium.com/profile';
    }
}
