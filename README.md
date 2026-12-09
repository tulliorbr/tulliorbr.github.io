# Portfólio do Tullio

Site estático (Vite + TypeScript + three.js) com:

* **Frase de impacto** e o **Mochi**, um Shih Tzu 3D procedural que segue o mouse, pisca, abana o rabo, fica curioso, dorme se você some e dá *zoomies* (clique nele várias vezes ou digite `auau`).
* **Trajetória, formação, certificações, idiomas e foto** vindos do LinkedIn, sincronizados automaticamente.
* **Tecnologias** como uma rede neural interativa: passe o mouse para disparar sinapses, clique para fixar, arraste para girar.
* **Projetos** e **tecnologias** editados manualmente.
* **Currículo em PDF** gerado a cada build a partir dos mesmos dados do LinkedIn.

## Como o LinkedIn é lido

O LinkedIn bloqueia leitura anônima (HTTP 999), então o sync usa o ator
[`harvestapi/linkedin-profile-scraper`](https://apify.com/harvestapi/linkedin-profile-scraper) do Apify,
que lê o perfil público **sem usar a sua conta**. Custo: ~US$ 0,004 por leitura; o plano grátis do Apify dá US$ 5/mês.
O plano grátis tem um limite total de perfis, por isso o sync roda **semanalmente** (segunda, 09:00 UTC) e sob demanda.

Fluxo (`.github/workflows/site.yml`):

1. Chama o Apify, normaliza e valida os dados (zod), remove travessões, descarta URLs inseguras.
2. Se a leitura vier quebrada (sem nome, sem experiências quando antes havia, erro HTTP), **nada é sobrescrito** e o job falha (você recebe e-mail do GitHub).
3. Se algo mudou, commita `data/linkedin.json` (e a foto) e publica.
4. O build regenera `curriculo.pdf` e publica no GitHub Pages.

## Configuração (uma vez)

1. Crie uma conta grátis em <https://apify.com> e copie o token em *Settings → API & Integrations*.
2. No GitHub: *Settings → Secrets and variables → Actions → New repository secret*: `APIFY_TOKEN`.
3. *Settings → Pages → Source: GitHub Actions*.
4. Rode o workflow **LinkedIn sync e deploy** manualmente (*Actions → Run workflow*) para a primeira leitura.

## Editando o conteúdo manual

| Arquivo | O que é |
| --- | --- |
| `content/site.json` | frase de impacto, palavra destacada, intro, nome do mascote, e-mail, links |
| `content/technologies.json` | neurônios: `id`, `name`, `group` (cor), `links` (sinapses com outras tecnologias), `note` |
| `content/projects.json` | projetos: `name`, `year`, `summary`, `description`, `url`, `repo`, `technologies` (ids) |

Os testes recusam ids inexistentes, links que não sejam `https`, e travessões.

## Comandos

```bash
npm install
npm run dev        # gera o PDF e abre o site local
npm test           # testes (lógica, segurança, conteúdo, PDF, DOM)
npm run sync       # precisa de APIFY_TOKEN no ambiente; use -- --force para aceitar perfil sem experiências
npm run build      # gera dist/ com o PDF
npm run knip       # garante que não há código morto
```

## Segurança

* Token do Apify só existe no secret do GitHub; vai em header, nunca em URL ou log (testado).
* Todo texto do LinkedIn vira nó de texto (`textContent`), nunca HTML; o código cliente é verificado contra `innerHTML` e afins.
* CSP restritiva em produção (`script-src 'self'`, sem inline, sem `eval`), `referrer` estrito.
* Foto: só do CDN `media.licdn.com`, só JPEG/PNG conferidos pelos bytes, máximo 2 MB, sem redirecionamentos.
