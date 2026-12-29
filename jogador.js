const $ = s => document.querySelector(s), m = $("#m");
const ls = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
let id = ls.get("a26-id"); if (!id) { id = Math.random().toString(36).slice(2, 10); ls.set("a26-id", id); }
let rede, nome = ls.get("a26-nome") || "", S = null, seq = 0, chave = "", fim = 0, dur = 1, resp = null, ultimo = 0, ligados = 0, inicio = 0, saiu = false;

function entrada(erro) {
  const c = new URLSearchParams(location.search).get("s") || "";
  m.innerHTML = `<h1>Adeus 2026, Olá 2027</h1><form style="display:grid;gap:16px"><label>Código que está na TV<input id="cod" maxlength="5" autocomplete="off" autocapitalize="characters" required value="${esc(c)}"></label><label>O teu nome<input id="nome" maxlength="16" autocomplete="nickname" required value="${esc(nome)}"></label>${erro ? `<p>${esc(erro)}</p>` : ""}<button class="pri">Entrar no jogo</button></form>`;
  m.querySelector("form").onsubmit = e => { e.preventDefault(); nome = $("#nome").value.trim().slice(0, 16); const cod = $("#cod").value.trim().toUpperCase(); if (!nome || !/^[A-Z0-9]{5}$/.test(cod)) return entrada("O código tem 5 letras ou números e o nome não pode ficar vazio."); ls.set("a26-nome", nome); entrar(cod); };
  (c ? $("#nome") : $("#cod")).focus();
}
function entrar(cod) {
  if (rede) rede.fechar();
  S = null; seq = 0; chave = ""; saiu = false; inicio = Date.now(); ultimo = 0; ligados = 0;
  msg("A entrar…", "Deixa esta página aberta.");
  rede = Rede(cod, "jogador", receber, n => { ligados = n; if (n) ola(); });
  ecraAceso();
}
const ola = () => rede.enviar({ t: "ola", id, nome });
const msg = (a, b, g = "") => { m.className = "centro"; m.innerHTML = `${g ? `<div class="grande">${g}</div>` : ""}<h1>${a}</h1>${b ? `<p style="font-size:1.2rem">${b}</p>` : ""}`; };

function receber(d) {
  if (saiu || d.t !== "e" || typeof d.seq !== "number" || d.seq <= seq) return;
  seq = d.seq; S = d; ultimo = Date.now();
  if (d.fora && d.fora.includes(id)) { saiu = true; rede.fechar(); rede = null; $("#topo").hidden = true; return entrada("Foste retirado do jogo. Podes entrar com outro nome."), (id = Math.random().toString(36).slice(2, 10), ls.set("a26-id", id)); }
  if (!d.ids.includes(id)) return ola();
  if (d.fase === "p" && resp && resp.k === d.k && !d.resp.includes(id)) rede.enviar(resp);
  $("#topo").hidden = false; $("#eu").textContent = nome;
  const r = d.res && d.res[id]; if (r) $("#pts").textContent = num(r[1]) + " pontos";
  if (d.k !== chave) { chave = d.k; m.className = ""; desenhar(d, r); }
}
function desenhar(d, r) {
  if (d.fase === "lobby") return msg("Estás dentro!", "Olha para a TV. O jogo já vai começar.", "🥂");
  if (d.fase === "ronda") return msg(esc(d.nome), esc(d.regra));
  if (d.fase === "p") {
    dur = d.dur; fim = Date.now() + d.falta;
    if (d.resp.includes(id)) return msg("Resposta enviada", "Espera pelos outros.", "✓");
    const q = d.q; m.innerHTML = `<div class="barra"><div id="b"></div></div><h2>${esc(q.texto)}</h2>` + (q.opcoes
      ? `<div class="ops">${q.opcoes.map((o, i) => `<button class="t${i}" data-i="${i}"><i>${ICONES[i]}</i>${esc(o)}</button>`).join("")}</div>`
      : `<form style="display:grid;gap:14px"><label>${q.tipo === "numero" ? "O teu palpite em " + esc(q.unidade) : "A tua previsão"}<input id="v" autocomplete="off" ${q.tipo === "numero" ? `inputmode="${q.decimal ? "decimal" : "numeric"}" maxlength="12"` : 'maxlength="90"'} required></label><p id="er" role="alert"></p><button class="pri">Enviar</button></form>`);
    m.querySelectorAll("[data-i]").forEach(b => b.onclick = () => responder(+b.dataset.i));
    const f = m.querySelector("form"); if (f) f.onsubmit = e => { e.preventDefault(); let v = $("#v").value.trim(); if (q.tipo === "numero") { v = v.replace(/\s/g, ""); v = q.decimal ? v.replace(",", ".") : v.replace(/[.,]/g, ""); if (!/^\d+(\.\d+)?$/.test(v)) return $("#er").textContent = "Escreve só um número."; v = +v; } if (v !== "") responder(v); };
    return;
  }
  if (d.fase === "r") {
    if (d.semPontos) return msg("Previsão guardada", "Daqui a um ano logo se vê.", "🔮");
    if (!r || !r[3]) return msg("Sem resposta", "Na próxima, responde antes de o tempo acabar.", "⏱️");
    return msg(r[0] ? `+${num(r[0])}` : "Falhaste", `Estás em ${r[2]}.º lugar.`, r[0] ? "🎆" : "🙈");
  }
  if (d.fase === "fim") return msg(r ? `${r[2]}.º lugar` : "Fim do jogo", r ? `Acabaste com ${num(r[1])} pontos. Bom ano!` : "Bom ano!", r && r[2] <= 3 ? "🏆" : "🥂");
}
function responder(v) {
  if (resp && resp.k === S.k) return;
  resp = { t: "r", id, k: S.k, v, ms: Math.max(0, Math.round(dur - (fim - Date.now()))) };
  rede.enviar(resp); if (navigator.vibrate) navigator.vibrate(30);
  msg("Resposta enviada", "Espera pelos outros.", "✓");
}
setInterval(() => {
  const b = $("#b"); if (b) { const f = Math.max(0, fim - Date.now()); b.style.transform = `scaleX(${f / dur})`; if (!f) msg("Acabou o tempo", "Olha para a TV."); }
  const a = $("#aviso"); if (!rede || (S && S.fase === "fim")) return a.hidden = true;
  const parado = Date.now() - (ultimo || inicio) > 9000; a.hidden = !parado;
  if (parado) a.textContent = ligados ? "Não encontro o jogo. Confirma o código e se a TV está ligada." : "Sem ligação. Vê se tens internet.";
}, 100);
setInterval(() => { if (rede && ligados && !ultimo) ola(); }, 2000);
document.addEventListener("click", e => { if (e.target.id === "aviso" && !ultimo && rede) { rede.fechar(); rede = null; m.className = ""; entrada(); } });
entrada();
