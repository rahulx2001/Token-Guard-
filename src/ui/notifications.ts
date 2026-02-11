/**
 * Free, native VS Code notifications for token usage warnings.
 * 
 * Uses vscode.window.showWarningMessage() — zero cost, no external services.
 * Each threshold fires only once per reset window to avoid spamming.
 */
import * as vscode from 'vscode';
import { QuotaData } from '../providers/antigravity/types';

export class NotificationManager {
    /** Track which thresholds have been fired for each reset window */
    private firedThresholds: Map<string, Set<number>> = new Map();

    /**
     * Check quota data against thresholds and notify if needed
     */
    async check(
        quota: QuotaData,
        thresholds: number[],
        onShowDashboard: () => void,
        onChangePlan: () => void
    ): Promise<void> {
        if (!quota.lowestRemaining) { return; }

        const model = quota.lowestRemaining;
        const pct = Math.round(model.remainingFraction * 100);

        // Create a key based on the reset window to track per-window notifications
        const resetKey = model.resetTime
            ? model.resetTime.toISOString()
            : 'unknown';

        if (!this.firedThresholds.has(resetKey)) {
            this.firedThresholds.set(resetKey, new Set());
        }
        const fired = this.firedThresholds.get(resetKey)!;

        // Check each threshold (descending order)
        const sortedThresholds = [...thresholds].sort((a, b) => b - a);

        for (const threshold of sortedThresholds) {
            if (pct <= threshold && !fired.has(threshold)) {
                fired.add(threshold);

                // Choose notification severity based on threshold
                if (threshold <= 5) {
                    await this.showCritical(model.label, pct, threshold, onShowDashboard, onChangePlan);
                } else if (threshold <= 10) {
                    await this.showWarning(model.label, pct, threshold, onShowDashboard, onChangePlan);
                } else {
                    await this.showInfo(model.label, pct, threshold, onShowDashboard, onChangePlan);
                }

                // Only fire the most relevant threshold (the first one matched)
                break;
            }
        }

        // Cleanup old reset windows
        this.cleanupOldWindows();
    }

    private async showCritical(
        modelLabel: string,
        pct: number,
        _threshold: number,
        onShowDashboard: () => void,
        onChangePlan: () => void
    ): Promise<void> {
        const result = await vscode.window.showErrorMessage(
            `🚨 Token Guard: ${modelLabel} is at ${pct}%! You're almost out of tokens.`,
            'View Dashboard',
            'Change Plan',
            'Dismiss'
        );

        this.handleAction(result, onShowDashboard, onChangePlan);
    }

    private async showWarning(
        modelLabel: string,
        pct: number,
        _threshold: number,
        onShowDashboard: () => void,
        onChangePlan: () => void
    ): Promise<void> {
        const result = await vscode.window.showWarningMessage(
            `⚠️ Token Guard: ${modelLabel} is at ${pct}% remaining.`,
            'View Dashboard',
            'Change Plan',
            'Dismiss'
        );

        this.handleAction(result, onShowDashboard, onChangePlan);
    }

    private async showInfo(
        modelLabel: string,
        pct: number,
        _threshold: number,
        onShowDashboard: () => void,
        onChangePlan: () => void
    ): Promise<void> {
        const result = await vscode.window.showWarningMessage(
            `📊 Token Guard: ${modelLabel} has ${pct}% tokens remaining.`,
            'View Dashboard',
            'Change Plan',
            'Dismiss'
        );

        this.handleAction(result, onShowDashboard, onChangePlan);
    }

    private handleAction(
        result: string | undefined,
        onShowDashboard: () => void,
        onChangePlan: () => void
    ): void {
        switch (result) {
            case 'View Dashboard':
                onShowDashboard();
                break;
            case 'Change Plan':
                onChangePlan();
                break;
            // 'Dismiss' or undefined = do nothing
        }
    }

    private cleanupOldWindows(): void {
        const now = new Date();
        for (const [key, _] of this.firedThresholds) {
            if (key === 'unknown') { continue; }
            try {
                const resetTime = new Date(key);
                if (resetTime.getTime() < now.getTime()) {
                    this.firedThresholds.delete(key);
                }
            } catch {
                // Keep it
            }
        }
    }

    /** Reset all notification states */
    reset(): void {
        this.firedThresholds.clear();
    }
}
