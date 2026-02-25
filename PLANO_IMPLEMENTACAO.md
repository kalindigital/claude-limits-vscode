# Plano de Implementação — Claude Limits VSCode Extension

## Objetivo
Criar uma extensão para o VSCode que:
1. Autentica o usuário no Claude AI via **OAuth 2.0 com PKCE** (sem segredos do cliente expostos)
2. Exibe **duas barrinhas na barra de status** com limite semanal e Sonnet
3. Ao clicar, exibe **QuickPick** com limite de sessão e limite Sonnet detalhados

---

## Arquitetura

```
claude-limits-vscode/
├── src/
│   ├── extension.ts   — Activation, comandos, timer de refresh
│   ├── auth.ts        — OAuth PKCE: geração de challenge, URI handler, troca de código, armazenamento seguro
│   ├── usageApi.ts    — Cliente HTTP para a API de limites do Claude
│   └── statusBar.ts   — Dois StatusBarItems com barra visual e QuickPick de detalhes
├── package.json        — Manifest, comandos, configurações da extensão
├── tsconfig.json
└── .vscodeignore
```

---

## Fluxo OAuth PKCE

```
Usuário clica "Login"
    ↓
Gera code_verifier (32 bytes aleatórios, base64url)
Gera code_challenge = SHA256(verifier) em base64url
Gera state aleatório para CSRF
    ↓
Abre browser → https://claude.ai/oauth/authorize?
    response_type=code
    &client_id=<CLIENT_ID>
    &redirect_uri=vscode://guilhermesantos.claude-limits/auth
    &scope=openid profile
    &code_challenge=<CHALLENGE>
    &code_challenge_method=S256
    &state=<STATE>
    ↓
Usuário autentica no Claude
    ↓
Claude redireciona para vscode://guilhermesantos.claude-limits/auth?code=xxx&state=xxx
    ↓
VSCode chama nosso UriHandler
    ↓
Valida state, troca code por access_token via POST /oauth/token
    ↓
Armazena token em SecretStorage (criptografado pelo OS)
    ↓
Busca limites na API → atualiza status bar
```

---

## Barra de Status

```
[$(cloud) ▓▓▓▓▓░░░ 45/100]   [$(robot) ▓▓▓▓░░░░ 80/200]
        Semanal                        Sonnet
```

- Ícone + barra visual com `▓░` + contador numérico
- Fundo amarelo quando > 80% utilizado
- Fundo vermelho quando > 95% utilizado
- Clique em qualquer item → QuickPick com todos os detalhes

---

## QuickPick de Detalhes (ao clicar)

```
┌─ Claude AI — Limites ──────────────────────────────────┐
│ $(calendar) Limite Semanal     45 / 100 mensagens      │
│ $(clock)    Limite de Sessão    8 / 50  mensagens      │
│ $(robot)    Limite Sonnet      80 / 200 mensagens      │
│ ────────────────────────────────────────────────────── │
│ $(refresh)  Atualizar Dados                            │
│ $(sign-out) Fazer Logout                               │
└────────────────────────────────────────────────────────┘
```

---

## Configurações da Extensão

| Chave | Padrão | Descrição |
|-------|--------|-----------|
| `claude-limits.clientId` | `""` | Client ID do OAuth (registrar em console.anthropic.com) |
| `claude-limits.authUrl` | `https://claude.ai/oauth/authorize` | URL de autorização |
| `claude-limits.tokenUrl` | `https://claude.ai/oauth/token` | URL de troca de token |
| `claude-limits.apiUrl` | `https://claude.ai/api/usage` | Endpoint de limites |
| `claude-limits.refreshInterval` | `60` | Intervalo de atualização (segundos) |

---

## Benefícios

- **Segurança**: PKCE elimina necessidade de client_secret; tokens armazenados em SecretStorage (OS keychain)
- **UX**: Visibilidade imediata dos limites sem sair do editor
- **Alertas visuais**: Cor de fundo muda conforme uso
- **Atualização automática**: Timer configurável mantém dados frescos

---

## Setup para o Usuário

1. Instalar a extensão
2. Registrar um OAuth App em https://console.anthropic.com (ou equivalente)
3. Colocar o `client_id` em `Settings > Claude Limits > Client Id`
4. Rodar `Claude: Fazer Login` via Command Palette (`Cmd+Shift+P`)
5. Autenticar no browser → limites aparecem na barra de status
