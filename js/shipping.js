/**
 * ============================================================================
 * MÓDULO DE FRETE E CONSULTA VIACEP — shipping.js
 * ============================================================================
 * - Calcula estimativa por CEP (PAC, SEDEX e Entrega Local Salvador/RMS)
 * - Aplica Frete Grátis automaticamente acima do valor mínimo configurado
 * - Consulta endereço via ViaCEP (https://viacep.com.br) no checkout
 * - Preparado para integração futura com proxy backend da SuperFrete/Melhor Envio
 */

window.ShippingModule = (function () {
  const REGION_PROFILES = {
    "0": { name: "Grande São Paulo", factor: 1.22, extraDays: 2 },
    "1": { name: "Interior de São Paulo", factor: 1.28, extraDays: 3 },
    "2": { name: "Rio de Janeiro / Espírito Santo", factor: 1.18, extraDays: 2 },
    "3": { name: "Minas Gerais", factor: 1.16, extraDays: 2 },
    "4": { name: "Bahia / Sergipe", factor: 0.72, extraDays: 0 },
    "5": { name: "Nordeste (PE / AL / PB / RN)", factor: 0.96, extraDays: 1 },
    "6": { name: "Norte / Nordeste (CE / PI / MA / PA / AM)", factor: 1.25, extraDays: 3 },
    "7": { name: "Centro-Oeste / DF / GO / MT / MS", factor: 1.20, extraDays: 2 },
    "8": { name: "Sul (PR / SC)", factor: 1.32, extraDays: 3 },
    "9": { name: "Rio Grande do Sul", factor: 1.38, extraDays: 4 }
  };

  function sanitizeCep(cep) {
    return String(cep || "").replace(/\D/g, "").slice(0, 8);
  }

  function formatCep(cep) {
    const digits = sanitizeCep(cep);
    if (digits.length > 5) {
      return `${digits.slice(0, 5)}-${digits.slice(5)}`;
    }
    return digits;
  }

  function isValidCep(cep) {
    const digits = sanitizeCep(cep);
    return digits.length === 8 && !/^0{8}$/.test(digits);
  }

  function getFreeShippingStatus(subtotal) {
    const threshold = Number(window.StoreConfig.shipping.freeShippingThreshold || 0);
    const sub = Number(subtotal || 0);
    if (threshold <= 0) {
      return { enabled: false, unlocked: false, remaining: 0, progressPct: 0, threshold: 0 };
    }
    const remaining = Math.max(0, Number((threshold - sub).toFixed(2)));
    const progressPct = Math.min(100, Math.round((sub / threshold) * 100));
    return {
      enabled: true,
      unlocked: sub >= threshold,
      remaining,
      progressPct,
      threshold
    };
  }

  function estimatePackage(cartSummary) {
    const cfg = window.StoreConfig.shipping;
    const netGrams = Math.max(50, Number(cartSummary?.totalWeightGrams || 0));
    const tareGrams = Number(cfg.packagingTareGrams || 120);
    const grossGrams = netGrams + tareGrams;
    const grossKg = Number((grossGrams / 1000).toFixed(3));
    const hasSpool = Boolean(cartSummary?.hasFullSpools);

    let width = 20;
    let length = 20;
    let height = 6;

    if (hasSpool) {
      width = 22;
      length = 22;
      height = Math.min(48, Math.max(9, Math.ceil(netGrams / 1000) * 8 + 2));
    } else if (netGrams <= 300) {
      width = 18;
      length = 22;
      height = 5;
    } else if (netGrams <= 800) {
      width = 22;
      length = 24;
      height = 8;
    } else {
      width = 24;
      length = 26;
      height = Math.min(35, 8 + Math.ceil(netGrams / 500) * 3);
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

  function computeQuote(destinationCep, cartSummary) {
    const cfg = window.StoreConfig.shipping;
    const destDigits = sanitizeCep(destinationCep);
    const originDigits = sanitizeCep(cfg.originCep);
    const pkg = estimatePackage(cartSummary);
    const freeStatus = getFreeShippingStatus(cartSummary?.subtotal || 0);

    const regionPrefix = destDigits.charAt(0);
    const isSalvadorLocal = destDigits.startsWith("40") || destDigits.startsWith("41") || destDigits.startsWith("42");
    const profile = REGION_PROFILES[regionPrefix] || {
      name: "Brasil",
      factor: 1.2,
      extraDays: 2
    };

    const originPrefixNum = Number(originDigits.charAt(0)) || 4;
    const destPrefixNum = Number(regionPrefix) || 0;
    const prefixDiff = Math.abs(originPrefixNum - destPrefixNum);
    const weightBillableKg = Math.max(0.3, pkg.weightKg);

    const quotes = [];

    if (isSalvadorLocal) {
      const localPrice = freeStatus.unlocked ? 0 : Number((12.90 + Math.max(0, weightBillableKg - 1) * 3.5).toFixed(2));
      quotes.push({
        id: "local-ssa",
        code: "local",
        name: freeStatus.unlocked ? "Entrega Expressa Salvador (Grátis)" : "Entrega Expressa Salvador",
        carrier: "Envio Local",
        description: "Envio em até 24h úteis para Salvador e região",
        price: localPrice,
        isFree: freeStatus.unlocked,
        minDays: 1,
        maxDays: 2,
        deadlineLabel: "1 a 2 dias úteis"
      });
    }

    cfg.services.forEach((service) => {
      const rawPrice =
        (service.basePrice + weightBillableKg * service.pricePerKg) * profile.factor +
        prefixDiff * 0.45;
      const isPacFree = service.id === "pac" && freeStatus.unlocked;
      const price = isPacFree ? 0 : Number(rawPrice.toFixed(2));
      const minDays = isSalvadorLocal
        ? Math.max(1, service.minDaysBase - 2)
        : service.minDaysBase + profile.extraDays;
      const maxDays = isSalvadorLocal
        ? Math.max(2, service.maxDaysBase - 3)
        : service.maxDaysBase + profile.extraDays + (weightBillableKg > 3 ? 1 : 0);

      quotes.push({
        id: service.id,
        code: service.code,
        name: isPacFree ? `${service.name} (Frete Grátis)` : service.name,
        carrier: service.carrier,
        description: service.description,
        price,
        isFree: isPacFree,
        minDays,
        maxDays,
        deadlineLabel: `${minDays} a ${maxDays} dias úteis`
      });
    });

    return {
      ok: true,
      originCep: cfg.originCep,
      originCity: cfg.originCity,
      destinationCep: formatCep(destDigits),
      regionName: isSalvadorLocal ? "Salvador e Região" : profile.name,
      packageInfo: pkg,
      freeShippingUnlocked: freeStatus.unlocked,
      quotes,
      note: "Estimativa calculada para o CEP e peso da sua paleta. O prazo começa a contar após a confirmação do pagamento."
    };
  }

  /**
   * Consulta gratuita ViaCEP para preencher endereço automaticamente no checkout.
   * Falha silenciosamente caso esteja offline ou o CEP não exista.
   */
  async function lookupAddressByCep(cep) {
    const digits = sanitizeCep(cep);
    if (!isValidCep(digits)) return null;
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3500);
      const res = await fetch(`https://viacep.com.br/ws/${digits}/json/`, {
        signal: controller.signal
      });
      clearTimeout(timeout);
      if (!res.ok) return null;
      const data = await res.json();
      if (!data || data.erro) return null;
      return {
        street: data.logradouro || "",
        neighborhood: data.bairro || "",
        city: data.localidade || "",
        state: data.uf || ""
      };
    } catch (e) {
      return null;
    }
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
      return { ok: false, message: "Informe um CEP válido com 8 dígitos (ex: 41820-020)." };
    }
    if (!cartSummary || cartSummary.totalWeightGrams <= 0) {
      return { ok: false, message: "Adicione itens ao carrinho antes de calcular o frete." };
    }

    if (window.StoreConfig.shipping.mode === "SUPERFRETE_BACKEND") {
      return fetchSuperFreteViaBackend(buildSuperFretePayload(destinationCep, cartSummary));
    }

    await new Promise((resolve) => setTimeout(resolve, 200));
    return computeQuote(destinationCep, cartSummary);
  }

  return {
    sanitizeCep,
    formatCep,
    isValidCep,
    getFreeShippingStatus,
    estimatePackage,
    buildSuperFretePayload,
    lookupAddressByCep,
    calculateShipping
  };
})();
