/**
 * Dashboard webview panel manager.
 * Creates and updates the dashboard panel with token usage data.
 */
import * as vscode from 'vscode';
import * as crypto from 'crypto';
import { ProviderState } from '../providers/antigravity/types';
import { getDashboardHtml } from './dashboardHtml';

export class DashboardPanel {
    private static panel: vscode.WebviewPanel | undefined;
    private static currentState: ProviderState | undefined;
    private static planUrl: string = '';
    private static accountUrl: string = '';
    private static onRefresh: (() => void) | undefined;

    /**
     * Show or create the dashboard panel
     */
    static show(
        extensionUri: vscode.Uri,
        state: ProviderState,
        planUrl: string,
        accountUrl: string,
        onRefresh: () => void
    ): void {
        DashboardPanel.currentState = state;
        DashboardPanel.planUrl = planUrl;
        DashboardPanel.accountUrl = accountUrl;
        DashboardPanel.onRefresh = onRefresh;

        if (DashboardPanel.panel) {
            DashboardPanel.panel.reveal(vscode.ViewColumn.One);
            DashboardPanel.updateContent();
            return;
        }

        DashboardPanel.panel = vscode.window.createWebviewPanel(
            'tokenGuardDashboard',
            '🛡️ Token Guard',
            vscode.ViewColumn.One,
            {
                enableScripts: true,
                retainContextWhenHidden: true,
                localResourceRoots: [extensionUri],
            }
        );

        DashboardPanel.panel.onDidDispose(() => {
            DashboardPanel.panel = undefined;
        });

        // Handle messages from the webview
        DashboardPanel.panel.webview.onDidReceiveMessage((message) => {
            switch (message.command) {
                case 'refresh':
                    if (DashboardPanel.onRefresh) {
                        DashboardPanel.onRefresh();
                    }
                    break;
                case 'openUrl':
                    if (message.url) {
                        vscode.env.openExternal(vscode.Uri.parse(message.url));
                    }
                    break;
            }
        });

        DashboardPanel.updateContent();
    }

    /**
     * Update the dashboard with new state (if the panel is open)
     */
    static update(state: ProviderState): void {
        DashboardPanel.currentState = state;
        if (DashboardPanel.panel) {
            DashboardPanel.updateContent();
        }
    }

    private static updateContent(): void {
        if (!DashboardPanel.panel || !DashboardPanel.currentState) { return; }

        const nonce = crypto.randomBytes(16).toString('hex');
        const html = getDashboardHtml(
            DashboardPanel.currentState,
            DashboardPanel.planUrl,
            DashboardPanel.accountUrl,
            nonce
        );

        DashboardPanel.panel.webview.html = html;
    }

    /**
     * Check if the dashboard is currently visible
     */
    static isVisible(): boolean {
        return DashboardPanel.panel !== undefined;
    }
}
