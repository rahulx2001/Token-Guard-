/**
 * Abstract provider interface — makes it easy to add new providers in the future.
 */
import { ProviderState, QuotaData } from './antigravity/types';

export interface Provider {
    /** Display name of this provider */
    readonly name: string;

    /** Check if this provider's language server is currently running */
    isAvailable(): Promise<boolean>;

    /** Fetch the current quota/usage data */
    fetchQuota(): Promise<QuotaData>;

    /** Get the full provider state */
    getState(): ProviderState;

    /** URL to manage/change the plan */
    getPlanUrl(): string;

    /** URL to switch/manage accounts */
    getAccountUrl(): string;
}
