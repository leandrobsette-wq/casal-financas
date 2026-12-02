# Caixa do Casal — instruções para o Claude

PWA publicado pelo GitHub Pages. Repositório PÚBLICO: nunca commitar dados financeiros, PDFs, nomes completos, e-mails, CPFs ou metas.
Esses dados vivem no Firestore (`config/app`, `tx`, `rules`, `accounts`, `meta/months`).

- Ao mudar qualquer arquivo do app, aumente `VERSAO` em `sw.js`.
- Leitor de banco novo: adicione em `parsers.js` (função `parseX`, `detect`, `parse`) e teste com o PDF real fora do repositório.
  Cada leitor deve preencher `check` comparando a soma dos lançamentos com o saldo/total do próprio documento.
- Categorias ficam em `GROUPS` em `app.js`; ids de categoria já gravados no banco não podem mudar.
