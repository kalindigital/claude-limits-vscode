import * as vscode from 'vscode';
import { AuthManager } from './auth';
import { UsageApiClient, UnauthorizedError } from './usageApi';
import { StatusBarManager } from './statusBar';

let refreshTimer: ReturnType<typeof setInterval> | null = null;

export async function activate(context: vscode.ExtensionContext): Promise<void> {
  const log = vscode.window.createOutputChannel('Claude Limits');
  context.subscriptions.push(log);

  const auth = new AuthManager(context);
  const api = new UsageApiClient(log);
  const statusBar = new StatusBarManager();

  context.subscriptions.push({ dispose: () => statusBar.dispose() });

  let lastRefreshAt = 0;
  let isRefreshing = false;

  async function refresh(): Promise<void> {
    // Evita chamadas simultâneas (timer + foco na janela ao mesmo tempo)
    if (isRefreshing) { return; }
    isRefreshing = true;
    lastRefreshAt = Date.now();

    try {
      const token = await auth.getAccessToken();
      if (!token) {
        statusBar.showLoggedOut();
        return;
      }

      const limits = await api.fetchUsage(token);
      statusBar.updateLimits(limits);
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        stopTimer(); // para de tentar enquanto não logar de novo
        await auth.logout();
        statusBar.showLoggedOut();
        vscode.window
          .showWarningMessage('Sessão Claude expirada. Faça login novamente.', 'Login')
          .then((action) => {
            if (action === 'Login') {
              vscode.commands.executeCommand('claude-limits.login');
            }
          });
      } else {
        const msg = err instanceof Error ? err.message : String(err);
        statusBar.showError('Erro ao carregar', msg);
      }
    } finally {
      isRefreshing = false;
    }
  }

  function startTimer(): void {
    const interval = vscode.workspace
      .getConfiguration('claude-limits')
      .get<number>('refreshInterval', 60);
    stopTimer();
    refreshTimer = setInterval(refresh, interval * 1000);
  }

  // Atualiza quando o usuário volta ao Cursor (foco na janela)
  // Respeita intervalo mínimo de 30s para não spammar a API
  context.subscriptions.push(
    vscode.window.onDidChangeWindowState(async (state) => {
      if (!state.focused) { return; }
      if (Date.now() - lastRefreshAt < 30_000) { return; }
      await refresh();
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('claude-limits.login', async () => {
      await vscode.window.withProgress(
        {
          location: vscode.ProgressLocation.Notification,
          title: 'Claude: abrindo página de autorização...',
          cancellable: false,
        },
        async () => {
          const token = await auth.login();
          if (token) {
            vscode.window.showInformationMessage('Login no Claude realizado com sucesso!');
            await refresh();
            startTimer();
          }
        }
      );
    }),

    vscode.commands.registerCommand('claude-limits.logout', async () => {
      const confirm = await vscode.window.showWarningMessage(
        'Deseja desconectar da conta Claude?',
        { modal: false },
        'Sim',
        'Cancelar'
      );
      if (confirm === 'Sim') {
        await auth.logout();
        stopTimer();
        statusBar.showLoggedOut();
        vscode.window.showInformationMessage('Logout do Claude realizado.');
      }
    }),

    vscode.commands.registerCommand('claude-limits.refresh', async () => {
      statusBar.showLoading();
      await refresh();
    }),

    vscode.commands.registerCommand('claude-limits.showDetails', async () => {
      await statusBar.showDetails();
    }),

    vscode.commands.registerCommand('claude-limits.showLogs', () => {
      log.show();
    })
  );

  if (await auth.isLoggedIn()) {
    await refresh();
    startTimer();
  } else {
    statusBar.showLoggedOut();
  }
}

export function deactivate(): void {
  stopTimer();
}

function stopTimer(): void {
  if (refreshTimer) {
    clearInterval(refreshTimer);
    refreshTimer = null;
  }
}
