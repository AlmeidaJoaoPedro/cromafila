/**
 * ============================================================================
 * MÓDULO DE SIMULAÇÃO DE FRETE (PREPARADO PARA SUPERFRETE) — shipping.js
 * ============================================================================
 * IMPORTANTE:
 *  - Neste protótipo front-end, NÃO realizamos chamadas reais à API SuperFrete.
 *  - A API oficial da SuperFrete exige token de autenticação Bearer, que NUNCA
 *    deve ficar exposto no JavaScript do navegador.
 *  - Em produção, substitua o modo SIMULATION por uma chamada ao seu backend
 *    seguro usando a função preparada `fetchSuperFreteViaBackend(payload)`.
 */

window.ShippingModule = (function () {
  const REGION_PROFILES = {
    "0": { name: "Grande São Paulo", factor: 0.92, extraDays: 0 },
    "1": { name: "Interior de São Paulo", factor: 1.0, extraDays: 1 },
    "2": { name: "Rio de Janeiro / Espírito Santo", factor: 1.12, extraDays: 1 },
    "3": { name: "Minas Gerais", factor: 1.10, extraDays: 1 },
    "4": { name: "Bahia / Sergipe", factor: 1.38, extraDays: 3 },
    "5": { name: "Nordeste (PE / AL / PB / RN)", factor: 1.45, extraDays: 4 },
    "6": { name: "Norte / Nordeste (CE / PI / MA / PA / AM)", factor: 1.62, extraDays: 5 },
    "7": { name: "Centro-Oeste / DF / GO / MT / MS", factor: 1.24, extraDays: 2 },
    "8": { name: "Sul (PR / SC)", factor: 1.15, extraDays: 1 },
    "9": { name: "Rio Grande do Sul", factor: 1.26, extraDays: 2 }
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
    if (digits.length !== 8) return false;
    // Rejeita CEPs obviamente inválidos (ex: 00000000)
    if (/^0{8}$/.test(digits)) return false;
    return true;
  }

  /**
   * Estima dimensões (cm) e peso bruto (g) da embalagem com base nos itens do carrinho.
   */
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
      const spoolHeight = Math.min(48, Math.max(9, Math.ceil(netGrams / 1000) * 8 + 2));
      width = 22;
      length = 22;
      height = spoolHeight;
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
      dimensions: {
        width,
        height,
        length
      },
      dimensionsLabel: `${length} × ${width} × ${height} cm`
    };
  }

  /**
   * Constrói o payload padrão compatível com a futura API da SuperFrete.
   */
  function buildSuperFretePayload(destinationCep, cartSummary) {
    const cfg = window.StoreConfig.shipping;
    const pkg = estimatePackage(cartSummary);

    return {
      from: {
        postal_code: sanitizeCep(cfg.originCep)
      },
      to: {
        postal_code: sanitizeCep(destinationCep)
      },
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
   * Simulação determinística de frete (PAC e SEDEX) sem chamadas externas.
   */
  function simulateQuote(destinationCep, cartSummary) {
    const cfg = window.StoreConfig.shipping;
    const destDigits = sanitizeCep(destinationCep);
    const originDigits = sanitizeCep(cfg.originCep);
    const pkg = estimatePackage(cartSummary);

    const regionPrefix = destDigits.charAt(0);
    const profile = REGION_PROFILES[regionPrefix] || {
      name: "Brasil (Região Padrão)",
      factor: 1.2,
      extraDays: 2
    };

    // Pequeno ajuste determinístico pela distância numérica do prefixo
    const originPrefixNum = Number(originDigits.charAt(0)) || 0;
    const destPrefixNum = Number(regionPrefix) || 0;
    const prefixDiff = Math.abs(originPrefixNum - destPrefixNum);
    const weightBillableKg = Math.max(0.3, pkg.weightKg);

    const quotes = cfg.services.map((service) => {
      const rawPrice =
        (service.basePrice + weightBillableKg * service.pricePerKg) * profile.factor +
        prefixDiff * 0.45;
      const price = Number(rawPrice.toFixed(2));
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
        deadlineLabel: `${minDays} a ${maxDays} dias úteis`,
        isSimulation: true
      };
    });

    return {
      ok: true,
      isSimulation: true,
      originCep: cfg.originCep,
      originCity: cfg.originCity,
      destinationCep: formatCep(destDigits),
      regionName: profile.name,
      packageInfo: pkg,
      superFretePayloadPreview: buildSuperFretePayload(destDigits, cartSummary),
      quotes,
      disclaimer:
        "Simulação demonstrativa: valores e prazos são estimativas fictícias. A cotação oficial via SuperFrete será integrada em backend seguro."
    };
  }

  /**
   * [ESTRUTURA PREPARADA PARA PRODUÇÃO]
   * Chamada futura para proxy backend autenticado da SuperFrete.
   * Nunca exponha o token da SuperFrete diretamente no front-end.
   */
  async function fetchSuperFreteViaBackend(payload) {
    const endpoint = window.StoreConfig.shipping.backendEndpoint;
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    if (!response.ok) {
      throw new Error("Falha ao consultar serviço de frete no servidor.");
    }
    return response.json();
  }

  /**
   * Ponto de entrada principal usado pela interface do Checkout.
   */
  async function calculateShipping({ destinationCep, cartSummary }) {
    if (!isValidCep(destinationCep)) {
      return {
        ok: false,
        message: "Informe um CEP válido com 8 dígitos (ex: 01310-100)."
      };
    }

    if (!cartSummary || cartSummary.totalWeightGrams <= 0) {
      return {
        ok: false,
        message: "Adicione itens ao carrinho antes de calcular o frete."
      };
    }

    const mode = window.StoreConfig.shipping.mode;

    if (mode === "SUPERFRETE_BACKEND") {
      const payload = buildSuperFretePayload(destinationCep, cartSummary);
      return fetchSuperFreteViaBackend(payload);
    }

    // Simula leve latência realista de rede (260ms) para melhor feedback visual
    await new Promise((resolve) => setTimeout(resolve, 260));
    return simulateQuote(destinationCep, cartSummary);
  }

  return {
    sanitizeCep,
    formatCep,
    isValidCep,
    estimatePackage,
    buildSuperFretePayload,
    calculateShipping
  };
})();
