/* O Sul Catarinense — fallback para o site espelho.
   Se o site principal falhar (recurso essencial, sonda de saúde ou
   navegação via service worker), direciona ao espelho equivalente,
   preservando o caminho. No próprio espelho, não faz nada. */
(function () {
  "use strict";
  var ESPELHO = "https://o-sul-catarinense-46h.pages.dev";
  var OFICIAL = "musedevelopermit.github.io";
  var PREFIXO = "/o-sul-catarinense";
  if (location.hostname !== OFICIAL) return;

  function urlEspelho() {
    var caminho = location.pathname;
    if (caminho.indexOf(PREFIXO) === 0) caminho = caminho.slice(PREFIXO.length);
    if (!caminho) caminho = "/";
    return ESPELHO + caminho + location.search + location.hash;
  }

  /* Registra o service worker: nas próximas navegações, se o principal
     não responder, ele redireciona ao espelho equivalente. */
  if ("serviceWorker" in navigator) {
    var script = document.currentScript;
    var base = script && script.src ? script.src.replace(/assets\/espelho-fallback\.js.*$/, "") : location.href;
    navigator.serviceWorker.register(base + "sw.js").catch(function () {});
  }

  var redirecionando = false;
  function irParaEspelho() {
    if (redirecionando) return;
    redirecionando = true;
    location.replace(urlEspelho());
  }

  function espelhoAlcancavel() {
    return fetch(ESPELHO + "/robots.txt", { mode: "no-cors", cache: "no-store" })
      .then(function () { return true; })
      .catch(function () { return false; });
  }

  function mostrarAviso() {
    if (document.getElementById("aviso-espelho")) return;
    var aviso = document.createElement("div");
    aviso.id = "aviso-espelho";
    aviso.setAttribute("role", "alert");
    aviso.style.cssText = "position:fixed;left:0;right:0;bottom:0;z-index:9999;background:#0b3d2c;color:#fff;padding:12px 16px;font:15px/1.4 system-ui,sans-serif;text-align:center";
    aviso.innerHTML = 'O site principal está instável. <a style="color:#ffd75e;font-weight:700" href="' +
      urlEspelho() + '">Continuar no site espelho</a>';
    document.body.appendChild(aviso);
  }

  /* Falha de recurso essencial (folha de estilo) já carregado nesta página. */
  window.addEventListener("error", function (ev) {
    var alvo = ev.target;
    if (alvo && alvo.tagName === "LINK" && /stylesheet/i.test(alvo.rel || "")) {
      espelhoAlcancavel().then(function (ok) { if (ok) irParaEspelho(); else mostrarAviso(); });
    }
  }, true);

  /* Sonda de saúde: se o principal não responde mais e o espelho responde,
     direciona. Se ambos falham (ex.: leitor offline), só avisa. */
  function sonda() {
    var controle = ("AbortController" in window) ? new AbortController() : null;
    var timer = controle ? setTimeout(function () { controle.abort(); }, 6000) : null;
    fetch(PREFIXO + "/robots.txt", {
      cache: "no-store",
      signal: controle ? controle.signal : undefined
    }).then(function (r) {
      if (timer) clearTimeout(timer);
      if (!r.ok) throw new Error("http " + r.status);
    }).catch(function () {
      if (timer) clearTimeout(timer);
      espelhoAlcancavel().then(function (ok) { if (ok) irParaEspelho(); else mostrarAviso(); });
    });
  }
  if (document.readyState === "complete") sonda();
  else window.addEventListener("load", sonda);

  window.addEventListener("offline", mostrarAviso);

  /* Interceptação de cliques internos: verifica o destino original com
     timeout curto; se demorar/falhar, vai direto à mesma notícia no
     espelho. Se o oficial responde rápido, navegação normal. */
  document.addEventListener("click", function (ev) {
    if (ev.defaultPrevented || ev.button !== 0 || ev.metaKey || ev.ctrlKey ||
        ev.shiftKey || ev.altKey) return;
    var a = ev.target.closest ? ev.target.closest("a[href]") : null;
    if (!a || a.target === "_blank" || a.hasAttribute("download") ||
        a.hasAttribute("data-espelho")) return;
    var destino;
    try { destino = new URL(a.href, location.href); } catch (e) { return; }
    if (destino.hostname !== OFICIAL) return;
    if (destino.pathname === location.pathname && destino.hash) return;
    if (/\.(xml|jpg|jpeg|png|webp|svg|pdf|zip)$/i.test(destino.pathname)) return;

    ev.preventDefault();
    var caminho = destino.pathname;
    if (caminho.indexOf(PREFIXO) === 0) caminho = caminho.slice(PREFIXO.length);
    if (!caminho) caminho = "/";
    var espelhoDestino = ESPELHO + caminho + destino.search + destino.hash;
    var decidido = false;
    function decidir(url) {
      if (decidido) return;
      decidido = true;
      location.href = url;
    }
    var controle = ("AbortController" in window) ? new AbortController() : null;
    var timer = setTimeout(function () {
      if (controle) controle.abort();
      decidir(espelhoDestino);
    }, 2500);
    fetch(destino.href, {
      method: "HEAD",
      cache: "no-store",
      signal: controle ? controle.signal : undefined
    }).then(function (r) {
      clearTimeout(timer);
      decidir(r.ok || r.status < 500 ? destino.href : espelhoDestino);
    }).catch(function () {
      clearTimeout(timer);
      decidir(espelhoDestino);
    });
  });
})();
