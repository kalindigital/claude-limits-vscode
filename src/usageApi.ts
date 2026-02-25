import * as vscode from 'vscode';

const USAGE_URL = 'https://api.anthropic.com/api/oauth/usage';

export interface LimitInfo {
  utilization: number; // 0–100 (percentual)
  resetsAt: string | null;
}

export interface UsageLimits {
  session: LimitInfo;  // five_hour — "Current session"
  weekly: LimitInfo;   // seven_day — "Current week (all models)"
  sonnet: LimitInfo;   // seven_day_sonnet — "Current week (Sonnet only)"
}

export class UnauthorizedError extends Error {
  constructor() { super('UNAUTHORIZED'); }
}

export class UsageApiClient {
  constructor(private readonly log: vscode.OutputChannel) {}

  async fetchUsage(accessToken: string): Promise<UsageLimits> {
    this.log.appendLine(`\n[${new Date().toLocaleTimeString()}] GET ${USAGE_URL}`);

    const response = await fetch(USAGE_URL, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'anthropic-beta': 'oauth-2025-04-20',
        'Content-Type': 'application/json',
        'User-Agent': 'claude-code/2.1.51',
      },
    });

    this.log.appendLine(`Status: ${response.status}`);

    if (response.status === 401) {
      throw new UnauthorizedError();
    }

    if (!response.ok) {
      const body = await response.text();
      this.log.appendLine(`Erro: ${body}`);
      throw new Error(`API retornou ${response.status}`);
    }

    const data = await response.json() as Record<string, unknown>;
    this.log.appendLine(`Resposta:\n${JSON.stringify(data, null, 2)}`);

    return {
      session: this.parseLimit(data.five_hour),
      weekly: this.parseLimit(data.seven_day),
      sonnet: this.parseLimit(data.seven_day_sonnet),
    };
  }

  private parseLimit(raw: unknown): LimitInfo {
    const d = raw as any;
    return {
      utilization: typeof d?.utilization === 'number' ? d.utilization : 0,
      resetsAt: d?.resets_at ?? null,
    };
  }
}
