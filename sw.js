/* O Sul Catarinense — service worker de fallback para o espelho.
   Navegação rede-primeiro: se o site principal cair/não responder,
   redireciona ao espelho equivalente preservando o caminho.
   No próprio espelho, não intercepta nada (sem loop). Sem cache de
   páginas: layout e conteúdo sempre frescos da rede. */
"use strict";
var ESPELHO = "https://o-sul-catarinense-46h.pages.dev";
var OFICIAL = "musedevelopermit.github.io";
var PREFIXO = "/o-sul-catarinense";

self.addEventListener("install", function (ev) { self.skipWaiting(); });
self.addEventListener("activate", function (ev) {
  ev.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", function (ev) {
  var url = new URL(ev.request.url);
  if (url.hostname !== OFICIAL) return;            /* espelho/outros: passa direto */
  if (ev.request.mode !== "navigate") return;      /* só navegação de página */
  if (ev.request.method !== "GET") return;

  var caminho = url.pathname;
  if (caminho.indexOf(PREFIXO) === 0) caminho = caminho.slice(PREFIXO.length);
  if (!caminho) caminho = "/";
  var destino = ESPELHO + caminho + url.search;

  ev.respondWith(
    Promise.race([
      fetch(ev.request),
      new Promise(function (_, rejeita) {
        setTimeout(function () { rejeita(new Error("timeout")); }, 8000);
      })
    ]).then(function (resposta) {
      if (resposta && resposta.status >= 500) return Response.redirect(destino, 302);
      return resposta;
    }).catch(function () {
      return Response.redirect(destino, 302);
    })
  );
});
