/**
 * Dashboard HTML template for the Token Guard webview panel.
 * Premium dark-themed UI with glassmorphism, gradients, and animations.
 */
import { QuotaData, ProviderState, ProviderStatus } from '../providers/antigravity/types';

/**
 * Format a countdown timer string
 */
function formatCountdown(resetTime: Date | null): string {
    if (!resetTime) { return 'Unknown'; }

    const now = new Date();
    const diffMs = resetTime.getTime() - now.getTime();
    if (diffMs <= 0) { return 'Resetting now...'; }

    const hours = Math.floor(diffMs / (1000 * 60 * 60));
    const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((diffMs % (1000 * 60)) / 1000);

    if (hours > 24) {
        const days = Math.floor(hours / 24);
        return `${days}d ${hours % 24}h ${minutes}m`;
    }
    return `${hours}h ${minutes}m ${seconds}s`;
}

/**
 * Get a color for a given percentage
 */
function getBarColor(pct: number): string {
    if (pct > 50) { return '#10b981'; } // emerald
    if (pct > 20) { return '#f59e0b'; } // amber
    if (pct > 10) { return '#f97316'; } // orange
    return '#ef4444'; // red
}

/**
 * Generate the full dashboard HTML
 */
export function getDashboardHtml(
    state: ProviderState,
    planUrl: string,
    accountUrl: string,
    nonce: string
): string {
    const quota = state.quota;
    const isConnected = state.status === ProviderStatus.Connected && quota;

    const modelsHtml = isConnected
        ? quota.models.map((model) => {
            const pct = Math.round(model.remainingFraction * 100);
            const color = getBarColor(pct);
            const countdown = formatCountdown(model.resetTime);
            return `
          <div class="model-card">
            <div class="model-header">
              <span class="model-name">${model.label}</span>
              <span class="model-pct" style="color: ${color}">${pct}%</span>
            </div>
            <div class="progress-track">
              <div class="progress-fill" style="width: ${pct}%; background: linear-gradient(90deg, ${color}88, ${color});" data-target="${pct}"></div>
            </div>
            <div class="model-footer">
              <span class="reset-label">
                <svg width="12" height="12" viewBox="0 0 16 16" fill="currentColor"><path d="M8 3.5a.5.5 0 0 0-1 0V8a.5.5 0 0 0 .252.434l3.5 2a.5.5 0 0 0 .496-.868L8 7.71V3.5z"/><path d="M8 16A8 8 0 1 0 8 0a8 8 0 0 0 0 16zm7-8A7 7 0 1 1 1 8a7 7 0 0 1 14 0z"/></svg>
                Resets ${countdown}
              </span>
            </div>
          </div>
        `;
        }).join('')
        : '';

    const statusDot = isConnected
        ? '<span class="status-dot connected"></span> Connected'
        : state.status === ProviderStatus.Error
            ? '<span class="status-dot error"></span> Error'
            : '<span class="status-dot offline"></span> Offline';

    const accountInfo = isConnected
        ? `
      ${quota.planName ? `<div class="info-row"><span class="info-label">Plan</span><span class="info-value">${quota.planName}</span></div>` : ''}
      ${quota.accountEmail ? `<div class="info-row"><span class="info-label">Account</span><span class="info-value">${quota.accountEmail}</span></div>` : ''}
      <div class="info-row"><span class="info-label">Last Updated</span><span class="info-value">${quota.fetchedAt.toLocaleTimeString()}</span></div>
    `
        : '';

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}';">
  <title>Token Guard Dashboard</title>
  <style nonce="${nonce}">
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }

    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, sans-serif;
      background: var(--vscode-editor-background, #0d1117);
      color: var(--vscode-editor-foreground, #c9d1d9);
      padding: 24px;
      min-height: 100vh;
    }

    .dashboard {
      max-width: 660px;
      margin: 0 auto;
    }

    /* Header */
    .header {
      background: linear-gradient(135deg, rgba(99, 102, 241, 0.15) 0%, rgba(139, 92, 246, 0.1) 50%, rgba(236, 72, 153, 0.1) 100%);
      border: 1px solid rgba(99, 102, 241, 0.3);
      border-radius: 16px;
      padding: 28px;
      margin-bottom: 20px;
      backdrop-filter: blur(12px);
      position: relative;
      overflow: hidden;
    }

    .header::before {
      content: '';
      position: absolute;
      top: -50%;
      left: -50%;
      width: 200%;
      height: 200%;
      background: radial-gradient(circle at 30% 50%, rgba(99, 102, 241, 0.08), transparent 60%);
      animation: shimmer 8s ease-in-out infinite alternate;
    }

    @keyframes shimmer {
      0% { transform: translate(0, 0) rotate(0deg); }
      100% { transform: translate(10px, -5px) rotate(2deg); }
    }

    .header-content {
      position: relative;
      z-index: 1;
    }

    .header-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 16px;
    }

    .title {
      display: flex;
      align-items: center;
      gap: 10px;
    }

    .title h1 {
      font-size: 22px;
      font-weight: 700;
      background: linear-gradient(135deg, #818cf8, #c084fc, #f472b6);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
      background-clip: text;
    }

    .shield-icon {
      font-size: 24px;
    }

    .status-badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 12px;
      padding: 4px 12px;
      border-radius: 20px;
      background: rgba(255, 255, 255, 0.06);
      border: 1px solid rgba(255, 255, 255, 0.1);
    }

    .status-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      display: inline-block;
    }

    .status-dot.connected {
      background: #10b981;
      box-shadow: 0 0 8px rgba(16, 185, 129, 0.6);
      animation: pulse 2s ease-in-out infinite;
    }

    .status-dot.error {
      background: #ef4444;
      box-shadow: 0 0 8px rgba(239, 68, 68, 0.6);
    }

    .status-dot.offline {
      background: #6b7280;
    }

    @keyframes pulse {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.5; }
    }

    /* Info rows */
    .info-section {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .info-row {
      display: flex;
      justify-content: space-between;
      font-size: 13px;
    }

    .info-label {
      color: rgba(255, 255, 255, 0.4);
    }

    .info-value {
      color: rgba(255, 255, 255, 0.85);
      font-weight: 500;
    }

    /* Model cards */
    .models-section {
      margin-bottom: 20px;
    }

    .section-title {
      font-size: 13px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 1.2px;
      color: rgba(255, 255, 255, 0.4);
      margin-bottom: 12px;
    }

    .model-card {
      background: rgba(255, 255, 255, 0.04);
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 12px;
      padding: 18px;
      margin-bottom: 10px;
      transition: all 0.3s ease;
    }

    .model-card:hover {
      background: rgba(255, 255, 255, 0.07);
      border-color: rgba(99, 102, 241, 0.3);
      transform: translateY(-1px);
      box-shadow: 0 4px 20px rgba(0, 0, 0, 0.2);
    }

    .model-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 12px;
    }

    .model-name {
      font-size: 15px;
      font-weight: 600;
    }

    .model-pct {
      font-size: 22px;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
    }

    .progress-track {
      height: 8px;
      background: rgba(255, 255, 255, 0.08);
      border-radius: 4px;
      overflow: hidden;
      margin-bottom: 12px;
    }

    .progress-fill {
      height: 100%;
      border-radius: 4px;
      transition: width 1.2s cubic-bezier(0.4, 0, 0.2, 1);
      position: relative;
    }

    .progress-fill::after {
      content: '';
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: linear-gradient(90deg, transparent, rgba(255,255,255,0.15), transparent);
      animation: progressShine 2s ease-in-out infinite;
    }

    @keyframes progressShine {
      0% { transform: translateX(-100%); }
      100% { transform: translateX(100%); }
    }

    .model-footer {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .reset-label {
      display: flex;
      align-items: center;
      gap: 5px;
      font-size: 12px;
      color: rgba(255, 255, 255, 0.45);
    }

    .reset-label svg {
      opacity: 0.6;
    }

    /* Actions */
    .actions {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
    }

    .action-btn {
      flex: 1;
      min-width: 140px;
      padding: 12px 16px;
      border: 1px solid rgba(255, 255, 255, 0.12);
      border-radius: 10px;
      background: rgba(255, 255, 255, 0.04);
      color: var(--vscode-editor-foreground, #c9d1d9);
      font-size: 13px;
      font-weight: 500;
      cursor: pointer;
      transition: all 0.3s ease;
      text-align: center;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
    }

    .action-btn:hover {
      background: rgba(99, 102, 241, 0.15);
      border-color: rgba(99, 102, 241, 0.4);
      transform: translateY(-1px);
    }

    .action-btn.primary {
      background: linear-gradient(135deg, rgba(99, 102, 241, 0.3), rgba(139, 92, 246, 0.2));
      border-color: rgba(99, 102, 241, 0.4);
    }

    .action-btn.primary:hover {
      background: linear-gradient(135deg, rgba(99, 102, 241, 0.4), rgba(139, 92, 246, 0.3));
    }

    /* Disconnected state */
    .disconnected-card {
      text-align: center;
      padding: 48px 24px;
      background: rgba(255, 255, 255, 0.03);
      border: 1px dashed rgba(255, 255, 255, 0.15);
      border-radius: 16px;
      margin-bottom: 20px;
    }

    .disconnected-icon {
      font-size: 48px;
      margin-bottom: 16px;
      opacity: 0.4;
    }

    .disconnected-title {
      font-size: 18px;
      font-weight: 600;
      margin-bottom: 8px;
    }

    .disconnected-subtitle {
      font-size: 13px;
      color: rgba(255, 255, 255, 0.45);
      max-width: 320px;
      margin: 0 auto;
      line-height: 1.5;
    }

    /* Error state */
    .error-card {
      padding: 20px;
      background: rgba(239, 68, 68, 0.08);
      border: 1px solid rgba(239, 68, 68, 0.25);
      border-radius: 12px;
      margin-bottom: 20px;
    }

    .error-text {
      font-size: 13px;
      color: #fca5a5;
    }
  </style>
</head>
<body>
  <div class="dashboard">
    <!-- Header -->
    <div class="header">
      <div class="header-content">
        <div class="header-top">
          <div class="title">
            <span class="shield-icon">🛡️</span>
            <h1>Token Guard</h1>
          </div>
          <div class="status-badge">${statusDot}</div>
        </div>
        <div class="info-section">
          ${accountInfo}
        </div>
      </div>
    </div>

    ${state.status === ProviderStatus.Error && state.lastError ? `
      <div class="error-card">
        <div class="error-text">⚠️ ${state.lastError}</div>
      </div>
    ` : ''}

    ${isConnected ? `
      <!-- Model Usage -->
      <div class="models-section">
        <div class="section-title">Model Usage</div>
        ${modelsHtml}
      </div>
    ` : `
      <div class="disconnected-card">
        <div class="disconnected-icon">🔌</div>
        <div class="disconnected-title">No Provider Detected</div>
        <div class="disconnected-subtitle">
          Token Guard will automatically detect your AI coding assistant when it starts running.
          Make sure Antigravity or a supported provider is active.
        </div>
      </div>
    `}

    <!-- Actions -->
    <div class="actions">
      <button class="action-btn primary" onclick="refresh()">
        🔄 Refresh Now
      </button>
      <button class="action-btn" onclick="openUrl('${planUrl}')">
        💳 Change Plan
      </button>
      <button class="action-btn" onclick="openUrl('${accountUrl}')">
        👤 Switch Account
      </button>
    </div>
  </div>

  <script nonce="${nonce}">
    const vscode = acquireVsCodeApi();

    function refresh() {
      vscode.postMessage({ command: 'refresh' });
    }

    function openUrl(url) {
      vscode.postMessage({ command: 'openUrl', url });
    }

    // Animate progress bars on load
    document.addEventListener('DOMContentLoaded', () => {
      const fills = document.querySelectorAll('.progress-fill');
      fills.forEach(fill => {
        const target = fill.getAttribute('data-target');
        fill.style.width = '0%';
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            fill.style.width = target + '%';
          });
        });
      });
    });
  </script>
</body>
</html>`;
}
