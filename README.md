# Casal Finanças — app de finanças (PWA)

App instalável para o casal controlar gastos, receitas e metas a partir dos extratos e faturas em PDF.

## Privacidade
- Este repositório é **público** (exigência do GitHub Pages grátis). Por isso **nenhum dado financeiro, nome, e-mail ou meta fica aqui**.
- Os lançamentos, contas, categorias aprendidas, nomes e metas ficam no **Firestore** do projeto Firebase do casal, protegidos por login e por regras que só liberam os dois e-mails.
- O PDF é lido no próprio celular (pdf.js). O arquivo não é enviado para lugar nenhum; só os lançamentos extraídos vão para o banco.
- `firebase-config.js` contém a configuração pública do app web do Firebase. Ela foi feita para ficar no código; não é senha.

## Estrutura
- `index.html` — tela e estilos
- `app.js` — lógica (fila de conferência, categorias, visão por pessoa, metas, login)
- `parsers.js` — leitores por banco: Inter (conta e fatura do cartão), Sicoob, PicPay
- `extract.js` — transforma o texto do PDF em linhas
- `lib/` — pdf.js e Firebase (cópias locais, para funcionar sem internet)
- `manifest.webmanifest`, `sw.js`, `icons/` — instalação e uso offline
- `firestore.rules.exemplo` — regras de acesso (copie no console do Firebase com os e-mails reais)

## Instalar no celular
- Galaxy (Chrome): abra o endereço, menu ⋮ > Instalar app.
- iPhone (Safari): abra o endereço, Compartilhar > Adicionar à Tela de Início.
