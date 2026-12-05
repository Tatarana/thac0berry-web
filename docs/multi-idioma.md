# Plano: descrições em Inglês e Português

Anotado em 2026-12-05. **Guardado no backlog; nada implementado.** Cada fase só começa com o "ok" do usuário.

## Escopo e decisões do usuário

- Dois idiomas no começo: inglês e português (pt-BR).
- Só o **conteúdo descritivo** é traduzido. Nomes (monstros, personagens, magias, poderes, kits, itens,
  divindades), interface, campos mecânicos curtos e unidades ficam em inglês.
- **Termos de jogo** (`saving throw`, `hit points`, `level`...) ficam em inglês como termos (rótulos, campos,
  nomes de regra); traduzem-se só quando estão no meio de texto descritivo corrido. **Sigla nunca se traduz**
  (THAC0, AC, XP, HP, PSP...).
- **Tabelas:** traduzir cabeçalhos e frases; manter nomes e números.
- **Traduções privadas:** não vão para repositório público nem para o site público. **Qualquer pessoa com
  login pode ler** (sem lista de contas autorizadas); quem não está logado vê só inglês.
- Em aberto: a ordem das ondas. Sugestão apresentada: a da tabela abaixo; monstros sobem se o usuário
  consultar mais como mestre.

## Volume (medido em 2026-12-05, sem o texto bruto de wiki)

38,7 milhões de caracteres únicos, cerca de 141 mil parágrafos.

| Onda | Conteúdo | Milhões de caracteres |
|---|---|---|
| 1 | Raças, proficiências, psiônicos | 1,2 |
| 2 | Magias | 6,8 |
| 3 | Regras | 6,2 |
| 4 | Kits | 6,0 |
| 5 | Itens mágicos e divindades | 7,2 |
| 6 | Monstros | 11,4 |

## Princípios

- O inglês continua sendo a fonte. Ids, schemas e fichas não mudam.
- As regras do app só leem inglês: há texto interpretado pelo código (requisitos de kit, tabelas das regras).
  A tradução vale só para exibição.
- O texto gravado nas fichas (habilidades raciais, cópia de item criado etc.) continua em inglês.
- Sem tradução, aparece o inglês.

## Arquitetura

- **Memória de tradução por parágrafo**, ligada a uma assinatura do original: texto repetido é traduzido uma
  vez; correção no inglês só invalida o parágrafo alterado.
- **Armazenamento privado:** repositório privado próprio para a memória; a montagem gera os arquivos
  `pt-BR/` com a mesma estrutura de `public/data/` e os envia a um bucket privado (Supabase Storage). A web
  baixa com a sessão do usuário, só para quem escolher português. Nada disso passa pelo build público
  do GitHub Pages. Criar repositório, bucket e política de acesso (migração em produção) pede "ok" próprio.
- **Acesso:** política do bucket liberando leitura a qualquer usuário autenticado.
- **Na tela:** Settings → `Descriptions: English / Português`, botão para ver o original e marca de
  tradução automática. Sem login, só inglês.

## Qualidade

1. Glossário aprovado pelo usuário (cerca de 300 termos de jogo).
2. Lista de "não traduzir" gerada dos próprios dados (todos os nomes e siglas).
3. Validadores: números e dados (`1d4+1`), tabelas, marcações e nomes iguais ao original; o que reprovar é
   refeito ou fica em inglês.
4. Revisão por amostragem com um segundo modelo; o usuário confere amostras de cada onda.

## Fases

| Fase | Entrega | Critério para avançar |
|---|---|---|
| 0. Fundação | Auditoria dos campos que o código interpreta, lista do que traduzir, glossário | Usuário aprova o glossário |
| 1. Piloto | ~300 mil caracteres variados, comparação de modelos às cegas | Usuário escolhe o modelo, com custo medido |
| 2. Encanamento | Repositório e bucket privados, scripts, validadores, opção de idioma, piloto no ar | Testes de regras idênticos com português ligado |
| 3. Produção | Ondas em lote | Validadores e amostra de cada onda |
| 4. Manutenção | Aviso de parágrafos novos ou desatualizados | Contínuo |
| 5. Depois | iPad (aumenta bastante o app), interface em português, espanhol | A decidir |

## Custo estimado (API em lote; preços de 2026-11-03)

Cerca de 11 milhões de tokens de entrada e 15 milhões de saída, estimados por contagem de caracteres.

| Modelo | Só a tradução | Com raciocínio, glossário, retrabalho e revisão |
|---|---|---|
| Claude Opus 5.5 | ~US$ 170 | US$ 250–400 |
| Claude Sonnet 5.5 | ~US$ 85 | US$ 130–200 |
| Claude Haiku 5.5 | menos de US$ 10 | US$ 10–30 |

A API é cobrada numa conta do Claude Console, separada da assinatura do claude.ai. Nenhuma chave no
repositório.
