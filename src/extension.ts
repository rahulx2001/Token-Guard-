/**
 * Token Guard — AI Token Usage Monitor
 * 
 * Main extension entry point.
 * Orchestrates the refresh loop: detect process → discover port → fetch quota → update UI → notify
 */
import * as vscode from 'vscode';
import { AntigravityProvider } from './providers/antigravity';
import { StatusBarManager } from './ui/statusBar';
import { NotificationManager } from './ui/notifications';
import { DashboardPanel } from './ui/dashboard';
import { ProviderStatus } from './providers/antigravity/types';

let refreshTimer: NodeJS.Timeout | undefined;
let statusBar: StatusBarManager;
let notifications: NotificationManager;
let provider: AntigravityProvider;

/**
 * Parse refresh interval setting to milliseconds
 */
function getRefreshIntervalMs(): number {
    const config = vscode.workspace.getConfiguration('tokenGuard');
    const interval = config.get<string>('refreshInterval', '2m');

    const map: Record<string, number> = {
        '1m': 60_000,
        '2m': 120_000,
        '5m': 300_000,
        '15m': 900_000,
    };

    return map[interval] || 120_000;
}

/**
 * Get warning thresholds from settings
 */
function getWarningThresholds(): number[] {
    const config = vscode.workspace.getConfiguration('tokenGuard');
    return config.get<number[]>('warningThresholds', [20, 10, 5]);
}

/**
 * Single refresh cycle
 */
async function refresh(): Promise<void> {
    try {
        const quota = await provider.fetchQuota();
        const state = provider.getState();

        // Update status bar
        statusBar.update(state);

        // Update dashboard if open
        DashboardPanel.update(state);

        // Check notifications
        const thresholds = getWarningThresholds();
        await notifications.check(
            quota,
            thresholds,
            () => showDashboard(),
            () => vscode.env.openExternal(vscode.Uri.parse(provider.getPlanUrl()))
        );
    } catch (error: any) {
        const state = provider.getState();
        statusBar.update(state);
        DashboardPanel.update(state);

        // Only log, don't spam the user with errors
        console.warn('[Token Guard] Refresh error:', error.message);
    }
}

/**
 * Show the dashboard panel
 */
function showDashboard(): void {
    const extensionUri = vscode.extensions.getExtension('rahulkumarsingh.token-guard')?.extensionUri
        || vscode.Uri.file('');

    DashboardPanel.show(
        extensionUri,
        provider.getState(),
        provider.getPlanUrl(),
        provider.getAccountUrl(),
        () => refresh()
    );
}

/**
 * Start or restart the refresh timer
 */
function startRefreshLoop(): void {
    stopRefreshLoop();
    const intervalMs = getRefreshIntervalMs();
    refreshTimer = setInterval(refresh, intervalMs);
    console.log(`[Token Guard] Refresh loop started (every ${intervalMs / 1000}s)`);
}

/**
 * Stop the refresh timer
 */
function stopRefreshLoop(): void {
    if (refreshTimer) {
        clearInterval(refreshTimer);
        refreshTimer = undefined;
    }
}

/**
 * Extension activation
 */
export function activate(context: vscode.ExtensionContext): void {
    console.log('[Token Guard] Extension activating...');

    // Initialize components
    provider = new AntigravityProvider();
    statusBar = new StatusBarManager();
    notifications = new NotificationManager();

    // Register commands
    context.subscriptions.push(
        vscode.commands.registerCommand('tokenGuard.refresh', async () => {
            statusBar.update({
                name: 'Antigravity',
                status: ProviderStatus.Refreshing,
                quota: null,
                lastError: null,
            });
            await refresh();
            vscode.window.showInformationMessage('Token Guard: Usage data refreshed!');
        })
    );

    context.subscriptions.push(
        vscode.commands.registerCommand('tokenGuard.showDashboard', () => {
            showDashboard();
        })
    );

    context.subscriptions.push(
        vscode.commands.registerCommand('tokenGuard.openSettings', () => {
            vscode.commands.executeCommand(
                'workbench.action.openSettings',
                '@ext:rahulkumarsingh.token-guard'
            );
        })
    );

    // Listen for config changes
    context.subscriptions.push(
        vscode.workspace.onDidChangeConfiguration((e) => {
            if (e.affectsConfiguration('tokenGuard')) {
                startRefreshLoop();
            }
        })
    );

    // Add disposables
    context.subscriptions.push({
        dispose: () => {
            stopRefreshLoop();
            statusBar.dispose();
        },
    });

    // Initial refresh & start loop
    refresh();
    startRefreshLoop();

    console.log('[Token Guard] Extension activated ✓');
}

/**
 * Extension deactivation
 */
export function deactivate(): void {
    stopRefreshLoop();
    console.log('[Token Guard] Extension deactivated');
}
