/*! coi-serviceworker v0.1.7 - Guido Zuidhof and contributors, licensed under MIT (adapted for RetroPad) */
let coepCredentialless = false;
if (typeof window === "undefined") {
  self.addEventListener("install", () => self.skipWaiting());
  self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

  self.addEventListener("message", (ev) => {
    if (!ev.data) return;
    if (ev.data.type === "deregister") {
      self.registration
        .unregister()
        .then(() => self.clients.matchAll())
        .then((clients) => {
          clients.forEach((client) => client.navigate(client.url));
        });
    } else if (ev.data.type === "coepCredentialless") {
      coepCredentialless = ev.data.value;
    }
  });

  self.addEventListener("fetch", function (event) {
    const r = event.request;
    if (r.cache === "only-if-cached" && r.mode !== "same-origin") {
      return;
    }

    const request = (coepCredentialless && r.mode === "no-cors")
      ? new Request(r, { credentials: "omit" })
      : r;

    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.status === 0) {
            return response;
          }

          const newHeaders = new Headers(response.headers);
          newHeaders.set(
            "Cross-Origin-Embedder-Policy",
            coepCredentialless ? "credentialless" : "require-corp"
          );
          if (!coepCredentialless) {
            newHeaders.set("Cross-Origin-Resource-Policy", "cross-origin");
          }
          newHeaders.set("Cross-Origin-Opener-Policy", "same-origin");

          return new Response(response.body, {
            status: response.status,
            statusText: response.statusText,
            headers: newHeaders
          });
        })
        .catch((e) => console.error(e))
    );
  });
} else {
  (() => {
    const reloadedBySelf = window.sessionStorage.getItem("coiReloadedBySelf");
    window.sessionStorage.removeItem("coiReloadedBySelf");

    if (window.crossOriginIsolated) return;
    if (!window.isSecureContext) return;
    if (!("serviceWorker" in navigator)) return;

    const currentScript = document.currentScript;
    const swUrl = currentScript ? currentScript.src : "coi-serviceworker.js";
    const ua = navigator.userAgent || "";
    const isAppleWebKit = /iPad|iPhone|iPod/i.test(ua) || (/Safari/i.test(ua) && !/Chrome|Chromium|Edg|OPR/i.test(ua));
    const useCredentialless = !isAppleWebKit;

    navigator.serviceWorker.register(swUrl).then(
      (registration) => {
        const triggerReload = () => {
          if (reloadedBySelf) return;
          window.sessionStorage.setItem("coiReloadedBySelf", "reload");
          window.location.reload();
        };

        if (registration.active && !navigator.serviceWorker.controller) {
          triggerReload();
        } else if (registration.installing) {
          registration.installing.addEventListener("statechange", function () {
            if (this.state === "activated") {
              triggerReload();
            }
          });
        }
        if (navigator.serviceWorker.controller) {
          navigator.serviceWorker.controller.postMessage({
            type: "coepCredentialless",
            value: useCredentialless
          });
        }
      },
      (err) => {
        console.warn("coi-serviceworker registration failed:", err);
      }
    );
  })();
}
