# ProspectWeb

Workspace de prospecção, geração de prompts, importação de sites estáticos e CRM, em português brasileiro.

## Instalação

Requer Node.js 22.13 ou superior e npm.

```sh
npm ci
cp .env.example .env.local
npm run dev
```

Abra http://localhost:3000. O workspace inicial contém dados fictícios identificados como demonstração. Crie uma conta para usar integrações reais. Sem `SMTP_URL`, os links de confirmação e recuperação são exibidos apenas no ambiente de desenvolvimento. Em produção configure SMTP e `APP_URL`. Desative a demonstração com `DEMO_MODE=false`.

## Arquitetura

Next.js e TypeScript fornecem a interface e a API. A camada SQL usa PostgreSQL quando `DATABASE_URL` está configurada e SQLite local para desenvolvimento. A migração inicial fica em `migrations/` e é aplicada na inicialização. Os registros são isolados por workspace. Sessões usam cookies HttpOnly e tokens armazenados como hashes. Credenciais de integração usam AES-256-GCM e exigem `ENCRYPTION_KEY` em produção. Preserve a chave ao restaurar o banco.

O editor integrado usa CodeMirror. A prévia executa em iframe sandbox sem acesso à origem do aplicativo. Somente sites estáticos HTML/CSS/JS são aceitos nesta versão. ZIPs são limitados a 2 MB e 100 arquivos. Os prompts são gerados localmente, sem API de IA.

## Integrações

Em Integrações, conecte uma chave da Pesquisa Empresas com acesso à API. A busca usa filtros de UF, município TOM, CNAE e nome. Respeite os termos e cotas do provedor. O cadastro comercial pode não incluir site, avaliações ou redes sociais, que permanecem desconhecidos até verificação manual. A pontuação explica os critérios disponíveis.

Para publicar, conecte um repositório GitHub dedicado com token de escrita restrito a esse repositório e uma chave Render com permissão para gerenciar serviços. Selecione o workspace Render. O Render precisa ter acesso ao repositório. Cada projeto usa uma branch própria. A publicação exige autorização explícita e inclui aviso de demonstração e noindex. O status só muda para publicado após confirmação do deploy. Chaves são enviadas apenas ao backend.

Google OAuth é opcional. Configure `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` e a URL de retorno `APP_URL/api/google/callback` no console Google. Configure `SMTP_URL` e `MAIL_FROM` para e-mails.

## Filas e publicação do aplicativo

Configure PostgreSQL, Redis, chave de criptografia, SMTP e URL HTTPS. Execute `npm run build` e `npm start` no serviço web. Para buscas recorrentes, execute também `npm run worker` com as mesmas variáveis de banco e Redis. No Render, crie um serviço web e um worker com esses comandos. Configure backups do PostgreSQL e segredos no painel do provedor.

## Verificação

```sh
npm test
npm run typecheck
npm run build
```

Referências de integração incluem a [API Render](https://api-docs.render.com/reference/create-service), [sites estáticos Render](https://render.com/docs/static-sites) e a [API Pesquisa Empresas](https://pesquisaempresas.com.br/developers).
