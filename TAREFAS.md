# Tarefas - Claude Limits VSCode Extension

## Em Progresso
- [x] Criar estrutura e arquivos do projeto

## Pendentes
- [ ] Testar fluxo OAuth PKCE no VSCode (F5 → Extension Development Host)
- [ ] Inspecionar tráfego do claude.ai para confirmar endpoint de limites
- [ ] Ajustar `parse()` em `usageApi.ts` conforme estrutura real da resposta
- [ ] Empacotar extensão com `vsce package`

## Concluídas (adicionadas)
- [x] Instalar dependências (`npm install`)
- [x] Compilar a extensão (`npm run compile`)
- [x] Adaptar OAuth PKCE com client_id público do Claude Code CLI
- [x] Usar redirect_uri da Anthropic (usuário cola o código manualmente)
- [x] Adicionar headers corretos (User-Agent, Referer, Origin) na troca de token
- [x] Adicionar header `anthropic-beta: oauth-2025-04-20` nas chamadas de API

## Concluídas
- [x] Criar plano de implementação
- [x] Implementar estrutura do projeto
- [x] Implementar OAuth PKCE (`src/auth.ts`)
- [x] Implementar cliente da API de uso (`src/usageApi.ts`)
- [x] Implementar barra de status com duas barrinhas (`src/statusBar.ts`)
- [x] Implementar entry point da extensão (`src/extension.ts`)
- [x] Configurar `package.json` e `tsconfig.json`
