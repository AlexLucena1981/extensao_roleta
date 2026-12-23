// ==UserScript==
// @name         Analisador de Roleta (Códigos 1-3)
// @namespace    alexandre.roleta
// @version      1.5.0
// @description  Lê os últimos números da roleta ao vivo (dentro do jogo) e indica gatilhos e entradas das estratégias V5, PRIMOS, TERMINAIS e BLOCK, com placar Win/Loss e até 2 proteções. Só lê a tela; não clica nem aposta.
// @match        *://*/*
// @run-at       document-idle
// @grant        none
// @updateURL    https://raw.githubusercontent.com/AlexLucena1981/extensao_roleta/main/analisador-roleta.user.js
// @downloadURL  https://raw.githubusercontent.com/AlexLucena1981/extensao_roleta/main/analisador-roleta.user.js
// @homepageURL  https://github.com/AlexLucena1981/extensao_roleta
// ==/UserScript==

(function () {
  'use strict';
  // Roda só dentro de quadros (o jogo da Pragmatic fica em iframes dentro da casa).
  if (window.top === window) return;

  // ---------------- Regras ----------------
  const WHEEL = [0,32,15,19,4,21,2,25,17,34,6,27,13,36,11,30,8,23,10,5,24,16,33,1,20,14,31,9,22,18,29,7,28,12,35,3,26];
  const RED = new Set([1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36]);
  const cor = n => n === 0 ? 'g' : RED.has(n) ? 'r' : 'b';
  const viz = (n, k) => { const i = WHEEL.indexOf(n), r = []; for (let d = -k; d <= k; d++) r.push(WHEEL[(i + d + 37) % 37]); return r; };
  const uni = (...a) => [...new Set(a.flat())];
  const T1 = new Set([1,2,3,4,7,9,14,15,16,17,18,19,20,21,22,25,26,29,31,32,33]);
  const G4 = new Set([15, 18, 31, 20, 0]);
  const baixo = n => n >= 1 && n <= 18, alto = n => n >= 19;
  const isN = t => /^(?:[0-9]|[12][0-9]|3[0-6])$/.test(t);

  const KEY = 'analisador-roleta-v1';
  let cfg = { mult: 3, janela3: 5, pag3: 2, on: { c1: true, c2: true, c3: true, c4: true }, fonte: null, invertido: false, min: false, x: null, y: null };
  let nums = [];
  try { const d = JSON.parse(localStorage.getItem(KEY) || 'null'); if (d) { nums = (d.nums || []).filter(Number.isInteger); cfg = { ...cfg, ...d.cfg, on: { ...cfg.on, ...(d.cfg && d.cfg.on || {}) } }; if (!cfg.mult) cfg.mult = 3; if (!cfg.pag3) cfg.pag3 = 2; delete cfg.dobrar; } } catch (e) {}
  const salvar = () => { try { localStorage.setItem(KEY, JSON.stringify({ nums: nums.slice(-2000), cfg })); } catch (e) {} };

  const STRATS = [
    { id: 'c1', nome: 'V5', curto: 'V5', cor: '#e9b949', check(h) {
      if (h.length < 2) return null; const a = h[h.length - 2], b = h[h.length - 1];
      if (T1.has(a) && T1.has(b) && ((baixo(a) && alto(b)) || (alto(a) && baixo(b))))
        return { alvo: '19 e 31 com 5 vizinhos', cov: uni(viz(19, 5), viz(31, 5)), motivo: `${a} → ${b}` };
      return null; } },
    { id: 'c2', nome: 'PRIMOS', curto: 'PRIMOS', cor: '#3fc6e0', check(h) {
      if (h.length < 2) return null; const a = h[h.length - 2], b = h[h.length - 1];
      if (a >= 25 && b >= 25) return { alvo: '30 e 35 com 5 vizinhos', cov: uni(viz(30, 5), viz(35, 5)), motivo: `${a} → ${b}` };
      return null; } },
    { id: 'c3', nome: 'TERMINAIS', curto: 'TERMINAIS', cor: '#c08bff', check(h) {
      const L = h.length; if (!L) return null; const b = h[L - 1], t = b % 10;
      if (b === 0 || t < 1 || t > 6) return null;
      const fam = [t, t + 10, t + 20, t + 30].filter(x => x <= 36), cov = uni(...fam.map(x => viz(x, 2)));
      let pag = 0;
      for (let i = Math.max(0, L - 1 - cfg.janela3); i < L - 1; i++) { const x = h[i]; if (x === 0 || x % 10 !== t) continue;
        if (h.slice(i + 1, i + 4).some(y => cov.includes(y))) pag++; }
      if (pag < cfg.pag3) return null;
      return { alvo: `Terminal ${t} (${fam.join(', ')}) com 2 vizinhos`, cov, motivo: `terminal ${t} pagou ${pag}x` }; } },
    { id: 'c4', nome: 'BLOCK', curto: 'BLOCK', cor: '#ff8a4c', check(h) {
      const L = h.length; if (!L) return null; const b = h[L - 1], a = L > 1 ? h[L - 2] : -1;
      const cov = uni(viz(36, 9), viz(12, 2)), alvo = '36 com 9 vizinhos e 12 com 2 vizinhos';
      if (a >= 13 && a <= 24 && b >= 13 && b <= 24) return { alvo, cov, orig: 'd2', motivo: `dúzia 2 ${a} → ${b} (forte)` };
      if (G4.has(b)) return { alvo, cov, orig: 'n', motivo: `gatilho ${b}` };
      return null; } }
  ];

  function simular() {
    const st = {}; STRATS.forEach(s => st[s.id] = { open: null, entries: [], w: [0, 0, 0], l: 0, saldo: 0 });
    const h = []; let ultimoEv = null;
    nums.forEach(n => {
      h.push(n); const ev = { n, res: [], trig: [] };
      STRATS.forEach(s => { const S = st[s.id], e = S.open; if (!e) return;
        const k = e.tent, stake = cfg.mult ** k, custo = e.cov.length * stake;
        if (e.cov.includes(n)) { const g = 36 * stake - custo; e.saldo += g; S.saldo += g; e.res = 'W'; e.g = k; S.w[k]++; S.open = null; ev.res.push({ s, txt: 'WIN G' + k, c: 'w' }); }
        else { e.saldo -= custo; S.saldo -= custo; e.tent++; e.erros.push(n);
          if (e.tent > 2) { e.res = 'L'; S.l++; S.open = null; ev.res.push({ s, txt: 'LOSS', c: 'l' }); }
          else ev.res.push({ s, txt: 'vai p/ G' + e.tent, c: 'p' }); } });
      STRATS.forEach(s => { const S = st[s.id]; if (!cfg.on[s.id] || S.open) return; const r = s.check(h);
        if (r) { const e = { ...r, tent: 0, saldo: 0, res: null, erros: [], s }; S.open = e; S.entries.push(e); ev.trig.push({ s }); } });
      ultimoEv = ev;
    });
    return { st, ev: ultimoEv };
  }

  // ---------------- Localizar o histórico no jogo ----------------
  const sig = el => { const p = []; let x = el; for (let i = 0; i < 4 && x && x !== document.body; i++, x = x.parentElement) p.push(x.tagName + '.' + String(x.className && x.className.baseVal !== undefined ? x.className.baseVal : x.className).trim().split(/\s+/).slice(0, 3).join('.')); return p.join('<'); };
  function candidatos() {
    const out = [];
    document.querySelectorAll('div,ul,ol,section,span,g').forEach(el => {
      const ch = [...el.children]; if (ch.length < 6 || ch.length > 60) return;
      const t = ch.map(c => c.textContent.trim()); if (!t.every(isN)) return;
      const a = t.map(Number);
      if (a.length >= 37) return;
      let inc = true; for (let i = 1; i < a.length; i++) if (a[i] <= a[i - 1]) inc = false; if (inc) return;
      const wi = a.map(n => WHEEL.indexOf(n)); let roda = true; for (let i = 1; i < wi.length; i++) if ((wi[i] - wi[i - 1] + 37) % 37 !== 1) roda = false; if (roda) return;
      const r = el.getBoundingClientRect(); if (!r.width || !r.height) return;
      out.push({ el, a, sig: sig(el) });
    });
    return out;
  }
  let cands = [], fonteIdx = -1;
  function escolherFonte() {
    cands = candidatos();
    if (!cands.length) { fonteIdx = -1; return null; }
    let i = cfg.fonte ? cands.findIndex(c => c.sig === cfg.fonte) : -1;
    if (i < 0) { i = 0; cands.forEach((c, j) => { if (c.a.length > cands[i].a.length) i = j; }); }
    fonteIdx = i; return cands[i];
  }
  function lerFonte() {
    const c = cands[fonteIdx]; if (!c || !c.el.isConnected) return null;
    const a = [...c.el.children].map(x => x.textContent.trim()).filter(isN).map(Number);
    return cfg.invertido ? a.reverse() : a; // retorna mais recente primeiro
  }

  let prev = null, pausado = false, status = 'procurando o histórico…', statusAte = 0;
  // Compara a faixa da mesa (mais recente primeiro) com o histórico salvo.
  // Se continua a sequência, acrescenta os números novos; se não encaixa, é outra mesa: começa sessão nova.
  function sincronizar(a) {
    if (!nums.length) { nums = a.slice().reverse(); status = 'histórico da mesa importado'; statusAte = Date.now() + 15000; render(); return; }
    const rec = nums.slice(-a.length).reverse();
    for (let s = 0; s <= a.length - 4; s++) {
      const tail = a.slice(s), m = Math.min(tail.length, rec.length);
      if (m >= 4 && tail.slice(0, m).join() === rec.slice(0, m).join()) {
        if (s > 0) { for (let i = s - 1; i >= 0; i--) nums.push(a[i]); render(); }
        return;
      }
    }
    nums = a.slice().reverse();
    status = 'outra mesa detectada: sessão nova iniciada'; statusAte = Date.now() + 15000;
    render();
  }
  function tick() {
    if (pausado) return;
    if (fonteIdx < 0 || !cands[fonteIdx] || !cands[fonteIdx].el.isConnected) { if (!escolherFonte()) { status = 'histórico não encontrado'; ui(); return; } prev = null; }
    const a = lerFonte(); if (!a || a.length < 4) return;
    if (prev && a.join() === prev.join()) return;
    if (Date.now() > statusAte) status = `lendo fonte ${fonteIdx + 1}/${cands.length}`;
    sincronizar(a);
    prev = a; ui();
  }


  // ---------------- Interface ----------------
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;z-index:2147483647;top:12px;right:12px;';
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>
  :host{all:initial}
  .p{width:300px;max-height:90vh;overflow:auto;background:#0b3a27;color:#f4efe2;border:1px solid rgba(255,255,255,.2);border-radius:12px;font:13px/1.4 system-ui,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.5)}
  .hd{display:flex;align-items:center;gap:6px;padding:8px 10px;background:#07291c;cursor:move;border-radius:12px 12px 0 0;user-select:none}
  .hd b{flex:1;font-size:14px}
  button{font:inherit;border:0;border-radius:7px;padding:5px 8px;background:rgba(255,255,255,.14);color:#fff;cursor:pointer}
  button.g{background:#e9b949;color:#1d1606;font-weight:700}
  .bd{padding:8px 10px}
  .st{font-size:11px;color:#9db3a5;margin-bottom:6px}
  .ul{display:flex;gap:3px;flex-wrap:wrap;margin-bottom:8px}
  .ball{width:24px;height:24px;border-radius:50%;display:grid;place-items:center;font-weight:700;font-size:11px;color:#fff}
  .r{background:#c8202f}.b{background:#1a1a1a}.g0{background:#17955a}
  .ball.nw{outline:2px solid #e9b949}
  .s{border-left:5px solid var(--k);background:rgba(0,0,0,.25);border-radius:8px;padding:6px 8px;margin-bottom:6px}
  .s.on{background:#f7f3e8;color:#14201a}
  .s .t{display:flex;justify-content:space-between;font-weight:700}
  .s .en{font-weight:800;color:#14100a;background:var(--k);border-radius:99px;padding:0 8px;font-size:11px}
  .s .m{font-size:11px;opacity:.8}
  .ch{display:flex;flex-wrap:wrap;gap:2px;margin-top:4px}
  .ch span{width:19px;height:19px;border-radius:50%;display:grid;place-items:center;font-size:9px;font-weight:700;color:#fff}
  .fb{margin:6px 0;min-height:18px}
  .tg{display:inline-block;border-radius:99px;padding:0 7px;font-weight:700;font-size:11px;margin:1px 3px 1px 0}
  .w{background:#1fae62}.l{background:#d9364a}.pp{background:rgba(255,255,255,.2)}.tr{background:#e9b949;color:#1d1606}
  table{width:100%;border-collapse:collapse;font-size:12px;margin:6px 0}
  td,th{padding:3px 2px;font-size:11.5px;text-align:right;border-bottom:1px solid rgba(255,255,255,.12)}
  td:first-child,th:first-child{text-align:left}
  .pos{color:#5fe39a}.neg{color:#ff7a8a}
  .row{display:flex;gap:5px;flex-wrap:wrap;margin-top:6px}
  select{font:inherit;background:#07291c;color:#fff;border:1px solid rgba(255,255,255,.3);border-radius:6px;padding:2px 4px}
  input{width:60px;font:inherit;padding:4px 6px;border-radius:6px;border:1px solid rgba(255,255,255,.3);background:rgba(0,0,0,.3);color:#fff}
  label{display:flex;gap:6px;align-items:center;margin-top:4px;font-size:12px}
  .prev{font-size:11px;color:#cfe3d6;word-break:break-all}
  </style>
  <div class="p"><div class="hd" id="hd"><b>Analisador</b><button id="min">–</button></div><div class="bd" id="bd"></div></div>`;
  (document.body || document.documentElement).appendChild(host);
  if (cfg.x !== null) { host.style.left = cfg.x + 'px'; host.style.top = cfg.y + 'px'; host.style.right = 'auto'; }
  const $ = s => root.querySelector(s);

  // arrastar
  (() => { let dx, dy, drag = false; $('#hd').addEventListener('mousedown', e => { if (e.target.tagName === 'BUTTON') return; drag = true; const r = host.getBoundingClientRect(); dx = e.clientX - r.left; dy = e.clientY - r.top; e.preventDefault(); });
    window.addEventListener('mousemove', e => { if (!drag) return; cfg.x = Math.max(0, e.clientX - dx); cfg.y = Math.max(0, e.clientY - dy); host.style.left = cfg.x + 'px'; host.style.top = cfg.y + 'px'; host.style.right = 'auto'; });
    window.addEventListener('mouseup', () => { if (drag) { drag = false; salvar(); } }); })();
  $('#min').addEventListener('click', () => { cfg.min = !cfg.min; salvar(); ui(); });

  const fmt = v => (v > 0 ? '+' : '') + v;
  let ultimo = simular();
  function render() { ultimo = simular(); salvar(); ui(); }

  function ui() {
    $('#min').textContent = cfg.min ? '+' : '–';
    const bd = $('#bd'); bd.style.display = cfg.min ? 'none' : 'block';
    const { st, ev } = ultimo;
    const c = cands[fonteIdx];
    let h = `<div class="st">${status}${c ? '' : ''}</div>`;
    h += `<div class="ul">${nums.slice(-14).reverse().map((n, i) => `<span class="ball ${cor(n) === 'g' ? 'g0' : cor(n)}${i === 0 ? ' nw' : ''}">${n}</span>`).join('') || '<span class="st">sem números</span>'}</div>`;
    if (ev) { h += `<div class="fb">${ev.res.map(r => `<span class="tg ${r.c === 'p' ? 'pp' : r.c}">${r.s.curto} ${r.txt}</span>`).join('')}${ev.trig.map(t => `<span class="tg tr">${t.s.curto} GATILHO</span>`).join('')}</div>`; }
    h += STRATS.map(s => { const S = st[s.id], e = S.open;
      if (e) { const stake = cfg.mult ** e.tent;
        return `<div class="s on" style="--k:${s.cor}"><div class="t"><span>${s.nome}</span><span class="en">${['ENTRADA', 'PROTEÇÃO 1', 'PROTEÇÃO 2'][e.tent]}</span></div><div><b>${e.alvo}</b></div><div class="m">${e.motivo} · ${stake} ficha/nº · ${e.cov.length * stake} no total</div><div class="ch">${[...e.cov].sort((a, b) => a - b).map(n => `<span class="${cor(n) === 'g' ? 'g0' : cor(n)}">${n}</span>`).join('')}</div></div>`; }
      const u = S.entries[S.entries.length - 1];
      return `<div class="s" style="--k:${s.cor}"><div class="t"><span>${s.nome}</span></div><div class="m">${!cfg.on[s.id] ? 'desligado' : u ? 'última: ' + (u.res === 'W' ? 'Win G' + u.g : 'Loss') + ' (' + fmt(u.saldo) + ')' : 'aguardando gatilho'}</div></div>`; }).join('');
    let T = 0;
    h += `<table><tr><th></th><th>G0</th><th>G1</th><th>G2</th><th>L</th><th>Saldo</th></tr>${STRATS.map(s => { const S = st[s.id]; T += S.saldo; return `<tr><td>${s.curto}</td><td>${S.w[0]}</td><td>${S.w[1]}</td><td>${S.w[2]}</td><td>${S.l}</td><td class="${S.saldo > 0 ? 'pos' : S.saldo < 0 ? 'neg' : ''}">${fmt(S.saldo)}</td></tr>`; }).join('')}<tr><td><b>Total</b></td><td></td><td></td><td></td><td></td><td class="${T > 0 ? 'pos' : T < 0 ? 'neg' : ''}"><b>${fmt(T)}</b></td></tr></table>`;
    h += `<div class="row"><input id="man" placeholder="nº" inputmode="numeric"><button id="add">Lançar</button><button id="undo">Desfazer</button><button id="pause">${pausado ? 'Retomar' : 'Pausar'}</button></div>`;
    h += `<div class="row"><button id="troca">Trocar fonte (${cands.length ? fonteIdx + 1 + '/' + cands.length : '0'})</button><button id="inv">${cfg.invertido ? 'Ordem: invertida' : 'Ordem: normal'}</button></div>`;
    if (c) h += `<div class="prev">Fonte lida (recente → antigo): ${lerFonte() ? lerFonte().join(' ') : ''}</div>`;
    h += `<label>Proteções <select id="mult">${[[3,'×3 (1-3-9)'],[2,'×2 (1-2-4)'],[1,'iguais']].map(([v,t])=>`<option value="${v}" ${cfg.mult===v?'selected':''}>${t}</option>`).join('')}</select></label>`;
    h += `<label>${STRATS.map(s => `<input type="checkbox" data-s="${s.id}" ${cfg.on[s.id] ? 'checked' : ''} style="width:auto">${s.curto}`).join(' ')}</label>`;
    h += `<div class="row"><button class="g" id="copy">Copiar números</button><button id="zera">Zerar</button></div>`;
    bd.innerHTML = h;
    $('#add').onclick = () => { const v = $('#man').value.trim(); if (isN(v)) { nums.push(+v); render(); } };
    $('#man').onkeydown = e => { if (e.key === 'Enter') $('#add').click(); e.stopPropagation(); };
    $('#undo').onclick = () => { nums.pop(); render(); };
    $('#pause').onclick = () => { pausado = !pausado; prev = null; ui(); };
    $('#troca').onclick = () => { escolherFonte(); if (cands.length) { fonteIdx = (fonteIdx + 1) % cands.length; cfg.fonte = cands[fonteIdx].sig; prev = null; salvar(); } ui(); };
    $('#inv').onclick = () => { cfg.invertido = !cfg.invertido; prev = null; salvar(); ui(); };
    $('#mult').onchange = e => { cfg.mult = +e.target.value || 3; render(); };
    root.querySelectorAll('[data-s]').forEach(x => x.onchange = e => { cfg.on[e.target.dataset.s] = e.target.checked; render(); });
    $('#copy').onclick = () => { navigator.clipboard.writeText(nums.join(' ')).then(() => { $('#copy').textContent = 'Copiado!'; }, () => { $('#copy').textContent = 'Falhou'; }); };
    $('#zera').onclick = () => { if ($('#zera').dataset.ok) { nums = []; prev = null; render(); } else { $('#zera').dataset.ok = 1; $('#zera').textContent = 'Confirmar zerar'; } };
  }

  // Só mostra o painel em quadros que parecem ser o jogo de roleta
  let tentativas = 0;
  host.style.display = 'none';
  const timer = setInterval(() => {
    tentativas++;
    if (host.style.display === 'none') {
      if (escolherFonte()) { host.style.display = 'block'; ui(); }
      else if (tentativas > 30) { clearInterval(timer); host.remove(); return; }
      return;
    }
    tick();
  }, 1000);
})();
