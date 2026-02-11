/**
 * Status bar item that displays token usage at a glance.
 * 
 * Shows a shield icon with the lowest remaining percentage,
 * color-coded from green to red based on thresholds.
 */
import * as vscode from 'vscode';
import { ProviderState, ProviderStatus } from '../providers/antigravity/types';

export class StatusBarManager {
    private statusBarItem: vscode.StatusBarItem;

    constructor() {
        this.statusBarItem = vscode.window.createStatusBarItem(
            vscode.StatusBarAlignment.Left,
            100
        );
        this.statusBarItem.command = 'tokenGuard.showDashboard';
        this.statusBarItem.name = 'Token Guard';
        this.setDisconnected();
        this.statusBarItem.show();
    }

    /**
     * Update the status bar with the latest provider state
     */
    update(state: ProviderState): void {
        switch (state.status) {
            case ProviderStatus.Connected:
                this.setConnected(state);
                break;
            case ProviderStatus.Disconnected:
                this.setDisconnected();
                break;
            case ProviderStatus.Refreshing:
                this.setRefreshing();
                break;
            case ProviderStatus.Error:
                this.setError(state.lastError || 'Unknown error');
                break;
        }
    }

    private setConnected(state: ProviderState): void {
        const quota = state.quota;
        if (!quota || !quota.lowestRemaining) {
            this.statusBarItem.text = '$(shield) No Data';
            this.statusBarItem.backgroundColor = undefined;
            this.statusBarItem.tooltip = 'Token Guard: No quota data available';
            return;
        }

        const lowest = quota.lowestRemaining;
        const pct = Math.round(lowest.remainingFraction * 100);
        const icon = this.getIcon(pct);
        const color = this.getColor(pct);

        this.statusBarItem.text = `${icon} ${pct}%`;
        this.statusBarItem.color = color;
        this.statusBarItem.backgroundColor = pct <= 5
            ? new vscode.ThemeColor('statusBarItem.errorBackground')
            : pct <= 10
                ? new vscode.ThemeColor('statusBarItem.warningBackground')
                : undefined;

        // Build tooltip
        const tooltipLines = [
            `**Token Guard — ${state.name}**`,
            '',
        ];

        if (quota.planName) {
            tooltipLines.push(`Plan: ${quota.planName}`);
        }
        if (quota.accountEmail) {
            tooltipLines.push(`Account: ${quota.accountEmail}`);
        }

        tooltipLines.push('');

        for (const model of quota.models) {
            const modelPct = Math.round(model.remainingFraction * 100);
            const bar = this.makeProgressBar(modelPct);
            const resetStr = model.resetTime
                ? `resets ${this.formatTimeRemaining(model.resetTime)}`
                : '';
            tooltipLines.push(`${model.label}: ${bar} ${modelPct}% ${resetStr}`);
        }

        tooltipLines.push('');
        tooltipLines.push('_Click to open dashboard_');

        const tooltip = new vscode.MarkdownString(tooltipLines.join('\n'));
        tooltip.isTrusted = true;
        this.statusBarItem.tooltip = tooltip;
    }

    private setDisconnected(): void {
        this.statusBarItem.text = '$(shield) Offline';
        this.statusBarItem.color = new vscode.ThemeColor('disabledForeground');
        this.statusBarItem.backgroundColor = undefined;
        this.statusBarItem.tooltip = 'Token Guard: AI provider not detected. Click to open dashboard.';
    }

    private setRefreshing(): void {
        this.statusBarItem.text = '$(loading~spin) Checking...';
        this.statusBarItem.color = undefined;
        this.statusBarItem.backgroundColor = undefined;
    }

    private setError(error: string): void {
        this.statusBarItem.text = '$(shield) Error';
        this.statusBarItem.color = new vscode.ThemeColor('errorForeground');
        this.statusBarItem.backgroundColor = undefined;
        this.statusBarItem.tooltip = `Token Guard Error: ${error}`;
    }

    private getIcon(pct: number): string {
        if (pct > 50) { return '$(shield)'; }
        if (pct > 20) { return '$(warning)'; }
        if (pct > 10) { return '$(alert)'; }
        return '$(error)';
    }

    private getColor(pct: number): vscode.ThemeColor | string | undefined {
        if (pct > 50) { return new vscode.ThemeColor('testing.iconPassed'); }
        if (pct > 20) { return new vscode.ThemeColor('editorWarning.foreground'); }
        if (pct > 10) { return '#ff8c00'; } // orange
        return new vscode.ThemeColor('errorForeground');
    }

    private makeProgressBar(pct: number): string {
        const filled = Math.round(pct / 10);
        const empty = 10 - filled;
        return '█'.repeat(filled) + '░'.repeat(empty);
    }

    private formatTimeRemaining(resetTime: Date): string {
        const now = new Date();
        const diffMs = resetTime.getTime() - now.getTime();

        if (diffMs <= 0) { return 'now'; }

        const hours = Math.floor(diffMs / (1000 * 60 * 60));
        const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));

        if (hours > 24) {
            const days = Math.floor(hours / 24);
            return `in ${days}d ${hours % 24}h`;
        }
        if (hours > 0) {
            return `in ${hours}h ${minutes}m`;
        }
        return `in ${minutes}m`;
    }

    dispose(): void {
        this.statusBarItem.dispose();
    }
}
