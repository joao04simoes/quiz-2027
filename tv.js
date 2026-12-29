const $ = s => document.querySelector(s), m = $("#m");
const QS = RONDAS.flatMap((r, ri) => r.perguntas.map((q, i) => ({ ...q, ri, i, de: r.perguntas.length })));
const DUR = { escolha: 20000, numero: 30000, previsao: 20000, texto: 60000 };
const CH = "a26-tv", LET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
let G, rede, ligados = 0, som = true, ac;
const novoJogo = () => ({ cod: Array.from(crypto.getRandomValues(new Uint8Array(5)), b => LET[b % LET.length]).join(""), fase: "lobby", qi: 0, js: {}, fora: [], ans: {}, res: {}, fim: 0, em: Date.now() });
const guardar = () => { try { localStorage.setItem(CH, JSON.stringify(G)); } catch {} };
try { const g = JSON.parse(localStorage.getItem(CH)); if (g && g.cod && g.fase !== "fim" && Date.now() - g.em < 8 * 36e5) G = g; } catch {}
G = G || novoJogo();

const q = () => QS[G.qi], k = () => `${G.fase}-${G.qi}`, respostas = () => G.ans[G.qi] || {};
const semPontos = x => x.tipo === "previsao" || x.tipo === "texto";
const tabela = () => { const a = Object.entries(G.js).map(([id, j]) => ({ id, ...j })).sort((x, y) => y.pts - x.pts); a.forEach((j, i) => j.lugar = i && a[i - 1].pts === j.pts ? a[i - 1].lugar : i + 1); return a; };

let ultSeq = 0;
function emitir() {
  if (!rede) return;
  ultSeq = Math.max(ultSeq + 1, Date.now());
  const d = { t: "e", seq: ultSeq, k: k(), fase: G.fase, ids: Object.keys(G.js), fora: G.fora };
  if (G.fase === "ronda") { const r = RONDAS[q().ri]; d.nome = r.nome; d.regra = r.regra; }
  if (G.fase === "p") { const { tipo, texto, opcoes, unidade, decimal } = q(); Object.assign(d, { q: { tipo, texto, opcoes, unidade, decimal }, dur: DUR[tipo], falta: Math.max(0, G.fim - Date.now()), resp: Object.keys(respostas()) }); }
  if (G.fase === "r") d.semPontos = semPontos(q());
  if (G.fase !== "lobby") { d.res = {}; const a = respostas(); tabela().forEach(j => d.res[j.id] = [G.fase === "r" ? G.res[j.id] || 0 : 0, j.pts, j.lugar, a[j.id] ? 1 : 0]); }
  rede.enviar(d);
}
function receber(d) {
  const { id } = d; if (typeof id !== "string" || !/^[a-z0-9]{4,12}$/.test(id) || G.fora.includes(id)) return;
  if (d.t === "ola" && typeof d.nome === "string") {
    if (!Object.hasOwn(G.js, id)) {
      if (Object.keys(G.js).length >= 80) return;
      const base = d.nome.trim().slice(0, 16) || "Sem nome"; let n = base, i = 2; const usados = Object.values(G.js).map(j => j.nome.toLowerCase());
      while (usados.includes(n.toLowerCase())) n = `${base} ${i++}`;
      G.js[id] = { nome: n, pts: 0 }; guardar(); if (G.fase === "lobby") desenhar(); toque([660], .08);
    }
    return emitir();
  }
  if (d.t === "r" && G.fase === "p" && d.k === k() && Object.hasOwn(G.js, id)) {
    const x = q(), a = G.ans[G.qi] = G.ans[G.qi] || {}; let v = d.v;
    if (a[id]) return;
    if (x.opcoes ? !(Number.isInteger(v) && v >= 0 && v < x.opcoes.length) : x.tipo === "numero" ? !Number.isFinite(v) : typeof v !== "string") return;
    if (typeof v === "string") v = v.slice(0, 90);
    a[id] = { v, ms: Math.min(DUR[x.tipo], Math.max(0, +d.ms || 0)) }; guardar();
    const c = $("#cont"); if (c) c.textContent = contagem();
    if (Object.keys(a).length >= Object.keys(G.js).length) setTimeout(() => { if (G.fase === "p" && q() === x) revelar(); }, 600);
    emitir();
  }
}
const contagem = () => `${Object.keys(respostas()).length} de ${Object.keys(G.js).length} responderam`;
function revelar() {
  const x = q(), a = respostas(); G.res = {};
  if (x.tipo === "escolha") for (const id in a) G.res[id] = a[id].v === x.certa ? Math.round(1000 - 500 * a[id].ms / DUR.escolha) : 0;
  if (x.tipo === "numero") {
    const l = Object.entries(a).map(([id, r]) => ({ id, d: Math.abs(r.v - x.certa) })).sort((p, s) => p.d - s.d); let lugar = 0;
    l.forEach((r, i) => { if (i && r.d - l[i - 1].d > 1e-9) lugar = i; G.res[r.id] = [1000, 750, 500, 250][lugar] || 100; });
  }
  for (const id in G.res) if (G.js[id]) G.js[id].pts += G.res[id];
  ir("r"); toque([523, 659, 784], .16);
}
function ir(f) { G.fase = f; if (f === "p") G.fim = Date.now() + DUR[q().tipo]; guardar(); desenhar(); emitir(); }
function avancar() {
  if (G.fase === "lobby") { if (!Object.keys(G.js).length) return; return ir("ronda"); }
  if (G.fase === "ronda") return ir("p");
  if (G.fase === "p") return revelar();
  if (G.fase === "r") { if (G.qi === QS.length - 1) { ir("fim"); return toque([523, 659, 784, 1047], .2); } G.qi++; return ir(q().i === 0 ? "ronda" : "p"); }
}
function urlJogador() { const u = new URL("./", location.href); u.search = ""; u.searchParams.set("s", G.cod); const b = new URLSearchParams(location.search).get("broker"); if (b) u.searchParams.set("broker", b); return u.href; }
function lista(n, el = "") { return `<ol>${tabela().slice(0, n).map((j, i) => `<li class="${i ? "" : "um"}"><span>${j.lugar}. ${esc(j.nome)}</span><span>${el === "g" && G.res[j.id] ? `+${num(G.res[j.id])} &nbsp; ` : ""}${num(j.pts)}</span></li>`).join("")}</ol>`; }

function desenhar() {
  const x = q(), r = RONDAS[x.ri], dentro = G.fase !== "lobby" && G.fase !== "fim";
  $("#h1").innerHTML = dentro ? `<b>${esc(r.nome)}</b>` : ""; $("#h2").innerHTML = dentro ? `Entra com o código <b>${G.cod}</b>` : "";
  $("#guarda").hidden = G.fase !== "fim";
  const av = $("#av"); av.hidden = G.fase === "fim"; av.disabled = G.fase === "lobby" && !Object.keys(G.js).length;
  av.textContent = { lobby: "Começar", ronda: "Primeira pergunta", p: "Mostrar resposta", r: G.qi === QS.length - 1 ? "Ver o pódio" : "Seguinte" }[G.fase] || "";
  if (G.fase === "lobby") {
    const u = urlJogador(), qr = qrcode(0, "M"); qr.addData(u); qr.make(); const n = Object.values(G.js);
    m.innerHTML = `<div class="lob"><div style="display:grid;gap:calc(var(--u)*2)"><h1>Adeus 2026, Olá 2027</h1><div><p>Lê o QR com o telemóvel ou abre</p><p class="end"><b>${esc(u.replace(/^https?:\/\//, "").replace(/\?.*/, ""))}</b></p><p>e escreve o código</p><p class="cod">${G.cod}</p></div><p>${n.length ? `${n.length} ${n.length === 1 ? "pessoa entrou" : "pessoas entraram"}. Clica num nome para o retirar.` : "Ainda não entrou ninguém."}</p><div class="nomes">${Object.entries(G.js).map(([id, j]) => `<button data-id="${id}">${esc(j.nome)}</button>`).join("")}</div></div><div class="qr">${qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true })}</div></div>`;
    m.querySelectorAll("[data-id]").forEach(b => b.onclick = () => { delete G.js[b.dataset.id]; G.fora.push(b.dataset.id); guardar(); desenhar(); emitir(); });
  } else if (G.fase === "ronda") m.innerHTML = `<p>Ronda ${x.ri + 1} de ${RONDAS.length}</p><h1>${esc(r.nome)}</h1><p style="font-size:1.4em;max-width:34em">${esc(r.regra)}</p>`;
  else if (G.fase === "p") m.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;gap:2em"><span>Pergunta ${x.i + 1} de ${x.de}</span><span id="cont">${contagem()}</span><span class="rel" id="rel"></span></div><h2 style="font-size:calc(var(--u)*4.8)">${esc(x.texto)}</h2>${x.opcoes ? `<div class="tops">${x.opcoes.map((o, i) => `<div class="t${i}"><i>${ICONES[i]}</i>${esc(o)}</div>`).join("")}</div>` : `<p style="font-size:1.4em">${x.tipo === "numero" ? `Escreve o teu palpite no telemóvel, em ${esc(x.unidade)}.` : "Escreve no telemóvel. Aparece aqui para todos verem."}</p>`}`;
  else if (G.fase === "r") {
    const a = respostas(); let c = "";
    if (x.opcoes) { const n = x.opcoes.map((_, i) => Object.values(a).filter(v => v.v === i).length); c = `<div class="tops">${x.opcoes.map((o, i) => `<div class="t${i} ${x.certa == null || i === x.certa ? "" : "nao"}"><i>${i === x.certa ? "✓" : ICONES[i]}</i>${esc(o)}<em>${n[i]}</em></div>`).join("")}</div>`; }
    else if (x.tipo === "numero") c = `<p class="certo">${num(x.certa)}${x.unidade === "%" ? "" : " "}${esc(x.unidade)}</p><ol>${Object.entries(a).filter(([id]) => G.js[id]).sort((p, s) => Math.abs(p[1].v - x.certa) - Math.abs(s[1].v - x.certa)).slice(0, 4).map(([id, v]) => `<li><span>${esc(G.js[id].nome)}</span><span>${num(v.v)}</span></li>`).join("")}</ol>`;
    if (x.tipo === "texto") m.innerHTML = `<h2>${esc(x.texto)}</h2><div class="frases">${Object.entries(a).filter(([id]) => G.js[id]).map(([id, v]) => `<p><b>${esc(G.js[id].nome)}:</b> ${esc(v.v)}</p>`).join("") || "Ninguém arriscou."}</div>`;
    else if (semPontos(x)) m.innerHTML = `<h2>${esc(x.texto)}</h2>${c}`;
    else m.innerHTML = `<div class="rev"><div><h2 style="font-size:calc(var(--u)*3.2)">${esc(x.texto)}</h2>${c}<p>${esc(x.nota || "")}</p></div><div>${lista(6, "g")}</div></div>`;
  } else { const t = tabela(), p = (i, h, c) => t[i] ? `<div><b>${esc(t[i].nome)}</b><span>${num(t[i].pts)}</span><p class="${c}" style="height:${h}%">${t[i].lugar}</p></div>` : "<div></div>";
    m.innerHTML = `<h1 style="font-size:calc(var(--u)*5)">Feliz 2027, ${esc(t[0] ? t[0].nome : "malta")}!</h1><div class="rev" style="align-items:end"><div class="podio">${p(1, 48, "t3")}${p(0, 70, "t1")}${p(2, 32, "t2")}</div><ol>${t.slice(3, 10).map(j => `<li><span>${j.lugar}. ${esc(j.nome)}</span><span>${num(j.pts)}</span></li>`).join("")}</ol></div>`; }
}
function toque(fs, d) { if (!som || !ac) return; fs.forEach((f, i) => { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * d * .8; o.type = "triangle"; o.frequency.value = f; g.gain.setValueAtTime(.18, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d); }); }
let ultS = 0;
setInterval(() => { if (G.fase !== "p") return; const s = Math.max(0, Math.ceil((G.fim - Date.now()) / 1000)), e = $("#rel"); if (e) e.textContent = s; if (s !== ultS) { ultS = s; if (s > 0 && s <= 5) toque([880], .07); } if (Date.now() > G.fim + 1200) revelar(); }, 100);
setInterval(emitir, 2000);
function ligar() { if (rede) rede.fechar(); ligados = 0; estado(); rede = Rede(G.cod, "tv", receber, n => { ligados = n; estado(); emitir(); }); }
const t0 = Date.now(); const estado = () => $("#rede").textContent = ligados ? `Ligação: ${ligados} de 3` : "A ligar… precisa de internet"; 
document.addEventListener("pointerdown", () => { ac = ac || new AudioContext(); }, { once: true });
$("#av").onclick = e => { avancar(); e.target.blur(); };
document.addEventListener("keydown", e => { if (e.repeat || e.target.tagName === "BUTTON") return; if (e.code === "Space" || e.code === "ArrowRight") { e.preventDefault(); ac = ac || new AudioContext(); avancar(); } });
$("#som").onclick = e => { som = !som; e.target.textContent = som ? "Som ligado" : "Som desligado"; };
$("#ecra").onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
let conf = 0; $("#novo").onclick = e => { const b = e.target; if (G.fase !== "lobby" && G.fase !== "fim" && !conf) { b.textContent = "Clica outra vez para apagar"; conf = setTimeout(() => { conf = 0; b.textContent = "Novo jogo"; }, 3000); return; } clearTimeout(conf); conf = 0; b.textContent = "Novo jogo"; G = novoJogo(); guardar(); desenhar(); ligar(); };
$("#guarda").onclick = () => { let s = "Previsões para 2027\n"; QS.forEach((x, i) => { if (!semPontos(x)) return; s += `\n${x.texto}\n`; for (const [id, v] of Object.entries(G.ans[i] || {})) if (G.js[id]) s += `- ${G.js[id].nome}: ${x.opcoes ? x.opcoes[v.v] : v.v}\n`; }); s += "\nClassificação\n" + tabela().map(j => `${j.lugar}. ${j.nome}: ${j.pts}`).join("\n") + "\n"; const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([s], { type: "text/plain" })); a.download = "previsoes-2027.txt"; a.click(); };
ecraAceso(); desenhar(); ligar();
