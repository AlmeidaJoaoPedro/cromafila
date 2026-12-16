/**
 * ============================================================================
 * MÓDULO DE CARRINHO DE COMPRAS — cart.js
 * ============================================================================
 * Gerencia produtos das 3 modalidades:
 *  1. preset-kit  ("Experimente as Cores")
 *  2. custom-kit  ("Monte seu Kit")
 *  3. spool-1kg   ("Filamentos de 1 kg")
 *
 * Persiste automaticamente no localStorage e controla estoque unificado.
 */

window.CartModule = (function () {
  const listeners = [];
  let items = [];

  function getStorageKey() {
    return window.StoreConfig.storageKeys.cart;
  }

  function safeReadStorage(key, fallback) {
    try {
      const raw = window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (err) {
      return fallback;
    }
  }

  function safeWriteStorage(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch (err) {
      // Silencioso em modo privado restrito
    }
  }

  function notify() {
    safeWriteStorage(getStorageKey(), items);
    const snapshot = getSummary();
    listeners.forEach((cb) => {
      try {
        cb(snapshot);
      } catch (e) {
        console.error("Erro ao atualizar listener do carrinho:", e);
      }
    });
  }

  function subscribe(callback) {
    if (typeof callback === "function") {
      listeners.push(callback);
    }
  }

  function init() {
    const saved = safeReadStorage(getStorageKey(), []);
    if (Array.isArray(saved)) {
      items = saved.filter((item) => item && item.id && item.type && item.quantity > 0);
    }
    recalculateAllItems();
  }

  /**
   * Garante que os preços do carrinho reflitam sempre a tabela atual do config.js
   */
  function recalculateAllItems() {
    const Catalog = window.CatalogModule;
    items = items
      .map((item) => {
        if (item.type === "spool-1kg") {
          const color = Catalog.getColorById(item.colorId);
          if (!color) return null;
          const unitPrice = Catalog.getPriceForWeight(1000, color.material);
          return {
            ...item,
            title: `Carretel ${color.material} 1 kg — ${color.name}`,
            unitPrice,
            unitWeightGrams: 1000,
            unitDiscount: 0
          };
        }

        if (item.type === "preset-kit") {
          const kit = Catalog.getPresetKitById(item.kitId);
          if (!kit) return null;
          return {
            ...item,
            title: `${kit.name} (${kit.colorCount} cores × ${kit.gramsPerColor} g)`,
            unitPrice: kit.price,
            unitWeightGrams: kit.totalGrams,
            unitDiscount: kit.savings
          };
        }

        if (item.type === "custom-kit") {
          const selectionMap = {};
          (item.colors || []).forEach((c) => {
            if (c.grams > 0) selectionMap[c.colorId] = c.grams;
          });
          const calc = Catalog.calculateCustomKitSummary(selectionMap);
          if (calc.items.length === 0) return null;
          return {
            ...item,
            colors: calc.items.map((ci) => ({
              colorId: ci.colorId,
              name: ci.name,
              hex: ci.hex,
              isLight: ci.isLight,
              grams: ci.grams,
              price: ci.price
            })),
            title: `Paleta Personalizada (${calc.colorCount} ${calc.colorCount === 1 ? "cor" : "cores"})`,
            unitPrice: calc.total,
            unitRawPrice: calc.rawSubtotal,
            unitDiscount: calc.bonusDiscount,
            unitWeightGrams: calc.totalGrams
          };
        }

        return item;
      })
      .filter(Boolean);
  }

  /**
   * Mapeia o total de gramas já reservadas no carrinho por cor.
   */
  function getColorUsageMap(excludeItemId = null) {
    const usage = {};
    items.forEach((item) => {
      if (excludeItemId && item.id === excludeItemId) return;
      const qty = Number(item.quantity || 1);
      if (item.type === "spool-1kg") {
        usage[item.colorId] = (usage[item.colorId] || 0) + 1000 * qty;
      } else if (item.colors && Array.isArray(item.colors)) {
        item.colors.forEach((c) => {
          usage[c.colorId] = (usage[c.colorId] || 0) + Number(c.grams || 0) * qty;
        });
      }
    });
    return usage;
  }

  /**
   * Valida se há estoque fictício suficiente para adicionar um conjunto de gramas por cor.
   */
  function validateStockDelta(deltaMap, excludeItemId = null) {
    const Catalog = window.CatalogModule;
    const currentUsage = getColorUsageMap(excludeItemId);

    for (const [colorId, addGrams] of Object.entries(deltaMap)) {
      const color = Catalog.getColorById(colorId);
      if (!color) {
        return { ok: false, message: "Cor selecionada não encontrada no catálogo." };
      }
      const alreadyUsed = currentUsage[colorId] || 0;
      if (alreadyUsed + addGrams > color.stockGrams) {
        const remaining = Math.max(0, color.stockGrams - alreadyUsed);
        return {
          ok: false,
          message: `Estoque insuficiente para ${color.name}. Disponível: ${Catalog.formatWeight(remaining)}.`
        };
      }
    }
    return { ok: true };
  }

  /**
   * Adiciona um carretel de 1 kg (evita duplicação somando quantidade).
   */
  function addSpool1Kg(colorId, quantity = 1) {
    const Catalog = window.CatalogModule;
    const color = Catalog.getColorById(colorId);
    if (!color) return { ok: false, message: "Produto não encontrado." };

    const check = validateStockDelta({ [colorId]: 1000 * quantity });
    if (!check.ok) return check;

    const signature = `spool-1kg:${colorId}`;
    const existing = items.find((i) => i.signature === signature);

    if (existing) {
      existing.quantity += quantity;
    } else {
      items.push({
        id: `item_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        signature,
        type: "spool-1kg",
        badge: "Carretel 1 kg",
        colorId: color.id,
        material: color.material,
        brand: color.brand,
        title: `Carretel ${color.material} 1 kg — ${color.name}`,
        colors: [
          {
            colorId: color.id,
            name: color.name,
            hex: color.hex,
            isLight: Boolean(color.isLight),
            grams: 1000,
            price: Catalog.getPriceForWeight(1000, color.material)
          }
        ],
        unitPrice: Catalog.getPriceForWeight(1000, color.material),
        unitWeightGrams: 1000,
        unitDiscount: 0,
        quantity
      });
    }

    notify();
    return { ok: true, message: `${color.name} (1 kg) adicionado ao carrinho!` };
  }

  /**
   * Adiciona um Kit da seção "Experimente as Cores".
   * Evita duplicação quando o mesmo kit possui exatamente a mesma combinação de cores.
   */

  /**
   * Adiciona um Kit Pronto com 1 clique (compartilha o mesmo estoque unificado).
   */
  function addReadyKit(readyKitId) {
    const Catalog = window.CatalogModule;
    const rk = Catalog.getReadyKits().find((k) => k.id === readyKitId);
    if (!rk) return { ok: false, message: "Kit não encontrado." };

    const deltaMap = {};
    const resolvedColors = [];
    for (const color of rk.resolvedColors) {
      deltaMap[color.id] = (deltaMap[color.id] || 0) + rk.gramsPerColor;
      resolvedColors.push({
        colorId: color.id,
        name: color.name,
        hex: color.hex,
        isLight: Boolean(color.isLight),
        grams: rk.gramsPerColor,
        price: Number((rk.price / rk.resolvedColors.length).toFixed(2))
      });
    }

    const check = validateStockDelta(deltaMap);
    if (!check.ok) return check;

    const signature = `ready-kit:${rk.id}`;
    const existing = items.find((i) => i.signature === signature);

    if (existing) {
      existing.quantity += 1;
    } else {
      items.push({
        id: `item_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        signature,
        type: "preset-kit",
        badge: "Kit Pronto",
        kitId: rk.kitId,
        readyKitId: rk.id,
        material: "PLA",
        title: `${rk.name} (${rk.resolvedColors.length} cores × ${rk.gramsPerColor} g)`,
        colors: resolvedColors,
        unitPrice: rk.price,
        unitWeightGrams: rk.totalGrams,
        unitDiscount: rk.savings,
        quantity: 1
      });
    }

    notify();
    return { ok: true, message: `${rk.name} adicionado ao carrinho!` };
  }

  function addPresetKit(kitId, selectedColorIds) {
    const Catalog = window.CatalogModule;
    const kit = Catalog.getPresetKitById(kitId);
    if (!kit) return { ok: false, message: "Kit não encontrado." };

    if (!Array.isArray(selectedColorIds) || selectedColorIds.length !== kit.colorCount) {
      return {
        ok: false,
        message: `Selecione exatamente ${kit.colorCount} cores para o ${kit.name}.`
      };
    }

    const deltaMap = {};
    const resolvedColors = [];
    for (const cid of selectedColorIds) {
      const color = Catalog.getColorById(cid);
      if (!color) return { ok: false, message: "Uma das cores escolhidas é inválida." };
      deltaMap[cid] = (deltaMap[cid] || 0) + kit.gramsPerColor;
      resolvedColors.push({
        colorId: color.id,
        name: color.name,
        hex: color.hex,
        isLight: Boolean(color.isLight),
        grams: kit.gramsPerColor,
        price: Number((kit.price / kit.colorCount).toFixed(2))
      });
    }

    const check = validateStockDelta(deltaMap);
    if (!check.ok) return check;

    const sortedKey = [...selectedColorIds].sort().join(",");
    const signature = `preset-kit:${kit.id}:${sortedKey}`;
    const existing = items.find((i) => i.signature === signature);

    if (existing) {
      existing.quantity += 1;
    } else {
      items.push({
        id: `item_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        signature,
        type: "preset-kit",
        badge: "Experimente as Cores",
        kitId: kit.id,
        material: kit.material,
        title: `${kit.name} (${kit.colorCount} cores × ${kit.gramsPerColor} g)`,
        colors: resolvedColors,
        unitPrice: kit.price,
        unitWeightGrams: kit.totalGrams,
        unitDiscount: kit.savings,
        quantity: 1
      });
    }

    notify();
    return { ok: true, message: `${kit.name} adicionado ao carrinho!` };
  }

  /**
   * Adiciona uma Paleta Personalizada criada em "Monte seu Kit".
   */
  function addCustomKit(selectionMap) {
    const Catalog = window.CatalogModule;
    const summary = Catalog.calculateCustomKitSummary(selectionMap);

    if (summary.colorCount === 0) {
      return { ok: false, message: "Selecione pelo menos uma cor e quantidade." };
    }

    const deltaMap = {};
    summary.items.forEach((ci) => {
      deltaMap[ci.colorId] = (deltaMap[ci.colorId] || 0) + ci.grams;
    });

    const check = validateStockDelta(deltaMap);
    if (!check.ok) return check;

    const sortedSig = summary.items
      .map((ci) => `${ci.colorId}=${ci.grams}`)
      .sort()
      .join("|");
    const signature = `custom-kit:${sortedSig}`;
    const existing = items.find((i) => i.signature === signature);

    if (existing) {
      existing.quantity += 1;
    } else {
      items.push({
        id: `item_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        signature,
        type: "custom-kit",
        badge: "Monte seu Kit",
        material: "PLA",
        title: `Paleta Personalizada (${summary.colorCount} ${summary.colorCount === 1 ? "cor" : "cores"})`,
        colors: summary.items.map((ci) => ({
          colorId: ci.colorId,
          name: ci.name,
          hex: ci.hex,
          isLight: ci.isLight,
          grams: ci.grams,
          price: ci.price
        })),
        unitPrice: summary.total,
        unitRawPrice: summary.rawSubtotal,
        unitDiscount: summary.bonusDiscount,
        unitWeightGrams: summary.totalGrams,
        quantity: 1
      });
    }

    notify();
    return {
      ok: true,
      message: `Paleta com ${summary.colorCount} ${summary.colorCount === 1 ? "cor" : "cores"} adicionada ao carrinho!`
    };
  }

  /**
   * Altera quantidade de um item no carrinho (+1 ou -1).
   */
  function updateQuantity(itemId, delta) {
    const item = items.find((i) => i.id === itemId);
    if (!item) return { ok: false, message: "Item não encontrado." };

    const newQty = item.quantity + delta;
    if (newQty <= 0) {
      removeItem(itemId);
      return { ok: true, message: "Item removido do carrinho." };
    }

    if (delta > 0) {
      const deltaMap = {};
      if (item.type === "spool-1kg") {
        deltaMap[item.colorId] = 1000 * delta;
      } else if (item.colors) {
        item.colors.forEach((c) => {
          deltaMap[c.colorId] = (deltaMap[c.colorId] || 0) + Number(c.grams) * delta;
        });
      }
      const check = validateStockDelta(deltaMap);
      if (!check.ok) return check;
    }

    item.quantity = newQty;
    notify();
    return { ok: true };
  }

  /**
   * Remove uma cor específica de dentro de uma Paleta Personalizada no carrinho.
   */
  function removeColorFromCustomKit(itemId, colorId) {
    const item = items.find((i) => i.id === itemId);
    if (!item || item.type !== "custom-kit") return { ok: false };

    item.colors = item.colors.filter((c) => c.colorId !== colorId);
    if (item.colors.length === 0) {
      removeItem(itemId);
      return { ok: true, message: "Paleta removida do carrinho." };
    }

    const selectionMap = {};
    item.colors.forEach((c) => {
      selectionMap[c.colorId] = c.grams;
    });
    const summary = window.CatalogModule.calculateCustomKitSummary(selectionMap);

    item.title = `Paleta Personalizada (${summary.colorCount} ${summary.colorCount === 1 ? "cor" : "cores"})`;
    item.colors = summary.items.map((ci) => ({
      colorId: ci.colorId,
      name: ci.name,
      hex: ci.hex,
      isLight: ci.isLight,
      grams: ci.grams,
      price: ci.price
    }));
    item.unitPrice = summary.total;
    item.unitRawPrice = summary.rawSubtotal;
    item.unitDiscount = summary.bonusDiscount;
    item.unitWeightGrams = summary.totalGrams;
    item.signature = `custom-kit:${item.colors
      .map((c) => `${c.colorId}=${c.grams}`)
      .sort()
      .join("|")}`;

    notify();
    return { ok: true, message: "Cor removida da paleta." };
  }

  function removeItem(itemId) {
    items = items.filter((i) => i.id !== itemId);
    notify();
  }

  function clearCart() {
    items = [];
    notify();
  }

  function getSummary() {
    let totalUnits = 0;
    let totalWeightGrams = 0;
    let subtotal = 0;
    let totalDiscounts = 0;
    let hasFullSpools = false;

    items.forEach((item) => {
      const qty = Number(item.quantity || 1);
      totalUnits += qty;
      totalWeightGrams += Number(item.unitWeightGrams || 0) * qty;
      subtotal += Number(item.unitPrice || 0) * qty;
      totalDiscounts += Number(item.unitDiscount || 0) * qty;
      if (item.type === "spool-1kg") hasFullSpools = true;
      if (item.type === "custom-kit" && item.colors.some((c) => c.grams >= 1000)) {
        hasFullSpools = true;
      }
    });

    return {
      items: items.map((i) => ({ ...i })),
      lineCount: items.length,
      totalUnits,
      totalWeightGrams,
      subtotal: Number(subtotal.toFixed(2)),
      totalDiscounts: Number(totalDiscounts.toFixed(2)),
      hasFullSpools,
      colorUsage: getColorUsageMap()
    };
  }

  return {
    init,
    subscribe,
    getSummary,
    getColorUsageMap,
    addSpool1Kg,
    addReadyKit,
    addPresetKit,
    addCustomKit,
    updateQuantity,
    removeColorFromCustomKit,
    removeItem,
    clearCart
  };
})();
