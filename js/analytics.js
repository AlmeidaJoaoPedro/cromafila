/**
 * ============================================================================
 * ANALYTICS E REMARKETING (GA4 + META PIXEL) — analytics.js
 * ============================================================================
 * Ativa automaticamente quando os IDs forem preenchidos em js/config.js.
 * Sem IDs configurados, opera em modo silencioso sem gerar erros no console.
 */

window.AnalyticsModule = (function () {
  let gaReady = false;
  let fbReady = false;

  function init() {
    const cfg = window.StoreConfig?.analytics || {};
    const gaId = String(cfg.ga4MeasurementId || "").trim();
    const fbId = String(cfg.metaPixelId || "").trim();

    if (gaId && /^G-[A-Z0-9]+$/i.test(gaId)) {
      window.dataLayer = window.dataLayer || [];
      window.gtag = function () {
        window.dataLayer.push(arguments);
      };
      window.gtag("js", new Date());
      window.gtag("config", gaId);

      const s = document.createElement("script");
      s.async = true;
      s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`;
      document.head.appendChild(s);
      gaReady = true;
    }

    if (fbId && /^\d+$/.test(fbId)) {
      (function (f, b, e, v, n, t, s) {
        if (f.fbq) return;
        n = f.fbq = function () {
          n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments);
        };
        if (!f._fbq) f._fbq = n;
        n.push = n;
        n.loaded = true;
        n.version = "2.0";
        n.queue = [];
        t = b.createElement(e);
        t.async = true;
        t.src = v;
        s = b.getElementsByTagName(e)[0];
        s.parentNode.insertBefore(t, s);
      })(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");

      window.fbq("init", fbId);
      window.fbq("track", "PageView");
      fbReady = true;
    }
  }

  function track(eventName, params = {}) {
    if (gaReady && typeof window.gtag === "function") {
      window.gtag("event", eventName, { currency: "BRL", ...params });
    }
    if (fbReady && typeof window.fbq === "function") {
      const fbMap = {
        add_to_cart: "AddToCart",
        begin_checkout: "InitiateCheckout",
        add_payment_info: "AddPaymentInfo",
        generate_pix_order: "AddPaymentInfo"
      };
      const fbEvt = fbMap[eventName];
      if (fbEvt) {
        window.fbq("track", fbEvt, { currency: "BRL", value: params.value || 0 });
      }
    }
  }

  document.addEventListener("DOMContentLoaded", init);
  return { track };
})();
