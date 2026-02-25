# Claude Limits Monitor

Extensão para **VS Code** e **Cursor** que exibe seus limites de uso do Claude AI diretamente na barra de status — sem sair do editor.

![Status bar mostrando Sessão ◑ 45% e Semanal ○ 6%](https://img.shields.io/badge/VSCode-1.85%2B-blue?logo=visualstudiocode) ![License: MIT](https://img.shields.io/badge/license-MIT-green)

## Funcionalidades

- **Duas barrinhas na barra de status** com progresso visual em tempo real
  - `Sessão` — uso da janela de 5 horas atual
  - `Semanal` — uso total da semana (todos os modelos)
- **Clique para detalhes** — QuickPick com sessão, semanal e Sonnet com tempo de renovação
- **Login via OAuth 2.0 PKCE** — sem expor segredos; token armazenado no keychain do OS
- **Atualização automática** a cada 60 s e ao voltar o foco ao editor
- **Alertas visuais** — fundo amarelo acima de 80%, vermelho acima de 95%

## Instalação

### Requisitos

- VS Code `≥ 1.85` ou Cursor (qualquer versão recente)

### Instalar via VSIX (recomendado)

1. Baixe o arquivo `claude-limits-0.0.1.vsix` na [página de releases](https://github.com/kalindigital/claude-limits-vscode/releases/latest)
2. No VS Code / Cursor: `Cmd+Shift+P` → **Extensions: Install from VSIX...**
3. Selecione o arquivo baixado

### Instalar via linha de comando

```bash
# VS Code
code --install-extension claude-limits-0.0.1.vsix

# Cursor
cursor --install-extension claude-limits-0.0.1.vsix
```

## Como usar

### 1. Fazer login

Abra o Command Palette (`Cmd+Shift+P`) e execute:

```
Claude: Fazer Login
```

O browser abre na página de autorização do Claude. Após autorizar, a **Anthropic exibe um código** na tela — copie-o e cole no input que aparece no editor.

> A extensão usa o mesmo `client_id` público do **Claude Code CLI** (`9d1c250a-e61b-44d9-88ed-5944d1962f5e`), então nenhum cadastro de app é necessário.

### 2. Ver limites

Os limites aparecem automaticamente na barra de status (lado direito):

```
$(clock) Sessão ◑ 45%    $(cloud) Semanal ○ 6%
```

| Símbolo | Uso |
|---------|-----|
| `○` | 0 – 11% |
| `◔` | 12 – 37% |
| `◑` | 38 – 61% |
| `◕` | 62 – 87% |
| `●` | 88 – 100% |

### 3. Detalhes completos

Clique em qualquer barrinha para ver o QuickPick com:

- **Sessão atual (5h)** — renova em X horas
- **Semanal (todos os modelos)** — renova em X dias
- **Semanal Sonnet** — limite específico do Claude Sonnet

## Comandos disponíveis

| Comando | Descrição |
|---------|-----------|
| `Claude: Fazer Login` | Inicia o fluxo OAuth PKCE |
| `Claude: Fazer Logout` | Remove o token armazenado |
| `Claude: Atualizar Limites` | Força atualização imediata |
| `Claude: Ver Detalhes dos Limites` | Abre o QuickPick |
| `Claude: Ver Logs de Debug` | Abre o output channel |

## Configurações

Acesse em `Settings → Claude Limits Monitor`:

| Chave | Padrão | Descrição |
|-------|--------|-----------|
| `claude-limits.refreshInterval` | `60` | Intervalo de atualização em segundos (mín. 10, máx. 3600) |
| `claude-limits.apiUrl` | *(interno)* | Endpoint da API de uso (avançado) |

## Como funciona

```
Usuário → Claude: Fazer Login
    ↓
Gera code_verifier (32 bytes, base64url)
code_challenge = SHA256(verifier)
    ↓
Abre browser → claude.ai/oauth/authorize
    ↓
Anthropic exibe o código → usuário copia e cola
    ↓
Troca code + verifier → access_token
Token salvo no SecretStorage (OS keychain)
    ↓
GET api.anthropic.com/api/oauth/usage
    ↓
Exibe na barra de status
```

## Desenvolvimento local

```bash
git clone https://github.com/kalindigital/claude-limits-vscode.git
cd claude-limits-vscode
npm install

# Compilar e assistir mudanças
npm run watch

# Abrir no VS Code e pressionar F5 para testar
code .

# Empacotar
npm run build
npx vsce package --no-dependencies --allow-missing-repository
```

## Tecnologias

- **TypeScript** + **esbuild**
- **VSCode Extension API** — StatusBarItem, SecretStorage, QuickPick, OutputChannel
- **OAuth 2.0 PKCE** — sem client_secret
- **Anthropic API** — endpoint `/api/oauth/usage`

## Licença

MIT
