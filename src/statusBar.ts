import * as vscode from 'vscode';
import type { UsageLimits, LimitInfo } from './usageApi';

const WARN_THRESHOLD = 80;
const ERROR_THRESHOLD = 95;

function buildBar(pct: number, width = 8): string {
  const filled = Math.round((Math.min(pct, 100) / 100) * width);
  return '▓'.repeat(filled) + '░'.repeat(width - filled);
}

function buildCircle(pct: number): string {
  if (pct >= 88) { return '●'; }
  if (pct >= 62) { return '◕'; }
  if (pct >= 38) { return '◑'; }
  if (pct >= 12) { return '◔'; }
  return '○';
}

function formatResetTime(resetsAt: string | null): string {
  if (!resetsAt) { return ''; }
  try {
    const date = new Date(resetsAt);
    const now = Date.now();
    const diffMs = date.getTime() - now;
    if (diffMs <= 0) { return 'em breve'; }
    const diffH = Math.floor(diffMs / 3_600_000);
    const diffM = Math.floor((diffMs % 3_600_000) / 60_000);
    if (diffH > 24) {
      return date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
    }
    return diffH > 0 ? `${diffH}h ${diffM}m` : `${diffM}m`;
  } catch {
    return '';
  }
}

function barBackground(pct: number): vscode.ThemeColor | undefined {
  if (pct >= ERROR_THRESHOLD) {
    return new vscode.ThemeColor('statusBarItem.errorBackground');
  }
  if (pct >= WARN_THRESHOLD) {
    return new vscode.ThemeColor('statusBarItem.warningBackground');
  }
  return undefined;
}

export class StatusBarManager {
  private readonly sessionItem: vscode.StatusBarItem;
  private readonly weeklyItem: vscode.StatusBarItem;
  private currentLimits: UsageLimits | null = null;

  constructor() {
    this.sessionItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
    this.sessionItem.command = 'claude-limits.showDetails';

    this.weeklyItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 99);
    this.weeklyItem.command = 'claude-limits.showDetails';

    this.showLoading();
  }

  showLoading(): void {
    this.sessionItem.text = '$(loading~spin) Claude...';
    this.sessionItem.tooltip = 'Carregando limites do Claude...';
    this.sessionItem.backgroundColor = undefined;
    this.sessionItem.command = 'claude-limits.showDetails';
    this.sessionItem.show();
    this.weeklyItem.hide();
  }

  showLoggedOut(): void {
    this.sessionItem.text = '$(person) Claude: Login';
    this.sessionItem.tooltip = 'Clique para autenticar no Claude AI';
    this.sessionItem.command = 'claude-limits.login';
    this.sessionItem.backgroundColor = undefined;
    this.sessionItem.show();
    this.weeklyItem.hide();
  }

  showError(message: string, detail?: string): void {
    this.sessionItem.text = `$(warning) Claude: ${message}`;
    this.sessionItem.tooltip = new vscode.MarkdownString(
      `**Erro:** ${message}${detail ? `\n\n${detail}` : ''}\n\n*Clique para ver logs*`
    );
    this.sessionItem.command = 'claude-limits.showLogs';
    this.sessionItem.backgroundColor = new vscode.ThemeColor('statusBarItem.errorBackground');
    this.sessionItem.show();
    this.weeklyItem.hide();
  }

  updateLimits(limits: UsageLimits): void {
    this.currentLimits = limits;

    // Barrinha 1: Sessão atual (five_hour)
    const sessionPct = Math.round(limits.session.utilization);
    const sessionReset = formatResetTime(limits.session.resetsAt);
    this.sessionItem.text = `$(clock) Sessão ${buildCircle(sessionPct)} ${sessionPct}%`;
    this.sessionItem.tooltip = new vscode.MarkdownString(
      `**Sessão atual**\n\n${sessionPct}% utilizado${sessionReset ? `\n\nRenova em: ${sessionReset}` : ''}\n\n*Clique para detalhes*`
    );
    this.sessionItem.backgroundColor = barBackground(sessionPct);
    this.sessionItem.command = 'claude-limits.showDetails';
    this.sessionItem.show();

    // Barrinha 2: Semanal todos os modelos (seven_day)
    const weeklyPct = Math.round(limits.weekly.utilization);
    const weeklyReset = formatResetTime(limits.weekly.resetsAt);
    this.weeklyItem.text = `$(cloud) Semanal ${buildCircle(weeklyPct)} ${weeklyPct}%`;
    this.weeklyItem.tooltip = new vscode.MarkdownString(
      `**Semanal (todos os modelos)**\n\n${weeklyPct}% utilizado${weeklyReset ? `\n\nRenova em: ${weeklyReset}` : ''}\n\n*Clique para detalhes*`
    );
    this.weeklyItem.backgroundColor = barBackground(weeklyPct);
    this.weeklyItem.command = 'claude-limits.showDetails';
    this.weeklyItem.show();
  }

  async showDetails(): Promise<void> {
    if (!this.currentLimits) {
      vscode.window.showInformationMessage('Faça login no Claude para ver os limites.');
      return;
    }

    const { session, weekly, sonnet } = this.currentLimits;

    const row = (icon: string, label: string, info: LimitInfo): vscode.QuickPickItem => {
      const pct = Math.round(info.utilization);
      const reset = formatResetTime(info.resetsAt);
      return {
        label: `${icon} ${label}`,
        description: `${buildBar(pct, 12)}  ${pct}%`,
        detail: reset ? `Renova em: ${reset}` : undefined,
      };
    };

    const items: vscode.QuickPickItem[] = [
      row('$(clock)', 'Sessão atual (5h)', session),
      row('$(calendar)', 'Semanal (todos os modelos)', weekly),
      row('$(robot)', 'Semanal Sonnet', sonnet),
      { label: '', kind: vscode.QuickPickItemKind.Separator },
      { label: '$(refresh) Atualizar', description: 'Buscar dados atualizados' },
      { label: '$(sign-out) Logout', description: 'Desconectar da conta Claude' },
    ];

    const selected = await vscode.window.showQuickPick(items, {
      title: 'Claude AI — Limites de Uso',
      placeHolder: 'Selecione uma ação ou feche com Esc',
    });

    if (!selected) { return; }
    if (selected.label.includes('Atualizar')) {
      await vscode.commands.executeCommand('claude-limits.refresh');
    } else if (selected.label.includes('Logout')) {
      await vscode.commands.executeCommand('claude-limits.logout');
    }
  }

  dispose(): void {
    this.sessionItem.dispose();
    this.weeklyItem.dispose();
  }
}
