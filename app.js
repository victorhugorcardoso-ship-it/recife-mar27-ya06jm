const TRIP_START = new Date(2027, 2, 8);
const TRIP_END = new Date(2027, 2, 13);
const KEY = "viagem-recife-v1"; // mesma chave: dados já salvos são mantidos

const DEFAULTS = {
  "Documentos": ["RG ou CNH (original)", "Passagem / cartão de embarque", "Reserva de hospedagem", "Cartão do plano de saúde", "Dinheiro e cartões"],
  "Roupas": ["Camisetas (6)", "Bermudas / shorts (3)", "Calças leves (2)", "Roupa de banho (2)", "Roupa íntima (6)", "Meias (4)", "Roupa de dormir", "Casaco leve / corta-vento"],
  "Calçados": ["Chinelo", "Tênis confortável", "Sandália / sapato para sair"],
  "Higiene": ["Escova e pasta de dente", "Desodorante", "Shampoo e condicionador", "Protetor solar", "Repelente", "Escova / pente de cabelo", "Toalha de praia"],
  "Eletrônicos": ["Celular + carregador", "Power bank", "Fone de ouvido", "Adaptador / extensão"],
  "Extras": ["Óculos de sol", "Boné / chapéu", "Remédios de uso pessoal", "Garrafinha de água", "Sacola para roupa suja"]
};
const CATS = Object.keys(DEFAULTS);
const GASTO_CATS = ["Passagem", "Hospedagem", "Alimentação", "Transporte", "Passeios", "Compras", "Outros"];
const VOO_DEFAULT = ["Fazer check-in online", "Conferir documento de todos", "Pesar as malas", "Carregar celulares e power bank", "Salvar cartão de embarque no celular", "Chegar ao aeroporto 2h antes"];
const DAY_TITLES = ["Ida — chegada em Recife", "", "", "", "", "Volta para casa"];

function freshChecklist() {
  let id = 0, out = [];
  for (const c of CATS) for (const t of DEFAULTS[c]) out.push({ id: ++id, cat: c, text: t, done: false });
  return out;
}
function freshDays() {
  return DAY_TITLES.map((t, i) => ({ date: "2027-03-" + String(8 + i).padStart(2, "0"), title: t, items: [] }));
}
let state = JSON.parse(localStorage.getItem(KEY)); // auth.js só carrega o app com os dados já baixados
const PEOPLE = state.voos.flatMap(g => g.pessoas);
// completa campos novos sem perder dados antigos
state.lists = state.lists || {};
PEOPLE.forEach(p => { if (!state.lists[p]) state.lists[p] = freshChecklist(); });
state.pax = state.pax || {};
PEOPLE.forEach(p => { state.pax[p] = Object.assign({ idaSeat:"", voltaSeat:"", bag:"" }, state.pax[p]); });
state.voo = state.voo || VOO_DEFAULT.map((t, i) => ({ id: i + 1, text: t, done: false }));
state.days = state.days || freshDays();
state.gastos = state.gastos || [];
state.tab = state.tab || "voo";
state.current = state.current || 0;
const save = () => { localStorage.setItem(KEY, JSON.stringify(state)); if (window.syncDirty) syncDirty(); };

const $ = id => document.getElementById(id);
function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  Object.assign(e, props);
  e.append(...kids);
  return e;
}
// ícone do conjunto que está no index.html (nome fixo, nunca texto digitado)
const ico = nome => { const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"), u = document.createElementNS("http://www.w3.org/2000/svg", "use"); s.setAttribute("class", "ico"); s.setAttribute("aria-hidden", "true"); u.setAttribute("href", "#i-" + nome); s.append(u); return s; };
const xBtn = (title, props = {}) => { const b = el("button", { className: "x", type: "button", title, ...props }, ico("x")); b.setAttribute("aria-label", title); return b; };
const aviso = (ok, texto) => el("p", { className: "aviso" + (ok ? " ok" : "") }, ico(ok ? "check" : "triangle-alert"), el("span", { textContent: texto }));
const brl = n => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const mil = n => n.toLocaleString("pt-BR") + " milhas";
const sumBy = (arr, f) => arr.reduce((a, b) => a + (f(b) || 0), 0);
const fmtVal = x => [x.valor > 0 ? brl(x.valor) : "", x.milhas > 0 ? mil(x.milhas) : ""].filter(Boolean).join(" + ") || brl(0);
const uid = () => Date.now() + Math.random();

/* ---------- cabeçalho ---------- */
$("pessoas").textContent = PEOPLE.length + " viajantes";
(function () {
  const today = new Date(); today.setHours(0,0,0,0);
  const d = Math.round((TRIP_START - today) / 864e5);
  $("count").textContent = d > 0 ? `Faltam ${d} dia${d>1?"s":""} para a viagem` :
                           today <= TRIP_END ? "Boa viagem!" : "Viagem concluída";
})();

/* ---------- abas ---------- */
function showTab(t) {
  state.tab = t; save();
  document.body.classList.toggle("home", t === "home");
  if (t === "home") renderHome();
  if (t === "tempo") { renderTempo(); refreshWeather(false); }
  document.querySelectorAll(".panel").forEach(p => p.classList.toggle("active", p.id === "p-" + t));
  document.querySelectorAll(".tabbtn").forEach(b => b.classList.toggle("active", b.dataset.tab === t));
  document.querySelectorAll(".tabbtn").forEach(b => b.dataset.tab === t ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"));
  const HT = { voo: ["Voos", "recife-hero"], mala: ["Mala", "boa-viagem"], roteiro: ["Roteiro", "piscinas-galinhas"], tempo: ["Tempo e marés", "gales-maragogi"], gastos: ["Gastos", "recife-noite"] };
  if (HT[t]) { $("hTab").textContent = HT[t][0]; $("hBg").style.backgroundImage = `url("fotos/${HT[t][1]}.jpg")`;
    const f = Object.values(PHOTOS).flat().find(p => p.f === HT[t][1] + ".jpg"), cr = $("hCred");
    cr.hidden = !f; if (f) { cr.href = f.url; cr.textContent = "Foto: " + f.cred.replace(" · ", ", "); } }
  const ap = $("p-" + t); ap.classList.remove("enter"); void ap.offsetWidth; ap.classList.add("enter"); // animação de entrada
  window.scrollTo({ top: 0, behavior: "instant" });
}
document.querySelectorAll(".tabbtn").forEach(b => b.onclick = () => showTab(b.dataset.tab));
document.querySelectorAll("[data-go]").forEach(b => b.onclick = () => showTab(b.dataset.go));

/* ---------- INÍCIO ---------- */
function airportCode(s) {
  s = (s || "").trim();
  const m = s.match(/\(([A-Za-z]{3})\)/) || s.match(/^([A-Za-z]{3})$/);
  if (m) return m[1].toUpperCase();
  return s ? s.normalize("NFD").replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase() : "---";
}
function renderHome() {
  const passes = $("hPasses"); passes.innerHTML = "";
  const city = s => s ? s.replace(/\s*\(.*\)/, "") : "";
  const dm = iso => { if (!iso) return "—"; const [, m, d] = iso.split("-"); return `${d}/${m}`; };
  const hhmm = f => f.saida ? `${f.saida}${f.chegada ? " → " + f.chegada : ""}` : "horário a definir";
  const MES = ["jan","fev","mar","abr","mai","jun","jul","ago","set","out","nov","dez"];
  const dlong = iso => { if (!iso) return "data a definir"; const [y, m, d] = iso.split("-").map(Number); return `${WD[new Date(y, m - 1, d).getDay()]}, ${String(d).padStart(2, "0")} ${MES[m - 1]}`; };
  const seg = (tag, f) => {
    const plus = f.dataChegada && f.data && f.dataChegada > f.data;
    return el("div", { className: "seg" },
      el("div", { className: "sh" }, el("span", { className: "tag", textContent: tag }), el("span", { className: "sd", textContent: dlong(f.data) }), el("span", { className: "fn", textContent: f.numero || "" })),
      el("div", { className: "sr" },
        el("div", { className: "p" }, el("b", { textContent: f.saida || "--:--" }), el("small", { textContent: airportCode(f.origem) + (city(f.origem) ? " · " + city(f.origem) : "") })),
        el("div", { className: "ln" }, ico("plane")),
        el("div", { className: "p r" }, el("b", { textContent: f.chegada || "--:--" }, ...(plus ? [el("sup", { textContent: "+1" })] : [])),
          el("small", { textContent: airportCode(f.destino) + (city(f.destino) ? " · " + city(f.destino) : "") }))),
      plus ? el("div", { className: "plus", textContent: "Chega " + dlong(f.dataChegada) }) : "");
  };
  state.voos.forEach(g => {
    const codes = el("div", { className: "codes" });
    g.pessoas.forEach(p => {
      const c = g.codigos[p] || {};
      const main = c.webcheckin || c.reserva;
      const label = c.webcheckin ? "Web check-in" : "Reserva";
      const extra = c.webcheckin && c.reserva ? "Reserva " + c.reserva : "";
      codes.append(el("div", { className: "cd" },
        el("div", {}, el("b", { textContent: p }), el("small", { textContent: extra })),
        el("div", { className: "code" }, el("small", { textContent: label }), el("b", { textContent: main || "—" }))));
    });
    const card = el("div", { className: "pass" },
      el("div", { className: "band", style: "background:" + g.cor }, el("b", { textContent: g.companhia || "Voo" }), el("span", { textContent: g.cabine || "" })),
      seg("Ida", g.ida), seg("Volta", g.volta), el("div", { className: "perf" }), codes);
    const cta = el("button", { className: "cta", textContent: "Ver dados do voo" });
    cta.onclick = () => showTab("voo");
    card.append(cta);
    passes.append(card);
  });

  const today = new Date(); today.setHours(0,0,0,0);
  const d = Math.round((TRIP_START - today) / 864e5);
  if (d > 0) { $("hDays").textContent = d; $("hDaysT").textContent = d === 1 ? "dia para embarcar" : "dias para embarcar"; $("hDaysS").textContent = "Decolagem em 08 de março"; }
  else if (today <= TRIP_END) { $("hDays").textContent = `${1 - d}º`; $("hDaysT").textContent = "dia de viagem, de 6"; $("hDaysS").textContent = "Volta em 13 de março"; }
  else { $("hDays").replaceChildren(ico("check")); $("hDaysT").textContent = "Viagem concluída"; $("hDaysS").textContent = ""; }

  const pct = (a, b) => b ? Math.round(100 * a / b) : 0;
  const v = stat(state.voo);
  $("tVoo").textContent = `${v.done}/${v.total} lembretes`; $("tVooB").style.width = pct(v.done, v.total) + "%";
  const all = PEOPLE.reduce((a, p) => { const s = stat(state.lists[p]); return { done: a.done + s.done, total: a.total + s.total }; }, { done: 0, total: 0 });
  $("tMala").textContent = `${pct(all.done, all.total)}% pronta`; $("tMalaB").style.width = pct(all.done, all.total) + "%";
  const acts = state.days.reduce((a, x) => a + x.items.length, 0);
  $("tRot").textContent = acts ? `${acts} atividade${acts > 1 ? "s" : ""}` : "Sem atividades ainda";
  $("tGas").textContent = fmtVal({ valor: sumBy(state.gastos, x => x.valor), milhas: sumBy(state.gastos, x => x.milhas) });

  const nx = $("hNext"); nx.innerHTML = "";
  let next = null;
  for (const day of [...state.days].sort((a, b) => a.date.localeCompare(b.date)))
    for (const it of [...day.items].sort((a, b) => ikey(a).localeCompare(ikey(b))))
      if (!it.done && !next) next = { day, it };
  if (next) {
    const [y, m, dd] = next.day.date.split("-");
    nx.append(el("small", { textContent: "Próxima no roteiro" }), el("b", { textContent: next.it.text }),
      el("span", { textContent: `${dd}/${m}${next.it.time ? " às " + next.it.time : ""}${next.day.title ? " · " + next.day.title : ""}` }));
  } else {
    nx.append(el("small", { textContent: "Próxima no roteiro" }), el("b", { textContent: "Nada planejado ainda" }), el("span", { textContent: "Adicione atividades na aba Roteiro" }));
  }
  const car = state.carro, hc = $("hCar"); hc.innerHTML = "";
  hc.append(el("div", { className: "linha" }, ico("car"),
    el("div", {}, el("b", { textContent: `${car.empresa} · ${car.grupo}` }),
      el("small", { textContent: `${dm(car.retirada)} às ${car.retiradaHora} até ${dm(car.devolucao)} às ${car.devolucaoHora}` }),
      el("small", { textContent: car.local }),
      el("small", { textContent: "Reserva " + car.reserva }))));
  const hh = $("hHotel"); hh.innerHTML = "";
  state.hoteis.forEach(h => {
    hh.append(el("div", { className: "linha" }, ico("bed-double"),
      el("div", {}, el("b", { textContent: h.nome }), el("small", { textContent: `${dm(h.checkin)} ${h.checkinHora || ""} → ${dm(h.checkout)} ${h.checkoutHora || ""} · ${nights(h)} noite${nights(h) > 1 ? "s" : ""}` }))));
  });
  const gaps = uncoveredNights();
  hh.append(aviso(!gaps.length, gaps.length ? "Sem hospedagem nas noites de " + gaps.join(", ") : "Todas as noites têm hospedagem."));
  const crew = $("hCrew"); crew.innerHTML = "";
  PEOPLE.forEach(p => crew.append(el("div", { className: "av" }, el("i", { textContent: p[0] }), p)));
}

/* ---------- VOO ---------- */
const FIELDS = [
  ["numero","Nº do voo","text"], ["data","Data de saída","date"],
  ["origem","Origem","text"], ["destino","Destino","text"],
  ["saida","Hora de saída","time"], ["chegada","Hora de chegada","time"],
  ["dataChegada","Data de chegada","date"]
];
function bind(obj, key, label, type, ph) {
  const inp = el("input", { type, value: obj[key] || "", placeholder: ph || "" });
  inp.oninput = () => { obj[key] = inp.value; save(); };
  return el("div", {}, el("label", { textContent: label }), inp);
}
// dados do voo são fixos: ficha só de leitura, com botão para copiar os códigos
function copyBtn(code) {
  const b = el("button", { type: "button", className: "copy", textContent: "Copiar" });
  b.onclick = async () => {
    try { await navigator.clipboard.writeText(code); }
    catch (e) { const t = el("textarea", { value: code }); document.body.append(t); t.select(); document.execCommand("copy"); t.remove(); }
    b.textContent = "Copiado ✓"; b.classList.add("ok"); setTimeout(() => { b.textContent = "Copiar"; b.classList.remove("ok"); }, 1600);
  };
  return b;
}
function renderFlightSheet() {
  const box = $("flights"); box.innerHTML = ""; 
  const W = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"]; // (WD é declarado mais abaixo no arquivo)
  const dlong = iso => { const [y, m, d] = iso.split("-").map(Number); return `${W[new Date(y, m - 1, d).getDay()]}, ${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}`; };
  state.voos.forEach(g => {
    const sheet = el("div", { className: "fsheet" },
      el("div", { className: "fhead", style: "background:" + g.cor }, el("b", { textContent: g.companhia }), el("span", { textContent: g.cabine })));
    for (const [k, tag] of [["ida", "Ida"], ["volta", "Volta"]]) {
      const f = g[k], plus = f.dataChegada > f.data;
      sheet.append(el("div", { className: "fleg" },
        el("div", { className: "fl1" }, el("span", { className: "ftag", textContent: tag }), el("span", { textContent: dlong(f.data) }), el("b", { textContent: f.numero })),
        el("div", { className: "fl2" },
          el("div", {}, el("b", { textContent: f.saida }), el("small", { textContent: f.origem })),
          el("div", { className: "ln" }, ico("plane")),
          el("div", { className: "r" }, el("b", { textContent: f.chegada }, ...(plus ? [el("sup", { textContent: "+1" })] : [])), el("small", { textContent: f.destino })))));
    }
    g.pessoas.forEach(p => {
      const c = g.codigos[p] || {};
      const codes = el("div", { className: "fcodes" });
      if (c.webcheckin) codes.append(el("div", { className: "fcode main" }, el("small", { textContent: "Web check-in" }), el("b", { textContent: c.webcheckin }), copyBtn(c.webcheckin)));
      if (c.reserva) codes.append(el("div", { className: "fcode" }, el("small", { textContent: "Nº da reserva" }), el("b", { textContent: c.reserva }), copyBtn(c.reserva)));
      if (p === g.pessoas[0]) sheet.append(el("div", { className: "perf" }));
      sheet.append(el("div", { className: "fpax", style: p === g.pessoas[0] ? "border:0" : "" }, el("div", { className: "fname" }, el("i", { textContent: p[0] }), p), codes));
    });
    box.append(sheet);
  });
  box.append(el("p", { className: "lockbar" }, ico("lock"), "Dados das reservas protegidos: ninguém consegue alterar por aqui."));
}
renderFlightSheet();
function renderPax() { // assentos e bagagem: redesenha quando chega alteração de outro celular
$("pax").innerHTML = "";
PEOPLE.forEach(p => {
  const f = (key, lab, ph) => {
    const i = el("input", { type: "text", value: state.pax[p][key], placeholder: ph });
    i.oninput = () => { state.pax[p][key] = i.value; save(); };
    i.setAttribute("aria-label", lab + ", " + p); return el("div", {}, el("label", { textContent: lab }), i);
  };
  $("pax").append(el("div", {},
    el("h3", { textContent: p }),
    el("div", { className: "grid3" }, f("idaSeat", "Assento ida", "12A"), f("voltaSeat", "Assento volta", "14C"), f("bag", "Bagagem", "1 despachada"))));
});
}
renderPax();
function renderVoo() {
  const box = $("vooList"); box.innerHTML = "";
  state.voo.forEach(it => {
    const cb = el("input", { type: "checkbox", checked: it.done });
    cb.onchange = () => { it.done = cb.checked; save(); renderVoo(); };
    const x = xBtn("Remover");
    x.onclick = () => { state.voo = state.voo.filter(o => o !== it); save(); renderVoo(); };
    box.append(el("div", { className: "item" + (it.done ? " done" : "") }, cb, el("span", { className: "t", textContent: it.text }), x));
  });
}
$("vooForm").onsubmit = e => {
  e.preventDefault();
  const t = $("vooNew").value.trim(); if (!t) return;
  state.voo.push({ id: uid(), text: t, done: false });
  $("vooNew").value = ""; save(); renderVoo();
};
$("resetVoo").onclick = () => { state.voo.forEach(i => i.done = false); save(); renderVoo(); };

/* ---------- MALA ---------- */
CATS.forEach(c => $("newCat").add(new Option(c, c)));
const stat = list => ({ done: list.filter(i => i.done).length, total: list.length });
function renderMala() {
  const tabs = $("tabs"); tabs.innerHTML = "";
  PEOPLE.forEach((p, i) => {
    const s = stat(state.lists[p]);
    const b = el("button", { className: "chip" + (i === state.current ? " active" : "") }, p, el("small", { textContent: `${s.done}/${s.total}` }));
    b.onclick = () => { state.current = i; save(); renderMala(); };
    tabs.append(b);
  });
  const person = PEOPLE[state.current], list = state.lists[person], s = stat(list);
  $("progressTxt").textContent = `${person} já separou ${s.done} de ${s.total} itens`;
  $("malaPct").textContent = (s.total ? Math.round(100*s.done/s.total) : 0) + "%";
  $("progress").style.width = (s.total ? 100*s.done/s.total : 0) + "%";
  const box = $("items"); box.innerHTML = "";
  for (const c of [...new Set([...CATS, ...list.map(i => i.cat)])]) {
    const its = list.filter(i => i.cat === c);
    if (!its.length) continue;
    const grupo = el("div", { className: "grupo" }, el("div", { className: "cat", textContent: c })); box.append(grupo);
    for (const it of its) {
      const cb = el("input", { type: "checkbox", checked: it.done });
      cb.onchange = () => { it.done = cb.checked; save(); renderMala(); };
      const x = xBtn("Remover");
      x.onclick = () => { state.lists[person] = list.filter(o => o !== it); save(); renderMala(); };
      grupo.append(el("div", { className: "item" + (it.done ? " done" : "") }, cb, el("span", { className: "t", textContent: it.text }), x));
    }
  }
}
$("addForm").onsubmit = e => {
  e.preventDefault();
  const t = $("newItem").value.trim(); if (!t) return;
  state.lists[PEOPLE[state.current]].push({ id: uid(), cat: $("newCat").value, text: t, done: false });
  $("newItem").value = ""; save(); renderMala();
};
$("reset").onclick = () => {
  if (!confirm("Desmarcar todos os itens de " + PEOPLE[state.current] + "?")) return;
  state.lists[PEOPLE[state.current]].forEach(i => i.done = false);
  save(); renderMala();
};

/* ---------- HOSPEDAGEM ---------- */
const nights = h => Math.max(0, Math.round((new Date(h.checkout) - new Date(h.checkin)) / 864e5));
function uncoveredNights() {
  const out = [];
  for (let i = 0; i < 5; i++) { // noites de 08/03 a 12/03
    const d = new Date(Date.UTC(2027, 2, 8 + i)).toISOString().slice(0, 10);
    if (!state.hoteis.some(h => h.checkin && h.checkout && h.checkin <= d && d < h.checkout))
      out.push(d.slice(8) + "/" + d.slice(5, 7));
  }
  return out;
}
function fmtPhone(p) {
  const m = p.match(/^55(\d{2})(\d{4,5})(\d{4})$/);
  return m ? `+55 ${m[1]} ${m[2]}-${m[3]}` : p;
}
const novo = (texto, form) => el("details", { className: "novo" }, el("summary", {}, ico("plus"), texto), form);
const botoesRota = q => [el("a", { className: "waze", href: wazeUrl(q), target: "_blank", rel: "noopener", title: "Abrir a rota no Waze" }, ico("navigation"), "Waze"),
  el("a", { className: "waze", href: mapsUrl(q), target: "_blank", rel: "noopener", title: "Ver no Google Maps" }, ico("map-pin"), "Maps")];
function renderHoteis() {
  const box = $("hoteis"); box.innerHTML = "";
  const dl = (iso, hora) => { if (!iso) return "—"; const [y, m, d] = iso.split("-").map(Number); return `${WD[new Date(y, m - 1, d).getDay()]}, ${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}${hora ? "\nàs " + hora : ""}`; };
  const info = (label, value) => value ? el("div", { className: "hi" }, el("small", { textContent: label }), el("b", { textContent: value })) : "";
  state.hoteis.forEach(h => {
    const lugar = h.nome + " " + (h.endereco || "");
    const tel = el("div", { className: "tels" }, ...botoesRota(lugar));
    (h.telefones || []).forEach(t => tel.append(el("a", { className: "waze", href: "tel:+" + t }, ico("phone"), fmtPhone(t))));
    const del = el("button", { type: "button", className: "tirar", textContent: "Remover hospedagem" });
    del.onclick = () => { if (!confirm("Remover " + h.nome + "?")) return; state.hoteis = state.hoteis.filter(o => o !== h); save(); renderHoteis(); };
    const card = el("div", { className: "card hotel" },
      el("div", {}, el("h2", { textContent: h.nome }),
        h.estrelas ? el("div", { className: "estrelas", textContent: "★".repeat(h.estrelas), role: "img", ariaLabel: h.estrelas + " estrelas" }) : "",
        h.endereco ? el("p", { className: "note", style: "margin:4px 0 0", textContent: h.endereco }) : "", tel,
        el("div", { className: "stay" },
          el("div", {}, el("small", { textContent: "Check-in" }), el("b", { textContent: dl(h.checkin, h.checkinHora) })),
          el("div", { className: "nn", textContent: nights(h) + (nights(h) === 1 ? " noite" : " noites") }),
          el("div", { className: "r" }, el("small", { textContent: "Check-out" }), el("b", { textContent: dl(h.checkout, h.checkoutHora) }))),
        el("div", { className: "hgrid" },
          info("Quarto", h.quarto), info("Camas", h.camas), info("Titular", h.titular), info("Hóspedes", h.hospedes), info("Regime", h.regime)),
        (h.reserva || h.codigoEstab) ? el("div", { className: "codes", style: "margin-top:16px" },
          h.reserva ? el("div", { className: "cd" }, el("div", {}, el("small", { textContent: h.reservaTipo || "Reserva" })), el("div", { className: "code" }, el("b", { textContent: h.reserva }))) : "",
          h.codigoEstab ? el("div", { className: "cd" }, el("div", {}, el("small", { textContent: "Código do estabelecimento" })), el("div", { className: "code" }, el("b", { textContent: h.codigoEstab }))) : "") : "",
        (h.comodidades && h.comodidades.length) ? el("div", {}, el("h3", { textContent: "Comodidades" }),
          el("div", { className: "amen" }, ...h.comodidades.map(c => el("span", {}, ico("check"), c)))) : "",
        del));
    box.append(card);
  });
  const gaps = uncoveredNights();
  const f = el("form", { className: "add" },
    el("input", { type: "text", placeholder: "Outra hospedagem (nome)", required: true, id: "nhNome", autocomplete: "off", className: "full" }),
    el("input", { type: "date", id: "nhIn", required: true, title: "Check-in", ariaLabel: "Data de check-in" }), el("input", { type: "date", id: "nhOut", required: true, title: "Check-out", ariaLabel: "Data de check-out" }),
    el("input", { type: "text", placeholder: "Endereço (opcional)", id: "nhEnd", autocomplete: "off", className: "full" }),
    el("button", { className: "btn", type: "submit", textContent: "Adicionar hospedagem" }));
  f.onsubmit = e => {
    e.preventDefault();
    if ($("nhOut").value <= $("nhIn").value) { alert("O check-out precisa ser depois do check-in."); return; }
    state.hoteis.push({ id: Date.now(), nome: $("nhNome").value.trim(), estrelas: 0, endereco: $("nhEnd").value.trim(), telefones: [],
      checkin: $("nhIn").value, checkinHora: "", checkout: $("nhOut").value, checkoutHora: "", comodidades: [] });
    save(); renderHoteis();
  };
  box.append(el("div", { className: "card" }, aviso(!gaps.length, gaps.length ? "Sem hospedagem cadastrada nas noites de " + gaps.join(", ") : "Todas as noites têm hospedagem."), novo("Adicionar hospedagem", f)));
}

/* ---------- MARÉS ---------- */
// Valores de referência: Porto de Galinhas = estação Suape (PE); Maragogi = Porto de Maceió (AL).
// Fonte: tábuas da Marinha do Brasil (DHN/CHM), via mymento.com.br. Conferido em 12/2026: valores idênticos aos PDFs oficiais (Suape e Maceió).
const MARES_REF = {"galinhas":{"2027-03-08":[["A","04:04",2.29],["B","10:04",0.31],["A","16:12",2.43],["B","22:25",0.23]],"2027-03-09":[["A","04:34",2.32],["B","10:36",0.27],["A","16:46",2.45],["B","22:57",0.23]],"2027-03-10":[["A","05:02",2.32],["B","11:06",0.26],["A","17:16",2.41],["B","23:27",0.27]],"2027-03-11":[["A","05:36",2.27],["B","11:42",0.3],["A","17:53",2.32]],"2027-03-12":[["B","00:01",0.35],["A","06:10",2.18],["B","12:17",0.37],["A","18:31",2.18]],"2027-03-13":[["B","00:38",0.48],["A","06:51",2.05],["B","13:02",0.5],["A","19:17",2]]},"maragogi":{"2027-03-08":[["A","03:51",2.11],["B","09:55",0.27],["A","15:59",2.21],["B","22:12",0.18]],"2027-03-09":[["A","04:17",2.14],["B","10:21",0.23],["A","16:31",2.23],["B","22:44",0.19]],"2027-03-10":[["A","04:51",2.13],["B","10:55",0.23],["A","17:02",2.19],["B","23:12",0.23]],"2027-03-11":[["A","05:19",2.07],["B","11:27",0.27],["A","17:38",2.1],["B","23:47",0.33]],"2027-03-12":[["A","05:55",1.97],["B","12:04",0.35],["A","18:16",1.97]],"2027-03-13":[["B","00:23",0.46],["A","06:34",1.85],["B","12:46",0.46],["A","19:04",1.81]]}};
if (state.maresV !== 1) { state.maresV = 1; state.mares = JSON.parse(JSON.stringify(MARES_REF)); }
state.maresSel = state.maresSel || "galinhas";
let maresEditing = false;
const MARES_LOC = {
  galinhas: { nome: "Porto de Galinhas", estacao: "Suape (PE)", passeio: "2027-03-10", oque: "piscinas naturais" },
  maragogi: { nome: "Maragogi", estacao: "Porto de Maceió (AL)", passeio: "2027-03-12", oque: "Galés" }
};
const fmtH = n => n.toFixed(2).replace(".", ",");
function bestLow(entries) {
  const lows = entries.filter(e => e[0] === "B" && e[1] >= "06:00" && e[1] <= "17:30").sort((a, b) => a[2] - b[2]);
  return lows[0] || null;
}
// desenho do sobe e desce do dia: curva suave entre os horários da tábua (só ilustra; os números ficam embaixo)
function desenhaMare(entries, best) {
  const min = t => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
  const pts = entries.map(e => [min(e[1]), e[2]]), box = el("div", { className: "mapa" });
  if (pts.length < 2) return box;
  const a = pts[0], b = pts[pts.length - 1], all = [[a[0] - 372, pts[1][1]], ...pts, [b[0] + 372, pts[pts.length - 2][1]]];
  const topo = Math.max(2.6, ...pts.map(p => p[1])), y = v => 76 - 70 * v / topo;
  const nivel = t => { let i = 0; while (i < all.length - 2 && t > all[i + 1][0]) i++; const [t0, v0] = all[i], [t1, v1] = all[i + 1]; const f = Math.min(1, Math.max(0, (t - t0) / ((t1 - t0) || 1))); return v0 + (v1 - v0) * (1 - Math.cos(Math.PI * f)) / 2; };
  let d = ""; for (let t = 0; t <= 1440; t += 20) d += `${t ? "L" : "M"}${t} ${y(nivel(t)).toFixed(1)}`;
  const N = "http://www.w3.org/2000/svg", s = document.createElementNS(N, "svg");
  s.setAttribute("viewBox", "0 0 1440 84"); s.setAttribute("preserveAspectRatio", "none"); s.setAttribute("class", "onda-dia"); s.setAttribute("aria-hidden", "true");
  [["agua", d + "L1440 84L0 84Z"], ["crista", d]].forEach(([c, v]) => { const p = document.createElementNS(N, "path"); p.setAttribute("class", c); p.setAttribute("d", v); s.append(p); });
  box.append(s);
  entries.forEach((e, i) => box.append(el("i", { className: e === best ? "best" : "", style: `left:${pts[i][0] / 14.4}%;top:${y(e[2]).toFixed(1)}px` })));
  return box;
}
function renderMares() {
  const tabs = $("maresTabs"); tabs.innerHTML = "";
  Object.entries(MARES_LOC).forEach(([k, v]) => {
    const b = el("button", { className: "chip" + (state.maresSel === k ? " active" : ""), ariaPressed: String(state.maresSel === k), type: "button", textContent: v.nome });
    b.onclick = () => { state.maresSel = k; save(); renderMares(); };
    tabs.append(b);
  });
  const loc = MARES_LOC[state.maresSel], data = state.mares[state.maresSel];
  const box = $("maresBox"); box.innerHTML = ""; box.className = maresEditing ? "edit" : "";
  Object.keys(data).sort().forEach(date => {
    const entries = data[date].sort((a, b) => a[1].localeCompare(b[1]));
    const [y, m, d] = date.split("-").map(Number);
    const isTour = date === loc.passeio, best = bestLow(entries);
    const head = el("div", { className: "mhead" }, el("b", { textContent: `${WD[new Date(y, m - 1, d).getDay()]}, ${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}` }),
      isTour ? el("span", { className: "mtour", textContent: "Dia das " + loc.oque }) : "");
    const wrap = el("div", { className: "mday" + (isTour ? " tour" : "") }, head);
    if (!maresEditing) {
      wrap.append(desenhaMare(entries, best));
      const row = el("div", { className: "mares" });
      entries.forEach(e => row.append(el("span", { className: e === best ? "best" : "" }, e[1], el("small", { textContent: fmtH(e[2]) + " m" }), el("small", { textContent: e[0] === "B" ? "baixa" : "alta" }))));
      wrap.append(row);
      wrap.append(best ? aviso(best[2] <= 0.5, best[2] <= 0.5 ? `Melhor baixa-mar às ${best[1]}. Chegue cerca de 1h30 antes.` : `A menor baixa-mar do dia é às ${best[1]} e fica acima de 0,5 m.`)
        : aviso(false, "Sem baixa-mar durante o dia (06:00 às 17:30)."));
    } else {
      entries.forEach(e => {
        const tipo = el("select", {}, new Option("Alta", "A"), new Option("Baixa", "B")); tipo.value = e[0];
        const hora = el("input", { type: "time", value: e[1] });
        const alt = el("input", { type: "text", inputMode: "decimal", value: fmtH(e[2]), ariaLabel: "Altura em metros" });
        const x = xBtn("Remover");
        tipo.onchange = () => { e[0] = tipo.value; save(); };
        hora.onchange = () => { if (hora.value) { e[1] = hora.value; save(); renderMares(); } };
        alt.onchange = () => { const n = parseFloat(alt.value.replace(",", ".")); if (isFinite(n)) { e[2] = n; save(); } alt.value = fmtH(e[2]); };
        x.onclick = () => { data[date] = data[date].filter(o => o !== e); save(); renderMares(); };
        wrap.append(el("div", { className: "medit" }, tipo, hora, alt, x));
      });
      const add = el("button", { className: "btn ghost", type: "button", textContent: "+ maré" });
      add.onclick = () => { data[date].push(["B", "12:00", 0.5]); save(); renderMares(); };
      wrap.append(add);
    }
    box.append(wrap);
  });
  $("maresFonte").textContent = `Dados da Marinha do Brasil (DHN/CHM), estação ${loc.estacao}, a mais próxima de ${loc.nome}. Conferido: os valores batem exatamente com a tábua oficial. Na praia o horário pode variar alguns minutos. Altura em metros.`;
  $("maresEdit").textContent = maresEditing ? "Concluir edição" : "Editar valores";
}
$("maresEdit").onclick = () => { maresEditing = !maresEditing; renderMares(); };
$("maresReset").onclick = () => {
  if (!confirm("Voltar aos valores de referência originais? Suas edições serão perdidas.")) return;
  state.mares = JSON.parse(JSON.stringify(MARES_REF)); save(); renderMares();
};

/* ---------- CARRO ---------- */
function renderCarro() {
  const c = state.carro, box = $("carro"); box.innerHTML = "";
  const dl = (iso, hora) => { const [y, m, d] = iso.split("-").map(Number); return `${WD[new Date(y, m - 1, d).getDay()]}, ${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}\nàs ${hora}`; };
  const dias = Math.round((new Date(c.devolucao) - new Date(c.retirada)) / 864e5);
  box.append(el("div", { className: "card hotel" },
    el("div", {}, el("h2", { textContent: c.empresa }),
      el("p", { className: "note", style: "margin:4px 0 0", textContent: c.grupo + ", " + c.modelo + (c.digital ? ", retirada digital" : "") }),
      el("div", { className: "stay" },
        el("div", {}, el("small", { textContent: "Retirada" }), el("b", { textContent: dl(c.retirada, c.retiradaHora) })),
        el("div", { className: "nn", textContent: dias + " diárias" }),
        el("div", { className: "r" }, el("small", { textContent: "Devolução" }), el("b", { textContent: dl(c.devolucao, c.devolucaoHora) }))),
      el("div", { className: "hgrid" }, el("div", { className: "hi" }, el("small", { textContent: "Retirada e devolução" }), el("b", { textContent: c.local })),
        el("div", { className: "hi" }, el("small", { textContent: "Franquia de km" }), el("b", { textContent: c.km }))),
      el("div", { className: "codes", style: "margin-top:16px" },
        el("div", { className: "cd" }, el("div", {}, el("small", { textContent: "Código da reserva" })), el("div", { className: "code" }, el("b", { textContent: c.reserva })))),
      el("p", { className: "note", textContent: "Os custos do aluguel estão na aba Gastos." }))));
}

/* ---------- OBSERVAÇÕES ---------- */
function renderObs() {
  const box = $("obsList"); box.innerHTML = "";
  state.obs.forEach(o => {
    const cb = el("input", { type: "checkbox", checked: o.done });
    cb.onchange = () => { o.done = cb.checked; save(); renderObs(); };
    const x = xBtn("Remover");
    x.onclick = () => { state.obs = state.obs.filter(i => i !== o); save(); renderObs(); };
    box.append(el("div", { className: "item" + (o.done ? " done" : "") }, cb, el("span", { className: "t", textContent: o.text }), x));
  });
}
$("obsForm").onsubmit = e => {
  e.preventDefault();
  const t = $("obsNew").value.trim(); if (!t) return;
  state.obs.push({ id: Date.now(), text: t, done: false });
  $("obsNew").value = ""; save(); renderObs();
};

/* ---------- ROTEIRO ---------- */
const WD = ["dom","seg","ter","qua","qui","sex","sáb"];
const ikey = it => it.sort || it.time || "99:99";

// Waze: abre a navegação até o local (se o app estiver instalado, abre nele)
function wazeUrl(q) { return "https://waze.com/ul?q=" + encodeURIComponent(q) + "&navigate=yes"; }
const hotelIn = t => state.hoteis.find(h => h.nome && t.toLowerCase().includes(h.nome.toLowerCase()));
const hotelPlace = h => [h.nome, (h.endereco || "").split(",").pop().trim()].filter(Boolean).join(", ");
const WAZE_MAP = [ // primeira regra que casar com o texto da atividade vence: as específicas vêm antes das gerais
  // deslocamentos: o destino é para onde se vai, não de onde se sai
  [/Saída do aeroporto/i, "Praia de Boa Viagem, Recife - PE"],
  [/Saída para Porto de Galinhas/i, () => { const h = state.hoteis.find(x => /Porto de Galinhas/i.test(x.endereco || "")); return h ? hotelPlace(h) : "Centro de Porto de Galinhas, Ipojuca - PE"; }],
  [/Check-out .* saída de Porto de Galinhas/i, "Praia dos Carneiros, Tamandaré - PE"],
  [/Saída de Maragogi/i, "Praia de Boa Viagem, Recife - PE"],
  // Recife
  [/Marco Zero/i, "Marco Zero, Avenida Alfredo Lisboa, Recife - PE"],
  [/Recife Antigo|Rua do Bom Jesus/i, "Rua do Bom Jesus, Recife - PE"],
  [/\bcarro\b/i, () => state.carro.empresa + " Aeroporto Internacional do Recife"],
  [/aeroporto|Voo de|LATAM LA|Azul AD/i, "Aeroporto Internacional do Recife Guararapes"],
  // Porto de Galinhas
  [{ test: t => hotelIn(t) }, t => hotelPlace(hotelIn(t))],
  [/Feira de artesanato/i, "Feira de Artesanato de Porto de Galinhas, Rua Beijupirá, Ipojuca - PE"],
  [/Rua das Sombrinhas/i, "Rua das Piscinas Naturais, Porto de Galinhas, Ipojuca - PE"],
  [/jangadas|piscinas naturais de Porto de Galinhas/i, "Rua das Piscinas Naturais, Porto de Galinhas, Ipojuca - PE"], // acesso à praia: o ponto das piscinas fica no mar
  [/\bCupe\b/i, "Pontal do Cupe, Ipojuca - PE"],
  [/Praia de Maraca[ií]pe/i, "Praia de Maracaípe, Ipojuca - PE"],
  [/Pontal de Maraca[ií]pe/i, "Pontal de Maracaípe, Ipojuca - PE"],
  [/Muro Alto/i, "Praia de Muro Alto, Ipojuca - PE"],
  [/praia da Vila/i, "Praia de Porto de Galinhas, Ipojuca - PE"],
  [/centrinho de Maragogi|jantar.*Maragogi/i, "Centro de Maragogi, Maragogi - AL"],
  [/centrinho/i, "Centro de Porto de Galinhas, Ipojuca - PE"],
  // Carneiros e Maragogi
  [/Capela de São Benedito/i, "Capela de São Benedito, Estrada dos Carneiros, Tamandaré - PE"],
  [/Carneiros/i, "Praia dos Carneiros, Tamandaré - PE"],
  [/Gal[ée]s|Ir até a praia e confirmar o passeio/i, "Praia de Maragogi, Maragogi - AL"],
  [/Antunes/i, "Praia de Antunes, Maragogi - AL"],
  [/Caminho de Moisés/i, "Caminho de Moisés, Praia de Barra Grande, Maragogi - AL"],
  [/Barra Grande/i, "Praia de Barra Grande, Maragogi - AL"],
  [/Maragogi|check-in na pousada/i, "Maragogi - AL"],
  [/Boa Viagem/i, "Praia de Boa Viagem, Recife - PE"]
];
// avisos de maré (🌊) e lembretes (⚠️) não são lugares: ficam sem botão
const placeFor = text => { if (/^\s*(🌊|⚠)/u.test(text)) return null; const r = WAZE_MAP.find(([re]) => re.test(text)); return !r ? null : typeof r[1] === "function" ? r[1](text) : r[1]; };
const wazeFor = text => { const q = placeFor(text); return q ? wazeUrl(q) : null; };
function mapsUrl(q) { return "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(q); }
const mapsFor = text => { const q = placeFor(text); return q ? mapsUrl(q) : null; };

// Fotos de cada dia (arquivos em /fotos; créditos linkam para a página da foto na Wikimedia Commons)
const COMMONS = "https://commons.wikimedia.org/wiki/";
const PHOTOS = {
  "2027-03-08": [{ f: "recife-noite.jpg", cap: "Recife Antigo à noite", cred: "esdomingos (Pixabay) · CC0", url: COMMONS + "File:Marco_Zero_-_Recife_Antigo_-_Recife,_Pernambuco,_Brasil_(foto_Panor%C3%A2mica_night).jpg" }],
  "2027-03-09": [
    { f: "marco-zero.jpg", cap: "Marco Zero · Recife Antigo", cred: "Wilfredo Rodríguez · CC0", url: COMMONS + "File:Pra%C3%A7a_do_Marco_Zero,_Recife,_Pernambuco,_Brasil.jpg" },
    { f: "porto-de-galinhas.jpg", cap: "Porto de Galinhas", cred: "Henrique Pinto · CC0", url: COMMONS + "File:Porto_de_Galinhas_(63733448).jpg" }],
  "2027-03-10": [{ f: "piscinas-galinhas.jpg", cap: "Piscinas naturais · Porto de Galinhas", cred: "MTur Destinos · domínio público", url: COMMONS + "File:BRUNO_LIMA_PISCINAS_NATURAIS_DE_PORTO_DE_GALINHAS_IPOJUCA_PE_(27037766848).jpg" }],
  "2027-03-11": [{ f: "carneiros.jpg", cap: "Praia dos Carneiros", cred: "Andrei · CC BY 2.0", url: COMMONS + "File:Praia_dos_Carneiros_-_Pernambuco_-_Brasil_(4).jpg" }],
  "2027-03-12": [
    { f: "gales-maragogi.jpg", cap: "Corais de Maragogi", cred: "Mayane K Baumgärtner · CC BY-SA 4.0", url: COMMONS + "File:Corais_de_Maragogi.jpg" },
    { f: "antunes.jpg", cap: "Praia de Antunes · Maragogi", cred: "MTur Destinos · domínio público", url: COMMONS + "File:Marco_Ankosqui_Praia_de_Antunes_Maragogi-AL_(40850130861).jpg" }],
  "2027-03-13": [{ f: "boa-viagem.jpg", cap: "Praia de Boa Viagem · Recife", cred: "Portal da Copa/ME · CC BY 3.0 BR", url: COMMONS + "File:Praia_de_Boa_Viagem_em_Recife,_Pernambuco,_Brasil.jpg" }]
};
function photoStrip(date) {
  const ph = PHOTOS[date];
  if (!ph) return [];
  const box = el("div", { className: "photos" });
  ph.forEach(p => box.append(el("div", { className: "ph" },
    el("img", { src: "fotos/" + p.f, alt: p.cap, loading: "lazy" }),
    el("div", { className: "cap" }, el("span", { textContent: p.cap }),
      el("a", { href: p.url, target: "_blank", rel: "noopener", textContent: "Foto: " + p.cred.replace(" · ", ", "), title: "Ver a foto original e a licença" })))));
  return [box];
}
// menu dos dias: destaca o dia que está na tela
function marcaDia() {
  if (state.tab !== "roteiro") return;
  const dias = [...document.querySelectorAll(".day")], links = $("diasNav").children;
  let n = 0; dias.forEach((c, i) => { if (c.getBoundingClientRect().top < 220) n = i; });
  [...links].forEach((l, i) => l.classList.toggle("on", i === n));
}
addEventListener("scroll", marcaDia, { passive: true });
function renderRoteiro() {
  const box = $("days"), nav = $("diasNav"); box.innerHTML = ""; nav.innerHTML = "";
  state.days.forEach(day => {
    const [y, m, d] = day.date.split("-").map(Number);
    const dt = new Date(y, m - 1, d);
    const title = el("textarea", { rows: 1, value: day.title, placeholder: "Título do dia", ariaLabel: `Título do dia ${d}` });
    title.oninput = () => { if (/\n/.test(title.value)) title.value = title.value.replace(/\n+/g, " "); day.title = tit.dataset.v = title.value; save(); };
    const tit = el("div", { className: "tit" }, title); tit.dataset.v = day.title || title.placeholder;
    title.onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); title.blur(); } };
    const card = el("div", { className: "dcorpo" }, el("div", { className: "daytitle" },
      el("div", { className: "dn" }, el("b", { textContent: String(d).padStart(2, "0") }), WD[dt.getDay()]), tit));
    const secao = el("div", { className: "card day", id: "dia-" + d }, ...photoStrip(day.date), card);
    const ir = el("a", { href: "#dia-" + d }, el("b", { textContent: String(d).padStart(2, "0") }), WD[dt.getDay()]);
    ir.onclick = e => { e.preventDefault(); $("dia-" + d).scrollIntoView(); };
    nav.append(ir);
    day.items.sort((a, b) => ikey(a).localeCompare(ikey(b)));
    day.items.forEach((it, i) => {
      const cb = el("input", { type: "checkbox", checked: it.done });
      cb.onchange = () => { it.done = cb.checked; save(); renderRoteiro(); };
      const x = xBtn("Remover");
      x.onclick = () => { if (!confirm(`Apagar "${it.text}" do roteiro? Some para todos.`)) return; day.items = day.items.filter(o => o !== it); save(); renderRoteiro(); };
      card.append(el("div", { className: "item ri" + (it.done ? " done" : "") + (i === day.items.length - 1 ? " last" : "") },
        cb, el("span", { className: "h", textContent: it.time || it.per || "Sem horário" }), el("span", { className: "t", textContent: it.text }),
        ...(placeFor(it.text) ? [el("span", { className: "nav" }, ...botoesRota(placeFor(it.text)))] : []), x));
    });
    const time = el("input", { type: "time", ariaLabel: "Horário" });
    const text = el("input", { type: "text", placeholder: "Atividade ou lugar", ariaLabel: "Atividade ou lugar", required: true, autocomplete: "off" });
    time.style.flex = "0 0 118px"; text.style.flex = "1 1 160px";
    const form = el("form", { className: "add" }, time, text, el("button", { className: "btn", type: "submit", textContent: "Adicionar" }));
    form.onsubmit = e => {
      e.preventDefault();
      if (!text.value.trim()) return;
      day.items.push({ id: uid(), time: time.value, text: text.value.trim(), done: false });
      save(); renderRoteiro();
    };
    card.append(novo("Adicionar atividade", form));
    box.append(secao);
  });
  marcaDia();
}

/* ---------- GASTOS ---------- */
GASTO_CATS.forEach(c => $("gCat").add(new Option(c, c)));
PEOPLE.forEach(p => $("gWho").add(new Option(p, p)));
function parseVal(s) {
  s = s.trim().replace(/[R$\s]/g, "");
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ""); // 1.500 = mil e quinhentos
  const n = parseFloat(s);
  return isFinite(n) ? n : NaN;
}
const GASTO_ICO = { Passagem: "plane", Hospedagem: "bed-double", "Alimentação": "utensils", Transporte: "car", Passeios: "sailboat", Compras: "shopping-bag" };
function renderGastos() {
  const g = state.gastos;
  const total = sumBy(g, x => x.valor), totalMil = sumBy(g, x => x.milhas);
  const stats = $("stats"); stats.innerHTML = "";
  [["Total gasto", brl(total)], ...(totalMil > 0 ? [["Total em milhas", mil(totalMil)]] : []), ["Lançamentos", String(g.length)]].forEach(([l, v]) =>
    stats.append(el("div", { className: "stat" }, el("small", { textContent: l }), el("b", { textContent: v }))));

  const byCat = {}; g.forEach(x => byCat[x.cat] = (byCat[x.cat] || 0) + x.valor);
  const cb = $("catBars"); cb.innerHTML = "";
  const max = Math.max(1, ...Object.values(byCat));
  const entries = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
  if (!entries.length) cb.append(el("p", { className: "note", textContent: "Nenhum gasto ainda." }));
  entries.forEach(([c, v]) => {
    const bar = el("div", {}); bar.style.width = (100 * v / max) + "%";
    cb.append(el("div", { className: "catbar" }, el("div", { className: "l", textContent: c }), el("div", { className: "b" }, bar), el("div", { className: "m", textContent: brl(v) })));
  });

  const who = $("whoList"); who.innerHTML = "";
  PEOPLE.forEach(p => {
    const mine = g.filter(x => x.who === p);
    who.append(el("div", { className: "item" }, el("span", { className: "ini", textContent: p[0] }),
      el("span", { className: "t" }, p, el("small", { textContent: mine.length ? `${mine.length} lançamento${mine.length > 1 ? "s" : ""}` : "nenhum lançamento" })),
      el("span", { className: "v", textContent: fmtVal({ valor: sumBy(mine, x => x.valor), milhas: sumBy(mine, x => x.milhas) }) })));
  });

  const list = $("gastoList"); list.innerHTML = "";
  if (!g.length) list.append(el("p", { className: "note", textContent: "Nenhum gasto anotado ainda." }));
  [...g].reverse().forEach(x => {
    const del = xBtn("Remover");
    del.onclick = () => { if (!confirm(`Apagar o gasto "${x.desc}"? Some para todos.`)) return; state.gastos = state.gastos.filter(o => o !== x); save(); renderGastos(); };
    list.append(el("div", { className: "item gi" }, ico(GASTO_ICO[x.cat] || "receipt"),
      el("span", { className: "t" }, x.desc, el("small", { textContent: `${x.cat}, pago por ${x.who}` })),
      el("span", { className: "v", textContent: fmtVal(x) }), del));
  });
}
$("gastoForm").onsubmit = e => {
  e.preventDefault();
  const txt = $("gVal").value.trim();
  const valor = txt ? parseVal(txt) : 0;
  const milhas = parseInt($("gMil").value.replace(/\D/g, ""), 10) || 0;
  if (isNaN(valor) || valor < 0 || (valor === 0 && milhas === 0)) { alert("Digite um valor em R$ (ex.: 150,50) e/ou as milhas."); return; }
  state.gastos.push({ id: uid(), desc: $("gDesc").value.trim(), valor, milhas, cat: $("gCat").value, who: $("gWho").value });
  $("gDesc").value = ""; $("gVal").value = ""; $("gMil").value = ""; save(); renderGastos();
};

/* ---------- TEMPO ---------- */
// Normais Climatológicas do Brasil 1991–2020 (INMET), mês de março. Dados oficiais de estação.
// mm = chuva acumulada no mês; dias = dias com 1 mm ou mais (de 31); vento = intensidade média (m/s × 3,6).
// Porto de Galinhas não tem estação: usa Recife (Curado). Maragogi usa Porto de Pedras (AL), vizinha.
const CLIMA = {
  recife:   { tmax: 30.9, tmin: 23.2, mm: 197, dias: 15, vento: 8,  est: "INMET Recife (Curado)" },
  galinhas: { tmax: 30.9, tmin: 23.2, mm: 197, dias: 15, vento: 8,  est: "INMET Recife (Curado), a ~50 km · não há estação oficial em Porto de Galinhas" },
  maragogi: { tmax: 30.5, tmin: 24.0, mm: 170, dias: null, vento: 14, est: "INMET Porto de Pedras (AL), a ~20 km" }
};
const chuvaTxt = c => c.dias ? `chove ~1 dia a cada ${Math.round(31 / c.dias)}` : `~${c.mm} mm no mês`;
const fdeg = n => n.toFixed(1).replace(".", ",");
const LOCS_W = {
  recife:   { nome: "Recife",            lat: -8.0476, lon: -34.8770 },
  galinhas: { nome: "Porto de Galinhas", lat: -8.5035, lon: -35.0054 },
  maragogi: { nome: "Maragogi",          lat: -9.0122, lon: -35.2225 }
};
state.wSel = state.wSel || "recife";
const fnum = n => String(n).replace(".", ",");
function wmo(c) {
  if (c === 0) return ["☀️", "Céu limpo"];
  if (c === 1 || c === 2) return ["🌤️", "Parcialmente nublado"];
  if (c === 3) return ["☁️", "Nublado"];
  if (c === 45 || c === 48) return ["🌫️", "Neblina"];
  if (c >= 51 && c <= 57) return ["🌦️", "Garoa"];
  if (c >= 61 && c <= 67) return ["🌧️", "Chuva"];
  if (c >= 80 && c <= 82) return ["🌦️", "Pancadas de chuva"];
  if (c >= 95) return ["⛈️", "Trovoadas"];
  return ["⛅", "Tempo variável"];
}
const wIco = c => c === 0 ? "sun" : c <= 2 ? "cloud-sun" : c === 3 ? "cloud" : c === 45 || c === 48 ? "cloud-fog" : c >= 51 && c <= 57 ? "cloud-drizzle" : c >= 61 && c <= 82 ? "cloud-rain" : c >= 95 ? "cloud-lightning" : "cloud-sun";
const wDaysAhead = () => { const t = new Date(); t.setHours(0, 0, 0, 0); return Math.round((TRIP_START - t) / 864e5); };
async function fetchWeather() {
  const out = {};
  await Promise.all(Object.entries(LOCS_W).map(async ([k, v]) => {
    const u = `https://api.open-meteo.com/v1/forecast?latitude=${v.lat}&longitude=${v.lon}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max&timezone=America%2FRecife&forecast_days=16`;
    const r = await fetch(u); if (!r.ok) throw new Error("HTTP " + r.status);
    const d = (await r.json()).daily; out[k] = {};
    d.time.forEach((date, i) => { if (date >= "2027-03-08" && date <= "2027-03-13") out[k][date] = [d.weather_code[i], d.temperature_2m_max[i], d.temperature_2m_min[i], d.precipitation_sum[i], d.precipitation_probability_max[i], d.wind_speed_10m_max[i]]; });
  }));
  state.weather = { at: Date.now(), data: out }; save();
}
const liveW = (k, iso) => state.weather && state.weather.data && state.weather.data[k] && state.weather.data[k][iso];
function renderTempo() {
  const live = Object.keys(LOCS_W).some(k => state.weather && state.weather.data && Object.keys(state.weather.data[k] || {}).length);
  const ahead = wDaysAhead();
  $("wStatus").textContent = live
    ? `Previsão atualizada em ${new Date(state.weather.at).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}. Dias sem previsão ainda mostram a média histórica.`
    : ahead > 15 ? `A previsão real só fica disponível cerca de 15 dias antes da viagem (a partir de ~21/02). Por enquanto, médias oficiais de março (INMET, 1991–2020).`
    : "Toque em Atualizar para buscar a previsão (precisa de internet).";
  const sum = $("wSum"); sum.innerHTML = "";
  sum.append(el("tr", {}, el("th", { textContent: "Lugar" }), el("th", { className: "n", textContent: "Máx" }), el("th", { className: "n", textContent: "Mín" }), el("th", { className: "n", textContent: "Chuva/mês" })));
  Object.entries(LOCS_W).forEach(([k, v]) => { const c = CLIMA[k];
    sum.append(el("tr", {}, el("td", { textContent: v.nome }), el("td", { className: "n", textContent: fdeg(c.tmax) + "°" }), el("td", { className: "n", textContent: fdeg(c.tmin) + "°" }), el("td", { className: "n", textContent: c.mm + " mm" }))); });
  const tabs = $("wTabs"); tabs.innerHTML = "";
  Object.entries(LOCS_W).forEach(([k, v]) => {
    const b = el("button", { className: "chip" + (state.wSel === k ? " active" : ""), type: "button", textContent: v.nome });
    b.onclick = () => { state.wSel = k; save(); renderTempo(); }; tabs.append(b);
  });
  const k = state.wSel, c = CLIMA[k], box = $("wBox"); box.innerHTML = "";
  state.days.forEach(day => {
    const [y, m, d] = day.date.split("-").map(Number), w = liveW(k, day.date);
    const label = `${WD[new Date(y, m - 1, d).getDay()]} ${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}`;
    let ic, t1, t2, rr, tag;
    if (w) { const desc = wmo(w[0])[1]; ic = wIco(w[0]); t1 = desc; t2 = `vento até ${Math.round(w[5])} km/h`; rr = [Math.round(w[1]) + "°", Math.round(w[2]) + "°"]; tag = el("span", { className: "wtag live", textContent: "previsão" }); t2 += ` · chuva ${w[4] ?? "—"}% (${fnum(Math.round(w[3] * 10) / 10)} mm)`; }
    else { ic = "cloud-sun"; t1 = ""; t2 = `${c.dias ? "Chove 1 dia em " + Math.round(31 / c.dias) : "Chuva: ~" + c.mm + " mm no mês"}, vento ${c.vento} km/h`; rr = [fdeg(c.tmax) + "°", fdeg(c.tmin) + "°"]; tag = el("span", { className: "wtag avg", textContent: "Média histórica" }); }
    box.append(el("div", { className: "wrow" }, el("div", { className: "wd", textContent: label }), el("div", { className: "wi" }, ico(ic)),
      el("div", { className: "wt" }, el("span", { textContent: t1 }), tag, el("small", { textContent: t2 })), el("div", { className: "wr" }, rr[0], el("small", { textContent: rr[1] }))));
  });
  const tips = $("wTips"); tips.innerHTML = "";
  [["cloud-rain", `Chuva: março é o começo da estação chuvosa. Em Recife chove (1 mm ou mais) em ~${CLIMA.recife.dias} dos 31 dias, ~${CLIMA.recife.mm} mm no mês, quase sempre em pancadas curtas. Leve uma capa de chuva leve e proteja o celular.`],
   ["thermometer", `Calor: máximas perto de ${fdeg(CLIMA.recife.tmax)}° e mínimas perto de ${fdeg(CLIMA.recife.tmin)}°. Roupas leves, protetor solar e repelente.`],
   ["sailboat", "Passeios de jangada e às Galés podem ser cancelados com mar agitado ou chuva forte: confirme com a agência no próprio dia."],
   ["info", `Médias: normais oficiais do INMET (1991–2020), medidas em estação. ${LOCS_W.galinhas.nome}: ${CLIMA.galinhas.est}. ${LOCS_W.maragogi.nome}: ${CLIMA.maragogi.est}. Previsão: Open-Meteo, mais confiável até ~7 dias antes; de 8 a 16 dias, use só como tendência.`]]
    .forEach(([i, t]) => tips.append(el("div", { className: "wtip" }, ico(i), el("span", { textContent: t }))));
}
async function refreshWeather(manual) {
  if (wDaysAhead() > 15 && !manual) return;
  if (wDaysAhead() > 15 && manual) { $("wStatus").textContent = "Ainda é cedo: a previsão real só existe cerca de 15 dias antes da viagem. Mostrando as médias históricas."; return; }
  try { $("wRefresh").textContent = "…"; await fetchWeather(); } catch (e) { $("wStatus").textContent = "Não consegui buscar a previsão agora (sem internet?)."; $("wRefresh").textContent = "Atualizar"; return; }
  $("wRefresh").textContent = "Atualizar"; renderTempo();
}
$("wRefresh").onclick = () => refreshWeather(true);
function weatherAnswer(q, iso) {
  const key = /maragogi|gales/.test(q) ? "maragogi" : /galinhas/.test(q) ? "galinhas" : /recife/.test(q) ? "recife" : null;
  const L = []; let anyLive = false;
  (key ? [key] : Object.keys(LOCS_W)).forEach(k => {
    const c = CLIMA[k], n = LOCS_W[k].nome, w = iso && iso !== "fora" ? liveW(k, iso) : null;
    if (w) { anyLive = true; L.push(`${wmo(w[0])[0]} ${n} — ${isoLabel(iso)}: ${wmo(w[0])[1]}, ${Math.round(w[1])}°/${Math.round(w[2])}°, chuva ${w[4] ?? "—"}% (${fnum(Math.round(w[3] * 10) / 10)} mm)`); }
    else L.push(`📊 ${n} (média de março): máx ${fdeg(c.tmax)}° · mín ${fdeg(c.tmin)}° · ${chuvaTxt(c)}`);
  });
  L.push("", anyLive ? "Previsão real (Open-Meteo)." : "A previsão real só existe cerca de 15 dias antes da viagem; por enquanto são as médias oficiais do INMET (1991–2020).");
  if (/guarda|capa|chuv|chover|molh/.test(q)) L.push("☔ Dica: leve uma capa de chuva leve. Pancadas curtas são comuns em março.");
  return L.join("\n");
}

/* ---------- DANANFER (assistente) ---------- */
const nrm = s => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const WDN = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const isoLabel = iso => { const [y, m, d] = iso.split("-").map(Number); return `${WDN[new Date(y, m - 1, d).getDay()]}, ${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}`; };
const PERSON_KEYS = PEOPLE.flatMap(p => nrm(p).split(" ").filter(w => w.length > 3).map(w => [w, p]));
const findPerson = q => (PERSON_KEYS.find(([k]) => q.includes(k)) || [])[1] || null;
const WEEKDAYS = { segunda: 8, terca: 9, quarta: 10, quinta: 11, sexta: 12, sabado: 13 };
const PLACES = ["porto de galinhas", "maragogi", "carneiros", "boa viagem", "marco zero", "recife antigo", "recife", "antunes", "barra grande", "maracaipe", "muro alto", "gales", "caminho de moises", "aeroporto"];

function findDay(q) {
  const m = q.match(/\b(0?[89]|1[0-3])\s*\/\s*0?3\b/) || q.match(/\bdia\s*(0?[89]|1[0-3])\b/);
  if (m) return "2027-03-" + m[1].padStart(2, "0");
  for (const [w, d] of Object.entries(WEEKDAYS)) if (q.includes(w)) return "2027-03-" + String(d).padStart(2, "0");
  if (/\bhoje\b|\bamanha\b/.test(q)) {
    const t = new Date(); t.setHours(0, 0, 0, 0); if (q.includes("amanha")) t.setDate(t.getDate() + 1);
    const iso = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
    return state.days.some(x => x.date === iso) ? iso : "fora";
  }
  return null;
}
function countAnswer() {
  const t = new Date(); t.setHours(0, 0, 0, 0);
  const d = Math.round((TRIP_START - t) / 864e5);
  return d > 0 ? `⏳ Faltam ${d} dia${d > 1 ? "s" : ""} para o embarque (08/03/2027).` : t <= TRIP_END ? "🌴 A viagem já começou! A volta é em 13/03." : "A viagem já terminou. Espero que tenha sido incrível! 🌴";
}
function dayAnswer(iso) {
  if (iso === "fora") return countAnswer() + "\nPergunte por um dia da viagem, por exemplo \"dia 10\".";
  const day = state.days.find(x => x.date === iso);
  if (!day) return "Não tenho esse dia no roteiro. A viagem vai de 08/03 a 13/03.";
  const L = [`📅 ${isoLabel(iso)}${day.title ? " — " + day.title : ""}`];
  [...day.items].sort((a, b) => ikey(a).localeCompare(ikey(b))).forEach(it => L.push(`${it.done ? "✅" : "•"} ${(it.time || it.per) ? (it.time || it.per) + " · " : ""}${it.text}`));
  if (!day.items.length) L.push("Ainda não há atividades neste dia.");
  if (iso !== "2027-03-13") { const h = state.hoteis.find(x => x.checkin <= iso && iso < x.checkout); L.push(h ? `🏨 Dorme em: ${h.nome}` : "🏨 Hospedagem desta noite: ainda não cadastrada."); }
  for (const [k, v] of Object.entries(MARES_LOC)) if (v.passeio === iso) { const b = bestLow(state.mares[k][iso] || []); if (b) L.push(`🌊 Melhor baixa-mar (${v.nome}): ${b[1]} · ${fmtH(b[2])} m`); }
  return L.join("\n");
}
function placeAnswer(term) {
  const L = [];
  state.days.forEach(day => {
    const inTitle = nrm(day.title || "").includes(term);
    const hits = day.items.filter(it => nrm(it.text).includes(term));
    if (!inTitle && !hits.length) return;
    L.push(`📅 ${isoLabel(day.date)}${day.title ? " — " + day.title : ""}`);
    hits.forEach(it => L.push(`   • ${(it.time || it.per) ? (it.time || it.per) + " · " : ""}${it.text}`));
  });
  return L.length ? L.join("\n") : "Não encontrei isso no roteiro.";
}
function resumoAnswer() {
  return ["🗺️ Resumo da viagem:", ...state.days.map(d => `• ${isoLabel(d.date)} — ${d.title || "sem título"}`), "", "Pergunte por um dia para ver os detalhes, por exemplo \"dia 11\"."].join("\n");
}
const legTxt = (label, l) => `${label}: ${l.numero} · ${isoLabel(l.data)} · ${l.saida} ${airportCode(l.origem)} → ${l.chegada} ${airportCode(l.destino)}${l.dataChegada && l.dataChegada > l.data ? ` (chega ${isoLabel(l.dataChegada)})` : ""}`;
function flightAnswer(p) {
  if (!p) return state.voos.map(g => [`✈️ ${g.companhia}${g.cabine ? " (" + g.cabine + ")" : ""} — ${g.pessoas.join(" e ")}`, legTxt("Ida", g.ida), legTxt("Volta", g.volta),
    "Códigos: " + g.pessoas.map(n => { const c = g.codigos[n] || {}; return `${n} (${[c.reserva && "reserva " + c.reserva, c.webcheckin && "web check-in " + c.webcheckin].filter(Boolean).join(", ") || "—"})`; }).join("; ")].join("\n")).join("\n\n");
  const g = state.voos.find(x => x.pessoas.includes(p));
  if (!g) return `Não achei voo para ${p}.`;
  const c = g.codigos[p] || {}, px = state.pax[p] || {};
  const L = [`✈️ ${p} — ${g.companhia}${g.cabine ? " (" + g.cabine + ")" : ""}`];
  if (c.reserva) L.push(`Reserva: ${c.reserva}`);
  if (c.webcheckin) L.push(`Web check-in: ${c.webcheckin}`);
  L.push(legTxt("Ida", g.ida), legTxt("Volta", g.volta));
  if (px.idaSeat || px.voltaSeat) L.push(`Assento: ida ${px.idaSeat || "—"} · volta ${px.voltaSeat || "—"}`);
  if (px.bag) L.push(`Bagagem: ${px.bag}`);
  return L.join("\n");
}
function hotelAnswer() {
  const L = [];
  state.hoteis.forEach(h => {
    L.push(`🏨 ${h.nome}${h.estrelas ? " " + "★".repeat(h.estrelas) : ""}`);
    if (h.endereco) L.push(`📍 ${h.endereco}`);
    if (h.telefones && h.telefones.length) L.push(`📞 ${h.telefones.map(fmtPhone).join(" / ")}`);
    L.push(`Check-in: ${isoLabel(h.checkin)}${h.checkinHora ? " às " + h.checkinHora : ""}`);
    L.push(`Check-out: ${isoLabel(h.checkout)}${h.checkoutHora ? " às " + h.checkoutHora : ""} (${nights(h)} noite${nights(h) > 1 ? "s" : ""})`);
    if (h.quarto) L.push(`Quarto: ${h.quarto}`);
    if (h.regime) L.push(`Regime: ${h.regime}`);
    if (h.reserva) L.push(`${h.reservaTipo || "Reserva"}: ${h.reserva}`);
    if (h.codigoEstab) L.push(`Código do estabelecimento: ${h.codigoEstab}`);
    L.push("");
  });
  const gaps = uncoveredNights();
  L.push(gaps.length ? `⚠️ Noites sem hospedagem cadastrada: ${gaps.join(", ")}` : "✅ Todas as noites têm hospedagem.");
  return L.join("\n");
}
function carroAnswer() {
  const c = state.carro;
  return [`🚗 ${c.empresa} — ${c.grupo} (${c.modelo})${c.digital ? ", retirada digital" : ""}`, `Reserva: ${c.reserva}`,
    `Retirada: ${isoLabel(c.retirada)} às ${c.retiradaHora}`, `Devolução: ${isoLabel(c.devolucao)} às ${c.devolucaoHora}`,
    `Local: ${c.local}`, `Franquia: ${c.km}`, "Os custos estão na aba Gastos."].join("\n");
}
function gastosAnswer(p) {
  const g = p ? state.gastos.filter(x => x.who === p) : state.gastos;
  const tot = { valor: sumBy(g, x => x.valor), milhas: sumBy(g, x => x.milhas) };
  if (p) return [`💰 ${p} gastou ${fmtVal(tot)} em ${g.length} lançamento${g.length !== 1 ? "s" : ""}:`, ...g.map(x => `• ${x.desc}: ${fmtVal(x)}`)].join("\n");
  const L = [`💰 Total gasto: ${fmtVal(tot)} em ${g.length} lançamentos.`, "", "Por pessoa:"];
  PEOPLE.forEach(n => { const m = state.gastos.filter(x => x.who === n); L.push(`• ${n}: ${fmtVal({ valor: sumBy(m, x => x.valor), milhas: sumBy(m, x => x.milhas) })}`); });
  return L.join("\n");
}
function malaAnswer(p) {
  return (p ? [p] : PEOPLE).map(n => {
    const l = state.lists[n], s = stat(l), pend = l.filter(i => !i.done).map(i => i.text);
    return `🧳 ${n}: ${s.done}/${s.total} itens (${s.total ? Math.round(100 * s.done / s.total) : 0}%)` + (p && pend.length ? "\nFalta: " + pend.slice(0, 12).join("; ") + (pend.length > 12 ? `… e mais ${pend.length - 12}` : "") : "");
  }).join("\n");
}
function maresAnswer(q, iso) {
  const key = /maragogi|gales/.test(q) ? "maragogi" : /galinhas/.test(q) ? "galinhas" : null;
  const L = [];
  (key ? [key] : ["galinhas", "maragogi"]).forEach(k => {
    const v = MARES_LOC[k], dt = iso && state.mares[k][iso] ? iso : v.passeio;
    const e = (state.mares[k][dt] || []).slice().sort((a, b) => a[1].localeCompare(b[1])), b = bestLow(e);
    L.push(`🌊 ${v.nome} — ${isoLabel(dt)} (ref.: ${v.estacao})`, e.map(x => `${x[0] === "B" ? "▼" : "▲"} ${x[1]} · ${fmtH(x[2])} m`).join("   "),
      b ? (b[2] <= 0.5 ? `✅ Melhor baixa-mar: ${b[1]} (${fmtH(b[2])} m). Chegue ~1h30 antes.` : `⚠️ Menor baixa-mar do dia: ${b[1]} (${fmtH(b[2])} m).`) : "", "");
  });
  L.push("Valores de referência. Confira na tábua oficial da Marinha (aba Tempo).");
  return L.join("\n");
}
const D_HELP = `Posso ajudar com:\n✈️ voos e códigos de reserva (ex.: "reserva de ${PEOPLE[0].split(" ")[0]}")\n📅 o que fazemos em cada dia (ex.: "dia 10" ou "amanhã")\n🏨 pousada · 🚗 carro · 💰 gastos · 🧳 mala · 🌊 marés · ⛅ tempo · ⏳ quanto falta`;
function dananferAnswer(raw) {
  const q = nrm(raw).trim(), p = findPerson(q), iso = findDay(q);
  if (/^(oi|ola|opa|e ai|bom dia|boa tarde|boa noite)\b/.test(q) && q.length < 20) return "Oi! 😊 O que você quer saber sobre a viagem?";
  if (/obrigad|valeu|brigad/.test(q)) return "De nada! Boa viagem! 🌴";
  if (/mare|tabua/.test(q)) return maresAnswer(q, iso);
  if (/tempo|clima|chuva|chover|chovendo|previsao|calor|temperatura|guarda-?chuva|sol\b|frio/.test(q) && !/quanto tempo|tempo de|a tempo/.test(q)) return weatherAnswer(q, iso);
  if (/gast|custo|custou|milha|pagou|paguei|quanto (foi|deu|saiu)/.test(q)) return gastosAnswer(p);
  if (/\bmalas?\b|checklist|levar|esquec/.test(q) && !/voo|passagem/.test(q)) return malaAnswer(p);
  if (/carro|localiza|aluguel|alugad|devolu/.test(q)) return carroAnswer();
  if (state.hoteis.some(h => nrm(h.nome).split(" ").some(w => w.length > 4 && q.includes(w))) || /hotel|pousada|hospedag|dormir|dormimos|onde ficamos|check-?out/.test(q)) return hotelAnswer();
  if (/voo|passagem|reserva|codigo|web ?check|check-?in|assento|aviao|embarque|latam|azul|companhia/.test(q)) {
    if (/check-?in/.test(q) && !p && !/web|voo/.test(q)) return hotelAnswer();
    return flightAnswer(p);
  }
  if (/\bfalta|quantos dias|contagem|quando (e|eh|sera) a viagem/.test(q)) return countAnswer();
  if (iso) return dayAnswer(iso);
  const place = PLACES.find(t => q.includes(t));
  if (place) return placeAnswer(place);
  if (/roteiro|programacao|o que (vamos|vai)|resumo|dias/.test(q)) return resumoAnswer();
  if (p) return flightAnswer(p) + "\n\n" + gastosAnswer(p);
  return "Hmm, não entendi essa. 🤔\n\n" + D_HELP;
}

/* ---------- DANANFER IA (Cloudflare Workers AI, grátis) ----------
   O endereço é o do Worker em dananfer-ia/. Vazio = só a Dananfer offline.
   Se a IA falhar (sem internet, cota diária esgotada, demora), a resposta offline entra no lugar. */
const DANANFER_IA = "https://dananfer-ia.dananfer-ia.workers.dev";
const dHist = [];
function tripContext() {
  const hoje = new Date();
  const S = [
    `Hoje é ${hoje.toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "2-digit", year: "numeric" })}, ${hoje.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}.`,
    countAnswer(),
    "", "ROTEIRO DIA A DIA:", ...state.days.map(d => dayAnswer(d.date) + "\n"),
    "VOOS:", flightAnswer(null),
    ...PEOPLE.map(p => { const x = state.pax[p] || {}; return `${p}: assento ida ${x.idaSeat || "—"}, volta ${x.voltaSeat || "—"}; bagagem ${x.bag || "—"}`; }),
    "", "HOSPEDAGEM:", hotelAnswer(),
    "", "CARRO:", carroAnswer(),
    "", "GASTOS:", gastosAnswer(null), ...state.gastos.map(x => `• ${x.who}: ${x.desc} — ${fmtVal(x)}`),
    "", "MALAS:", ...PEOPLE.map(p => { const l = state.lists[p] || [], pend = l.filter(i => !i.done).map(i => i.text); return `🧳 ${p}: ${l.length - pend.length}/${l.length} itens prontos` + (pend.length ? `. Falta: ${pend.join("; ")}` : ""); }),
    "", "MARÉS (tábua por dia; ▼ baixa-mar, ▲ preamar):",
    ...Object.entries(MARES_LOC).flatMap(([k, v]) => [`${v.nome} (ref.: ${v.estacao}; dia do passeio: ${isoLabel(v.passeio)})`,
      ...Object.keys(state.mares[k] || {}).sort().map(dt => `${isoLabel(dt)}: ` + state.mares[k][dt].slice().sort((a, b) => a[1].localeCompare(b[1])).map(x => `${x[0] === "B" ? "▼" : "▲"} ${x[1]} ${fmtH(x[2])} m`).join("  "))]),
    "", "TEMPO:", weatherAnswer("", null),
    "", "OBSERVAÇÕES/PENDÊNCIAS:", ...state.obs.map(o => `${o.done ? "✅" : "•"} ${o.text || o}`),
  ];
  return S.join("\n");
}
async function askIA(timeoutMs = 25000) {
  if (!DANANFER_IA || !navigator.onLine) return null;
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(DANANFER_IA, { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + await Auth.token() }, signal: ctl.signal,
      body: JSON.stringify({ contexto: tripContext(), mensagens: dHist.slice(-10) }) });
    if (!r.ok) return null;
    const j = await r.json();
    return j && typeof j.resposta === "string" && j.resposta.trim() ? j.resposta.replace(/\*\*|__/g, "").replace(/^#+\s*/gm, "").trim() : null;
  } catch { return null; } finally { clearTimeout(t); }
}

/* ---- voz: "Ouvir" usa a voz do próprio aparelho (não gasta cota) ---- */
const FALA = "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
let falaBtn = null, falaFila = []; // a fila fica guardada: sem isso alguns navegadores cortam a fala no meio
function calar() {
  if (falaBtn) falaBtn.textContent = "Ouvir";
  falaBtn = null; falaFila = [];
  if (FALA) speechSynthesis.cancel();
}
function falar(text, btn) {
  const parar = falaBtn === btn; calar(); if (parar) return;
  const limpo = text.replace(/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\uFE0F\u200D]/gu, "").replace(/▼/g, "baixa-mar").replace(/▲/g, "preamar").replace(/•/g, "");
  const partes = limpo.split(/\n+|(?<=[.!?]) +/).map(s => s.trim()).filter(s => /[\p{L}\d]/u.test(s));
  if (!partes.length) return;
  const vozes = speechSynthesis.getVoices(), voz = vozes.find(v => /^pt[-_]BR/i.test(v.lang)) || vozes.find(v => /^pt/i.test(v.lang));
  const fim = () => { if (falaBtn === btn) calar(); };
  falaBtn = btn; btn.textContent = "Parar";
  falaFila = partes.map(p => { const u = new SpeechSynthesisUtterance(p); u.lang = "pt-BR"; if (voz) u.voice = voz; u.onerror = fim; return u; });
  falaFila[falaFila.length - 1].onend = fim;
  falaFila.forEach(u => speechSynthesis.speak(u));
}

const dMsgs = $("dMsgs");
const orb = cls => el("span", { className: "orb " + cls }, el("img", { src: "fotos/dananfer.svg", alt: "", draggable: false }));
const dScroll = () => dMsgs.scrollTo({ top: dMsgs.scrollHeight, behavior: "smooth" });
function dAdd(text, who) {
  const b = el("div", { className: "dmsg " + who }); b.textContent = text;
  if (who === "bot" && FALA) {
    const o = el("button", { type: "button", className: "douvir", textContent: "Ouvir" });
    o.onclick = () => falar(text, o); b.append(o);
  }
  dMsgs.append(who === "bot" ? el("div", { className: "drow" }, orb("xs"), b) : b);
  dScroll(); return b;
}
let dBusy = false;
async function dAsk(text, local) {
  if (dBusy) return;
  dBusy = true; calar();
  $("dPanel").classList.add("chat");
  dAdd(text, "me");
  const typing = el("div", { className: "drow typing" }, orb("xs"), el("div", { className: "dmsg bot" }, el("i"), el("i"), el("i")));
  dMsgs.append(typing); dScroll();
  dHist.push({ role: "user", content: text });
  // sugestões prontas respondem na hora (offline); perguntas livres vão para a IA
  let ans = local ? null : await askIA();
  if (!ans) { await new Promise(r => setTimeout(r, local ? 650 : 0)); ans = dananferAnswer(text); }
  dHist.push({ role: "assistant", content: ans });
  if (dHist.length > 20) dHist.splice(0, dHist.length - 20);
  typing.remove(); dAdd(ans, "bot");
  dBusy = false;
}
const D_SUG = [["plane", "Reserva de voo: " + PEOPLE[PEOPLE.length - 1].split(" ")[0]], ["calendar-days", "Para onde vamos no dia 10?"], ["bed-double", "Pousada"], ["car", "Carro alugado"],
               ["wallet", "Quanto gastamos?"], ["waves", "Maré em Maragogi"], ["cloud-sun", "Previsão do tempo"], ["hourglass", "Quanto falta?"]];
D_SUG.forEach(([ic, t]) => { const b = el("button", { type: "button" }, ico(ic), t); b.onclick = () => dAsk(t, true); $("dChips").append(b); });
function dWelcome() {
  const grid = el("div", { className: "dsug" });
  D_SUG.forEach(([ic, t]) => { const b = el("button", { type: "button" }, ico(ic), el("b", { textContent: t })); b.onclick = () => dAsk(t, true); grid.append(b); });
  dMsgs.append(el("div", { className: "dwelcome" }, orb("lg"),
    el("h3", { textContent: "Oi, sou a Dananfer," }), el("p", { textContent: "no que posso ajudar?" }), grid));
}
function dOpen() {
  $("dBack").hidden = false; $("dPanel").hidden = false; $("dFab").hidden = true;
  if (!dMsgs.children.length) dWelcome();
  requestAnimationFrame(() => { $("dBack").classList.add("on"); $("dPanel").classList.add("open"); });
  if (matchMedia("(min-width:600px)").matches) $("dInput").focus();
}
function dCloseFn() {
  calar(); vozCancela();
  $("dBack").classList.remove("on"); $("dPanel").classList.remove("open");
  setTimeout(() => { $("dPanel").hidden = true; $("dBack").hidden = true; $("dFab").hidden = false; }, 260);
}
$("dFab").onclick = dOpen;
$("dClose").onclick = dCloseFn;
$("dBack").onclick = dCloseFn;
document.addEventListener("keydown", e => { if (e.key === "Escape" && !$("dPanel").hidden) dCloseFn(); });
$("dInput").oninput = () => { $("dSend").disabled = !$("dInput").value.trim(); };
$("dForm").onsubmit = e => { e.preventDefault(); const v = $("dInput").value.trim(); if (!v || dBusy || voz.st) return; $("dInput").value = ""; $("dSend").disabled = true; dAsk(v); };

/* ---- voz: microfone → texto (Whisper, no mesmo Worker da Dananfer). O texto cai no campo para conferir antes de enviar. ---- */
const VOZ_MAX = 30; // segundos
const voz = { st: "", n: 0, rec: null, stream: null, t: null }; // st: "" | "pedindo" | "gravando" | "texto"
const dNota = $("dNote"), D_NOTA = dNota.textContent;
let notaT = null;
function nota(t, erro) {
  clearTimeout(notaT); dNota.textContent = t || D_NOTA; dNota.classList.toggle("on", !!t);
  if (erro) notaT = setTimeout(() => nota(""), 7000);
}
function vozEstado(st) {
  voz.st = st; const m = $("dMic");
  m.classList.toggle("rec", st === "gravando"); m.disabled = st === "pedindo" || st === "texto";
  m.setAttribute("aria-label", st === "gravando" ? "Parar de gravar" : "Falar a pergunta");
  $("dInput").readOnly = !!st; $("dSend").disabled = !!st || !$("dInput").value.trim();
}
function vozSolta() {
  clearInterval(voz.t); if (voz.stream) voz.stream.getTracks().forEach(t => t.stop());
  voz.stream = voz.rec = null;
}
function vozCancela() { // fecha o microfone e descarta o áudio
  if (!voz.st) return;
  voz.n++; const r = voz.rec; if (r && r.state !== "inactive") r.stop();
  vozSolta(); vozEstado(""); nota("");
}
// qualquer formato gravado pelo celular → WAV 16 kHz mono em base64; null = silêncio
async function vozWav(blob) {
  const buf = await new OfflineAudioContext(1, 1, 16000).decodeAudioData(await blob.arrayBuffer());
  const n = Math.min(buf.length, VOZ_MAX * 16000), canais = Array.from({ length: buf.numberOfChannels }, (_, i) => buf.getChannelData(i));
  const b = new Uint8Array(44 + n * 2), v = new DataView(b.buffer), txt = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  txt(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); txt(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, 16000, true); v.setUint32(28, 32000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); txt(36, "data"); v.setUint32(40, n * 2, true);
  let pico = 0;
  for (let i = 0; i < n; i++) {
    let s = 0; for (const c of canais) s += c[i]; s = Math.max(-1, Math.min(1, s / canais.length));
    pico = Math.max(pico, Math.abs(s)); v.setInt16(44 + i * 2, s * 32767, true);
  }
  if (n < 4800 || pico < .008) return null;
  let bin = ""; for (let i = 0; i < b.length; i += 32768) bin += String.fromCharCode(...b.subarray(i, i + 32768));
  return btoa(bin);
}
async function vozTexto(blob, n) {
  vozEstado("texto"); nota("Transformando a sua fala em texto…");
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 30000);
  let texto = "", erro = "Não consegui entender o áudio agora. Tente de novo ou digite.";
  try {
    const audio = await vozWav(blob);
    if (n !== voz.n) return;
    if (audio) {
      const r = await fetch(DANANFER_IA + "/voz", { method: "POST", headers: { "Content-Type": "text/plain", Authorization: "Bearer " + await Auth.token() }, signal: ctl.signal, body: audio });
      if (r.ok) texto = String((await r.json()).texto || "").trim();
      if (r.ok && !texto) erro = "Não ouvi nada. Fale mais perto do microfone.";
    } else erro = "Não ouvi nada. Fale mais perto do microfone.";
  } catch { if (!navigator.onLine) erro = "Sem internet para usar a voz. Dá para digitar."; } finally { clearTimeout(t); }
  if (n !== voz.n) return;
  const i = $("dInput");
  if (texto) i.value = (i.value.trim() + " " + texto).trim();
  vozEstado(""); i.scrollLeft = i.scrollWidth;
  nota(texto ? "Confira o texto e toque na seta para enviar." : erro, true);
}
async function vozToque() {
  if (voz.st === "gravando") { voz.rec.stop(); return; }
  if (voz.st || dBusy) return;
  if (!navigator.onLine) return nota("Sem internet para usar a voz. Dá para digitar.", true);
  calar(); const n = ++voz.n; vozEstado("pedindo"); nota("Permita o uso do microfone…");
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
    if (n !== voz.n) { stream.getTracks().forEach(t => t.stop()); return; }
    voz.stream = stream;
    const rec = voz.rec = new MediaRecorder(stream), partes = [];
    rec.ondataavailable = e => { if (e.data.size) partes.push(e.data); };
    rec.onstop = () => { if (n !== voz.n) return; vozSolta(); vozTexto(new Blob(partes, { type: rec.mimeType }), n); };
    rec.start(); vozEstado("gravando");
    const ini = Date.now(), passo = () => {
      const s = Math.floor((Date.now() - ini) / 1000);
      if (s >= VOZ_MAX) { clearInterval(voz.t); if (rec.state !== "inactive") rec.stop(); return; }
      nota(`Gravando 0:${String(s).padStart(2, "0")} de 0:${VOZ_MAX}. Toque no quadrado para parar.`);
    };
    passo(); voz.t = setInterval(passo, 250);
  } catch (e) {
    if (n !== voz.n) return;
    vozSolta(); vozEstado("");
    nota(e && e.name === "NotAllowedError" ? "O microfone está bloqueado. Libere nos ajustes do celular para este app."
      : e && e.name === "NotFoundError" ? "Não achei um microfone neste aparelho." : "Não consegui abrir o microfone. Dá para digitar.", true);
  }
}
if (DANANFER_IA && navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder && window.OfflineAudioContext) {
  $("dMic").hidden = false; $("dForm").classList.add("mic"); $("dMic").onclick = vozToque;
}
document.addEventListener("visibilitychange", () => { if (document.hidden) { calar(); if (voz.st === "gravando") vozCancela(); } });
renderVoo(); renderMala(); renderHoteis(); renderCarro(); renderObs(); renderMares(); renderRoteiro(); renderGastos();
{
  const h = location.hash.slice(1);
  showTab($("p-" + h) ? h : "home");
}

/* ---- sincronização entre os celulares (Firebase Realtime Database) ---- */
const LOCAL_KEYS = ["tab", "current", "maresSel", "wSel", "weather", "voosV"]; // só deste aparelho
const READ_ONLY = ["voos"]; // vem da nuvem e nunca é enviado (as regras do banco também bloqueiam)
const enc = s => encodeURIComponent(s).replace(/\./g, "%2E");
const synced = {};       // último valor conhecido na nuvem, por chave
var syncReady = false, syncTimer = null, syncBusy = false, pendingRender = false; // var: save() pode rodar antes desta linha
const syncUI = el("div", { id: "syncPill", textContent: "conectando…" });
document.body.append(syncUI);
const setSync = (t, ok) => { syncUI.textContent = t; syncUI.classList.toggle("ok", ok); };

function sharedMap() {
  const m = {};
  for (const k of Object.keys(state)) {
    if (LOCAL_KEYS.includes(k) || state[k] === undefined) continue;
    const v = state[k];
    if (v && typeof v === "object" && !Array.isArray(v)) {
      for (const c of Object.keys(v)) m[enc(k) + "|" + enc(c)] = JSON.stringify(v[c]);
    } else m[enc(k)] = JSON.stringify(v);
  }
  return m;
}
function applyKey(key, str) {
  const [k, c] = key.split("|").map(decodeURIComponent);
  let val; try { val = JSON.parse(str); } catch (e) { return; }
  if (c === undefined) state[k] = val;
  else { if (!state[k] || typeof state[k] !== "object" || Array.isArray(state[k])) state[k] = {}; state[k][c] = val; }
}
function rerenderAll() {
  const a = document.activeElement;
  if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.id !== "dInput") { pendingRender = true; return; }
  pendingRender = false;
  renderVoo(); renderPax(); renderMala(); renderHoteis(); renderCarro(); renderObs(); renderMares(); renderRoteiro(); renderGastos();
  if (state.tab === "home") renderHome();
}
document.addEventListener("focusout", () => setTimeout(() => { if (pendingRender) rerenderAll(); }, 150));

async function pushDirty() {
  if (!syncReady || syncBusy) return;
  const cur = sharedMap(), patch = {};
  for (const k in cur) if (!READ_ONLY.includes(k) && synced[k] !== cur[k]) patch[k] = cur[k];
  if (!Object.keys(patch).length) return;
  syncBusy = true; let ok = false;
  try {
    const r = await fetch(await Auth.dbUrl(), { method: "PATCH", body: JSON.stringify(patch) });
    if (!r.ok) throw new Error(r.status);
    Object.assign(synced, patch); ok = true; setSync("sincronizado", true);
  } catch (e) { setSync(/^Error: 40[13]$/.test(e) ? "sem permissão" : "sem conexão", false); }
  syncBusy = false;
  const c2 = sharedMap(); if (ok && Object.keys(c2).some(k => !READ_ONLY.includes(k) && synced[k] !== c2[k])) syncDirty();
}
function syncDirty() { clearTimeout(syncTimer); syncTimer = setTimeout(pushDirty, 500); }

async function pullRemote(first) {
  try {
    const r = await fetch(await Auth.dbUrl(), { cache: "no-store" });
    if (!r.ok) throw new Error(r.status);
    const remote = (await r.json()) || {};
    const cur = sharedMap();
    let changed = false;
    for (const k in remote) {
      if (LOCAL_KEYS.includes(decodeURIComponent(k.split("|")[0]))) continue;
      if (remote[k] === cur[k]) { synced[k] = remote[k]; continue; }
      const dirty = !first && !READ_ONLY.includes(k) && k in synced && synced[k] !== cur[k]; // edição local ainda não enviada: não sobrescreve
      if (dirty) continue;
      applyKey(k, remote[k]); synced[k] = remote[k]; changed = true;
    }
    if (changed) { localStorage.setItem(KEY, JSON.stringify(state)); rerenderAll(); }
    syncReady = true; setSync("sincronizado", true);
    pushDirty(); // envia o que só existe aqui (primeiro uso: semeia a nuvem)
  } catch (e) { setSync(/^Error: 40[13]$/.test(e) ? "sem permissão" : "sem conexão", false); }
}
let pullT = null;
const pullSoon = () => { clearTimeout(pullT); pullT = setTimeout(() => pullRemote(false), 300); };
// aviso em tempo real; o login vale 1 hora, então a conexão é refeita com um novo
async function openStream() {
  let es; const again = () => { es && es.close(); setTimeout(openStream, 20000); };
  try { es = new EventSource(await Auth.dbUrl()); } catch (e) { return again(); }
  es.addEventListener("put", pullSoon); es.addEventListener("patch", pullSoon);
  es.addEventListener("auth_revoked", again);
  es.onerror = () => { if (es.readyState === 2) again(); };
}
pullRemote(true).then(openStream);
setInterval(() => { if (!document.hidden) pullRemote(false); }, 30000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) pullRemote(false); });
window.addEventListener("online", () => pullRemote(false));
window.syncDirty = syncDirty;
