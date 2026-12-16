/**
 * ============================================================================
 * MÓDULO DE FRETE E BUSCA DE CEP (ViaCEP + SuperFrete Ready) — shipping.js
 * ============================================================================
 */

window.ShippingModule = (function () {
  const REGION_PROFILES = {
    "0": { name: "Grande São Paulo", factor: 1.18, extraDays: 2 },
    "1": { name: "Interior de São Paulo", factor: 1.24, extraDays: 3 },
    "2": { name: "Rio de Janeiro / Espírito Santo", factor: 1.16, extraDays: 2 },
    "3": { name: "Minas Gerais", factor: 1.15, extraDays: 2 },
    "4": { name: "Bahia / Sergipe", factor: 0.90, extraDays: 0 },
    "5": { name: "Nordeste (PE / AL / PB / RN)", factor: 1.05, extraDays: 1 },
    "6": { name: "Norte / Nordeste (CE / PI / MA / PA / AM)", factor: 1.28, extraDays: 3 },
    "7": { name: "Centro-Oeste / DF / GO / MT / MS", factor: 1.22, extraDays: 2 },
    "8": { name: "Sul (PR / SC)", factor: 1.30, extraDays: 3 },
    "9": { name: "Rio Grande do Sul", factor: 1.38, extraDays: 4 }
  };

  function sanitizeCep(cep) {
    return String(cep || "").replace(/\D/g, "").slice(0, 8);
  }

  function formatCep(cep) {
    const digits = sanitizeCep(cep);
    return digits.length > 5 ? `${digits.slice(0, 5)}-${digits.slice(5)}` : digits;
  }

  function isValidCep(cep) {
    const digits = sanitizeCep(cep);
    return digits.length === 8 && !/^0{8}$/.test(digits);
  }

  function estimatePackage(cartSummary) {
    const cfg = window.StoreConfig.shipping;
    const netGrams = Math.max(50, Number(cartSummary?.totalWeightGrams || 0));
    const tareGrams = Number(cfg.packagingTareGrams || 120);
    const grossGrams = netGrams + tareGrams;
    const grossKg = Number((grossGrams / 1000).toFixed(3));
    const hasSpool = Boolean(cartSummary?.hasFullSpools);

    let width = 20, length = 20, height = 6;
    if (hasSpool) {
      width = 22;
      length = 22;
      height = Math.min(48, Math.max(9, Math.ceil(netGrams / 1000) * 8 + 2));
    } else if (netGrams <= 300) {
      width = 18; length = 22; height = 5;
    } else if (netGrams <= 800) {
      width = 22; length = 24; height = 8;
    } else {
      width = 24; length = 26; height = Math.min(35, 8 + Math.ceil(netGrams / 500) * 3);
    }

    return {
      netWeightGrams: netGrams,
      grossWeightGrams: grossGrams,
      weightKg: grossKg,
      dimensions: { width, height, length },
      dimensionsLabel: `${length} × ${width} × ${height} cm`
    };
  }

  function buildSuperFretePayload(destinationCep, cartSummary) {
    const cfg = window.StoreConfig.shipping;
    const pkg = estimatePackage(cartSummary);
    return {
      from: { postal_code: sanitizeCep(cfg.originCep) },
      to: { postal_code: sanitizeCep(destinationCep) },
      services: cfg.services.map((s) => s.code).join(","),
      options: {
        own_hand: false,
        receipt: false,
        insurance_value: Number(cartSummary?.subtotal || 0),
        use_insurance_value: false
      },
      package: {
        height: pkg.dimensions.height,
        width: pkg.dimensions.width,
        length: pkg.dimensions.length,
        weight: pkg.weightKg
      }
    };
  }

  /**
   * Consulta endereço automaticamente via ViaCEP (com fallback silencioso se offline).
   */
  async function fetchAddressByCep(cep) {
    const digits = sanitizeCep(cep);
    if (!isValidCep(digits)) return { ok: false };

    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 3500) : null;

    try {
      const resp = await fetch(`https://viacep.com.br/ws/${digits}/json/`, {
        signal: controller ? controller.signal : undefined
      });
      if (timer) clearTimeout(timer);
      if (!resp.ok) return { ok: false };
      const data = await resp.json();
      if (data.erro) return { ok: false, notFound: true };
      return {
        ok: true,
        street: data.logradouro || "",
        neighborhood: data.bairro || "",
        city: data.localidade || "",
        state: data.uf || ""
      };
    } catch (e) {
      if (timer) clearTimeout(timer);
      return { ok: false };
    }
  }

  function estimateQuote(destinationCep, cartSummary) {
    const cfg = window.StoreConfig.shipping;
    const destDigits = sanitizeCep(destinationCep);
    const originDigits = sanitizeCep(cfg.originCep);
    const pkg = estimatePackage(cartSummary);

    const regionPrefix = destDigits.charAt(0);
    const profile = REGION_PROFILES[regionPrefix] || {
      name: "Brasil",
      factor: 1.2,
      extraDays: 2
    };

    const originPrefixNum = Number(originDigits.charAt(0)) || 4;
    const destPrefixNum = Number(regionPrefix) || 0;
    const prefixDiff = Math.abs(originPrefixNum - destPrefixNum);
    const weightBillableKg = Math.max(0.3, pkg.weightKg);

    const freeMin = Number(cfg.freeShippingMinSubtotal || 0);
    const freePacEligible = freeMin > 0 && Number(cartSummary?.subtotal || 0) >= freeMin;

    const quotes = cfg.services.map((service) => {
      const rawPrice =
        (service.basePrice + weightBillableKg * service.pricePerKg) * profile.factor +
        prefixDiff * 0.4;
      const price = service.id === "pac" && freePacEligible ? 0 : Number(rawPrice.toFixed(2));
      const minDays = service.minDaysBase + profile.extraDays;
      const maxDays = service.maxDaysBase + profile.extraDays + (weightBillableKg > 3 ? 1 : 0);

      return {
        id: service.id,
        code: service.code,
        name: service.name,
        carrier: service.carrier,
        description: service.description,
        price,
        minDays,
        maxDays,
        deadlineLabel: `${minDays} a ${maxDays} dias úteis`
      };
    });

    return {
      ok: true,
      originCep: cfg.originCep,
      originCity: cfg.originCity,
      destinationCep: formatCep(destDigits),
      regionName: profile.name,
      packageInfo: pkg,
      superFretePayloadPreview: buildSuperFretePayload(destDigits, cartSummary),
      quotes
    };
  }

  async function fetchSuperFreteViaBackend(payload) {
    const endpoint = window.StoreConfig.shipping.backendEndpoint;
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    if (!response.ok) throw new Error("Falha ao consultar frete.");
    return response.json();
  }

  async function calculateShipping({ destinationCep, cartSummary }) {
    if (!isValidCep(destinationCep)) {
      return { ok: false, message: "Informe um CEP válido com 8 dígitos." };
    }
    if (!cartSummary || cartSummary.totalWeightGrams <= 0) {
      return { ok: false, message: "Adicione itens ao carrinho para calcular o frete." };
    }

    if (window.StoreConfig.shipping.mode === "SUPERFRETE_BACKEND") {
      return fetchSuperFreteViaBackend(buildSuperFretePayload(destinationCep, cartSummary));
    }

    await new Promise((resolve) => setTimeout(resolve, 200));
    return estimateQuote(destinationCep, cartSummary);
  }

  return {
    sanitizeCep,
    formatCep,
    isValidCep,
    estimatePackage,
    buildSuperFretePayload,
    fetchAddressByCep,
    calculateShipping
  };
})();
