/* Porta de entrada: o app (app.js) só é carregado depois do login.
   Usa a API REST do Firebase Auth. A chave abaixo NÃO é secreta: quem protege os dados são as regras do banco. */
const FB_KEY = "AIzaSyDQr1r4izO_3UVkM6MeZZ3l_B18ZiuSLNY";
const DB_URL = "https://recife-mar27-viagem-default-rtdb.firebaseio.com/trip";
const AUTH_API = "https://identitytoolkit.googleapis.com/v1/accounts:";
const TOKEN_API = "https://securetoken.googleapis.com/v1/token";
const DATA_KEY = "viagem-recife-v1", SESSION_KEY = "viagem-recife-sessao";
const NEEDED = ["voos", "days", "hoteis", "gastos", "obs", "carro|empresa"]; // sem isto o app não abre

const Auth = (() => {
  let s = null, refreshing = null;
  try { s = JSON.parse(localStorage.getItem(SESSION_KEY) || "null"); } catch (e) {}
  const store = v => { s = v; localStorage.setItem(SESSION_KEY, JSON.stringify(v)); };
  const wipe = () => { s = null; localStorage.removeItem(SESSION_KEY); localStorage.removeItem(DATA_KEY); };
  async function call(url, body, form) {
    const r = await fetch(url + "?key=" + encodeURIComponent(FB_KEY), { method: "POST",
      headers: { "Content-Type": form ? "application/x-www-form-urlencoded" : "application/json", ...(body.requestType ? { "X-Firebase-Locale": "pt-BR" } : {}) },
      body: form ? new URLSearchParams(body) : JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error((j.error && j.error.message) || "HTTP " + r.status), { api: true });
    return j;
  }
  async function refresh() {
    const old = s;
    try {
      const j = await call(TOKEN_API, { grant_type: "refresh_token", refresh_token: old.refresh }, true);
      if (!s) throw new Error("saiu"); // saiu da conta enquanto renovava
      store({ ...old, refresh: j.refresh_token, token: j.id_token, exp: Date.now() + j.expires_in * 1000 });
      return s.token;
    } catch (e) {
      // conta removida, desativada ou senha trocada: apaga os dados deste aparelho
      if (e.api && /TOKEN_EXPIRED|USER_DISABLED|USER_NOT_FOUND|INVALID_REFRESH_TOKEN/.test(e.message)) { wipe(); location.reload(); }
      throw e;
    }
  }
  return {
    get on() { return !!s; }, get email() { return s ? s.email : ""; }, wipe,
    async login(email, senha) {
      const j = await call(AUTH_API + "signInWithPassword", { email, password: senha, returnSecureToken: true });
      store({ email: j.email, refresh: j.refreshToken, token: j.idToken, exp: Date.now() + j.expiresIn * 1000 });
    },
    reset: email => call(AUTH_API + "sendOobCode", { requestType: "PASSWORD_RESET", email }),
    // link do e-mail: sem senha só confere o código; com senha, grava a nova
    useCode: (oobCode, newPassword) => call(AUTH_API + "resetPassword", newPassword ? { oobCode, newPassword } : { oobCode }),
    async token() {
      if (!s) throw new Error("sem login");
      if (s.exp - Date.now() > 60000) return s.token;
      return refreshing || (refreshing = refresh().finally(() => { refreshing = null; }));
    },
    async dbUrl() { return DB_URL + ".json?auth=" + encodeURIComponent(await Auth.token()); },
    logout() { wipe(); location.reload(); }
  };
})();

(() => {
  const $ = id => document.getElementById(id);
  const msg = (t, ok) => { $("lgMsg").textContent = t; $("lgMsg").className = ok ? "ok" : ""; };
  const localData = () => { try { return JSON.parse(localStorage.getItem(DATA_KEY) || "null"); } catch (e) { return null; } };
  let started = false;
  function startApp() {
    if (started) return; started = true;
    const sc = document.createElement("script"); sc.src = "app.js";
    sc.onload = () => { $("lgWho").textContent = Auth.email; $("lgOut").onclick = () => { if (confirm("Sair da conta neste aparelho?")) Auth.logout(); }; document.body.classList.remove("locked"); };
    sc.onerror = () => { started = false; msg("Não consegui abrir o app. Verifique a internet e tente de novo."); };
    document.body.append(sc);
  }
  async function download() { // primeira carga: baixa tudo da nuvem para este aparelho
    const r = await fetch(await Auth.dbUrl(), { cache: "no-store" });
    if (r.status === 401 || r.status === 403) { Auth.wipe(); throw new Error("SEM_PERMISSAO"); }
    if (!r.ok) throw new Error("HTTP " + r.status);
    const remote = (await r.json()) || {}, st = {};
    if (NEEDED.some(k => !(k in remote))) throw new Error("SEM_DADOS");
    for (const key in remote) {
      const [k, c] = key.split("|").map(decodeURIComponent), v = JSON.parse(remote[key]);
      if (c === undefined) st[k] = v; else (st[k] = st[k] || {})[c] = v;
    }
    st.tab = "home"; st.current = 0;
    localStorage.setItem(DATA_KEY, JSON.stringify(st));
  }
  const explain = e => {
    const m = String(e && e.message);
    if (/INVALID_LOGIN_CREDENTIALS|EMAIL_NOT_FOUND|INVALID_PASSWORD|INVALID_EMAIL/.test(m)) return "E-mail ou senha incorretos.";
    if (/OOB_CODE/.test(m)) return "Este link venceu ou já foi usado. Escreva seu e-mail e toque em “Esqueci minha senha” para receber outro.";
    if (/WEAK_PASSWORD|PASSWORD_DOES_NOT/.test(m)) return "Senha fraca. Use pelo menos 8 caracteres.";
    if (/TOO_MANY_ATTEMPTS/.test(m)) return "Muitas tentativas. Espere alguns minutos e tente de novo.";
    if (/USER_DISABLED/.test(m)) return "Esta conta está desativada.";
    if (/API key|API_KEY/i.test(m)) return "O login ainda não foi configurado (chave do Firebase).";
    if (/SEM_PERMISSAO/.test(m)) return "Esta conta não tem acesso à viagem.";
    if (/SEM_DADOS/.test(m)) return "Os dados da viagem não foram encontrados na nuvem.";
    return "Sem conexão. Verifique a internet e tente de novo.";
  };
  // chegou pelo link "criar nova senha" do e-mail
  const q = new URLSearchParams(location.search.replace(/&amp;/g, "&"));
  let code = q.get("mode") === "resetPassword" ? q.get("oobCode") : null;
  function resetMode(on) {
    $("lgSub").textContent = on ? "Crie sua senha (mínimo 8 caracteres)" : "Entre para ver a viagem";
    $("lgPassL").textContent = on ? "Nova senha" : "Senha"; $("lgGo").textContent = on ? "Salvar e entrar" : "Entrar";
    $("lgPass").autocomplete = on ? "new-password" : "current-password"; $("lgPass").minLength = on ? 8 : 0;
    $("lgEmail").readOnly = on; $("lgReset").hidden = on;
    if (!on) code = null;
  }
  async function startReset() {
    history.replaceState(null, "", location.pathname); // tira o código do endereço
    resetMode(true); $("lgGo").disabled = true; msg("Conferindo o link…", true);
    try { $("lgEmail").value = (await Auth.useCode(code)).email; msg(""); }
    catch (err) { const t = explain(err); if (/OOB_CODE/.test(err.message)) resetMode(false); msg(t); }
    $("lgGo").disabled = false;
  }
  $("lgForm").onsubmit = async e => {
    e.preventDefault();
    if (code && $("lgPass").value.length < 8) return msg("Use pelo menos 8 caracteres.");
    $("lgGo").disabled = true; msg(code ? "Salvando…" : "Entrando…", true);
    try { if (code) { const r = await Auth.useCode(code, $("lgPass").value); $("lgEmail").value = r.email; resetMode(false); }
      await Auth.login($("lgEmail").value.trim(), $("lgPass").value); await download(); $("lgPass").value = ""; msg(""); startApp(); }
    catch (err) { msg(explain(err)); }
    $("lgGo").disabled = false;
  };
  $("lgReset").onclick = async () => {
    const m = $("lgEmail").value.trim(); if (!m) return msg("Escreva seu e-mail acima e toque de novo.");
    try { await Auth.reset(m); msg("Se este e-mail tiver acesso, o link para criar uma nova senha chega em instantes.", true); }
    catch (err) { /EMAIL_NOT_FOUND/.test(err.message) ? msg("Se este e-mail tiver acesso, o link para criar uma nova senha chega em instantes.", true) : msg(explain(err)); }
  };
  // saiu em outra aba: tranca esta também
  addEventListener("storage", e => { if (e.key === SESSION_KEY && !e.newValue) location.reload(); });
  if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});

  if (code) startReset();
  else if (!Auth.on) Auth.wipe(); // sem login: apaga dados deixados pela versão antiga
  else if ((localData() || {}).voos) startApp(); // já entrou antes: abre mesmo sem internet
  else { msg("Carregando…", true); download().then(() => { msg(""); startApp(); }).catch(err => msg(explain(err))); }
})();
