// Leitores de extrato/fatura por banco + regras de sugestão.
// Funciona no navegador (window.Fin) e no Node (module.exports).
(function (root) {
  'use strict';

  const MESES = { janeiro: 1, fevereiro: 2, marco: 3, abril: 4, maio: 5, junho: 6, julho: 7, agosto: 8, setembro: 9, outubro: 10, novembro: 11, dezembro: 12 };
  const MES_ABREV = { jan: 1, fev: 2, mar: 3, abr: 4, mai: 5, jun: 6, jul: 7, ago: 8, set: 9, out: 10, nov: 11, dez: 12 };

  const semAcento = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const pad = n => String(n).padStart(2, '0');
  const iso = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;

  // "R$ 1.234,56" / "-R$ 1,00" / "−R$ 3,00" / "+ R$ 15,20" / "350,00" -> centavos (inteiro)
  function money(str) {
    if (str == null) return null;
    const s = String(str).replace(/\u2212/g, '-').replace(/\s+/g, '');
    const m = s.match(/^([+-]?)(?:R\$)?([+-]?)(\d{1,3}(?:\.\d{3})*|\d+),(\d{2})[CD*]?$/);
    if (!m) return null;
    const neg = m[1] === '-' || m[2] === '-';
    const cents = parseInt(m[3].replace(/\./g, ''), 10) * 100 + parseInt(m[4], 10);
    return neg ? -cents : cents;
  }
  const isMoney = s => money(s) !== null;

  function fullText(lines) { return lines.map(l => l.text).join('\n'); }

  // ---------- Inter: extrato de conta corrente ----------
  function parseInter(lines) {
    const txt = fullText(lines);
    const holder = (lines.find(l => /^[A-ZÀ-Ú ]{6,}$/.test(l.text.trim())) || {}).text || '';
    const per = txt.match(/Per[ií]odo:\s*(\d\d)\/(\d\d)\/(\d{4})\s*a\s*(\d\d)\/(\d\d)\/(\d{4})/);
    let balance = null;
    const iSaldo = lines.findIndex(l => /^Saldo total/.test(l.text));
    if (iSaldo >= 0 && lines[iSaldo + 1]) {
      const c = lines[iSaldo + 1].cells.map(c => money(c.s)).filter(v => v !== null);
      if (c.length >= 2) balance = c[1]; else if (c.length) balance = c[0];
    }
    const txs = [];
    let cur = null, last = null;
    for (const l of lines) {
      const t = l.text.trim();
      const h = semAcento(t).match(/^(\d{1,2}) de ([a-z]+) de (\d{4}) Saldo do dia/i);
      if (h) { cur = iso(+h[3], MESES[h[2].toLowerCase()], +h[1]); last = null; continue; }
      if (!cur) continue;
      if (/^(Fale com a gente|SAC:)/.test(t)) { last = null; continue; }
      const moneyCells = l.cells.filter(c => /R\$/.test(c.s) && isMoney(c.s));
      if (moneyCells.length >= 2) {
        const desc = l.cells.filter(c => !moneyCells.includes(c)).map(c => c.s).join(' ');
        last = { date: cur, desc, amount: money(moneyCells[0].s), after: money(moneyCells[1].s) };
        txs.push(last);
      } else if (last && l.cells.length === 1 && l.cells[0].x < 80 && moneyCells.length === 0) {
        last.desc += ' ' + t; // descrição quebrada em duas linhas
        last = null;
      }
    }
    for (const tx of txs) {
      const m = tx.desc.match(/^([^:]+):\s*"?(.*?)"?$/);
      tx.kindLabel = m ? m[1].trim() : '';
      let detail = m ? m[2] : tx.desc;
      detail = detail.replace(/^Cp\s*:\s*\d+-/i, '').replace(/^No estabelecimento\s+/i, '');
      tx.counterpart = detail.trim();
      tx.desc = (tx.kindLabel ? tx.kindLabel + ': ' : '') + tx.counterpart;
      tx.month = tx.date.slice(0, 7);
    }
    let check = null;
    if (txs.length && balance !== null) {
      const opening = txs[0].after - txs[0].amount;
      const got = opening + txs.reduce((a, t) => a + t.amount, 0);
      check = { ok: got === balance, expected: balance, got };
    }
    txs.forEach(t => delete t.after);
    return {
      bank: 'inter', bankName: 'Inter', type: 'corrente', holder: holder.trim(), check,
      period: per ? { from: iso(per[3], per[2], per[1]), to: iso(per[6], per[5], per[4]) } : null,
      balance, txs
    };
  }

  // ---------- Sicoob: extrato conta corrente (transação em várias linhas) ----------
  function parseSicoob(lines) {
    const txt = fullText(lines);
    const holderM = txt.match(/CONTA:\s*[\d.\-]+\s*\/\s*(.+)/);
    const per = txt.match(/PER[IÍ]ODO:\s*(\d\d)\/(\d\d)\/(\d{4})\s*-\s*(\d\d)\/(\d\d)\/(\d{4})/);
    const endY = per ? +per[6] : new Date().getFullYear();
    const endM = per ? +per[5] : 12;
    const balM = txt.match(/\(\+\) SALDO EM CONTA:\s*([\d.,]+)([CD])/);
    const balance = balM ? money(balM[1]) * (balM[2] === 'D' ? -1 : 1) : null;
    const txs = [];
    let started = false, cur = null, opening = null;
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i], t = l.text.trim();
      if (/^DATA\s+HIST/.test(t)) { started = true; continue; }
      if (!started) continue;
      if (/^RESUMO$/.test(t)) break;
      const d = t.match(/^(\d\d)\/(\d\d)\s+(.*)$/);
      if (d) {
        cur = null;
        const rest = d[3];
        if (/^SALDO ANTERIOR/.test(rest) && opening === null && lines[i - 1] && isMoney(lines[i - 1].text.trim())) {
          opening = money(lines[i - 1].text.trim()) * ((lines[i + 1] && lines[i + 1].text.trim() === 'D') ? -1 : 1);
        }
        if (/^SALDO/.test(rest)) continue;
        const valCell = l.cells.slice(1).reverse().find(c => isMoney(c.s));
        if (!valCell) continue;
        const hist = l.cells.filter(c => c !== valCell && !/^\d\d\/\d\d$/.test(c.s)).map(c => c.s).join(' ');
        let sign = 1;
        const nxt = lines[i + 1] && lines[i + 1].text.trim();
        if (nxt === 'D') sign = -1;
        const mm = +d[2];
        const y = mm > endM ? endY - 1 : endY;
        cur = { date: iso(y, mm, +d[1]), hist, amount: sign * Math.abs(money(valCell.s)), details: [] };
        txs.push(cur);
        continue;
      }
      if (!cur) continue;
      if (t === 'C' || t === 'D') continue;
      if (isMoney(t)) { cur = null; continue; } // saldo do dia
      cur.details.push(t);
    }
    for (const tx of txs) {
      const det = tx.details.filter(s => !/^\*{3}|^DOC\.: Pix$/i.test(s));
      const doc = det.find(s => /^DOC\.:/.test(s));
      const names = det.filter(s => !/^DOC\.:/.test(s) && !/^(Recebimento|Pix|Pagamento|Transfer)/i.test(s));
      tx.counterpart = names.length ? names[names.length - 1] : (doc ? doc.replace(/^DOC\.:\s*/, '') : '');
      tx.desc = tx.hist + (tx.counterpart ? ': ' + tx.counterpart : '');
      tx.kindLabel = tx.hist;
      tx.month = tx.date.slice(0, 7);
      delete tx.details; delete tx.hist;
    }
    let check = null;
    if (opening !== null && balance !== null) {
      const got = opening + txs.reduce((a, t) => a + t.amount, 0);
      check = { ok: got === balance, expected: balance, got };
    }
    return {
      bank: 'sicoob', bankName: 'Sicoob', type: 'corrente', holder: holderM ? holderM[1].trim() : '', check,
      period: per ? { from: iso(per[3], per[2], per[1]), to: iso(per[6], per[5], per[4]) } : null,
      balance, txs
    };
  }

  // ---------- PicPay: extrato de conta ----------
  function parsePicPay(lines) {
    const txt = fullText(lines);
    const holder = lines[0] ? lines[0].text.trim() : '';
    let balance = null;
    const iP = lines.findIndex(l => /^Per[ií]odo\s+Saldo final/.test(l.text));
    let period = null;
    if (iP >= 0 && lines[iP + 1]) {
      const ms = lines[iP + 1].cells.find(c => isMoney(c.s));
      if (ms) balance = money(ms.s);
      const pm = semAcento(lines[iP + 1].text).match(/(\d{1,2}) a (\d{1,2}) de ([a-z]+) de (\d{4})/i);
      if (pm) { const mo = MESES[pm[3].toLowerCase()]; period = { from: iso(pm[4], mo, pm[1]), to: iso(pm[4], mo, pm[2]) }; }
    }
    const COL_MIN = 225, COL_MAX = 345;
    const txs = [], dayEnd = [];
    let cur = null;
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i], t = l.text.trim();
      const h = semAcento(t).match(/^(\d{1,2}) de ([a-z]+) (\d{4})\s+Saldo ao final/i);
      if (h) {
        cur = iso(+h[3], MESES[h[2].toLowerCase()], +h[1]);
        const mc = l.cells.map(c => (c.s.match(/-?R\$\s*[\d.]+,\d{2}/) || [])[0]).filter(Boolean);
        if (mc.length) dayEnd.push({ date: cur, bal: money(mc[mc.length - 1]) });
        continue;
      }
      if (!cur) continue;
      if (!/^\d\d:\d\d$/.test(l.cells[0] && l.cells[0].s)) continue;
      const valCell = l.cells[l.cells.length - 1];
      const amount = money(valCell.s);
      if (amount === null) continue;
      const tipo = l.cells[1] ? l.cells[1].s : '';
      let origem = (l.cells.find(c => c.x >= COL_MIN && c.x < COL_MAX) || {}).s || '';
      const forma = (l.cells.find(c => c.x >= COL_MAX && c.x < 480 && c !== valCell) || {}).s || '';
      if (!origem) {
        const near = lines.filter(o => o.page === l.page && o !== l && Math.abs(o.y - l.y) < 10 &&
          o.cells.length === 1 && o.cells[0].x >= COL_MIN && o.cells[0].x < COL_MAX).sort((a, b) => b.y - a.y);
        origem = near.map(o => o.cells[0].s).join(' ');
      }
      txs.push({ date: cur, month: cur.slice(0, 7), kindLabel: tipo, counterpart: origem, forma, amount,
        desc: tipo + (origem ? ': ' + origem : '') });
    }
    let check = null;
    if (dayEnd.length && balance !== null) {
      // confere dia a dia: saldo do dia anterior + movimentos do dia = saldo do dia
      const days = dayEnd.slice().sort((a, b) => a.date < b.date ? -1 : 1);
      const first = days[0];
      let run = first.bal - txs.filter(t => t.date === first.date).reduce((a, t) => a + t.amount, 0);
      let ok = true;
      for (const d of days) {
        run += txs.filter(t => t.date === d.date).reduce((a, t) => a + t.amount, 0);
        if (run !== d.bal) ok = false;
      }
      check = { ok: ok && run === balance, expected: balance, got: run };
    }
    return { bank: 'picpay', bankName: 'PicPay', type: 'aplicacao', holder, period, balance, txs, check };
  }

  // ---------- Fatura do cartão Inter ----------
  function parseFaturaInter(lines) {
    const txt = fullText(lines);
    const holderM = txt.match(/Ol[aá],\s*([^!]+)!/);
    let due = null, total = null;
    const b = txt.match(/\d{4}\*{4}(\d{4})\s+(\d\d)\/(\d\d)\/(\d{4})\s+R\$\s*([\d.,]+)/);
    if (b) { due = iso(b[4], b[3], b[2]); total = money(b[5]); }
    const iBol = lines.findIndex(l => /\d{4}\*{4}\d{4}\s+\d\d\/\d\d\/\d{4}/.test(l.text));
    const holderLine = iBol > 0 && /^[A-ZÀ-Ú ]+$/.test(lines[iBol - 1].text.trim()) ? lines[iBol - 1] : null;
    const txs = [];
    let card = '';
    let inDespesas = false;
    for (const l of lines) {
      const t = l.text.trim();
      if (/^Despesas da fatura/.test(t)) { inDespesas = true; continue; }
      if (/Pr[oó]xima fatura/.test(t)) inDespesas = false;
      if (!inDespesas) continue;
      const c = t.match(/^CART[AÃ]O\s+(\d{4}\*+\d{4})/);
      if (c) { card = c[1]; continue; }
      const d = semAcento(t).match(/^(\d\d) de ([a-z]{3})\. (\d{4})/i);
      if (!d) continue;
      const valCell = l.cells[l.cells.length - 1];
      const raw = valCell.s.replace(/\s+/g, '');
      const v = money(raw.replace(/^\+/, ''));
      if (v === null) continue;
      const credit = /^\+/.test(raw);
      const desc = l.cells.slice(1, -1).map(x => x.s).filter(s => s !== '-').join(' ');
      const parc = desc.match(/\(Parcela (\d+) de (\d+)\)/i);
      txs.push({
        date: iso(+d[3], MES_ABREV[d[2].toLowerCase()], +d[1]),
        month: due ? due.slice(0, 7) : null,
        desc, counterpart: desc.replace(/\s*\(Parcela.*\)/i, ''),
        amount: credit ? Math.abs(v) : -Math.abs(v), card,
        parcela: parc ? `${parc[1]}/${parc[2]}` : null, kindLabel: credit ? 'Crédito na fatura' : 'Compra no cartão'
      });
    }
    for (const tx of txs) if (!tx.month) tx.month = tx.date.slice(0, 7);
    let check = null;
    if (total !== null) {
      const got = -txs.filter(t => !/PAGTO|PAGAMENTO/i.test(t.desc)).reduce((a, t) => a + t.amount, 0);
      check = { ok: got === total, expected: total, got };
    }
    return { check,
      bank: 'inter', bankName: 'Inter', type: 'cartao',
      holder: holderLine ? holderLine.text.trim() : (holderM ? holderM[1].trim() : ''),
      period: due ? { from: due, to: due } : null, due, balance: total != null ? -total : null, txs
    };
  }

  function detect(lines) {
    const t = fullText(lines);
    if (/Despesas da fatura/.test(t) && /(Inter|Loop)/.test(t)) return 'fatura-inter';
    if (/Institui[cç][aã]o: Banco Inter/.test(t)) return 'inter';
    if (/SICOOB/.test(t) && /HIST[OÓ]RICO DE MOVIMENTA/.test(t)) return 'sicoob';
    if (/PicPay/.test(t) && /Extrato de conta/.test(t)) return 'picpay';
    return null;
  }

  function parse(lines) {
    const kind = detect(lines);
    if (!kind) return null;
    const r = kind === 'inter' ? parseInter(lines) : kind === 'sicoob' ? parseSicoob(lines)
      : kind === 'picpay' ? parsePicPay(lines) : parseFaturaInter(lines);
    r.kind = kind;
    return r;
  }

  // ---------- Chave para aprender categorias ----------
  function learnKey(tx) {
    let s = semAcento(tx.counterpart || tx.desc).toUpperCase();
    s = s.replace(/\(PARCELA.*?\)/g, '')
      .replace(/^CP\s*:\s*\d+-/, '')
      .replace(/[0-9A-F]{8}-[0-9A-F-]{20,}/g, '')
      .replace(/\d{3,}/g, '')
      .replace(/[^A-Z0-9* ]+/g, ' ')
      .replace(/\s+/g, ' ').trim();
    const k = semAcento(tx.kindLabel || '').toUpperCase().replace(/[^A-Z ]/g, '').trim();
    // Para Pix/TED de pessoa a chave inclui o tipo (enviado/recebido); para lojas, só o nome.
    if (/PIX|TRANSF|TED/.test(k)) return (tx.amount > 0 ? 'IN ' : 'OUT ') + s;
    return s || k;
  }

  // ---------- Sugestões iniciais (palavras-chave) ----------
  const KEYWORDS = [
    [/SAL[AÁ]RIO|PROVENTOS|FOLHA/, 'salario'],
    [/RENDIMENTO/, 'rendimentos'],
    [/CASHBACK/, 'cashback'],
    [/CRED COMPRA|ESTORNO|CREDITO DE COMPRA|DEVOLVID/, 'estorno'],
    [/ROTATIVO|IOF|JUROS|ENCARGO|TARIFA|ANUIDADE/, 'tarifas'],
    [/CONSORCIO/, 'consorcio'],
    [/SUPER |SUPERMERC|MART\b|EMPORIO|ATACAD|HORTIFRUTI|SACOLAO|ASSAI|CARREFOUR/, 'mercado'],
    [/IFOOD|RAPPI|AIQFOME/, 'delivery'],
    [/VETERINAR|PET ?SHOP|PETZ|COBASI|PETLOVE|AGROPET|RACAO/, 'luma'],
    [/POSTO|SHELL|ABASTEC|IPIRANGA|PETROBRAS|BR MANIA/, 'combustivel'],
    [/UBER|99 ?APP|99POP|TAXI|CABIFY/, 'apps-transporte'],
    [/GV BUS|TRANSPORTE METROPOLITANO|ONIBUS|METRO\b|BILHETE/, 'onibus'],
    [/PNEU|ESTETICA AUTOMOTIVA|LAVA ?JATO|OFICINA|AUTO PECAS|MECANIC/, 'carro-manutencao'],
    [/DROGA|FARMACIA|PHARMA|DROGASIL|PANVEL|PACHECO/, 'farmacia'],
    [/GROWTH|SUPLEMENT|ACADEMIA|SMART FIT|GYM/, 'academia'],
    [/LANCH|LANCHE|COFFEE|CAFE|GELAT|SORVET|MILKY|PADARIA|PANIFIC|DOCERIA/, 'lanches'],
    [/RESTAUR|SPOLETO|CANTINA|BURGER|PIZZA|SUPERFOODS|OUTBACK|MADERO/, 'restaurantes'],
    [/\bBAR\b|BAR DO|CERVEJ|CHOPP|PUB\b/, 'bares'],
    [/INTERNET|MICRON|FIBRA|CLARO NET|NET SERV/, 'internet'],
    [/VIVO|TIM\b|CLARO\b|OI MOVEL/, 'celular'],
    [/ENERGIA|CEMIG|EDP|LUZ\b/, 'energia'],
    [/SANEAMENTO|COPASA|CESAN|AGUA\b/, 'agua'],
    [/PLAYSTATION|STEAM|NETFLIX|SPOTIFY|DISNEY|PRIME VIDEO|HBO|YOUTUBE/, 'streaming'],
    [/ANTHROPIC|CLAUDE|OPENAI|CHATGPT|GOOGLE|USE\.?AI|MICROSOFT|APPLE\.COM|ICLOUD/, 'software'],
    [/MERCADOLIVRE|MERCADO LIVRE|MAGALU|AMAZON|SHOPEE|MARKETPLACE|ALIEXPRESS|SHEIN/, 'compras-online'],
    [/MOVEI|EMMA SLEEP|COLCHAO|TOK ?STOK|ETNA/, 'moveis'],
    [/ESTRATEGIACON|CURSO|ALURA|UDEMY|FACULDADE|ESCOLA/, 'cursos'],
    [/MINISTERIO|RECEITA FEDERAL|DETRAN|PREFEITURA|DARF|GRU\b|IPVA/, 'impostos'],
    [/AEROPORTO|LATAM|GOL LINHAS|AZUL LINHAS|HOTEL|AIRBNB|BOOKING/, 'viagens'],
    [/ELETRO|ELETRONIC|KABUM/, 'eletronicos']
  ];

  // Retorna {cat, why} ou {cat:null}
  function suggest(tx, ctx) {
    const people = (ctx && ctx.people) || [];
    const desc = semAcento(tx.desc).toUpperCase();
    const cp = semAcento(tx.counterpart || '').toUpperCase();
    const kl = semAcento(tx.kindLabel || '').toUpperCase();
    // 1) Salário vem antes do nome (o Inter coloca o nome do titular na linha do salário)
    if (/SALARIO/.test(desc)) return { cat: 'salario', why: 'Salário' };
    // 2) Pagamento de fatura
    if (/PAGAMENTO.*FATURA|PAGTO DEBITO AUTOMATICO|PAGAMENTO RECEBIDO|PAGAMENTO DE FATURA/.test(desc))
      return { cat: 'pag-fatura', why: 'Pagamento de fatura do cartão' };
    // 3) Pix/TED entre os dois (ou para a própria conta em outro banco)
    if (/PIX|TRANSF|TED|DOC/.test(kl + ' ' + desc)) {
      for (const p of people) {
        const full = semAcento(p.fullName || '').toUpperCase();
        if (full && (cp.includes(full) || desc.includes(full))) return { cat: 'entre-contas', why: 'Pix entre contas de ' + p.name };
      }
    }
    // 4) Aprendido
    if (ctx && ctx.rules) {
      const r = ctx.rules[learnKey(tx)];
      if (r) return { cat: r, why: 'Aprendido com lançamentos anteriores' };
    }
    // 5) Palavras-chave
    for (const [re, cat] of KEYWORDS) if (re.test(desc)) return { cat, why: 'Palavra-chave' };
    // 6) Pix recebido de terceiros: provável reembolso/divisão de conta
    if (tx.amount > 0 && /PIX RECEBIDO/.test(kl)) return { cat: 'outras-rec', why: 'Pix recebido de terceiro (todo recebimento é receita)' };
    if (tx.amount > 0) return { cat: 'outras-rec', why: 'Recebimento (todo recebimento é receita)' };
    return { cat: null, why: '' };
  }

  // FNV-1a 32 bits, duas passadas -> id estável
  function hash(str) {
    let h1 = 0x811c9dc5, h2 = 0x01000193 ^ 0x5bd1e995;
    for (let i = 0; i < str.length; i++) {
      const c = str.charCodeAt(i);
      h1 ^= c; h1 = Math.imul(h1, 0x01000193) >>> 0;
      h2 ^= c; h2 = Math.imul(h2, 0x5bd1e995) >>> 0; h2 ^= h2 >>> 13;
    }
    return (h1 >>> 0).toString(36) + (h2 >>> 0).toString(36);
  }

  const api = { parse, detect, parseInter, parseSicoob, parsePicPay, parseFaturaInter, money, learnKey, suggest, hash, semAcento };
  root.Fin = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
