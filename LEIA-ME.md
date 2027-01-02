# Lume — planejamento de estudos para concursos

App web (PWA) para planejar e registrar estudos, feito do zero. Funciona no computador e no celular, offline, e sincroniza entre aparelhos quando conectado a um projeto gratuito do Supabase.

## O diferencial: planos que compartilham o estudo

- **Catálogo único.** Disciplinas e tópicos existem uma vez só (tela *Disciplinas e tópicos*).
- **Planos apontam para o catálogo.** Cada plano (concurso) é a lista de tópicos do seu edital.
- **O estudo é do tópico, não do plano.** Horas, questões, revisões e “tópico concluído” ficam no tópico. Qualquer plano que contenha o tópico (ou um tópico-pai dele) mostra esse estudo automaticamente. Não é preciso trocar de plano nem registrar de novo.
- **Mapear editais diferentes.** Quando o mesmo assunto tem nomes diferentes em dois editais:
  - ao **importar o edital**, o Lume sugere o tópico equivalente que você já tem (“🔗 Mesmo que: …”);
  - ao **adicionar um tópico à mão**, ele mostra tópicos parecidos para reutilizar;
  - o botão **🔗 Vincular** (no edital ou no catálogo) une dois tópicos: o histórico dos dois é somado;
  - **Procurar tópicos repetidos** (no catálogo) lista pares parecidos para unir de uma vez;
  - **Juntar disciplinas** (editar disciplina) une, por exemplo, “Português” e “Língua Portuguesa”.
- O seletor no topo alterna entre **Todos os planos** e um plano específico; todas as telas respeitam esse filtro.

## Funções

Início (painel) · Planos · Edital verticalizado (importar texto do edital, buscar edital na web, inserir/editar tópicos e subtópicos) · Ciclo de estudos (montado por peso na prova e domínio) · Calendário (metas com data, estudos, revisões, provas, lembretes) · Remarcar metas: uma meta, várias ou o dia inteiro para o próximo dia de estudo ou uma data escolhida; cada dia é preenchido na ordem revisões, metas atrasadas remarcadas e conteúdo novo, e o que não couber no tempo livre vai para os dias seguintes, pulando as folgas; também dá para empurrar o cronograma inteiro N dias e replanejar as atrasadas · Pausar, parar, retomar em data marcada, encerrar ou apagar o planejamento de um plano, sem perder o histórico · Rotas de estudo por plano: Expressa (mais cobrados primeiro), Tradicional (ordem do edital) e Personalizada, com prévia do cronograma antes de criar e volta ao anterior · Revisões espaçadas (1, 7, 14, 30, 60 e 120 dias, configurável) · Ritmo do estudo: questões no dia seguinte à teoria, dia limitado pelo tempo (revisões antes do conteúdo novo, mais cobradas primeiro) · Erros dentro das revisões (cada revisão começa refazendo os erros do assunto e se completa com questões novas; sem revisão em 30 dias, entra uma curta) · Caderno de erros com onde e por que errou · Simulado semanal · Informativos: meta semanal de leitura dos comentados do STF e do STJ, com as edições lidas por ano · Histórico · Estatísticas · Cronômetro, timer e pomodoro (pausas curtas e longas) · Metas semanais · Balanço da semana (Estatísticas, com resumo no Início aos domingos): planejado e cumprido, o que ficou para trás e ajuste sugerido, sem mudar metas sozinho · Boletim do mês, trimestre ou semestre: constância, tempo, questões, acerto e revisões em dia, comparados com o mesmo trecho do período anterior e com o melhor dela · Conquistas: medalhas por semanas cumpridas, revisões em dia, erros recuperados, matérias que viraram, simulados e acertos (sem prêmio por horas num dia), e desafios curtos, sugeridos a partir dos planos ou criados por ela (com metas medidas pelo Lume ou marcadas à mão) · Backup em JSON, com aviso no Início depois de 7 dias sem salvar · Tema escuro.

## Como usar sem instalar nada

Abra `lume.html` no navegador (dois cliques). Os dados ficam salvos nesse navegador, nesse computador. Faça backups em *Ajustes → Baixar backup*.

## Rodar e publicar

```bash
npm install
npm run dev          # desenvolvimento em http://localhost:5173
npm test             # testes do leitor de edital e das sugestões de vínculo
npm run build        # gera dist/ (PWA) para publicar
npm run build:single # gera dist-single/lume.html (arquivo único, abre sem servidor)
```

A pasta `dist/` pode ser publicada de graça no GitHub Pages, Netlify ou Cloudflare Pages. No celular, abra o endereço e use “Adicionar à tela inicial” para instalar como app.

## Sincronização entre aparelhos (Supabase, plano gratuito)

1. Crie uma conta em supabase.com e um projeto novo (plano Free).
2. Em *SQL Editor*, rode o SQL que aparece em *Ajustes → Ver SQL da tabela* (cria a tabela `lume_state` com acesso restrito à dona dos dados).
3. Em *Project Settings → API*, copie a **URL** e a **chave pública (anon/publishable)**.
4. No Lume, *Ajustes → Conta e sincronização*: cole URL e chave, crie a conta com e-mail e senha e entre.
5. Repita o passo 4 no celular (entrar com a mesma conta). Os dados são mesclados, nada é apagado.

Como funciona: cada aparelho guarda tudo localmente e funciona offline. Com login, cada alteração é enviada alguns segundos depois; ao abrir o app ou voltar a ele, os dados da nuvem são mesclados com os locais, item por item, vencendo a alteração mais recente. A URL e a chave também podem ir no build por variáveis `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` (assim ninguém precisa colar nada).

O plano gratuito do Supabase pausa o projeto depois de 7 dias com pouco uso (os dados ficam guardados; reative em supabase.com com *Resume project*). O workflow `.github/workflows/manter-supabase.yml` faz uma consulta mínima a cada 6 horas para isso não acontecer e falha, em vermelho na aba *Actions*, se o Supabase não responder. No app, um aviso no topo aparece quando o aparelho está sem conta conectada ou há mais de um dia sem sincronizar.

## Notificações (metas e revisões do dia)

Em *Ajustes → Notificações*, cada aparelho escolhe a hora do **resumo do dia** (metas, revisões e lembretes de hoje) e do **lembrete do que falta** (só chega se ainda houver meta ou revisão pendente). Funcionam com o Lume fechado, no Android (Firefox ou Chrome) e no computador (com o navegador aberto em segundo plano).

Como funciona: o navegador cria uma inscrição de notificações que é salva junto com os dados (coleção `devices`). O workflow `.github/workflows/notificacoes.yml` roda de hora em hora, lê os dados no Supabase e envia a mensagem certa para cada aparelho cuja hora chegou (`scripts/notificacoes.ts`, textos em `src/lib/notify.ts`). Precisa de login no Lume.

Configuração (uma vez), em *GitHub → Settings → Secrets and variables → Actions → New repository secret*:

- `SUPABASE_SECRET_KEY`: no Supabase, *Project Settings → API Keys → Secret keys* (ou a antiga `service_role`).
- `VAPID_PRIVATE_KEY`: chave privada que forma par com `VITE_VAPID_PUBLIC_KEY` do `.env.production` (gerar um par novo: `npx web-push generate-vapid-keys`).

Teste: *Actions → Notificações → Run workflow* com “forçar” = `resumo` envia o resumo agora para todos os aparelhos ativos.

## Código

- `src/types.ts` — modelo de dados (Subject, Topic, Plan, StudyLog, Review, Cycle, CalEvent)
- `src/store.ts` — estado local (zustand + localStorage), regras de revisão, vínculo de tópicos e mescla para sincronização
- `src/lib/stats.ts` — escopo de cada plano e cálculos
- `src/lib/parseEdital.ts` — leitor do conteúdo programático; `src/lib/match.ts` — similaridade entre tópicos
- `src/lib/route.ts` — rotas de estudo (ordem, datas e revisões por tópico); `src/lib/topicGuide.ts` — lei seca e assunto-base de cada tópico jurídico
- `src/lib/sync.ts` — Supabase (login e sincronização)
- `src/lib/push.ts`, `public/push-sw.js`, `scripts/notificacoes.ts` — notificações
- `src/pages/*` — telas
