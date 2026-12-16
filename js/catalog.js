/**
 * ============================================================================
 * MÓDULO DE CATÁLOGO, PRECIFICAÇÃO PROGRESSIVA E PRÉVIA 3D — catalog.js
 * ============================================================================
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

  function getWeightOptions() {
    return getConfig().weightOptions;
  }

  function getPricingTable(material = "PLA") {
    const pricing = getConfig().pricing;
    return pricing[material] || pricing.PLA;
  }

  function getPriceForWeight(grams, material = "PLA") {
    const g = Number(grams);
    if (!g || g <= 0) return 0;
    const table = getPricingTable(material);
    if (Object.prototype.hasOwnProperty.call(table, g)) {
      return table[g];
    }
    const sortedWeights = Object.keys(table).map(Number).sort((a, b) => a - b);
    let tier = sortedWeights[0];
    for (const w of sortedWeights) {
      if (g >= w) tier = w;
    }
    return Number(((table[tier] / tier) * g).toFixed(2));
  }

  function getPricePerGram(grams, material = "PLA") {
    const g = Number(grams);
    if (!g || g <= 0) return 0;
    return getPriceForWeight(g, material) / g;
  }

  function getTierSavingsPercent(grams, material = "PLA") {
    const g = Number(grams);
    if (!g || g <= 50) return 0;
    const basePerGram = getPricePerGram(50, material);
    const tierPerGram = getPricePerGram(g, material);
    if (basePerGram <= 0) return 0;
    return Math.max(0, Math.round(((basePerGram - tierPerGram) / basePerGram) * 100));
  }

  function getPresetKits() {
    return getConfig().presetKits.map((kit) => {
      const unitPrice = getPriceForWeight(kit.gramsPerColor, kit.material);
      const individualTotal = Number((unitPrice * kit.colorCount).toFixed(2));
      const savings = Math.max(0, Number((individualTotal - kit.price).toFixed(2)));
      const savingsPercent =
        individualTotal > 0 ? Math.round((savings / individualTotal) * 100) : 0;
      return {
        ...kit,
        unitIndividualPrice: unitPrice,
        individualTotal,
        savings,
        savingsPercent
      };
    });
  }


  function getReadyKits() {
    const spoolPrice = getPriceForWeight(1000, "PLA");
    return (getConfig().readyKits || []).map((rk) => {
      const resolvedColors = rk.colors
        .map((cid) => getColorById(cid))
        .filter(Boolean);
      const totalGrams = rk.colors.length * rk.gramsPerColor;
      const individualTotal = Number(
        (getPriceForWeight(rk.gramsPerColor, "PLA") * rk.colors.length).toFixed(2)
      );
      const fullSpoolsCost = Number((spoolPrice * rk.colors.length).toFixed(2));
      const savings = Math.max(0, Number((individualTotal - rk.price).toFixed(2)));
      return {
        ...rk,
        resolvedColors,
        totalGrams,
        individualTotal,
        fullSpoolsCost,
        savings
      };
    });
  }

  function isLowStock(availableGrams) {
    const threshold = Number(getConfig().lowStockThresholdGrams || 1000);
    return availableGrams > 0 && availableGrams <= threshold;
  }

  function getPresetKitById(kitId) {
    return getPresetKits().find((k) => k.id === kitId) || null;
  }

  function getAvailableStockGrams(colorId, usedInCartMap = {}) {
    const color = getColorById(colorId);
    if (!color) return 0;
    return Math.max(0, color.stockGrams - Number(usedInCartMap[colorId] || 0));
  }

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
        pricePerGram
      });

      totalGrams += g;
      rawSubtotal += price;
      referenceBaseValue += baseRate * g;
    });

    rawSubtotal = Number(rawSubtotal.toFixed(2));
    const progressiveSavings = Math.max(0, Number((referenceBaseValue - rawSubtotal).toFixed(2)));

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
   * Bobina fracionada SVG (visual limpo no card).
   */
  function renderFilamentCoilSVG(color, selectedGrams = 100) {
    const g = Number(selectedGrams || 0);
    const ringMap = {
      0: { r: 31, stroke: 12 },
      50: { r: 31, stroke: 11 },
      100: { r: 32, stroke: 14 },
      250: { r: 33, stroke: 16 },
      500: { r: 34, stroke: 18 },
      1000: { r: 35, stroke: 20 }
    };
    const geom = ringMap[g] || ringMap[100];
    const outerBorder = color.isLight ? "#CBD5E1" : color.hexDark;
    const sheen = color.finish === "Metálico" ? "0.85" : color.finish === "Fosco" ? "0.20" : "0.48";

    return `
      <svg class="filament-svg" viewBox="0 0 110 110" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="coil-${color.id}-${g}" x1="15" y1="15" x2="95" y2="95" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="${color.hexLight}"/>
            <stop offset="50%" stop-color="${color.hex}"/>
            <stop offset="100%" stop-color="${color.hexDark}"/>
          </linearGradient>
        </defs>
        <circle cx="55" cy="57" r="${geom.r + geom.stroke / 2}" fill="#0F172A" opacity="0.06"/>
        <circle cx="55" cy="55" r="${geom.r}" stroke="${outerBorder}" stroke-width="${geom.stroke + 1.8}"/>
        <circle cx="55" cy="55" r="${geom.r}" stroke="url(#coil-${color.id}-${g})" stroke-width="${geom.stroke}"/>
        <circle cx="55" cy="55" r="${geom.r}" stroke="${color.hexDark}" stroke-width="${Math.max(2, geom.stroke - 6)}" stroke-dasharray="3 5" opacity="0.24"/>
        <path d="M ${55 - geom.r * 0.65} ${55 - geom.r * 0.65} A ${geom.r} ${geom.r} 0 0 1 ${55 + geom.r * 0.65} ${55 - geom.r * 0.65}"
              stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round" opacity="${sheen}"/>
        <circle cx="55" cy="55" r="${Math.max(13, geom.r - geom.stroke / 2 - 2)}" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="1.5"/>
        <circle cx="55" cy="55" r="4.5" fill="#F1F5F9" stroke="#CBD5E1" stroke-width="1.2"/>
        <path d="M ${55 + geom.r * 0.72} ${55 + geom.r * 0.62} Q 94 90, 99 78"
              stroke="${color.hex}" stroke-width="3.2" stroke-linecap="round" fill="none"/>
      </svg>
    `;
  }

  /**
   * Prévia compacta do objeto 3D (aparece suavemente no hover do card no desktop).
   */
  function renderMiniObjectSVG(color) {
    const stroke = color.isLight ? "#CBD5E1" : color.hexDark;
    const sheen = color.finish === "Metálico" ? "0.55" : color.finish === "Fosco" ? "0.10" : "0.30";
    return `
      <svg class="mini-obj-svg" viewBox="0 0 110 110" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="mtop-${color.id}" x1="20" y1="15" x2="90" y2="55" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="${color.hexLight}"/>
            <stop offset="100%" stop-color="${color.hex}"/>
          </linearGradient>
          <linearGradient id="mleft-${color.id}" x1="20" y1="40" x2="55" y2="95" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="${color.hex}"/>
            <stop offset="100%" stop-color="${color.hexDark}"/>
          </linearGradient>
          <linearGradient id="mright-${color.id}" x1="55" y1="45" x2="90" y2="95" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="${color.hexDark}"/>
            <stop offset="100%" stop-color="${color.hex}"/>
          </linearGradient>
        </defs>
        <ellipse cx="55" cy="96" rx="34" ry="7" fill="#0F172A" opacity="0.14"/>
        <!-- Topo -->
        <polygon points="55,16 90,34 55,52 20,34" fill="url(#mtop-${color.id})" stroke="${stroke}" stroke-width="1" stroke-linejoin="round"/>
        <!-- Esquerda -->
        <polygon points="20,34 55,52 55,92 20,74" fill="url(#mleft-${color.id})" stroke="${stroke}" stroke-width="1" stroke-linejoin="round"/>
        <!-- Direita -->
        <polygon points="90,34 55,52 55,92 90,74" fill="url(#mright-${color.id})" stroke="${stroke}" stroke-width="1" stroke-linejoin="round"/>
        <!-- Linhas sutis de camada 3D -->
        <g stroke="#FFFFFF" stroke-width="0.9" opacity="${sheen}">
          <line x1="22" y1="44" x2="53" y2="60"/>
          <line x1="22" y1="54" x2="53" y2="70"/>
          <line x1="22" y1="64" x2="53" y2="80"/>
        </g>
        <!-- Brilho na aresta -->
        <line x1="55" y1="52" x2="55" y2="90" stroke="#FFFFFF" stroke-width="1.3" opacity="${sheen}"/>
      </svg>
    `;
  }

  /**
   * Visualização ampliada do tom do filamento aplicado a um objeto 3D impresso.
   * Formas disponíveis: "vase" (Vaso Low-Poly), "cube" (Peça Geométrica), "sphere" (Orgânico).
   */
  function renderObjectPreviewSVG(color, shape = "vase") {
    const uid = `${color.id}-${shape}`;
    const edgeStroke = color.isLight ? "rgba(100,116,139,0.35)" : "rgba(0,0,0,0.18)";
    const specOpacity = color.finish === "Metálico" ? "0.75" : color.finish === "Fosco" ? "0.14" : "0.42";
    const layerOpacity = color.finish === "Fosco" ? "0.10" : "0.16";

    if (shape === "cube") {
      return `
        <svg class="preview-3d-svg" viewBox="0 0 260 230" fill="none" role="img" aria-label="Prévia do tom ${color.name} em cubo 3D">
          <defs>
            <linearGradient id="cTop-${uid}" x1="60" y1="25" x2="200" y2="115" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="${color.hexLight}"/>
              <stop offset="55%" stop-color="${color.hex}"/>
              <stop offset="100%" stop-color="${color.hexLight}"/>
            </linearGradient>
            <linearGradient id="cLeft-${uid}" x1="55" y1="75" x2="130" y2="205" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="${color.hex}"/>
              <stop offset="100%" stop-color="${color.hexDark}"/>
            </linearGradient>
            <linearGradient id="cRight-${uid}" x1="130" y1="90" x2="210" y2="195" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="${color.hexDark}"/>
              <stop offset="65%" stop-color="${color.hex}"/>
              <stop offset="100%" stop-color="${color.hexDark}"/>
            </linearGradient>
            <pattern id="layers-${uid}" width="260" height="5" patternUnits="userSpaceOnUse">
              <line x1="0" y1="2.5" x2="260" y2="2.5" stroke="#FFFFFF" stroke-width="0.8" opacity="${layerOpacity}"/>
              <line x1="0" y1="4.5" x2="260" y2="4.5" stroke="#000000" stroke-width="0.6" opacity="0.09"/>
            </pattern>
          </defs>

          <!-- Sombra de estúdio -->
          <ellipse cx="130" cy="204" rx="84" ry="15" fill="#0F172A" opacity="0.18"/>

          <!-- Face Superior -->
          <polygon points="130,30 206,70 130,110 54,70" fill="url(#cTop-${uid})" stroke="${edgeStroke}" stroke-width="1.2" stroke-linejoin="round"/>
          <!-- Face Esquerda -->
          <polygon points="54,70 130,110 130,196 54,156" fill="url(#cLeft-${uid})" stroke="${edgeStroke}" stroke-width="1.2" stroke-linejoin="round"/>
          <!-- Face Direita -->
          <polygon points="206,70 130,110 130,196 206,156" fill="url(#cRight-${uid})" stroke="${edgeStroke}" stroke-width="1.2" stroke-linejoin="round"/>

          <!-- Textura de camadas FDM -->
          <polygon points="54,70 130,110 130,196 54,156" fill="url(#layers-${uid})"/>
          <polygon points="206,70 130,110 130,196 206,156" fill="url(#layers-${uid})"/>

          <!-- Rebaixo geométrico (estilo cubo de calibração 3D) -->
          <polygon points="130,48 168,68 130,88 92,68" fill="${color.hexDark}" opacity="0.22"/>
          <polygon points="72,96 112,117 112,163 72,142" fill="${color.hexDark}" opacity="0.18"/>
          <polygon points="188,96 148,117 148,163 188,142" fill="#FFFFFF" opacity="${Number(specOpacity) * 0.25}"/>

          <!-- Brilhos nas arestas -->
          <path d="M54 70 L130 110 L206 70" stroke="#FFFFFF" stroke-width="2" opacity="${specOpacity}" stroke-linecap="round" stroke-linejoin="round"/>
          <line x1="130" y1="110" x2="130" y2="194" stroke="#FFFFFF" stroke-width="1.8" opacity="${specOpacity}" stroke-linecap="round"/>
        </svg>
      `;
    }

    if (shape === "sphere") {
      return `
        <svg class="preview-3d-svg" viewBox="0 0 260 230" fill="none" role="img" aria-label="Prévia do tom ${color.name} em peça orgânica 3D">
          <defs>
            <radialGradient id="orb-${uid}" cx="35%" cy="30%" r="70%">
              <stop offset="0%" stop-color="${color.hexLight}"/>
              <stop offset="48%" stop-color="${color.hex}"/>
              <stop offset="100%" stop-color="${color.hexDark}"/>
            </radialGradient>
            <linearGradient id="pedestal-${uid}" x1="80" y1="180" x2="180" y2="205" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="${color.hexLight}"/>
              <stop offset="50%" stop-color="${color.hex}"/>
              <stop offset="100%" stop-color="${color.hexDark}"/>
            </linearGradient>
            <clipPath id="orbClip-${uid}">
              <circle cx="130" cy="108" r="76"/>
            </clipPath>
            <pattern id="orbLayers-${uid}" width="260" height="4.5" patternUnits="userSpaceOnUse">
              <line x1="0" y1="2" x2="260" y2="2" stroke="#FFFFFF" stroke-width="0.7" opacity="${layerOpacity}"/>
              <line x1="0" y1="4" x2="260" y2="4" stroke="#000000" stroke-width="0.6" opacity="0.08"/>
            </pattern>
          </defs>

          <ellipse cx="130" cy="206" rx="68" ry="13" fill="#0F172A" opacity="0.18"/>

          <!-- Base cilíndrica impressa -->
          <path d="M90 176 H170 L178 196 C178 202 156 206 130 206 C104 206 82 202 82 196 Z" fill="url(#pedestal-${uid})" stroke="${edgeStroke}" stroke-width="1"/>

          <!-- Esfera principal -->
          <circle cx="130" cy="108" r="76" fill="url(#orb-${uid})" stroke="${edgeStroke}" stroke-width="1.2"/>
          <rect x="54" y="32" width="152" height="152" fill="url(#orbLayers-${uid})" clip-path="url(#orbClip-${uid})"/>

          <!-- Brilho especular realista conforme acabamento -->
          <ellipse cx="102" cy="74" rx="26" ry="15" transform="rotate(-28 102 74)" fill="#FFFFFF" opacity="${specOpacity}"/>
          <ellipse cx="96" cy="69" rx="11" ry="6" transform="rotate(-28 96 69)" fill="#FFFFFF" opacity="${Math.min(0.95, Number(specOpacity) + 0.2)}"/>

          <!-- Reflexo secundário (especialmente evidente em Silk/Metálico) -->
          <path d="M174 148 A 66 66 0 0 1 112 174" stroke="${color.hexLight}" stroke-width="4" stroke-linecap="round" opacity="${color.finish === "Metálico" ? "0.7" : "0.25"}"/>
        </svg>
      `;
    }

    // Default: "vase" — Vaso Low-Poly 3D (excelente para ver planos, sombras e reflexos do tom!)
    return `
      <svg class="preview-3d-svg" viewBox="0 0 260 230" fill="none" role="img" aria-label="Prévia do tom ${color.name} em vaso low-poly 3D">
        <defs>
          <linearGradient id="vBright-${uid}" x1="70" y1="30" x2="140" y2="195" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="${color.hexLight}"/>
            <stop offset="65%" stop-color="${color.hex}"/>
            <stop offset="100%" stop-color="${color.hexDark}"/>
          </linearGradient>
          <linearGradient id="vMid-${uid}" x1="120" y1="30" x2="165" y2="200" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="${color.hex}"/>
            <stop offset="100%" stop-color="${color.hexDark}"/>
          </linearGradient>
          <linearGradient id="vDark-${uid}" x1="150" y1="40" x2="205" y2="195" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="${color.hexDark}"/>
            <stop offset="60%" stop-color="${color.hex}"/>
            <stop offset="100%" stop-color="${color.hexDark}"/>
          </linearGradient>
          <pattern id="vLayers-${uid}" width="260" height="4.5" patternUnits="userSpaceOnUse">
            <line x1="0" y1="2" x2="260" y2="2" stroke="#FFFFFF" stroke-width="0.7" opacity="${layerOpacity}"/>
            <line x1="0" y1="4" x2="260" y2="4" stroke="#000000" stroke-width="0.55" opacity="0.08"/>
          </pattern>
        </defs>

        <!-- Sombra -->
        <ellipse cx="130" cy="204" rx="64" ry="12" fill="#0F172A" opacity="0.18"/>

        <!-- Boca superior interna do vaso -->
        <polygon points="100,32 160,32 172,44 130,52 88,44" fill="${color.hexDark}" stroke="${edgeStroke}" stroke-width="1"/>
        <polygon points="106,35 154,35 162,43 130,48 98,43" fill="#0F172A" opacity="0.32"/>

        <!-- Facetas Superiores (Pescoço -> Corpo) -->
        <polygon points="88,44 130,52 104,116 64,104" fill="url(#vBright-${uid})" stroke="${edgeStroke}" stroke-width="1" stroke-linejoin="round"/>
        <polygon points="130,52 172,44 156,116 104,116" fill="${color.hexLight}" stroke="${edgeStroke}" stroke-width="1" stroke-linejoin="round"/>
        <polygon points="172,44 196,104 156,116" fill="url(#vDark-${uid})" stroke="${edgeStroke}" stroke-width="1" stroke-linejoin="round"/>

        <!-- Facetas Inferiores (Corpo -> Base) -->
        <polygon points="64,104 104,116 90,194 78,184" fill="${color.hex}" stroke="${edgeStroke}" stroke-width="1" stroke-linejoin="round"/>
        <polygon points="104,116 156,116 130,202 90,194" fill="url(#vMid-${uid})" stroke="${edgeStroke}" stroke-width="1" stroke-linejoin="round"/>
        <polygon points="156,116 196,104 182,184 130,202" fill="url(#vDark-${uid})" stroke="${edgeStroke}" stroke-width="1" stroke-linejoin="round"/>

        <!-- Textura horizontal de camadas 3D -->
        <polygon points="88,44 172,44 196,104 182,184 130,202 78,184 64,104" fill="url(#vLayers-${uid})"/>

        <!-- Arestas com brilho especular -->
        <path d="M130,52 L104,116 L90,194" stroke="#FFFFFF" stroke-width="1.6" opacity="${specOpacity}" stroke-linecap="round"/>
        <path d="M104,116 L156,116" stroke="#FFFFFF" stroke-width="1.4" opacity="${specOpacity}" stroke-linecap="round"/>
        <path d="M172,44 L156,116 L130,202" stroke="#FFFFFF" stroke-width="1.2" opacity="${Number(specOpacity) * 0.65}" stroke-linecap="round"/>
      </svg>
    `;
  }

  /**
   * Carretel de 1 kg SVG.
   */
  function renderSpool1KgSVG(color) {
    const outerBorder = color.isLight ? "#CBD5E1" : color.hexDark;
    return `
      <svg class="spool-svg" viewBox="0 0 160 126" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="spool-${color.id}" x1="30" y1="15" x2="130" y2="115" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="${color.hexLight}"/>
            <stop offset="50%" stop-color="${color.hex}"/>
            <stop offset="100%" stop-color="${color.hexDark}"/>
          </linearGradient>
        </defs>
        <ellipse cx="80" cy="114" rx="50" ry="7" fill="#0F172A" opacity="0.08"/>
        <circle cx="88" cy="58" r="45" fill="#1E293B"/>
        <circle cx="80" cy="58" r="40" fill="url(#spool-${color.id})" stroke="${outerBorder}" stroke-width="1.5"/>
        <circle cx="80" cy="58" r="34" stroke="${color.hexDark}" stroke-width="4" stroke-dasharray="4 4" opacity="0.28"/>
        <circle cx="72" cy="58" r="45" fill="#0F172A" fill-opacity="0.16" stroke="#334155" stroke-width="2.5"/>
        <circle cx="72" cy="58" r="33" stroke="url(#spool-${color.id})" stroke-width="13"/>
        <circle cx="72" cy="58" r="33" stroke="#FFFFFF" stroke-width="1.8" stroke-dasharray="18 55" opacity="0.48"/>
        <circle cx="72" cy="58" r="18" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="2"/>
        <circle cx="72" cy="58" r="8" fill="#F1F5F9" stroke="#94A3B8" stroke-width="1.5"/>
        <rect x="102" y="14" width="44" height="21" rx="7" fill="#111827"/>
        <text x="124" y="28" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-size="9.5" font-weight="800" fill="#FFFFFF">1 KG</text>
      </svg>
    `;
  }

  return {
    formatBRL,
    formatWeight,
    getColors,
    getColorById,
    getWeightOptions,
    getPricingTable,
    getPriceForWeight,
    getPricePerGram,
    getTierSavingsPercent,
    getReadyKits,
    isLowStock,
    getPresetKits,
    getPresetKitById,
    getAvailableStockGrams,
    calculateCustomKitSummary,
    renderFilamentCoilSVG,
    renderMiniObjectSVG,
    renderObjectPreviewSVG,
    renderSpool1KgSVG
  };
})();
