/**
 * ============================================================================
 * MÓDULO DE CATÁLOGO, ESTOQUE E PRECIFICAÇÃO PROGRESSIVA — catalog.js
 * ============================================================================
 * Fonte única de dados para:
 *  - Experimente as Cores
 *  - Monte seu Kit
 *  - Filamentos de 1 kg
 */

window.CatalogModule = (function () {
  const getConfig = () => window.StoreConfig;

  function formatBRL(value) {
    return Number(value || 0).toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL"
    });
  }

  function formatWeight(grams) {
    const g = Number(grams || 0);
    if (g >= 1000) {
      const kg = g / 1000;
      const formatted = Number.isInteger(kg)
        ? String(kg)
        : kg.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
      return `${formatted} kg`;
    }
    return `${g} g`;
  }

  function getColors() {
    return getConfig().catalog;
  }

  function getColorById(id) {
    return getConfig().catalog.find((c) => c.id === id) || null;
  }

  function getMaterialInfo(materialId = "PLA") {
    return getConfig().materials[materialId] || getConfig().materials.PLA;
  }

  function getWeightOptions() {
    return getConfig().weightOptions;
  }

  function getPricingTable(material = "PLA") {
    const pricing = getConfig().pricing;
    return pricing[material] || pricing.PLA;
  }

  /**
   * Retorna o preço exato da faixa progressiva (sem multiplicação linear por 50g).
   */
  function getPriceForWeight(grams, material = "PLA") {
    const g = Number(grams);
    if (!g || g <= 0) return 0;
    const table = getPricingTable(material);
    if (Object.prototype.hasOwnProperty.call(table, g)) {
      return table[g];
    }
    // Fallback seguro caso um peso customizado seja consultado no futuro
    const sortedWeights = Object.keys(table)
      .map(Number)
      .sort((a, b) => a - b);
    let tier = sortedWeights[0];
    for (const w of sortedWeights) {
      if (g >= w) tier = w;
    }
    const perGram = table[tier] / tier;
    return Number((perGram * g).toFixed(2));
  }

  function getPricePerGram(grams, material = "PLA") {
    const g = Number(grams);
    if (!g || g <= 0) return 0;
    return getPriceForWeight(g, material) / g;
  }

  /**
   * Calcula quanto o cliente economiza na faixa escolhida em comparação
   * ao valor por grama da menor faixa (50 g).
   */
  function getTierSavingsPercent(grams, material = "PLA") {
    const g = Number(grams);
    if (!g || g <= 50) return 0;
    const basePerGram = getPricePerGram(50, material);
    const tierPerGram = getPricePerGram(g, material);
    if (basePerGram <= 0) return 0;
    const pct = ((basePerGram - tierPerGram) / basePerGram) * 100;
    return Math.max(0, Math.round(pct));
  }

  /**
   * Retorna os kits da modalidade "Experimente as Cores" com cálculo dinâmico
   * de valor individual e economia baseado na tabela central de preços.
   */
  function getPresetKits() {
    return getConfig().presetKits.map((kit) => {
      const unitPrice = getPriceForWeight(kit.gramsPerColor, kit.material);
      const individualTotal = Number((unitPrice * kit.colorCount).toFixed(2));
      const savings = Math.max(0, Number((individualTotal - kit.price).toFixed(2)));
      const savingsPercent =
        individualTotal > 0 ? Math.round((savings / individualTotal) * 100) : 0;
      const pricePerGram = kit.totalGrams > 0 ? kit.price / kit.totalGrams : 0;

      return {
        ...kit,
        unitIndividualPrice: unitPrice,
        individualTotal,
        savings,
        savingsPercent,
        pricePerGram
      };
    });
  }

  function getPresetKitById(kitId) {
    return getPresetKits().find((k) => k.id === kitId) || null;
  }

  /**
   * Calcula estoque restante de uma cor considerando o que já está no carrinho.
   */
  function getAvailableStockGrams(colorId, usedInCartMap = {}) {
    const color = getColorById(colorId);
    if (!color) return 0;
    const used = Number(usedInCartMap[colorId] || 0);
    return Math.max(0, color.stockGrams - used);
  }

  /**
   * Calcula resumo completo de uma paleta personalizada ("Monte seu Kit").
   * @param {Object} selectionMap - { [colorId]: grams }
   */
  function calculateCustomKitSummary(selectionMap) {
    const items = [];
    let totalGrams = 0;
    let rawSubtotal = 0;
    let referenceBaseValue = 0;

    Object.entries(selectionMap || {}).forEach(([colorId, grams]) => {
      const g = Number(grams);
      if (!g || g <= 0) return;
      const color = getColorById(colorId);
      if (!color) return;

      const price = getPriceForWeight(g, color.material);
      const pricePerGram = getPricePerGram(g, color.material);
      const baseRate = getPricePerGram(50, color.material);
      const progressiveSaving = Math.max(0, Number((baseRate * g - price).toFixed(2)));

      items.push({
        colorId: color.id,
        name: color.name,
        subtitle: color.subtitle,
        hex: color.hex,
        isLight: Boolean(color.isLight),
        material: color.material,
        brand: color.brand,
        grams: g,
        price,
        pricePerGram,
        progressiveSaving
      });

      totalGrams += g;
      rawSubtotal += price;
      referenceBaseValue += baseRate * g;
    });

    rawSubtotal = Number(rawSubtotal.toFixed(2));
    const progressiveSavings = Math.max(
      0,
      Number((referenceBaseValue - rawSubtotal).toFixed(2))
    );

    // Desconto bônus configurável para paletas personalizadas
    const bonusCfg = getConfig().customPaletteDiscount;
    let bonusDiscount = 0;
    let bonusEligible = false;
    if (
      bonusCfg &&
      bonusCfg.enabled &&
      items.length >= bonusCfg.minColors &&
      totalGrams >= bonusCfg.minTotalGrams
    ) {
      bonusEligible = true;
      bonusDiscount = Number(((rawSubtotal * bonusCfg.discountPercent) / 100).toFixed(2));
    }

    const total = Number((rawSubtotal - bonusDiscount).toFixed(2));
    const averagePerGram = totalGrams > 0 ? total / totalGrams : 0;

    return {
      items,
      colorCount: items.length,
      totalGrams,
      rawSubtotal,
      progressiveSavings,
      bonusEligible,
      bonusDiscount,
      bonusLabel: bonusCfg ? bonusCfg.label : "",
      bonusRule: bonusCfg,
      total,
      averagePerGram
    };
  }

  /**
   * Gera representação visual SVG detalhada de uma bobina/rolo fracionado de filamento.
   * A espessura visual do filamento varia de acordo com o peso selecionado.
   */
  function renderFilamentCoilSVG(color, selectedGrams = 100) {
    const g = Number(selectedGrams || 0);
    // Espessura visual proporcional ao peso escolhido
    const ringMap = {
      0: { r: 30, stroke: 11 },
      50: { r: 30, stroke: 10 },
      100: { r: 31, stroke: 13 },
      250: { r: 32, stroke: 15 },
      500: { r: 33, stroke: 17 },
      1000: { r: 34, stroke: 19 }
    };
    const geom = ringMap[g] || ringMap[100];
    const outerBorder = color.isLight ? "#CBD5E1" : color.hexDark;
    const highlightOpacity = color.finish === "Metálico" ? "0.85" : "0.45";
    const weightBadge = g > 0 ? formatWeight(g) : "PLA 1.75mm";
    const isFullSpool = g === 1000;

    return `
      <svg class="filament-svg" viewBox="0 0 110 110" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="grad-${color.id}-${g}" x1="15" y1="15" x2="95" y2="95" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="${color.hexLight}"/>
            <stop offset="48%" stop-color="${color.hex}"/>
            <stop offset="100%" stop-color="${color.hexDark}"/>
          </linearGradient>
        </defs>
        ${
          isFullSpool
            ? `<circle cx="55" cy="55" r="46" fill="#1E293B" opacity="0.09" stroke="#94A3B8" stroke-width="1.5"/>`
            : ""
        }
        <!-- Sombra suave da bobina -->
        <circle cx="55" cy="58" r="${geom.r + geom.stroke / 2}" fill="#0F172A" opacity="0.05"/>
        <!-- Contorno externo do filamento -->
        <circle cx="55" cy="55" r="${geom.r}" stroke="${outerBorder}" stroke-width="${geom.stroke + 2}"/>
        <!-- Corpo principal do filamento -->
        <circle cx="55" cy="55" r="${geom.r}" stroke="url(#grad-${color.id}-${g})" stroke-width="${geom.stroke}"/>
        <!-- Textura das espiras enroladas -->
        <circle cx="55" cy="55" r="${geom.r}" stroke="${color.hexDark}" stroke-width="${Math.max(2, geom.stroke - 6)}" stroke-dasharray="3 5" opacity="0.28"/>
        <!-- Brilho especular -->
        <path d="M ${55 - geom.r * 0.68} ${55 - geom.r * 0.68} A ${geom.r} ${geom.r} 0 0 1 ${55 + geom.r * 0.68} ${55 - geom.r * 0.68}"
              stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round" opacity="${highlightOpacity}"/>
        <!-- Núcleo central (etiqueta do carretel/amostra) -->
        <circle cx="55" cy="55" r="${Math.max(13, geom.r - geom.stroke / 2 - 2)}" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="1.5"/>
        <circle cx="55" cy="55" r="4.5" fill="#F1F5F9" stroke="#CBD5E1" stroke-width="1.2"/>
        <!-- Ponta solta do fio -->
        <path d="M ${55 + geom.r * 0.72} ${55 + geom.r * 0.62} Q 94 90, 99 78"
              stroke="${color.hex}" stroke-width="3.2" stroke-linecap="round" fill="none"/>
        <path d="M ${55 + geom.r * 0.72} ${55 + geom.r * 0.62} Q 94 90, 99 78"
              stroke="${outerBorder}" stroke-width="0.9" stroke-linecap="round" fill="none" opacity="0.5"/>
        <!-- Selo discreto de peso -->
        <rect x="26" y="88" width="58" height="17" rx="8.5" fill="#111827" opacity="0.92"/>
        <text x="55" y="99.5" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-size="8.5" font-weight="700" fill="#FFFFFF">${weightBadge}</text>
      </svg>
    `;
  }

  /**
   * Gera representação visual SVG de um carretel completo de 1 kg.
   */
  function renderSpool1KgSVG(color) {
    const outerBorder = color.isLight ? "#CBD5E1" : color.hexDark;
    return `
      <svg class="spool-svg" viewBox="0 0 160 130" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="spool-${color.id}" x1="30" y1="15" x2="130" y2="115" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="${color.hexLight}"/>
            <stop offset="50%" stop-color="${color.hex}"/>
            <stop offset="100%" stop-color="${color.hexDark}"/>
          </linearGradient>
        </defs>
        <!-- Sombra de apoio -->
        <ellipse cx="80" cy="116" rx="52" ry="7" fill="#0F172A" opacity="0.08"/>
        <!-- Flange traseira do carretel -->
        <circle cx="88" cy="60" r="46" fill="#1E293B"/>
        <!-- Filamento enrolado entre as flanges -->
        <circle cx="80" cy="60" r="41" fill="url(#spool-${color.id})" stroke="${outerBorder}" stroke-width="1.5"/>
        <circle cx="80" cy="60" r="35" stroke="${color.hexDark}" stroke-width="4" stroke-dasharray="4 4" opacity="0.28"/>
        <!-- Flange frontal semitransparente técnica -->
        <circle cx="72" cy="60" r="46" fill="#0F172A" fill-opacity="0.16" stroke="#334155" stroke-width="2.5"/>
        <!-- Janelas de visualização da cor no carretel -->
        <circle cx="72" cy="60" r="34" stroke="url(#spool-${color.id})" stroke-width="13"/>
        <circle cx="72" cy="60" r="34" stroke="#FFFFFF" stroke-width="1.8" stroke-dasharray="18 55" opacity="0.5"/>
        <!-- Cubo central do carretel -->
        <circle cx="72" cy="60" r="18" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="2"/>
        <circle cx="72" cy="60" r="8" fill="#F1F5F9" stroke="#94A3B8" stroke-width="1.5"/>
        <!-- Etiqueta técnica 1 KG -->
        <rect x="102" y="16" width="46" height="22" rx="7" fill="#111827"/>
        <text x="125" y="30" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-size="10" font-weight="800" fill="#FFFFFF">1 KG</text>
      </svg>
    `;
  }

  return {
    formatBRL,
    formatWeight,
    getColors,
    getColorById,
    getMaterialInfo,
    getWeightOptions,
    getPricingTable,
    getPriceForWeight,
    getPricePerGram,
    getTierSavingsPercent,
    getPresetKits,
    getPresetKitById,
    getAvailableStockGrams,
    calculateCustomKitSummary,
    renderFilamentCoilSVG,
    renderSpool1KgSVG
  };
})();
