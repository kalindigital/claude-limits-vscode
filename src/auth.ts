import * as vscode from 'vscode';
import * as crypto from 'crypto';

// Mesmo client_id público usado pelo Claude Code CLI
const CLIENT_ID = '9d1c250a-e61b-44d9-88ed-5944d1962f5e';
// A Anthropic exibe o código na própria página deles — o usuário copia e cola
const REDIRECT_URI = 'https://console.anthropic.com/oauth/code/callback';
const AUTH_URL = 'https://claude.ai/oauth/authorize';
const TOKEN_URL = 'https://console.anthropic.com/v1/oauth/token';
const SCOPES = 'user:profile user:inference';

// Headers idênticos aos usados pelo MEUCPL para não ser bloqueado
const TOKEN_HEADERS = {
  'Content-Type': 'application/json',
  'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
  Accept: 'application/json, text/plain, */*',
  'Accept-Language': 'en-US,en;q=0.9',
  Referer: 'https://claude.ai/',
  Origin: 'https://claude.ai',
};

interface TokenData {
  access_token: string;
  refresh_token?: string;
  expires_in?: number;
  scope?: string;
}

export class AuthManager {
  constructor(private readonly context: vscode.ExtensionContext) {}

  async login(): Promise<string | null> {
    const state = crypto.randomBytes(32).toString('hex');
    const codeVerifier = crypto.randomBytes(32).toString('base64url');
    const codeChallenge = crypto
      .createHash('sha256')
      .update(codeVerifier)
      .digest('base64url');

    const params = new URLSearchParams({
      client_id: CLIENT_ID,
      response_type: 'code',
      redirect_uri: REDIRECT_URI,
      scope: SCOPES,
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
      state,
    });

    const authUrl = `${AUTH_URL}?${params.toString()}`;

    // Abre o browser — a Anthropic mostra o código na própria página deles
    await vscode.env.openExternal(vscode.Uri.parse(authUrl));

    // Aguarda o usuário copiar e colar o código
    const rawCode = await vscode.window.showInputBox({
      title: 'Claude — Código de Autorização',
      prompt: 'Cole o código exibido na página do Anthropic',
      placeHolder: 'sk-ant-... ou código de autorização',
      ignoreFocusOut: true,
      validateInput: (v) => (v.trim() ? null : 'O código não pode estar vazio'),
    });

    if (!rawCode) {
      return null;
    }

    // Limpa fragmentos de URL que possam ter sido copiados junto
    const code = rawCode.trim().split('#')[0].split('&')[0];

    try {
      const token = await this.exchangeCode(code, codeVerifier, state);
      await this.storeToken(token);
      return token.access_token;
    } catch (err) {
      vscode.window.showErrorMessage(
        `Falha ao autenticar no Claude: ${err instanceof Error ? err.message : err}`
      );
      return null;
    }
  }

  private async exchangeCode(
    code: string,
    codeVerifier: string,
    state: string
  ): Promise<TokenData> {
    const response = await fetch(TOKEN_URL, {
      method: 'POST',
      headers: TOKEN_HEADERS,
      body: JSON.stringify({
        grant_type: 'authorization_code',
        client_id: CLIENT_ID,
        code,
        redirect_uri: REDIRECT_URI,
        code_verifier: codeVerifier,
        state,
      }),
    });

    if (!response.ok) {
      const body = await response.text().catch(() => '');
      throw new Error(`Token exchange falhou (${response.status}): ${body}`);
    }

    return response.json() as Promise<TokenData>;
  }

  private async storeToken(token: TokenData): Promise<void> {
    await this.context.secrets.store('claude-limits.access_token', token.access_token);
    if (token.refresh_token) {
      await this.context.secrets.store('claude-limits.refresh_token', token.refresh_token);
    }
    if (token.expires_in) {
      await this.context.globalState.update(
        'claude-limits.token_expires_at',
        Date.now() + token.expires_in * 1000
      );
    }
  }

  async getAccessToken(): Promise<string | null> {
    const token = await this.context.secrets.get('claude-limits.access_token');
    if (!token) {
      return null;
    }

    const expiresAt = this.context.globalState.get<number>('claude-limits.token_expires_at');
    if (expiresAt && Date.now() > expiresAt - 60_000) {
      return this.tryRefreshToken();
    }

    return token;
  }

  private async tryRefreshToken(): Promise<string | null> {
    const refreshToken = await this.context.secrets.get('claude-limits.refresh_token');
    if (!refreshToken) {
      return null;
    }

    try {
      const response = await fetch(TOKEN_URL, {
        method: 'POST',
        headers: TOKEN_HEADERS,
        body: JSON.stringify({
          grant_type: 'refresh_token',
          client_id: CLIENT_ID,
          refresh_token: refreshToken,
        }),
      });

      if (!response.ok) {
        return null;
      }

      const token = await response.json() as TokenData;
      await this.storeToken(token);
      return token.access_token;
    } catch {
      return null;
    }
  }

  async logout(): Promise<void> {
    await this.context.secrets.delete('claude-limits.access_token');
    await this.context.secrets.delete('claude-limits.refresh_token');
    await this.context.globalState.update('claude-limits.token_expires_at', undefined);
  }

  async isLoggedIn(): Promise<boolean> {
    const token = await this.context.secrets.get('claude-limits.access_token');
    return !!token;
  }
}
