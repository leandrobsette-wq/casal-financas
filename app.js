/* Casal Finanças — lógica do app (v1) */
(function () {
  'use strict';
  const Fin = window.Fin;

  // ---------------- Pessoas e categorias ----------------
  // Nomes, metas e renda NÃO ficam no código (o repositório é público): vêm de config/app no banco.
  let PEOPLE = [];
  let OWNERS = { casal: 'Conjunta' };
  let GOALS = [];
  function applyConfig(cfg) {
    S.config = cfg || null;
    PEOPLE = (cfg && cfg.people) || [];
    OWNERS = { casal: 'Conjunta' };
    PEOPLE.forEach(p => { OWNERS[p.id] = p.name; });
    GOALS = (cfg && cfg.goals) || [];
    applyCustomCats();
  }
  // Categorias criadas pelo casal ficam em config/app (customCats) e entram no fim do grupo escolhido.
  function applyCustomCats() {
    for (const c of ((S.config && S.config.customCats) || [])) {
      const g = GROUPS.find(x => x.id === c.group);
      if (!g || CAT[c.id]) continue;
      g.cats.push([c.id, c.name]);
      CAT[c.id] = { id: c.id, name: c.name, group: g, custom: true };
    }
  }
  async function createCat(groupId, name) {
    name = String(name || '').trim().slice(0, 40);
    if (!name) return null;
    const g = GROUPS.find(x => x.id === groupId); if (!g) return null;
    const exist = g.cats.find(([, n]) => Fin.semAcento(n).toLowerCase() === Fin.semAcento(name).toLowerCase());
    if (exist) return exist[0];
    const id = 'u-' + Fin.semAcento(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) + '-' + Date.now().toString(36).slice(-4);
    const cfg = Object.assign({}, S.config || {});
    cfg.customCats = [...(cfg.customCats || []), { id, group: groupId, name }];
    await S.store.setConfig(cfg);
    S.config = cfg; applyCustomCats();
    return id;
  }
  const ACC_TYPES = { corrente: 'Conta corrente', cartao: 'Cartão de crédito', aplicacao: 'Aplicação', dinheiro: 'Dinheiro' };

  // kind: despesa | receita | guardar (patrimônio) | transf (não conta)
  const GROUPS = [
    { id: 'moradia', name: 'Moradia', kind: 'despesa', hue: 215, cats: [['aluguel', 'Aluguel ou financiamento'], ['condominio', 'Condomínio'], ['energia', 'Energia'], ['agua', 'Água e gás'], ['internet', 'Internet e TV'], ['casa-manutencao', 'Manutenção e reparos'], ['moveis', 'Móveis e decoração']] },
    { id: 'alimentacao', name: 'Alimentação', kind: 'despesa', hue: 28, cats: [['mercado', 'Supermercado'], ['restaurantes', 'Restaurantes'], ['delivery', 'Delivery'], ['lanches', 'Lanches, café e sorvete']] },
    { id: 'transporte', name: 'Transporte', kind: 'despesa', hue: 190, cats: [['combustivel', 'Combustível'], ['apps-transporte', 'Uber e 99'], ['onibus', 'Ônibus'], ['carro-manutencao', 'Manutenção e lavagem do carro'], ['estacionamento', 'Estacionamento e pedágio'], ['carro-docs', 'IPVA, seguro e licenciamento']] },
    { id: 'saude', name: 'Saúde', kind: 'despesa', hue: 150, cats: [['farmacia', 'Farmácia'], ['consultas', 'Consultas e exames'], ['plano-saude', 'Plano de saúde'], ['academia', 'Academia e suplementos']] },
    { id: 'pessoal', name: 'Cuidados pessoais', kind: 'despesa', hue: 330, cats: [['beleza', 'Beleza e estética'], ['roupas', 'Roupas e calçados']] },
    { id: 'lazer', name: 'Lazer', kind: 'despesa', hue: 270, cats: [['bares', 'Bares e saídas'], ['viagens', 'Viagens e passeios'], ['streaming', 'Streaming e jogos'], ['hobbies', 'Hobbies']] },
    { id: 'educacao', name: 'Educação', kind: 'despesa', hue: 245, cats: [['cursos', 'Cursos e concursos'], ['livros', 'Livros e material']] },
    { id: 'compras', name: 'Compras', kind: 'despesa', hue: 300, cats: [['compras-online', 'Compras online'], ['eletronicos', 'Eletrônicos'], ['casa-utilidades', 'Utilidades para casa'], ['presentes', 'Presentes']] },
    { id: 'servicos', name: 'Contas e assinaturas', kind: 'despesa', hue: 200, cats: [['celular', 'Celular'], ['software', 'Apps, software e IA']] },
    { id: 'financeiro', name: 'Impostos e encargos', kind: 'despesa', hue: 5, cats: [['tarifas', 'Juros, IOF e tarifas'], ['impostos', 'Impostos e taxas'], ['seguros', 'Seguros']] },
    { id: 'compromissos', name: 'Empréstimos e consórcios', kind: 'despesa', hue: 15, cats: [['consorcio', 'Consórcio'], ['emprestimos', 'Empréstimos e financiamentos']] },
    { id: 'familia', name: 'Família e doações', kind: 'despesa', hue: 45, cats: [['ajuda-familia', 'Ajuda a familiares'], ['luma', 'Luma'], ['doacoes', 'Doações']] },
    { id: 'outros', name: 'Outras despesas', kind: 'despesa', hue: 220, cats: [['outros', 'Outros gastos'], ['estorno', 'Estornos e créditos']] },
    { id: 'trabalho', name: 'Renda do trabalho', kind: 'receita', hue: 145, cats: [['salario', 'Salário'], ['decimo', '13º salário'], ['beneficios', 'Férias e bônus'], ['servicos', 'Serviços prestados'], ['extra', 'Renda extra']] },
    { id: 'rendimentos', name: 'Rendimentos', kind: 'receita', hue: 160, cats: [['rendimentos', 'Rendimento de aplicações'], ['cashback', 'Cashback']] },
    { id: 'outras-rec', name: 'Outras receitas', kind: 'receita', hue: 130, cats: [['reembolsos', 'Reembolsos e divisão de conta'], ['presentes-rec', 'Presentes recebidos'], ['outras-rec', 'Outras receitas']] },
    { id: 'patrimonio', name: 'Patrimônio', kind: 'guardar', hue: 230, cats: [['aporte', 'Aplicação ou reserva']] },
    { id: 'transferencias', name: 'Transferências', kind: 'transf', hue: 220, cats: [['entre-contas', 'Entre contas do casal'], ['pag-fatura', 'Pagamento de fatura']] }
  ];
  const CAT = {};
  for (const g of GROUPS) for (const [id, name] of g.cats) CAT[id] = { id, name, group: g };
  const KIND_LABEL = { despesa: 'Despesa', receita: 'Receita', guardar: 'Investimento', transf: 'Não conta' };

  // ---------------- Utilidades ----------------
  const $ = (s, el = document) => el.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ICON_ADD = '<svg class="ic-add" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 4.5v7M4.5 8h7" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
  const ALERTA_PCT = 0.25;
  const brl = c => (c < 0 ? '−' : '') + 'R$ ' + (Math.abs(c) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const brl0 = c => (c < 0 ? '−' : '') + 'R$ ' + Math.round(Math.abs(c) / 100).toLocaleString('pt-BR');
  const MES_NOME = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const monthLabel = m => { const [y, mo] = m.split('-'); return MES_NOME[+mo - 1] + ' de ' + y; };
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const dayLabel = d => { const [y, m, dd] = d.split('-'); return `${+dd} de ${MES_NOME[+m - 1].slice(0, 3)}`; };
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const addMonth = (m, n) => { let [y, mo] = m.split('-').map(Number); mo += n; while (mo > 12) { mo -= 12; y++; } while (mo < 1) { mo += 12; y--; } return `${y}-${String(mo).padStart(2, '0')}`; };
  const ls = {
    get(k, d) { try { const v = localStorage.getItem('cdc:' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('cdc:' + k, JSON.stringify(v)); } catch (e) { /* sem armazenamento */ } }
  };
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toast._t); toast._t = setTimeout(() => { t.hidden = true; }, 2600);
  }

  // ---------------- Armazenamento (db compartilhado ou local) ----------------
  // Interface: subscribeMonth, subscribePending, subscribeRules, subscribeAccounts, subscribeMeta,
  //            existingIds, setTx, updateTx, deleteTx, setRule, setAccount, setMeta
  function LocalStore() {
    const data = ls.get('data', { tx: {}, rules: {}, accounts: {}, meta: { months: [] } });
    const subs = new Set();
    const save = () => { ls.set('data', data); subs.forEach(f => f()); };
    const sub = fn => { subs.add(fn); setTimeout(fn, 0); return () => subs.delete(fn); };
    return {
      mode: 'local',
      subscribeMonth: (m, cb) => sub(() => cb(Object.values(data.tx).filter(t => t.month === m))),
      subscribePending: cb => sub(() => cb(Object.values(data.tx).filter(t => t.status === 'pendente'))),
      subscribeRules: cb => sub(() => cb(Object.values(data.rules))),
      subscribeAccounts: cb => sub(() => cb(Object.values(data.accounts))),
      subscribeMeta: cb => sub(() => cb(data.meta)),
      subscribeConfig: cb => sub(() => cb(data.config || null)),
      async setConfig(c) { data.config = c; save(); },
      async txByAccount(acc) { return Object.values(data.tx).filter(t => t.account === acc); },
      async findByAmount(v) { return Object.values(data.tx).filter(t => t.amount === v); },
      async existingIds(acc, month) { return new Set(Object.values(data.tx).filter(t => t.account === acc && t.month === month).map(t => t.id)); },
      async setTxMany(list, onProg) { list.forEach(t => { data.tx[t.id] = t; }); onProg && onProg(list.length); save(); },
      async updateTx(id, patch) { if (data.tx[id]) Object.assign(data.tx[id], patch); save(); },
      async updateTxMany(items) { items.forEach(([id, p]) => { if (data.tx[id]) Object.assign(data.tx[id], p); }); save(); },
      async deleteTx(id) { delete data.tx[id]; save(); },
      async setRule(id, r) { data.rules[id] = r; save(); },
      async setAccount(id, a) { data.accounts[id] = a; save(); },
      async setMeta(m) { data.meta = m; save(); }
    };
  }

  function DbStore(db) {
    const unwrap = snap => snap.docs.map(d => Object.assign({ id: d.id }, d.data()));
    const onErr = e => { console.warn('db', e); setSync('erro', e && e.code === 'permission-denied' ? 'Este e-mail não tem acesso aos dados.' : 'Não foi possível ler os dados agora (' + (e && e.code) + ').'); };
    async function pool(items, n, fn, onProg) {
      let i = 0, done = 0;
      const worker = async () => {
        while (i < items.length) {
          const it = items[i++];
          try { await fn(it); } catch (e) {
            if (e && e.code === 'unavailable') { await new Promise(r => setTimeout(r, 400 + Math.random() * 600)); await fn(it); } else throw e;
          }
          done++; onProg && onProg(done);
        }
      };
      await Promise.all(Array.from({ length: n }, worker));
    }
    function watch(q, cb) {
      let first = true;
      const timer = setTimeout(() => setSync('lento', 'Os dados estão demorando para chegar.'), 10000);
      return q.onSnapshot(s => {
        if (!s.metadata.fromCache) { clearTimeout(timer); if (first) { first = false; setSync('ok'); } }
        cb(s);
      }, e => { clearTimeout(timer); onErr(e); });
    }
    return {
      mode: 'db',
      subscribeMonth: (m, cb) => watch(db.collection('tx').where('month', '==', m), s => cb(unwrap(s))),
      subscribePending: cb => watch(db.collection('tx').where('status', '==', 'pendente').limit(1000), s => cb(unwrap(s))),
      subscribeRules: cb => watch(db.collection('rules'), s => cb(unwrap(s))),
      subscribeAccounts: cb => watch(db.collection('accounts'), s => cb(unwrap(s))),
      subscribeMeta: cb => watch(db.doc('meta/months'), s => cb(s.exists ? s.data() : { months: [] })),
      subscribeConfig: cb => watch(db.doc('config/app'), s => cb(s.exists ? s.data() : null)),
      async setConfig(c) { await db.doc('config/app').set(c); },
      async txByAccount(acc) { const s = await db.collection('tx').where('account', '==', acc).limit(1000).get(); return unwrap(s); },
      async findByAmount(v) { const s = await db.collection('tx').where('amount', '==', v).limit(50).get(); return unwrap(s); },
      async existingIds(acc, month) {
        const s = await db.collection('tx').where('account', '==', acc).where('month', '==', month).limit(1000).get();
        return new Set(s.docs.map(d => d.id));
      },
      async setTxMany(list, onProg) {
        for (let i = 0; i < list.length; i += 400) {
          const batch = db.batch();
          list.slice(i, i + 400).forEach(t => { const { id, ...body } = t; batch.set(db.doc('tx/' + id), body); });
          await batch.commit(); onProg && onProg(Math.min(list.length, i + 400));
        }
      },
      async updateTx(id, patch) { await db.doc('tx/' + id).update(patch); },
      async updateTxMany(items) {
        for (let i = 0; i < items.length; i += 400) {
          const batch = db.batch();
          items.slice(i, i + 400).forEach(([id, p]) => batch.update(db.doc('tx/' + id), p));
          await batch.commit();
        }
      },
      async deleteTx(id) { await db.doc('tx/' + id).delete(); },
      async setRule(id, r) { await db.doc('rules/' + id).set(r); },
      async setAccount(id, a) { const { id: _x, ...body } = a; await db.doc('accounts/' + id).set(body); },
      async setMeta(m) { await db.doc('meta/months').set(m); }
    };
  }

  function setSync(state, msg) {
    const el = $('#sync');
    if (!el) return;
    el.dataset.state = state;
    el.textContent = state === 'ok' ? 'Sincronizado entre os celulares' : state === 'local' ? 'Só neste aparelho' : msg || '';
    el.title = msg || '';
  }

  // ---------------- Estado ----------------
  const S = {
    store: null, me: ls.get('me', null), person: ls.get('person', 'casal'), accSel: ls.get('accSel', []), tab: 'inicio',
    month: ls.get('month', null), monthTx: [], pending: [], rules: {}, accounts: {}, months: [],
    txFilter: 'todas', search: '', rate: ls.get('rate', 4)
  };
  let unsubMonth = null;

  function rulesMap() { const m = {}; for (const r of Object.values(S.rules)) m[r.key] = r.cat; return m; }
  function accOf(tx) { return S.accounts[tx.account] || { name: tx.account, owner: 'casal', type: 'corrente' }; }
  // Duas contas com o mesmo nome (ex.: Inter do Leandro e Inter da Fernanda): acrescenta o dono
  function accName(a) {
    if (!a) return '';
    const twin = Object.values(S.accounts).some(o => o.id !== a.id && o.name === a.name);
    return twin && OWNERS[a.owner] ? a.name + ' ' + OWNERS[a.owner] : a.name;
  }
  // Compras do cartão entram no mês da fatura: na lista, aparecem no dia do vencimento, não no da compra
  function listDate(tx) {
    const a = accOf(tx);
    if (a.type === 'cartao' && a.statements && a.statements[tx.month]) return a.statements[tx.month].to;
    return tx.date;
  }
  function accSelOn() { return S.accSel.filter(id => S.accounts[id]); }
  function accVisible(a) { const sel = accSelOn(); return (S.person === 'casal' || a.owner === S.person) && (!sel.length || sel.includes(a.id)); }
  function visible(tx) { const sel = accSelOn(); return (S.person === 'casal' || accOf(tx).owner === S.person) && (!sel.length || sel.includes(tx.account)); }
  function catOf(tx) { return tx.cat ? CAT[tx.cat] : null; }
  function kindOf(tx) { const c = catOf(tx); return c ? c.group.kind : null; }

  function setMonth(m) {
    S.month = m; ls.set('month', m);
    if (unsubMonth) unsubMonth();
    S.monthTx = [];
    unsubMonth = S.store.subscribeMonth(m, list => { S.monthTx = list; render(); });
    render();
  }

  // ---------------- Totais ----------------
  // Como cada lançamento entra nos totais do mês.
  // Aplicações (PicPay): o que rende lá não é receita do mês nem entra na sobra; vai para "rendeu nas aplicações".
  // Despesas pagas direto da aplicação contam como despesa só se a configuração mandar (padrão: contam).
  function countAs(tx) {
    const k = kindOf(tx);
    const aplic = accOf(tx).type === 'aplicacao';
    // Regra do casal: todo recebimento numa conta de movimentação é receita, mesmo sem categoria.
    // Só não é receita o que for transferência (entre as contas de vocês dois ou resgate do PicPay).
    if (!k) return tx.amount > 0 && !aplic && accOf(tx).type !== 'cartao' ? 'receita' : null;
    if (aplic && k === 'receita') return 'rendaplic';
    if (aplic && k === 'despesa' && S.config && S.config.aplicDespesas === false) return 'fora';
    return k;
  }
  function totals(list) {
    const t = { receita: 0, despesa: 0, guardar: 0, transf: 0, rendaplic: 0, fora: 0, extra: 0, paraInvest: 0, semcat: 0, semcatN: 0, pend: 0, byCat: {}, byGroup: {} };
    for (const tx of list) {
      if (!visible(tx)) continue;
      if (tx.status === 'pendente') t.pend++;
      const k = countAs(tx);
      if (!k) { t.semcat += tx.amount; t.semcatN++; continue; }
      if (k === 'rendaplic') { t.rendaplic += tx.amount; continue; }
      if (k === 'transf' && accOf(tx).type === 'aplicacao') t.paraInvest += tx.amount;
      if (tx.cat === 'beneficios' || tx.cat === 'decimo') t.extra += tx.amount;
      if (k === 'fora') { t.fora += -tx.amount; continue; }
      if (k === 'despesa') t.despesa += -tx.amount;
      else if (k === 'receita') t.receita += tx.amount;
      else if (k === 'guardar') t.guardar += -tx.amount;
      else t.transf += Math.abs(tx.amount);
      t.byCat[tx.cat] = (t.byCat[tx.cat] || 0) + tx.amount;
      const g = CAT[tx.cat].group.id;
      t.byGroup[g] = (t.byGroup[g] || 0) + tx.amount;
    }
    return t;
  }

  // ---------------- Render ----------------
  function render() {
    $('#month-label').textContent = S.month ? cap(monthLabel(S.month)) : 'Sem dados';
    document.querySelectorAll('[data-person]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.person === S.person)));
    document.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-current', b.dataset.tab === S.tab ? 'page' : 'false'));
    document.querySelectorAll('section.view[id^="view-"]').forEach(v => { v.hidden = v.id !== 'view-' + S.tab; });
    const meP = PEOPLE.find(p => p.id === S.me);
    $('#me-btn').textContent = meP ? 'Você: ' + meP.name : 'Quem é você?';
    const pc = $('#people');
    const want = ['casal', ...PEOPLE.map(p => p.id)].join(',');
    if (pc.dataset.ids !== want) {
      pc.dataset.ids = want;
      pc.innerHTML = '<button type="button" data-person="casal">Casal</button>' + PEOPLE.map(p => `<button type="button" data-person="${esc(p.id)}">${esc(p.name)}</button>`).join('') + '<button type="button" class="acc-pick" id="acc-pick">Contas</button>';
    }
    const sel = accSelOn();
    const ap = $('#acc-pick');
    if (ap) { ap.textContent = sel.length ? (sel.length === 1 ? S.accounts[sel[0]].name : sel.length + ' contas') : 'Todas as contas'; ap.setAttribute('aria-pressed', String(!!sel.length)); }
    document.querySelectorAll('[data-person]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.person === S.person)));
    const pendN = S.pending.filter(visible).length;
    const badge = $('#queue-badge'); badge.textContent = pendN; badge.hidden = !pendN;
    if (S.tab === 'inicio') renderHome();
    if (S.tab === 'lanc') renderList();
    if (S.tab === 'resumo') renderSummary();
    if (S.tab === 'metas') renderGoals();
  }

  function renderHome() {
    const t = totals(S.monthTx);
    const el = $('#home-summary');
    // Saldo nas contas: soma dos saldos finais das contas de movimentação (sem PicPay e sem cartão)
    const movAccs = Object.values(S.accounts).filter(a => a.type !== 'aplicacao' && a.type !== 'cartao' && a.type !== 'dinheiro' && accVisible(a));
    let saldo = 0, semExtrato = 0;
    for (const a of movAccs) {
      const st = a.statements && a.statements[S.month];
      if (st && typeof st.closing === 'number') saldo += st.closing;
      else { saldo += a.balance || 0; semExtrato++; }
    }
    // Alerta: saldo menor que ~1 semana de gastos (25% das despesas do mês), ou o valor fixo em config.alertaSaldo (centavos).
    const limite = S.config && S.config.alertaSaldo > 0 ? S.config.alertaSaldo : Math.round(t.despesa * ALERTA_PCT);
    const saldoCls = saldo < 0 ? 'neg' : (limite > 0 && saldo < limite ? 'alerta' : 'pos');
    const invAccs = Object.values(S.accounts).filter(a => a.type === 'aplicacao' && accVisible(a));
    const invSaldo = invAccs.reduce((a2, x) => a2 + (x.balance || 0), 0);
    // Alerta de lançamentos repetidos (mesma conta, data, valor e descrição com ids diferentes)
    const seenD = {}; let dupN = 0;
    // Iguais vindos da MESMA importação são legítimos (ex.: dois Pix iguais no mesmo dia); de importações diferentes, suspeitos.
    for (const tx of S.monthTx) { if (tx.manual) continue; const k2 = [tx.account, tx.date, tx.amount, tx.desc].join('|'); (seenD[k2] = seenD[k2] || new Set()).add(tx.importedAt || tx.id); }
    for (const set of Object.values(seenD)) if (set.size > 1) dupN += set.size - 1;
    el.innerHTML = `
      <div class="kpis">
        <button type="button" class="kpi" data-golist="receita"><span class="lbl">Receitas</span><strong class="pos num">${brl(t.receita)}</strong><span class="kpi-go">${t.extra ? 'inclui ' + brl(t.extra) + ' de 13º/bônus' : 'Ver lançamentos'}</span></button>
        <button type="button" class="kpi" data-golist="despesa"><span class="lbl">Despesas</span><strong class="neg num">${brl(t.despesa)}</strong><span class="kpi-go">Ver lançamentos</span></button>
        <button type="button" class="kpi ${saldoCls === 'alerta' ? 'kpi-alerta' : ''}" data-goaccounts="1"><span class="lbl">Saldo</span><strong class="num ${saldoCls}">${saldo < 0 ? '-' + brl(-saldo) : brl(saldo)}</strong><span class="kpi-go">${saldoCls === 'alerta' ? 'Abaixo do alerta de ' + brl0(limite) + ' (' + Math.round(ALERTA_PCT * 100) + '% das despesas do mês)' : 'Saldo final de ' + movAccs.length + ' conta(s), sem PicPay'}${semExtrato ? ' · ' + semExtrato + ' sem extrato do mês' : ''}</span></button>
        <button type="button" class="kpi" data-golist="guardar"><span class="lbl">Investimento</span><strong class="num">${brl(invSaldo)}</strong><span class="kpi-go">Saldo aplicado${t.paraInvest ? ' · entrou ' + brl(t.paraInvest) : ''}${t.rendaplic ? ' · rendeu ' + brl(t.rendaplic) : ''}${t.guardar ? ' · aportes ' + brl(t.guardar) : ''}</span></button>
      </div>
      ${dupN ? `<p class="note warn">Atenção: ${dupN} lançamento(s) parecem repetidos (mesma conta, data, valor e descrição). Pode ser legítimo, como duas compras iguais no mesmo dia, mas confira em Lançamentos.</p>` : ''}
      ${t.semcatN ? `<p class="note warn">${t.semcatN} lançamento(s) sem categoria somam ${brl(t.semcat)} e ainda não entram nos totais.</p>` : ''}
      ${t.pend ? `<p class="note">Os totais usam as categorias sugeridas. ${t.pend} lançamento(s) ainda aguardam confirmação.</p>` : ''}
      ${!S.monthTx.length ? `<p class="note">Nenhum lançamento em ${S.month ? monthLabel(S.month) : 'nenhum mês'}. Toque em <b>+</b> para importar os PDFs.</p>` : ''}`;

    // Contas por pessoa e tipo
    const acc = Object.values(S.accounts).filter(a => !accSelOn().length || accSelOn().includes(a.id));
    const owners = [...PEOPLE.map(p => p.id), 'casal'];
    const box = $('#home-accounts');
    if (!acc.length) { box.innerHTML = '<p class="empty">As contas aparecem aqui depois do primeiro PDF importado.</p>'; }
    else {
      const monthSpend = {};
      for (const tx of S.monthTx) if (kindOf(tx) === 'despesa') monthSpend[tx.account] = (monthSpend[tx.account] || 0) - tx.amount;
      let html = '';
      const casalTot = acc.reduce((a, x) => a + (x.balance || 0), 0);
      html += `<div class="owner-card total"><div class="owner-head"><span>Patrimônio do casal nas contas</span><strong class="num">${brl(casalTot)}</strong></div></div>`;
      for (const o of owners) {
        const mine = acc.filter(a => a.owner === o);
        if (!mine.length) continue;
        const tot = mine.reduce((a, x) => a + (x.balance || 0), 0);
        const spend = mine.reduce((a, x) => a + (monthSpend[x.id] || 0), 0);
        html += `<button class="owner-card" data-goperson="${o}" type="button">
          <div class="owner-head"><span>${esc(OWNERS[o])}</span><strong class="num">${brl(tot)}</strong></div>
          <div class="owner-sub">Gasto no mês: <b class="num">${brl(spend)}</b></div>
          <ul class="acc-list">${Object.keys(ACC_TYPES).map(tp => {
            const list = mine.filter(a => a.type === tp);
            if (!list.length) return '';
            return list.map(a => `<li><span class="acc-type">${esc(ACC_TYPES[tp])}</span><span class="acc-name">${esc(accName(a))}</span><span class="num ${a.balance < 0 ? 'neg' : ''}">${a.balance == null ? '—' : brl(a.balance)}</span></li>`).join('');
          }).join('')}</ul>
          ${mine.some(a => a.balanceDate) ? `<div class="owner-foot">Saldo do último extrato importado</div>` : ''}
        </button>`;
      }
      box.innerHTML = html;
    }

    // Fila
    const q = S.pending.filter(visible).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
    $('#queue-count').textContent = q.length ? `${q.length} para conferir` : 'Tudo conferido';
    const ql = $('#queue');
    if (!q.length) { ql.innerHTML = `<p class="empty">Nada na fila. Tudo o que entra por PDF aparece aqui até alguém confirmar a categoria.</p>`; return; }
    ql.innerHTML = q.slice(0, 200).map(txRow).join('') + (q.length > 200 ? `<p class="note">Mostrando 200 de ${q.length}.</p>` : '');
  }

  function txRow(tx) {
    const c = catOf(tx), a = accOf(tx);
    const k = c ? c.group.kind : null;
    const pend = tx.status === 'pendente';
    return `<div class="tx ${pend ? 'is-pend' : ''}" data-tx="${esc(tx.id)}" role="button" tabindex="0">
      <div class="tx-main">
        <div class="tx-desc">${esc(tx.counterpart || tx.desc)}</div>
        <div class="tx-meta">${a.type === 'cartao' ? 'compra em ' : ''}${esc(dayLabel(tx.date))}${a.type === 'cartao' && tx.date.slice(0, 7) !== tx.month ? ' de ' + tx.date.slice(0, 4) : ''} · ${esc(accName(a))} · ${esc(OWNERS[a.owner] || '')}${tx.parcela ? ' · parcela ' + esc(tx.parcela) : ''}</div>
        <div class="tx-cat">${c ? `<span class="chip ${k}" style="--h:${c.group.hue}">${esc(c.name)}</span>` : '<span class="chip none">Sem categoria</span>'}${pend && c ? '<span class="sug">sugerida</span>' : ''}</div>
      </div>
      <div class="tx-side">
        <div class="tx-amt num ${tx.amount > 0 ? 'pos' : ''} ${k === 'transf' ? 'muted' : ''}">${brl(tx.amount)}</div>
        ${pend && c && catAllowed(tx.cat, tx.amount) ? `<button class="ok-btn" data-confirm="${esc(tx.id)}" type="button" aria-label="Confirmar ${esc(c.name)}">Confirmar</button>` : ''}
      </div>
    </div>`;
  }

  function renderList() {
    const f = S.txFilter, q = Fin.semAcento(S.search).toLowerCase();
    document.querySelectorAll('[data-filter]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.filter === f)));
    let list = S.monthTx.filter(visible).filter(tx => {
      const k = countAs(tx);
      if (f === 'despesa' && k !== 'despesa') return false;
      if (f === 'receita' && k !== 'receita') return false;
      if (f === 'guardar' && !(k === 'guardar' || k === 'rendaplic')) return false;
      if (f === 'outros' && !(k === 'transf' || k === 'fora')) return false;
      if (f === 'pendente' && tx.status !== 'pendente') return false;
      if (q && !Fin.semAcento(tx.desc + ' ' + (catOf(tx) ? catOf(tx).name : '')).toLowerCase().includes(q)) return false;
      return true;
    }).sort((a, b) => { const x = listDate(a), y = listDate(b); return x < y ? 1 : x > y ? -1 : 0; });
    const el = $('#list');
    if (!list.length) { el.innerHTML = '<p class="empty">Nenhum lançamento com esse filtro.</p>'; return; }
    const LBL = { todas: 'Todos os lançamentos', despesa: 'Despesas', receita: 'Receitas', guardar: 'Investimento: aportes e rendimento', outros: 'Transferências (não contam)', pendente: 'A conferir' };
    const sum = list.reduce((a, t) => a + t.amount, 0);
    let html = `<div class="list-total"><span>${esc(LBL[f] || '')} · ${list.length}</span><b class="num">${brl(f === 'despesa' || f === 'guardar' && sum < 0 ? Math.abs(sum) : sum)}</b></div>
      <button type="button" class="linkish" id="copy-list">Copiar esta lista (para conferir ou mandar ao Claude)</button>`, lastD = null;
    S.lastList = list;
    for (const tx of list) {
      const ld = listDate(tx);
      const head = ld !== tx.date ? 'Fatura ' + accName(accOf(tx)) + ' · vence ' + dayLabel(ld) : dayLabel(ld);
      if (head !== lastD) { html += `<h3 class="day">${esc(head)}</h3>`; lastD = head; }
      html += txRow(tx);
    }
    el.innerHTML = html;
  }

  function renderSummary() {
    const t = totals(S.monthTx);
    const el = $('#summary');
    const desp = GROUPS.filter(g => g.kind === 'despesa').map(g => ({ g, v: -(t.byGroup[g.id] || 0) })).filter(x => x.v !== 0).sort((a, b) => b.v - a.v);
    const rec = GROUPS.filter(g => g.kind === 'receita').map(g => ({ g, v: t.byGroup[g.id] || 0 })).filter(x => x.v !== 0).sort((a, b) => b.v - a.v);
    const max = Math.max(1, ...desp.map(x => x.v));
    const groupBlock = (x, sign) => {
      const cats = x.g.cats.map(([id, name]) => ({ name, v: sign * (t.byCat[id] || 0) })).filter(c => c.v !== 0).sort((a, b) => b.v - a.v);
      return `<details class="grp" style="--h:${x.g.hue}">
        <summary><span class="grp-name">${esc(x.g.name)}</span><span class="num">${brl(x.v)}</span>
          ${sign < 0 ? '' : ''}<span class="bar"><i style="width:${Math.max(2, Math.round(100 * x.v / (sign > 0 ? max : max)))}%"></i></span></summary>
        <ul>${cats.map(c => `<li><span>${esc(c.name)}</span><span class="num">${brl(c.v)}</span></li>`).join('')}</ul>
      </details>`;
    };
    el.innerHTML = `
      <section class="card"><div class="sec-head"><h2>Despesas por grupo</h2><strong class="num neg">${brl(t.despesa)}</strong></div>
        ${desp.length ? desp.map(x => groupBlock(x, -1)).join('') : '<p class="empty">Sem despesas categorizadas neste mês.</p>'}</section>
      <section class="card"><div class="sec-head"><h2>Receitas</h2><strong class="num pos">${brl(t.receita)}</strong></div>
        ${rec.length ? rec.map(x => groupBlock(x, 1)).join('') : '<p class="empty">Sem receitas categorizadas neste mês.</p>'}</section>
      <section class="card"><h2>Fora das despesas</h2>
        <ul class="plain">
          <li><span>Aportes em investimento (aplicação, consórcio)</span><span class="num">${brl(t.guardar)}</span></li>
          <li><span>Rendimento das aplicações (fora da receita)</span><span class="num">${brl(t.rendaplic)}</span></li>
          ${t.fora ? `<li><span>Gastos pagos da aplicação (fora das despesas)</span><span class="num">${brl(t.fora)}</span></li>` : ''}
          <li><span>Transferências e pagamento de fatura</span><span class="num muted">${brl(t.transf)}</span></li>
          ${t.semcatN ? `<li><span>Sem categoria (${t.semcatN})</span><span class="num">${brl(t.semcat)}</span></li>` : ''}
        </ul>
        <p class="note">Transferências entre vocês, Pix para o PicPay e pagamento de fatura não contam como gasto. O gasto do cartão aparece compra por compra, pela fatura.</p>
      </section>
      <section class="card" id="recon"><div class="sec-head"><h2>Conferência com os extratos</h2></div><p class="note">Calculando…</p></section>`;
    renderRecon();
  }

  // Saldo inicial + entradas - saídas = saldo final, com os lançamentos que estão no app, comparado ao extrato.
  async function renderRecon() {
    const box = $('#recon'); if (!box) return;
    // Evita reler o banco a cada atualização da tela
    const ckey = [S.month, S.person, accSelOn().join(','), S.monthTx.length, S.monthTx.filter(t => t.status === 'ok').length, Object.keys(S.accounts).length].join('|');
    if (renderRecon.key === ckey && renderRecon.html) { box.innerHTML = renderRecon.html; return; }
    const accs = Object.values(S.accounts).filter(a => a.statements && a.statements[S.month] && accVisible(a));
    if (!accs.length) { box.innerHTML = '<div class="sec-head"><h2>Conferência com os extratos</h2></div><p class="empty">Nenhum extrato deste mês importado com saldo. Importe (ou importe de novo) os PDFs do mês para conferir.</p>'; return; }
    const rows = [];
    for (const a of accs) {
      const st = a.statements[S.month];
      let txs = [];
      try { txs = await S.store.txByAccount(a.id); } catch (e) { console.warn(e); }
      if (a.type === 'cartao') {
        const its = txs.filter(t => t.month === S.month && !/PAGTO|PAGAMENTO/i.test(t.desc));
        const got = -its.reduce((s2, t) => s2 + t.amount, 0);
        rows.push({ a, kind: 'cartao', st, got, n: its.length, ok: got === st.closing });
      } else {
        const its = txs.filter(t => t.date >= st.from && t.date <= st.to);
        const ent = its.filter(t => t.amount > 0).reduce((s2, t) => s2 + t.amount, 0);
        const sai = -its.filter(t => t.amount < 0).reduce((s2, t) => s2 + t.amount, 0);
        const fim = st.opening + ent - sai;
        rows.push({ a, kind: 'conta', st, ent, sai, fim, n: its.length, ok: fim === st.closing });
      }
    }
    if (!$('#recon')) return;
    const d = s2 => s2.split('-').reverse().join('/');
    $('#recon').innerHTML = `<div class="sec-head"><h2>Conferência com os extratos</h2><span class="${rows.every(r => r.ok) ? 'okmark' : 'alert'}">${rows.every(r => r.ok) ? 'Tudo bate' : 'Há diferença'}</span></div>
      ${rows.map(r => r.kind === 'cartao' ? `<div class="recon ${r.ok ? '' : 'bad'}">
          <div class="recon-head"><b>${esc(accName(r.a))}</b><span>${r.ok ? '✓ bate' : '✗ não bate'}</span></div>
          <div class="recon-sub">Fatura com vencimento em ${d(r.st.to)} · ${r.n} lançamentos</div>
          <ul class="plain"><li><span>Compras e encargos menos créditos, no app</span><span class="num">${brl(r.got)}</span></li>
          <li><span>Total da fatura no PDF</span><span class="num">${brl(r.st.closing)}</span></li>
          ${r.ok ? '' : `<li class="neg"><span>Diferença</span><span class="num">${brl(r.got - r.st.closing)}</span></li>`}</ul></div>`
        : `<div class="recon ${r.ok ? '' : 'bad'}">
          <div class="recon-head"><b>${esc(accName(r.a))}</b><span>${r.ok ? '✓ bate' : '✗ não bate'}</span></div>
          <div class="recon-sub">Extrato de ${d(r.st.from)} a ${d(r.st.to)} · ${r.n} lançamentos</div>
          <ul class="plain"><li><span>Saldo inicial (extrato)</span><span class="num">${brl(r.st.opening)}</span></li>
          <li><span>+ Entradas no app</span><span class="num pos">${brl(r.ent)}</span></li>
          <li><span>− Saídas no app</span><span class="num neg">${brl(r.sai)}</span></li>
          <li><span>= Saldo final calculado</span><span class="num"><b>${brl(r.fim)}</b></span></li>
          <li><span>Saldo final no extrato</span><span class="num">${brl(r.st.closing)}</span></li>
          ${r.ok ? '' : `<li class="neg"><span>Diferença</span><span class="num">${brl(r.fim - r.st.closing)}</span></li>`}</ul></div>`).join('')}
      <p class="note">Entradas e saídas incluem transferências, porque elas mexem no saldo da conta, mesmo não contando como receita ou despesa.</p>`;
    renderRecon.key = ckey; renderRecon.html = $('#recon').innerHTML;
  }

  // ---------------- Metas ----------------
  function monthsBetween(a, b) { const [y1, m1] = a.split('-').map(Number), [y2, m2] = b.split('-').map(Number); return (y2 - y1) * 12 + (m2 - m1); }

  function renderGoals() {
    const r = Math.pow(1 + S.rate / 100, 1 / 12) - 1;
    const start = today().slice(0, 7);
    const invested = Object.values(S.accounts).filter(a => a.type === 'aplicacao').reduce((s, a) => s + Math.max(0, a.balance || 0), 0);
    let left = invested;
    let totalPmt = 0;
    const rows = GOALS.map(g => {
      const n = Math.max(1, monthsBetween(start, g.due));
      const alloc = Math.min(left, Math.round(g.target / Math.pow(1 + r, n)));
      left -= alloc;
      const fvAlloc = alloc * Math.pow(1 + r, n);
      const need = Math.max(0, g.target - fvAlloc);
      let pmt = r > 0 ? need * r / (Math.pow(1 + r, n) - 1) : need / n;
      if (pmt < 5000) pmt = 0;
      totalPmt += pmt;
      const pct = Math.min(100, Math.round(100 * fvAlloc / g.target));
      return { g, n, alloc, pmt, pct };
    });
    const t = totals(S.monthTx);
    const sobra = t.receita - t.despesa;
    const renda = (S.config && S.config.income) || 0;
    if (!GOALS.length) {
      $('#goals').innerHTML = '<section class="card"><h2>Metas</h2><p class="empty">Nenhuma meta cadastrada.</p><button type="button" class="btn primary" id="edit-goals">Cadastrar metas</button></section>';
      $('#edit-goals').addEventListener('click', openSetup);
      return;
    }
    $('#goals').innerHTML = `
      <section class="card verdict ${totalPmt > sobra ? 'bad' : ''}">
        <span class="lbl">Para cumprir as quatro metas no prazo</span>
        <strong class="big num">${brl0(totalPmt)}<small>/mês</small></strong>
        <p>${renda ? `Renda líquida informada: <b class="num">${brl0(renda)}</b> por mês. ` : ''} Receitas menos despesas de ${S.month ? esc(monthLabel(S.month)) : 'o mês'} nos dados importados: <b class="num ${sobra < 0 ? 'neg' : ''}">${brl0(sobra)}</b>.</p>
        ${renda && totalPmt > renda ? '<p class="alert">O valor passa da renda inteira do casal. Do jeito que estão, as metas não fecham: alguma precisa de prazo maior ou valor menor.</p>' : totalPmt > sobra ? '<p class="alert">Passa da sobra do mês. Algo precisa ceder: prazo, valor ou gasto.</p>' : ''}
      </section>
      <section class="card">
        <div class="sec-head"><h2>Metas</h2>
          <label class="rate">Rendimento real <input id="rate" type="number" inputmode="decimal" step="0.5" min="0" max="10" value="${S.rate}"> % a.a.</label></div>
        <p class="note">Usa o saldo das aplicações (${brl0(invested)}) primeiro nas metas mais próximas. "Real" é acima da inflação; 4% a.a. é uma premissa conservadora, ajuste se quiser.</p>
        ${rows.map(x => `<div class="goal">
          <div class="goal-head"><strong>${esc(x.g.name)}</strong><span class="num">${brl0(x.g.target)}</span></div>
          <div class="goal-sub">${esc(x.g.note)} · ${x.n} meses</div>
          <div class="meter" role="img" aria-label="${x.pct}% coberto"><i style="width:${x.pct}%"></i></div>
          <div class="goal-foot"><span>${x.alloc ? 'Já coberto pelo que está aplicado: ' + brl0(x.alloc) : 'Nada alocado ainda'}</span><b class="num">${x.pmt ? brl0(x.pmt) + '/mês' : 'Coberta'}</b></div>
        </div>`).join('')}
      </section>
      <button type="button" class="btn" id="edit-goals">Editar metas e nomes</button>
      <p class="note">Nesta versão as metas são só exibidas. Aportes e os consultores de investimento e viagem ficam para depois.</p>`;
    $('#edit-goals').addEventListener('click', openSetup);
    const inp = $('#rate');
    inp.addEventListener('change', () => { const v = parseFloat(String(inp.value).replace(',', '.')); if (!isNaN(v)) { S.rate = v; ls.set('rate', v); renderGoals(); } });
  }

  // ---------------- Folha (bottom sheet) ----------------
  function openSheet(html, onMount) {
    const sh = $('#sheet'), body = $('#sheet-body');
    body.innerHTML = html; sh.hidden = false; $('.sheet-panel').scrollTop = 0; document.body.classList.add('locked');
    requestAnimationFrame(() => sh.classList.add('open'));
    onMount && onMount(body);
  }
  function closeSheet() {
    const sh = $('#sheet'); sh.classList.remove('open'); document.body.classList.remove('locked');
    setTimeout(() => { sh.hidden = true; $('#sheet-body').innerHTML = ''; }, 180);
  }

  // Saída só aceita despesa, investimento ou transferência; entrada só aceita receita, transferência ou estorno.
  function catAllowed(cat, amount) {
    const c = CAT[cat]; if (!c) return false;
    const k = c.group.kind;
    if (amount < 0) return (k === 'despesa' && cat !== 'estorno') || k === 'guardar' || k === 'transf';
    return k === 'receita' || k === 'transf' || cat === 'estorno';
  }
  function catPickerHTML(selected, kindHint) {
    const sign = kindHint === 'receita' ? 1 : -1;
    const order = sign > 0 ? ['receita', 'transf', 'despesa', 'guardar'] : ['despesa', 'guardar', 'transf', 'receita'];
    const gs = GROUPS.slice().sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind))
      .map(g => ({ g, cats: g.cats.filter(([id]) => catAllowed(id, sign)) })).filter(x => x.cats.length);
    return `<input id="cat-search" class="search" type="search" placeholder="Buscar categoria" autocomplete="off">
      <div class="picker">${gs.map(({ g, cats }) => `<div class="pk-group" data-g="${g.id}"><div class="pk-title">${esc(g.name)} <span>${KIND_LABEL[g.kind]}</span></div>
        <div class="pk-cats">${cats.map(([id, name]) => `<button type="button" class="pk ${id === selected ? 'sel' : ''}" data-cat="${id}" style="--h:${g.hue}">${esc(name)}</button>`).join('')}<button type="button" class="pk pk-new" data-newcat="${g.id}" style="--h:${g.hue}" aria-label="Nova categoria em ${esc(g.name)}">${ICON_ADD}Nova categoria</button></div></div>`).join('')}</div>`;
  }
  function wirePicker(body, onPick) {
    body.querySelectorAll('[data-cat]').forEach(b => b.addEventListener('click', () => onPick(b.dataset.cat)));
    body.querySelectorAll('[data-newcat]').forEach(b => b.addEventListener('click', e => {
      e.stopPropagation();
      const gid = b.dataset.newcat;
      const f = document.createElement('form'); f.className = 'pk-newform';
      f.innerHTML = `<input type="text" maxlength="40" placeholder="Nome da categoria" aria-label="Nome da nova categoria" required><button type="submit" class="btn primary">Criar</button>`;
      b.replaceWith(f); const inp = f.querySelector('input'); inp.focus();
      f.addEventListener('submit', async ev => {
        ev.preventDefault(); ev.stopPropagation();
        const btn = f.querySelector('button'); btn.disabled = true;
        try { const id = await createCat(gid, inp.value); if (id) { toast('Categoria "' + CAT[id].name + '" criada'); onPick(id); } else btn.disabled = false; }
        catch (err) { console.warn(err); toast('Não foi possível criar a categoria'); btn.disabled = false; }
      });
    }));
    const s = $('#cat-search', body);
    s.addEventListener('input', () => {
      const q = Fin.semAcento(s.value).toLowerCase();
      body.querySelectorAll('.pk-group').forEach(g => {
        let any = false;
        g.querySelectorAll('[data-cat]').forEach(b => { const m = !q || Fin.semAcento(b.textContent + ' ' + g.querySelector('.pk-title').textContent).toLowerCase().includes(q); b.hidden = !m; any = any || m; });
        g.hidden = !any;
      });
    });
  }

  function similarPending(tx) {
    return S.pending.filter(o => o.id !== tx.id && o.key === tx.key && Math.sign(o.amount) === Math.sign(tx.amount) && !isTransf(o.cat));
  }

  // Pendentes importados antes dos nomes estarem cadastrados: corrige a sugestão de Pix entre vocês para transferência.
  let resuggestRunning = false;
  async function resuggestTransfers() {
    if (resuggestRunning || !PEOPLE.length) return;
    const fix = [];
    for (const tx of S.pending) {
      if (isTransf(tx.cat)) continue;
      const sg = Fin.suggest(tx, { people: PEOPLE, rules: {} });
      if (isTransf(sg.cat)) fix.push([tx.id, { cat: sg.cat, why: sg.why }]);
    }
    if (!fix.length) return;
    resuggestRunning = true;
    try { await S.store.updateTxMany(fix); } catch (e) { console.warn(e); } finally { resuggestRunning = false; }
  }

  // ---------------- Transferências: as duas pontas andam juntas ----------------
  const isTransf = cat => !!(cat && CAT[cat] && CAT[cat].group.kind === 'transf');
  const daysApart = (a, b) => Math.abs((new Date(a) - new Date(b)) / 864e5);
  function partnerOf(tx, cands) {
    return cands.filter(c => c.id !== tx.id && c.account !== tx.account && c.amount === -tx.amount &&
      (!c.pairId || c.pairId === tx.id) && (!c.cat || isTransf(c.cat)) && daysApart(c.date, tx.date) <= 6)
      .sort((x, y) => daysApart(x.date, tx.date) - daysApart(y.date, tx.date))[0] || null;
  }
  async function findPartner(tx) {
    if (tx.pairId) { const loc = S.pending.concat(S.monthTx).find(t => t.id === tx.pairId); if (loc) return loc; }
    try { return partnerOf(tx, await S.store.findByAmount(-tx.amount)); } catch (e) { console.warn(e); return null; }
  }

  async function confirmTx(tx, cat, alsoSimilar) {
    const by = S.me || null;
    if (!catAllowed(cat, tx.amount)) { toast(tx.amount < 0 ? 'Saída não pode ter categoria de receita. Escolha outra.' : 'Entrada não pode ter categoria de despesa. Escolha outra.'); return; }
    try {
      const patchMain = { cat, status: 'ok', why: 'Confirmado', by, at: Date.now() };
      let partnerMsg = '';
      if (isTransf(cat)) {
        const pt = await findPartner(tx);
        if (pt) {
          patchMain.pairId = pt.id;
          await S.store.updateTx(pt.id, { cat, status: 'ok', pairId: tx.id, why: 'Conciliado pela outra ponta', by, at: Date.now() });
          partnerMsg = ' · outra ponta conciliada (' + (accOf(pt).name || '') + ')';
        }
      } else if (tx.pairId) {
        await S.store.updateTx(tx.pairId, { pairId: null }); patchMain.pairId = null;
      }
      await S.store.updateTx(tx.id, patchMain);
      if (tx.key) await S.store.setRule(Fin.hash(tx.key), { key: tx.key, cat, by, at: Date.now() });
      const sim = similarPending(tx);
      if (sim.length) {
        const patch = alsoSimilar ? { cat, status: 'ok', why: 'Confirmado em grupo', by, at: Date.now() } : { cat, why: 'Aprendido com lançamentos anteriores' };
        await S.store.updateTxMany(sim.map(o => [o.id, patch]));
      }
      toast((alsoSimilar && sim.length ? `${CAT[cat].name}: ${sim.length + 1} lançamentos confirmados` : `Confirmado como ${CAT[cat].name}`) + partnerMsg);
    } catch (e) { console.error(e); toast('Não foi possível salvar. Verifique a conexão e tente de novo.'); }
  }

  function openTx(id) {
    const tx = S.monthTx.find(t => t.id === id) || S.pending.find(t => t.id === id);
    if (!tx) return;
    const a = accOf(tx), c = catOf(tx), sim = similarPending(tx);
    openSheet(`
      <div class="sheet-head">
        <div><div class="tx-desc lg">${esc(tx.counterpart || tx.desc)}</div>
        <div class="tx-meta">${esc(dayLabel(tx.date))} · ${esc(accName(a))} (${esc(ACC_TYPES[a.type] || '')}) · ${esc(OWNERS[a.owner] || '')}</div>
        <div class="tx-meta">${esc(tx.desc)}</div></div>
        <div class="tx-amt lg num ${tx.amount > 0 ? 'pos' : ''}">${brl(tx.amount)}</div>
      </div>
      ${c ? `<div class="current"><span>${tx.status === 'pendente' ? 'Sugestão' : 'Categoria'}: <b>${esc(c.name)}</b> <small>(${esc(c.group.name)} · ${KIND_LABEL[c.group.kind]})</small></span>
        ${tx.status === 'pendente' ? `<button type="button" class="btn primary" id="confirm-sug">Confirmar</button>` : ''}</div>
        ${tx.why && tx.status === 'pendente' ? `<p class="note">Por quê: ${esc(tx.why)}</p>` : ''}` : ''}
      ${sim.length ? `<label class="check"><input type="checkbox" id="also" checked> Aplicar também aos outros ${sim.length} lançamento(s) parecidos na fila</label>` : ''}
      <h3 class="pk-h">${c ? 'Trocar categoria' : 'Escolher categoria'}</h3>
      ${catPickerHTML(tx.cat, tx.amount > 0 ? 'receita' : 'despesa')}
      ${tx.manual ? '<button type="button" class="btn danger" id="del-tx">Excluir lançamento manual</button>' : ''}
    `, body => {
      const also = () => !!($('#also', body) && $('#also', body).checked);
      wirePicker(body, cat => { closeSheet(); confirmTx(tx, cat, also()); });
      const cs = $('#confirm-sug', body);
      if (cs) cs.addEventListener('click', () => { closeSheet(); confirmTx(tx, tx.cat, also()); });
      const del = $('#del-tx', body);
      if (del) {
        del.addEventListener('click', async () => {
          if (del.dataset.sure !== '1') { del.dataset.sure = '1'; del.textContent = 'Toque de novo para excluir'; return; }
          closeSheet(); await S.store.deleteTx(tx.id); toast('Lançamento excluído');
        });
      }
    });
  }

  // ---------------- Importação de PDF ----------------
  function accountIdFor(r) {
    const first = Fin.semAcento((r.holder || '').split(/\s+/)[0] || 'x').toLowerCase();
    return `${r.bank}-${r.type}-${first}`;
  }
  function ownerFor(r) {
    if (r.bank === 'picpay') return 'casal';
    const h = Fin.semAcento(r.holder || '').toUpperCase();
    const p = PEOPLE.find(p => h.includes(Fin.semAcento(p.fullName).toUpperCase()) || h.split(' ')[0] === Fin.semAcento(p.name).toUpperCase());
    return p ? p.id : 'casal';
  }

  let pending = []; // arquivos lidos aguardando importação
  function openImport() {
    pending = [];
    openSheet(`
      <h2 class="sheet-title">Importar extratos e faturas</h2>
      <p class="note">Aceita PDF do Inter (conta e fatura do cartão), Sicoob e PicPay, do jeito que o app do banco compartilha. O PDF é lido aqui no celular; só os lançamentos vão para o app.</p>
      <label class="drop" for="pdf-input"><input id="pdf-input" type="file" accept="application/pdf,.pdf" multiple><span>Escolher PDFs</span><small>Pode selecionar vários de uma vez</small></label>
      <div id="imp-list"></div>
      <div id="imp-actions" hidden><button type="button" class="btn primary wide" id="imp-go">Importar</button></div>
    `, body => {
      $('#pdf-input', body).addEventListener('change', e => readFiles(Array.from(e.target.files || [])));
      $('#imp-go', body).addEventListener('click', doImport);
    });
  }

  async function ensurePdfjs() {
    if (!window.pdfjsLib) throw new Error('O leitor de PDF não carregou. Recarregue a página.');
    if (!ensurePdfjs.done) { window.pdfjsLib.GlobalWorkerOptions.workerSrc = new URL('lib/pdf.worker.min.js', document.baseURI).href; ensurePdfjs.done = true; }
    return window.pdfjsLib;
  }

  async function readFiles(files) {
    const list = $('#imp-list');
    for (const f of files) {
      const item = document.createElement('div'); item.className = 'imp'; item.innerHTML = `<div class="imp-name">${esc(f.name)}</div><div class="imp-st">Lendo…</div>`;
      list.appendChild(item);
      try {
        const pdfjs = await ensurePdfjs();
        const buf = new Uint8Array(await f.arrayBuffer());
        const lines = await window.pdfToLines(pdfjs, buf);
        const r = Fin.parse(lines);
        if (!r) { item.classList.add('bad'); $('.imp-st', item).textContent = 'Não reconheci este PDF. Por enquanto: Inter (conta e fatura), Sicoob e PicPay.'; continue; }
        if (!r.txs.length) { item.classList.add('bad'); $('.imp-st', item).textContent = 'Reconheci o banco, mas não encontrei lançamentos.'; continue; }
        const accId = accountIdFor(r);
        const existing = S.accounts[accId];
        const owner = existing ? existing.owner : ownerFor(r);
        const warn = [];
        if (r.period) {
          const d = (new Date(r.period.to) - new Date(r.period.from)) / 864e5;
          if (r.type !== 'cartao' && d < 7) warn.push(`Este extrato cobre só ${r.period.from.split('-').reverse().join('/')}${d ? ' a ' + r.period.to.split('-').reverse().join('/') : ''}. Se a ideia era o mês inteiro, exporte de novo escolhendo o período.`);
        }
        if (r.check && !r.check.ok) warn.push(`A soma dos lançamentos (${brl(r.check.got)}) não bate com o total do documento (${brl(r.check.expected)}). Pode faltar alguma linha: confira antes de importar.`);
        const sum = r.txs.reduce((a, t) => a + t.amount, 0);
        const months = [...new Set(r.txs.map(t => t.month))].sort();
        pending.push({ r, accId, owner, item });
        item.innerHTML = `<div class="imp-name">${esc(r.bankName)} · ${esc(ACC_TYPES[r.type])} · ${esc(OWNERS[owner])}</div>
          <div class="imp-st">${r.txs.length} lançamentos · ${months.map(monthLabel).join(', ')}${r.type === 'cartao' && r.due ? ' · vence ' + r.due.split('-').reverse().join('/') : ''}</div>
          <div class="imp-st">${r.check ? (r.check.ok ? '<span class="okmark">Conferido:</span> a soma bate com o saldo do documento' : '') : ''}</div>
          ${warn.map(w => `<p class="note warn">${esc(w)}</p>`).join('')}
          <div class="imp-st muted">${esc(f.name)}</div>`;
        if (r.check && !r.check.ok) item.classList.add('bad');
      } catch (e) {
        console.error(e); item.classList.add('bad'); $('.imp-st', item).textContent = 'Erro ao ler: ' + (e.message || e);
      }
    }
    const n = pending.reduce((a, p) => a + p.r.txs.length, 0);
    $('#imp-actions').hidden = !pending.length;
    $('#imp-go').textContent = `Importar ${n} lançamentos para a fila`;
  }

  async function doImport() {
    const btn = $('#imp-go');
    if (!PEOPLE.length || PEOPLE.some(p => !p.fullName)) { toast('Cadastre os nomes primeiro (aba Metas > Editar metas e nomes). Sem eles o app não reconhece Pix entre vocês.'); return; }
    btn.disabled = true;
    const rules = rulesMap();
    let added = 0, skipped = 0, pairedTotal = 0;
    const batchFresh = [];
    const meta = { months: (S.months || []).slice() };
    try {
      for (const p of pending) {
        const { r, accId, owner } = p;
        const prev = S.accounts[accId];
        const acc = {
          id: accId, bank: r.bank, type: r.type, owner,
          name: prev && prev.name ? prev.name : r.bankName + (r.type === 'cartao' ? ' cartão' : ''),
          holder: r.holder || '', balance: r.balance, balanceDate: r.period ? r.period.to : today()
        };
        if (prev && prev.balanceDate && acc.balanceDate < prev.balanceDate) { acc.balance = prev.balance; acc.balanceDate = prev.balanceDate; }
        // Guarda o extrato do mês (saldo inicial e final) para a conferência
        acc.statements = Object.assign({}, prev && prev.statements);
        if (r.balance != null && r.period) {
          const sumAll = r.txs.reduce((a2, t) => a2 + t.amount, 0);
          const stKey = r.type === 'cartao' ? (r.due || r.period.to).slice(0, 7) : r.period.from.slice(0, 7);
          acc.statements[stKey] = r.type === 'cartao'
            ? { from: r.period.from, to: r.period.to, closing: -r.balance, kind: 'fatura' }
            : { from: r.period.from, to: r.period.to, opening: r.balance - sumAll, closing: r.balance, kind: 'extrato' };
        }
        await S.store.setAccount(accId, acc);
        S.accounts[accId] = acc;
        // ids estáveis: mesma linha importada duas vezes não duplica
        const seen = {};
        const txs = r.txs.map(t => {
          const key = Fin.learnKey(t);
          const base = [accId, t.date, t.amount, Fin.semAcento(t.desc)].join('|');
          seen[base] = (seen[base] || 0) + 1;
          const id = Fin.hash(base + '|' + seen[base]);
          const s = Fin.suggest(t, { people: PEOPLE, rules });
          if (s.cat && !catAllowed(s.cat, t.amount)) { s.cat = null; s.why = ''; }
          return {
            id, account: accId, owner, date: t.date, month: t.month, desc: t.desc, counterpart: t.counterpart || '',
            kindLabel: t.kindLabel || '', amount: t.amount, parcela: t.parcela || null, card: t.card || null,
            key, cat: s.cat, why: s.why, status: 'pendente', source: r.kind, importedAt: Date.now(), importedBy: S.me || null
          };
        });
        const months = [...new Set(txs.map(t => t.month))];
        const exist = new Set();
        for (const m of months) (await S.store.existingIds(accId, m)).forEach(id => exist.add(id));
        const fresh = txs.filter(t => !exist.has(t.id));
        skipped += txs.length - fresh.length;
        // Transferência cuja outra ponta já está no app: entra conciliada e não vai para a fila
        let paired = 0;
        for (const t of fresh) {
          if (!isTransf(t.cat)) continue;
          const local = batchFresh.filter(o => o.account !== t.account);
          let pt = partnerOf(t, local);
          if (!pt) { try { pt = partnerOf(t, await S.store.findByAmount(-t.amount)); } catch (e) { pt = null; } }
          if (!pt) continue;
          t.pairId = pt.id; pt.pairId = t.id;
          if (pt.status === 'ok') { t.cat = pt.cat; t.status = 'ok'; t.why = 'Conciliado pela outra ponta'; paired++; }
          await S.store.updateTx(pt.id, { pairId: t.id });
        }
        pairedTotal += paired;
        batchFresh.push(...fresh);
        btn.textContent = `Salvando ${r.bankName}…`;
        await S.store.setTxMany(fresh, d => { btn.textContent = `Salvando ${r.bankName}: ${d}/${fresh.length}`; });
        added += fresh.length;
        months.forEach(m => { if (!meta.months.includes(m)) meta.months.push(m); });
      }
      meta.months.sort();
      await S.store.setMeta(meta);
      closeSheet();
      const busiest = pending.flatMap(p => p.r.txs.map(t => t.month)).reduce((m, x) => (m[x] = (m[x] || 0) + 1, m), {});
      const top = Object.entries(busiest).sort((a, b) => b[1] - a[1])[0];
      if (top) setMonth(top[0]);
      S.tab = 'inicio'; render();
      toast(`${added - pairedTotal} lançamentos na fila` + (pairedTotal ? ` · ${pairedTotal} transferências já conciliadas` : '') + (skipped ? ` · ${skipped} já existiam` : ''));
    } catch (e) {
      console.error(e);
      btn.disabled = false; btn.textContent = 'Tentar de novo';
      toast(e && e.code === 'quota_exceeded' ? 'O espaço de dados do app acabou.' : 'Falhou ao salvar: ' + ((e && (e.message || e.code)) || e));
    }
  }

  // ---------------- Lançamento manual ----------------
  function openManual() {
    let kind = 'despesa', cat = null;
    const accs = Object.values(S.accounts);
    const accOpts = accs.map(a => `<option value="${esc(a.id)}">${esc(accName(a))} · ${esc(OWNERS[a.owner])}</option>`).join('');
    openSheet(`
      <h2 class="sheet-title">Novo lançamento</h2>
      <form id="manual" class="form" novalidate>
        <div class="seg" role="group" aria-label="Tipo"><button type="button" data-kind="despesa" aria-pressed="true">Despesa</button><button type="button" data-kind="receita" aria-pressed="false">Receita</button></div>
        <label>Valor<input id="m-val" inputmode="decimal" placeholder="0,00" autocomplete="off" required></label>
        <label>Descrição<input id="m-desc" placeholder="Ex.: feira, padaria, presente" autocomplete="off" required></label>
        <label>Conta<select id="m-acc">${accOpts}<option value="dinheiro-${esc(S.me || 'casal')}">Dinheiro · ${esc(OWNERS[S.me || 'casal'] || 'Conjunta')}</option></select></label>
        <label>Data<input id="m-date" type="date" value="${today()}"></label>
        <div class="pk-h">Categoria: <b id="m-cat">escolha abaixo</b></div>
        <div id="m-picker">${catPickerHTML(null, 'despesa')}</div>
        <button type="submit" class="btn primary wide" id="m-save">Salvar</button>
      </form>`, body => {
      const pickBox = $('#m-picker', body);
      const wireManual = () => wirePicker(pickBox, c => {
        cat = c; $('#m-cat', body).textContent = CAT[c].name;
        pickBox.querySelectorAll('[data-cat]').forEach(b => b.classList.toggle('sel', b.dataset.cat === c));
      });
      wireManual();
      body.querySelectorAll('[data-kind]').forEach(b => b.addEventListener('click', () => {
        kind = b.dataset.kind; body.querySelectorAll('[data-kind]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
        if (cat && !catAllowed(cat, kind === 'despesa' ? -1 : 1)) { cat = null; $('#m-cat', body).textContent = 'escolha abaixo'; }
        pickBox.innerHTML = catPickerHTML(cat, kind); wireManual();
      }));
      $('#manual', body).addEventListener('submit', async e => {
        e.preventDefault();
        const v = Fin.money(String($('#m-val', body).value).trim().replace(/^R\$\s*/, '').replace(/^(\d+)$/, '$1,00').replace(/^(\d+)[.,](\d)$/, '$1,$20'));
        const desc = $('#m-desc', body).value.trim();
        if (!v || !desc) { toast('Preencha valor e descrição.'); return; }
        if (!cat) { toast('Escolha a categoria.'); return; }
        const accId = $('#m-acc', body).value;
        if (!S.accounts[accId]) {
          const o = accId.replace('dinheiro-', '');
          const acc = { id: accId, bank: 'dinheiro', type: 'dinheiro', owner: o, name: 'Dinheiro', balance: null };
          await S.store.setAccount(accId, acc); S.accounts[accId] = acc;
        }
        const date = $('#m-date', body).value || today();
        const amount = kind === 'despesa' ? -Math.abs(v) : Math.abs(v);
        const tx = { account: accId, owner: S.accounts[accId].owner, date, month: date.slice(0, 7), desc, counterpart: desc, kindLabel: 'Manual', amount,
          cat, why: 'Lançamento manual', status: 'ok', manual: true, by: S.me || null, at: Date.now() };
        tx.key = Fin.learnKey(tx);
        tx.id = Fin.hash('manual|' + Date.now() + '|' + Math.random());
        try {
          await S.store.setTxMany([tx]);
          await S.store.setRule(Fin.hash(tx.key), { key: tx.key, cat, by: S.me || null, at: Date.now() });
          const meta = { months: (S.months || []).slice() }; if (!meta.months.includes(tx.month)) { meta.months.push(tx.month); meta.months.sort(); await S.store.setMeta(meta); }
          closeSheet(); toast('Lançamento salvo');
        } catch (err) { console.error(err); toast('Não foi possível salvar.'); }
      });
      setTimeout(() => $('#m-val', body).focus(), 250);
    });
  }

  function openAdd() {
    openSheet(`<h2 class="sheet-title">Adicionar</h2>
      <div class="add-opts">
        <button type="button" class="add-opt" id="o-imp"><b>Importar PDF</b><span>Extrato ou fatura compartilhado pelo app do banco</span></button>
        <button type="button" class="add-opt" id="o-man"><b>Lançamento manual</b><span>Gasto em dinheiro ou algo que não veio no PDF</span></button>
      </div>`, body => {
      $('#o-imp', body).addEventListener('click', openImport);
      $('#o-man', body).addEventListener('click', openManual);
    });
  }

  function openMe() {
    openSheet(`<h2 class="sheet-title">Quem está usando este celular?</h2>
      <p class="note">Serve para marcar quem confirmou cada categoria. Fica salvo só neste aparelho.</p>
      <div class="add-opts">${PEOPLE.map(p => `<button type="button" class="add-opt" data-me="${esc(p.id)}"><b>${esc(p.name)}</b></button>`).join('')}</div>
      ${S.auth ? `<p class="note">Conectado como ${esc(S.userEmail || '')}.</p><button type="button" class="btn wide" id="logout">Sair desta conta</button>` : ''}`, body => {
      const lo = $('#logout', body); if (lo) lo.addEventListener('click', () => { S.auth.signOut().then(() => location.reload()); });
      body.querySelectorAll('[data-me]').forEach(b => b.addEventListener('click', () => { S.me = b.dataset.me; ls.set('me', S.me); closeSheet(); render(); }));
    });
  }

  function openAccount(owner) {
    const mine = Object.values(S.accounts).filter(a => a.owner === owner);
    openSheet(`<h2 class="sheet-title">Contas · ${esc(OWNERS[owner])}</h2>
      <p class="note">Ajuste de quem é cada conta e o tipo. Isso muda em que visão os lançamentos aparecem.</p>
      ${mine.map(a => `<div class="acc-edit" data-acc="${esc(a.id)}">
        <label>Nome<input value="${esc(a.name)}" data-f="name"></label>
        <label>De quem<select data-f="owner">${Object.entries(OWNERS).map(([k, v]) => `<option value="${k}" ${k === a.owner ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></label>
        <label>Tipo<select data-f="type">${Object.entries(ACC_TYPES).map(([k, v]) => `<option value="${k}" ${k === a.type ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></label>
      </div>`).join('')}
      <button type="button" class="btn primary wide" id="acc-save">Salvar</button>
      <button type="button" class="btn wide" id="acc-filter">Ver só movimentações de ${esc(OWNERS[owner])}</button>`, body => {
      $('#acc-save', body).addEventListener('click', async () => {
        for (const box of body.querySelectorAll('[data-acc]')) {
          const a = Object.assign({}, S.accounts[box.dataset.acc]);
          box.querySelectorAll('[data-f]').forEach(i => { a[i.dataset.f] = i.value; });
          await S.store.setAccount(a.id, a);
        }
        closeSheet(); toast('Contas atualizadas');
      });
      $('#acc-filter', body).addEventListener('click', () => { closeSheet(); setPerson(owner); S.tab = 'lanc'; render(); });
    });
  }

  function setPerson(p) { S.person = p; ls.set('person', p); render(); }

  function copyList() {
    const list = S.lastList || [];
    const lines = list.map(tx => [tx.date.split('-').reverse().join('/'), accName(accOf(tx)), (tx.amount / 100).toFixed(2).replace('.', ','),
      catOf(tx) ? catOf(tx).name : 'Sem categoria', tx.status === 'ok' ? 'confirmado' : 'sugerido', tx.desc, tx.id].join(' | '));
    const txt = `${S.month} · ${list.length} lançamentos\n` + lines.join('\n');
    const done = () => toast('Lista copiada');
    try { navigator.clipboard.writeText(txt).then(done, () => fallbackCopy(txt)); } catch (e) { fallbackCopy(txt); }
  }
  function fallbackCopy(txt) {
    openSheet(`<h2 class="sheet-title">Copie o texto</h2><textarea class="search" rows="12" id="copy-ta" readonly></textarea>`, body => { const ta = $('#copy-ta', body); ta.value = txt; ta.focus(); ta.select(); });
  }

  function openAccPicker() {
    const accs = Object.values(S.accounts).sort((a, b) => (a.owner + a.type + a.name).localeCompare(b.owner + b.type + b.name));
    if (!accs.length) { toast('Importe um extrato primeiro.'); return; }
    const sel = accSelOn();
    openSheet(`<h2 class="sheet-title">Ver quais contas</h2>
      <p class="note">Vale para o Início, os Lançamentos e o Resumo. Sem nenhuma marcada, mostra todas.</p>
      <div class="acc-checks">${accs.map(a => `<label class="check"><input type="checkbox" value="${esc(a.id)}" ${sel.includes(a.id) ? 'checked' : ''}>
        <span><b>${esc(accName(a))}</b><br><small class="muted">${esc(ACC_TYPES[a.type] || '')} · ${esc(OWNERS[a.owner] || '')}</small></span></label>`).join('')}</div>
      <button type="button" class="btn primary wide" id="acc-apply">Aplicar</button>
      <button type="button" class="btn wide" id="acc-all">Mostrar todas as contas</button>`, body => {
      const save = ids => { S.accSel = ids; ls.set('accSel', ids); closeSheet(); render(); };
      $('#acc-apply', body).addEventListener('click', () => save(Array.from(body.querySelectorAll('input[type=checkbox]:checked')).map(i => i.value)));
      $('#acc-all', body).addEventListener('click', () => save([]));
    });
  }

  // ---------------- Eventos ----------------
  function wire() {
    document.addEventListener('click', e => {
      const t = e.target.closest('button, [data-tx]');
      if (!t) return;
      if (t.dataset.confirm) {
        e.stopPropagation();
        const tx = S.pending.find(x => x.id === t.dataset.confirm);
        if (tx) { t.disabled = true; confirmTx(tx, tx.cat, false); }
        return;
      }
      if (t.dataset.person) { setPerson(t.dataset.person); return; }
      if (t.id === 'acc-pick') { openAccPicker(); return; }
      if (t.id === 'copy-list') { copyList(); return; }
      if (t.dataset.goperson) { openAccount(t.dataset.goperson); return; }
      if (t.dataset.tab) { S.tab = t.dataset.tab; render(); window.scrollTo(0, 0); return; }
      if (t.dataset.filter) { S.txFilter = t.dataset.filter; renderList(); return; }
      if (t.dataset.goaccounts) { const ha = $('#home-accounts'); if (ha) ha.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
      if (t.dataset.golist) { S.txFilter = t.dataset.golist; S.search = ''; const se = $('#tx-search'); if (se) se.value = ''; S.tab = 'lanc'; render(); window.scrollTo(0, 0); return; }
      if (t.dataset.tx) { openTx(t.dataset.tx); return; }
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !$('#sheet').hidden) closeSheet();
      if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset && e.target.dataset.tx) { e.preventDefault(); openTx(e.target.dataset.tx); }
    });
    $('#prev-m').addEventListener('click', () => S.month && setMonth(addMonth(S.month, -1)));
    $('#next-m').addEventListener('click', () => S.month && setMonth(addMonth(S.month, 1)));
    $('#fab').addEventListener('click', openAdd);
    $('#me-btn').addEventListener('click', openMe);
    $('#sheet-scrim').addEventListener('click', closeSheet);
    $('#sheet-close').addEventListener('click', closeSheet);
    $('#tx-search').addEventListener('input', e => { S.search = e.target.value; renderList(); });
    $('#go-queue').addEventListener('click', () => { S.tab = 'inicio'; render(); $('#queue-sec').scrollIntoView({ behavior: 'smooth' }); });
  }

  // ---------------- Início ----------------
  // ---------------- Configuração inicial (nomes, renda, metas) ----------------
  function goalRow(g, i) {
    return `<div class="goal-edit" data-i="${i}">
      <label>Meta<input data-g="name" value="${esc(g.name || '')}" placeholder="Ex.: Viagem"></label>
      <div class="row2"><label>Valor (R$)<input data-g="target" inputmode="decimal" value="${g.target ? (g.target / 100).toLocaleString('pt-BR') : ''}"></label>
      <label>Até (mês)<input data-g="due" type="month" value="${esc(g.due || '')}"></label></div>
      <label>Observação<input data-g="note" value="${esc(g.note || '')}"></label>
    </div>`;
  }
  function openSetup() {
    const cfg = S.config || {};
    const ppl = (cfg.people && cfg.people.length ? cfg.people : [{ id: 'p1' }, { id: 'p2' }]);
    const goals = (cfg.goals || []).slice();
    if (!goals.length) goals.push({});
    openSheet(`<h2 class="sheet-title">Nomes, renda e metas</h2>
      <p class="note">Ficam só no banco de vocês, nunca no código do app. O nome completo precisa ser igual ao que aparece no extrato: é com ele que o app reconhece Pix entre vocês.</p>
      <details class="paste"><summary>Colar configuração pronta</summary>
        <textarea id="cfg-paste" rows="5" placeholder="Cole aqui o texto que o Claude mandou"></textarea>
        <button type="button" class="btn" id="cfg-apply">Usar este texto</button></details>
      <form id="setup" class="form" novalidate>
        ${ppl.map((p, i) => `<fieldset class="person-edit" data-pid="${esc(p.id)}"><legend>Pessoa ${i + 1}</legend>
          <label>Como chamar<input data-p="name" value="${esc(p.name || '')}" required></label>
          <label>Nome completo no banco<input data-p="fullName" value="${esc(p.fullName || '')}" required></label></fieldset>`).join('')}
        <label>Renda líquida do casal por mês (R$)<input id="s-income" inputmode="decimal" value="${cfg.income ? (cfg.income / 100).toLocaleString('pt-BR') : ''}"></label>
        <h3 class="pk-h">Metas</h3>
        <div id="goal-list">${goals.map(goalRow).join('')}</div>
        <button type="button" class="btn" id="add-goal">Adicionar meta</button>
        <button type="submit" class="btn primary wide">Salvar</button>
      </form>`, body => {
      $('#add-goal', body).addEventListener('click', () => { const gl = $('#goal-list', body); gl.insertAdjacentHTML('beforeend', goalRow({}, gl.children.length)); });
      $('#cfg-apply', body).addEventListener('click', async () => {
        try {
          const c = JSON.parse($('#cfg-paste', body).value);
          if (!Array.isArray(c.people) || c.people.length < 1) throw new Error('sem pessoas');
          await S.store.setConfig(c); closeSheet(); toast('Configuração salva');
        } catch (e) { toast('Esse texto não é uma configuração válida.'); }
      });
      const cents = v => { const m = Fin.money(String(v || '').trim().replace(/^R\$\s*/, '').replace(/^(\d{1,3}(\.\d{3})*|\d+)$/, '$1,00')); return m == null ? 0 : Math.abs(m); };
      $('#setup', body).addEventListener('submit', async e => {
        e.preventDefault();
        const people = Array.from(body.querySelectorAll('[data-pid]')).map(f => ({
          id: f.dataset.pid, name: $('[data-p="name"]', f).value.trim(), fullName: $('[data-p="fullName"]', f).value.trim() }));
        if (people.some(p => !p.name || !p.fullName)) { toast('Preencha os nomes das duas pessoas.'); return; }
        const goalsOut = Array.from(body.querySelectorAll('.goal-edit')).map((g, i) => ({
          id: 'g' + i, name: $('[data-g="name"]', g).value.trim(), target: cents($('[data-g="target"]', g).value),
          due: $('[data-g="due"]', g).value, note: $('[data-g="note"]', g).value.trim() })).filter(g => g.name && g.target && g.due);
        await S.store.setConfig({ people, income: cents($('#s-income', body).value), goals: goalsOut });
        closeSheet(); toast('Salvo');
      });
    });
  }

  // ---------------- Login ----------------
  function showLogin(auth, msg) {
    const el = $('#login'); el.hidden = false; document.body.classList.add('locked');
    $('#login-msg').textContent = msg || '';
    $('#login-form').onsubmit = async e => {
      e.preventDefault();
      const btn = $('#login-go'); btn.disabled = true; $('#login-msg').textContent = '';
      try { await auth.signInWithEmailAndPassword($('#l-email').value.trim(), $('#l-pass').value); }
      catch (err) {
        const c = err && err.code || '';
        $('#login-msg').textContent = /invalid|wrong|not-found|credential/.test(c) ? 'E-mail ou senha incorretos.' : /too-many/.test(c) ? 'Muitas tentativas. Espere alguns minutos.' : /network/.test(c) ? 'Sem internet.' : 'Não foi possível entrar (' + c + ').';
      } finally { btn.disabled = false; }
    };
    $('#l-reset').onclick = async () => {
      const em = $('#l-email').value.trim();
      if (!em) { $('#login-msg').textContent = 'Digite o e-mail primeiro.'; return; }
      try { await auth.sendPasswordResetEmail(em); $('#login-msg').textContent = 'Enviamos um link para trocar a senha.'; } catch (e) { $('#login-msg').textContent = 'Não foi possível enviar o link.'; }
    };
  }
  function hideLogin() { $('#login').hidden = true; document.body.classList.remove('locked'); }

  // ---------------- Início ----------------
  function startData() {
    let cfgSeen = false;
    S.store.subscribeConfig(cfg => {
      applyConfig(cfg); render();
      if (!cfg) { if (cfgSeen === false) setTimeout(openSetup, 300); }
      else if (cfgSeen !== true && !PEOPLE.some(p => p.id === S.me)) setTimeout(openMe, 600);
      cfgSeen = !!cfg ? true : 'vazio';
    });
    S.store.subscribeRules(list => { S.rules = {}; list.forEach(r => { S.rules[r.id || Fin.hash(r.key)] = r; }); });
    S.store.subscribeAccounts(list => { S.accounts = {}; list.forEach(a => { S.accounts[a.id] = a; }); render(); });
    S.store.subscribePending(list => { S.pending = list; render(); resuggestTransfers(); });
    let firstMeta = true;
    S.store.subscribeMeta(m => {
      S.months = (m && m.months) || [];
      if (firstMeta && S.months.length && !ls.get('month', null)) { firstMeta = false; setMonth(S.months[S.months.length - 1]); return; }
      firstMeta = false;
    });
    setMonth(S.month);
  }

  async function start() {
    wire();
    if (!S.month) S.month = today().slice(0, 7);
    const cfg = window.FIREBASE_CONFIG;
    if (!window.firebase || !cfg || !cfg.apiKey || /COLE/.test(cfg.apiKey)) {
      S.store = LocalStore();
      setSync('local', 'Banco ainda não configurado: os dados ficam só neste aparelho.');
      startData();
      return;
    }
    const app = window.firebase.initializeApp(cfg);
    const fs = app.firestore();
    try { await fs.enablePersistence({ synchronizeTabs: true }); } catch (e) { /* outro modo: segue sem cache offline */ }
    S.auth = app.auth();
    S.store = DbStore(fs);
    let started = false;
    S.auth.onAuthStateChanged(u => {
      if (!u) { showLogin(S.auth); setSync('erro', 'Entre para ver os dados.'); return; }
      S.userEmail = u.email; hideLogin(); setSync('lento', 'Conectando…');
      if (!started) { started = true; startData(); }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
