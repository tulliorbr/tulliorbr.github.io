# Portfólio do Tullio

Site estático (Vite + TypeScript + three.js) com:

* **Português e inglês** em tudo: botão PT / EN no topo, `?lang=en` no link, e escolha automática pelo idioma do navegador.
* **Frase de impacto** e o **Froid**, um Shih Tzu 3D tosadinho que segue o mouse, pisca, abana o rabo, fica curioso, dorme se você some e dá *zoomies* (clique nele várias vezes ou digite `auau` / `woof`).
* **Easter egg**: digite `froid`, dê dois cliques no mascote ou clique na patinha do rodapé para abrir a ficha secreta do Froid.
* **Trajetória, formação, certificações, idiomas e foto** vindos do LinkedIn, sincronizados automaticamente.
* **Tecnologias** como uma rede neural interativa: passe o mouse para disparar sinapses, clique para fixar, arraste para girar.
* **Projetos** e **tecnologias** editados manualmente.
* **Currículo em PDF** gerado a cada build a partir dos mesmos dados do LinkedIn: `curriculo.pdf` (PT) e `resume.pdf` (EN).

## Como o LinkedIn é lido

O LinkedIn bloqueia leitura anônima (HTTP 999), então o sync usa o ator
[`harvestapi/linkedin-profile-scraper`](https://apify.com/harvestapi/linkedin-profile-scraper) do Apify,
que lê o perfil público **sem usar a sua conta**. Custo: ~US$ 0,004 por leitura; o plano grátis do Apify dá US$ 5/mês.
O plano grátis tem um limite total de perfis, por isso o sync roda **semanalmente** (segunda, 09:00 UTC) e sob demanda.

Fluxo (`.github/workflows/site.yml`):

1. Chama o Apify, normaliza e valida os dados (zod), remove travessões, descarta URLs inseguras.
2. Se a leitura vier quebrada (sem nome, sem experiências quando antes havia, erro HTTP), **nada é sobrescrito** e o job falha (você recebe e-mail do GitHub).
3. Se algo mudou, commita `data/linkedin.json` (e a foto) e publica.
4. Lista no log os textos novos do LinkedIn que ainda não têm tradução (`npm run i18n`).
5. O build regenera os dois PDFs e publica no GitHub Pages.

## Configuração (uma vez)

1. Crie uma conta grátis em <https://apify.com> e copie o token em *Settings → API & Integrations*.
2. No GitHub: *Settings → Secrets and variables → Actions → New repository secret*: `APIFY_TOKEN`.
3. *Settings → Pages → Source: GitHub Actions*.
4. Rode o workflow **LinkedIn sync e deploy** manualmente (*Actions → Run workflow*) para a primeira leitura.

## Editando o conteúdo manual

| Arquivo | O que é |
| --- | --- |
| `content/site.json` | frase de impacto, palavra destacada, intro, e-mail, links e a ficha do Froid (`pet`) |
| `content/technologies.json` | neurônios: `id`, `name`, `group` (cor), `links` (sinapses com outras tecnologias), `note` |
| `content/projects.json` | projetos: `name`, `year`, `summary`, `description`, `links` (`label` + `url`), `images`, `technologies` (ids) |
| `content/linkedin-i18n.json` | traduções dos textos que vêm do LinkedIn (veja abaixo) |
| `content/experience-summaries.json` | resumo curto (PT/EN) de cada experiência, usado no PDF do currículo |

Todo texto manual aceita uma string (igual nos dois idiomas) ou `{ "pt": "...", "en": "..." }`.
Os testes recusam ids inexistentes, links que não sejam `https`, e travessões.

**Fotos dos projetos:** coloque os arquivos em `public/projects/` (`.jpg`, `.png` ou `.webp`) e liste em `images` do projeto:
`{ "file": "projects/psycat-agenda.png", "alt": { "pt": "Agenda do Psycat", "en": "Psycat calendar" } }`. Elas aparecem numa faixa deslizante quando o projeto é aberto.

**Foto do Froid:** fica em `public/froid.jpeg` (aceita `.jpg`, `.jpeg` ou `.png`) e é apontada por `"photo"` em `content/site.json`.

**Traduções do LinkedIn:** o LinkedIn entrega cada texto em um idioma só. Em `content/linkedin-i18n.json`,
cada item de `pairs` é `{ "pt": "...", "en": "..." }`: se o texto do LinkedIn for igual a qualquer um dos lados,
o site mostra o lado do idioma escolhido. `keep` lista textos iguais nos dois idiomas (nomes de tecnologias).
Quando você edita algo no LinkedIn, o texto novo aparece como está até ganhar um par; `npm run i18n` lista o que falta.

**Resumos no currículo:** o PDF nunca copia textos do LinkedIn. O "Sobre" do PDF vem de `resumeAbout` em `content/site.json`, e cada experiência usa o resumo de `content/experience-summaries.json`, achado pela empresa e pelo mês de início (`"2025-09"`). Uma experiência nova sem resumo aparece no PDF só com cargo, empresa e período, e `npm run i18n` avisa qual falta.

## Comandos

```bash
npm install
npm run dev        # gera o PDF e abre o site local
npm test           # testes (lógica, segurança, conteúdo, PDF, DOM)
npm run sync       # precisa de APIFY_TOKEN no ambiente; use -- --force para aceitar perfil sem experiências
npm run build      # gera dist/ com os PDFs
npm run i18n       # textos do LinkedIn sem tradução e experiências sem resumo
npm run knip       # garante que não há código morto
```

## Segurança

* Token do Apify só existe no secret do GitHub; vai em header, nunca em URL ou log (testado).
* Todo texto do LinkedIn vira nó de texto (`textContent`), nunca HTML; o código cliente é verificado contra `innerHTML` e afins.
* CSP restritiva em produção (`script-src 'self'`, sem inline, sem `eval`), `referrer` estrito.
* Foto: só do CDN `media.licdn.com`, só JPEG/PNG conferidos pelos bytes, máximo 2 MB, sem redirecionamentos.
