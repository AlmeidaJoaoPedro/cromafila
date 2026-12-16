/**
 * ============================================================================
 * CONTROLADOR PRINCIPAL — app.js (v3)
 * ============================================================================
 */

window.App = (function () {
  const Config = () => window.StoreConfig;
  const Catalog = () => window.CatalogModule;
  const Cart = () => window.CartModule;
  const Shipping = () => window.ShippingModule;
  const Analytics = () => window.AnalyticsModule;

  const state = {
    activeMode: "monte-seu-kit",
    activePresetKitId: "kit-experimente",
    experimentColors: [],
    builderSelection: {},
    builderCategory: "all",
    builderSearch: "",
    couponCode: null,
    shippingCep: "",
    shippingResult: null,
    selectedShippingId: null,
    miniCartTimer: null,
    previewModal: {
      colorId: null,
      shape: "vase",
      bg: "light"
    },
    checkout: {
      step: 1,
      paymentMethod: "pix", // 'pix' | 'card'
      lastViaCepFetched: ""
    }
  };

  function readDraft(key, fallback) {
    try {
      const raw = window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function writeDraft(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      // Silencioso
    }
  }

  function saveCartMeta() {
    writeDraft(Config().storageKeys.cartMeta, {
      couponCode: state.couponCode,
      shippingCep: state.shippingCep,
      selectedShippingId: state.selectedShippingId
    });
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function showToast(message, type = "default", action = null) {
    const container = document.getElementById("toast-container");
    if (!container) return;

    const toast = document.createElement("div");
    toast.className = `toast ${type}`;
    toast.innerHTML = `<span>${escapeHtml(message)}</span>`;

    if (action && action.label && typeof action.onClick === "function") {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "toast-action";
      btn.textContent = action.label;
      btn.addEventListener("click", () => {
        action.onClick();
        toast.remove();
      });
      toast.appendChild(btn);
    }

    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transition = "opacity 0.2s ease";
      setTimeout(() => toast.remove(), 220);
    }, 3400);
  }

  // ==========================================================================
  // CÁLCULO CENTRALIZADO DE TOTAIS (PRODUTOS + CUPOM + FRETE + PIX 5% OFF)
  // ==========================================================================
  function getSelectedShippingQuote() {
    const res = state.shippingResult;
    if (!res || !res.ok || !Array.isArray(res.quotes)) return null;
    return res.quotes.find((q) => q.id === state.selectedShippingId) || null;
  }

  function getActiveCoupon(subtotal) {
    if (!state.couponCode) return null;
    const map = Config().coupons || {};
    const coupon = map[state.couponCode];
    if (!coupon) return null;
    if (subtotal < Number(coupon.minSubtotal || 0)) return null;
    return coupon;
  }

  function computeOrderTotals(paymentMethod = null) {
    const cart = Cart().getSummary();
    const coupon = getActiveCoupon(cart.subtotal);
    const couponDiscount = coupon
      ? Number(((cart.subtotal * coupon.percent) / 100).toFixed(2))
      : 0;
    const afterCoupon = Math.max(0, Number((cart.subtotal - couponDiscount).toFixed(2)));
    const quote = getSelectedShippingQuote();
    const shippingPrice = quote ? Number(quote.price || 0) : 0;
    const baseTotal = Number((afterCoupon + shippingPrice).toFixed(2));

    const pixPercent = Number(Config().payment.pixDiscountPercent || 0);
    // Desconto Pix calculado sobre o valor dos produtos após cupom
    const pixDiscount =
      pixPercent > 0 ? Number(((afterCoupon * pixPercent) / 100).toFixed(2)) : 0;
    const pixTotal = Number((baseTotal - pixDiscount).toFixed(2));

    const activeTotal = paymentMethod === "pix" ? pixTotal : baseTotal;
    const activePixDiscount = paymentMethod === "pix" ? pixDiscount : 0;
    const maxInst = Number(Config().payment.cardMaxInstallments || 6);

    return {
      cart,
      coupon,
      couponDiscount,
      afterCoupon,
      quote,
      shippingPrice,
      baseTotal,
      pixPercent,
      pixDiscount,
      pixTotal,
      activeTotal,
      activePixDiscount,
      maxInstallments: maxInst,
      installmentValue: Number((baseTotal / maxInst).toFixed(2))
    };
  }

  // ==========================================================================
  // MINI-CARRINHO AO ADICIONAR ITEM
  // ==========================================================================
  function showMiniCart(itemLabel) {
    const popover = document.getElementById("mini-cart-popover");
    if (!popover) return;
    const totals = computeOrderTotals();

    document.getElementById("mini-cart-item-title").textContent = itemLabel;
    document.getElementById("mini-cart-summary-line").textContent =
      `${totals.cart.totalUnits} ${totals.cart.totalUnits === 1 ? "item" : "itens"} • ${Catalog().formatWeight(totals.cart.totalWeightGrams)} • ${Catalog().formatBRL(totals.cart.subtotal)}`;

    popover.hidden = false;
    clearTimeout(state.miniCartTimer);
    state.miniCartTimer = setTimeout(() => {
      popover.hidden = true;
    }, 5500);
  }

  function hideMiniCart() {
    clearTimeout(state.miniCartTimer);
    const popover = document.getElementById("mini-cart-popover");
    if (popover) popover.hidden = true;
  }

  // ==========================================================================
  // HIDRATAÇÃO DE MARCA, REDES SOCIAIS E SUPORTE
  // ==========================================================================
  function hydrateBrand() {
    const { brand, payment } = Config();
    document.title = `${brand.fullName} — Filamentos 3D Fracionados Sob Medida`;

    document.querySelectorAll("[data-brand-name]").forEach((el) => (el.textContent = brand.name));
    document.querySelectorAll("[data-brand-accent]").forEach((el) => (el.textContent = brand.accent));
    document.querySelectorAll("[data-brand-full]").forEach((el) => (el.textContent = brand.fullName));
    document.querySelectorAll("[data-brand-tagline]").forEach((el) => (el.textContent = brand.tagline));

    const logoImg = document.getElementById("header-logo-img");
    if (logoImg && brand.logoPath) logoImg.src = brand.logoPath;

    const waClean = String(brand.whatsappNumber || "").replace(/\D/g, "");
    const waSupportUrl = `https://wa.me/${waClean}?text=${encodeURIComponent(
      `Olá, ${brand.fullName}! Preciso de ajuda com meu pedido de filamentos.`
    )}`;

    const floatWa = document.getElementById("floating-wa-btn");
    if (floatWa) floatWa.href = waSupportUrl;

    const footerWaLink = document.getElementById("footer-whatsapp-link");
    if (footerWaLink) footerWaLink.href = waSupportUrl;

    const footerIgLink = document.getElementById("footer-instagram-link");
    if (footerIgLink) {
      footerIgLink.href = brand.instagramUrl || "#";
      footerIgLink.textContent = `Instagram (${brand.instagramHandle})`;
    }

    const footerEmailLink = document.getElementById("footer-email-link");
    if (footerEmailLink) footerEmailLink.href = `mailto:${brand.email}`;

    document.getElementById("footer-hours-text").textContent = `Horário: ${brand.supportHours}`;
    document.getElementById("footer-whatsapp-text").textContent = `WhatsApp: ${brand.whatsappDisplay}`;
    document.getElementById("footer-email-text").textContent = brand.email;
    document.getElementById("footer-origin-text").textContent = `${brand.location} • Envio para todo o Brasil`;
    document.getElementById("footer-year").textContent = String(new Date().getFullYear());

    const providerEl = document.getElementById("card-provider-label");
    if (providerEl) providerEl.textContent = payment.cardProviderName || "Mercado Pago";

    const pixBadge = document.getElementById("co-pix-badge");
    if (pixBadge) pixBadge.textContent = `${payment.pixDiscountPercent}% OFF`;

    const price1kg = Catalog().getPriceForWeight(1000, "PLA");
    const perGram1kg = Catalog().getPricePerGram(1000, "PLA");
    const spoolsPill = document.getElementById("spools-price-pill");
    if (spoolsPill) {
      spoolsPill.innerHTML = `PLA 1 kg • <strong>${Catalog().formatBRL(price1kg)}</strong> (${Catalog().formatBRL(perGram1kg)}/g)`;
    }
  }

  // ==========================================================================
  // MODAL DE POLÍTICAS (LGPD, TERMOS, TROCAS E DEVOLUÇÕES CDC)
  // ==========================================================================
  function openPolicyModal(type) {
    const { brand } = Config();
    const policies = {
      privacy: {
        title: "Política de Privacidade (LGPD)",
        html: `
          <p>A <strong>${escapeHtml(brand.fullName)}</strong> respeita a sua privacidade e trata seus dados pessoais em conformidade com a <strong>Lei Geral de Proteção de Dados (Lei nº 13.709/2018 — LGPD)</strong>.</p>
          <h4>1. Dados coletados</h4>
          <p>Coletamos apenas os dados necessários para o processamento, envio e acompanhamento do seu pedido: nome completo, e-mail, WhatsApp e endereço de entrega.</p>
          <h4>2. Segurança de pagamentos</h4>
          <p>Não solicitamos nem armazenamos números de cartão de crédito, validade ou código de segurança (CVV). Pagamentos no cartão ocorrem exclusivamente em ambiente criptografado de processadores certificados.</p>
          <h4>3. Armazenamento local</h4>
          <p>Utilizamos o armazenamento do navegador (<em>localStorage</em>) apenas para manter sua paleta e seu carrinho salvos entre visitas.</p>
          <h4>4. Seus direitos</h4>
          <p>Você pode solicitar acesso, correção ou exclusão dos seus dados a qualquer momento pelo e-mail <strong>${escapeHtml(brand.email)}</strong>.</p>
        `
      },
      terms: {
        title: "Termos de Uso",
        html: `
          <p>Ao utilizar a loja online da <strong>${escapeHtml(brand.fullName)}</strong>, você concorda com as condições abaixo:</p>
          <h4>1. Produtos fracionados</h4>
          <p>Os filamentos são fracionados sob demanda conforme as cores e gramagens escolhidas pelo cliente, com tolerância padrão de peso e diâmetro (1.75 mm ±0.02 mm).</p>
          <h4>2. Cores e tonalidades</h4>
          <p>As pré-visualizações em tela representam uma aproximação visual do tom e do acabamento (fosco, semi-brilho ou silk), podendo haver variação sutil conforme a calibração do monitor ou tela do celular.</p>
          <h4>3. Pagamento e envio</h4>
          <p>Pedidos via Pix têm 5% de desconto e são liberados para separação após a confirmação do recebimento. O prazo de entrega começa a contar a partir da postagem.</p>
        `
      },
      returns: {
        title: "Trocas, Devoluções e Garantia (CDC)",
        html: `
          <p>Seguimos integralmente o <strong>Código de Defesa do Consumidor (Lei nº 8.078/1990)</strong>:</p>
          <h4>1. Direito de arrependimento (7 dias)</h4>
          <p>Você pode solicitar a devolução em até <strong>7 dias corridos</strong> após o recebimento, desde que o filamento esteja sem uso, íntegro e na embalagem original.</p>
          <h4>2. Defeito de fabricação ou avaria (30 dias)</h4>
          <p>Caso receba alguma cor divergente, embalagem violada ou defeito de fabricação, entre em contato pelo WhatsApp <strong>${escapeHtml(brand.whatsappDisplay)}</strong> ou e-mail <strong>${escapeHtml(brand.email)}</strong> informando o código do pedido e fotos do produto para troca sem custo.</p>
          <h4>3. Reembolso</h4>
          <p>Confirmada a devolução, o estorno é realizado via Pix em até 3 dias úteis ou conforme as regras do processador de cartão utilizado.</p>
        `
      }
    };

    const doc = policies[type];
    if (!doc) return;
    document.getElementById("policy-modal-title").textContent = doc.title;
    document.getElementById("policy-modal-content").innerHTML = doc.html;
    document.getElementById("policy-modal").hidden = false;
    document.body.classList.add("no-scroll");
  }

  function closePolicyModal() {
    document.getElementById("policy-modal").hidden = true;
    restoreScrollIfNoModal();
  }

  function restoreScrollIfNoModal() {
    const anyOpen =
      !document.getElementById("cart-drawer").hidden ||
      !document.getElementById("checkout-modal").hidden ||
      !document.getElementById("color-preview-modal").hidden ||
      !document.getElementById("policy-modal").hidden ||
      document.getElementById("builder-summary-panel")?.classList.contains("mobile-open");
    if (!anyOpen) document.body.classList.remove("no-scroll");
  }

  // ==========================================================================
  // ABAS DE MODALIDADE E BARRAS FIXAS MOBILE
  // ==========================================================================
  function switchMode(mode, shouldScroll = false) {
    const valid = ["monte-seu-kit", "experimente", "filamentos-1kg"];
    if (!valid.includes(mode)) return;
    state.activeMode = mode;

    document.querySelectorAll("[data-mode-tab]").forEach((btn) => {
      const active = btn.dataset.modeTab === mode;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", String(active));
    });

    document.querySelectorAll(".desktop-nav .nav-link[data-switch-mode]").forEach((a) => {
      a.classList.toggle("active", a.dataset.switchMode === mode);
    });

    valid.forEach((m) => {
      const panel = document.getElementById(`mode-${m}`);
      if (panel) panel.hidden = m !== mode;
    });

    updateMobileBars();

    if (shouldScroll) {
      document.getElementById("loja")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function updateMobileBars() {
    const builderBar = document.getElementById("mobile-summary-bar");
    const cartBar = document.getElementById("mobile-cart-bar");
    const builderCount = Object.keys(state.builderSelection).length;
    const totals = computeOrderTotals();

    const showBuilderBar = state.activeMode === "monte-seu-kit" && builderCount > 0;
    const showCartBar = !showBuilderBar && totals.cart.totalUnits > 0;

    if (builderBar) builderBar.hidden = !showBuilderBar;
    if (cartBar) {
      cartBar.hidden = !showCartBar;
      if (showCartBar) {
        document.getElementById("mobile-cart-count").textContent =
          `${totals.cart.totalUnits} ${totals.cart.totalUnits === 1 ? "item" : "itens"}`;
        document.getElementById("mobile-cart-weight").textContent = Catalog().formatWeight(totals.cart.totalWeightGrams);
        document.getElementById("mobile-cart-total").textContent = Catalog().formatBRL(totals.baseTotal);
      }
    }

    document.body.classList.toggle("has-mobile-bar", showBuilderBar || showCartBar);
  }

  // ==========================================================================
  // TABELA COMPACTA DE PREÇOS PROGRESSIVOS
  // ==========================================================================
  function renderPricingStrip() {
    const container = document.getElementById("pricing-strip");
    if (!container) return;

    const table = Catalog().getPricingTable("PLA");
    const weights = Object.keys(table).map(Number).sort((a, b) => a - b);

    container.innerHTML = weights
      .map((grams) => {
        const price = table[grams];
        const perGram = Catalog().getPricePerGram(grams, "PLA");
        return `
          <div class="pricing-chip">
            <strong>${Catalog().formatWeight(grams)}</strong>
            <span>${Catalog().formatBRL(price)}</span>
            <small>${Catalog().formatBRL(perGram)}/g</small>
          </div>
        `;
      })
      .join("");
  }

  // ==========================================================================
  // MODAL DE PRÉVIA DO TOM EM OBJETO 3D
  // ==========================================================================
  function openColorPreviewModal(colorId) {
    const color = Catalog().getColorById(colorId);
    if (!color) return;
    state.previewModal.colorId = colorId;
    state.previewModal.bg = color.id === "branco" ? "dark" : "light";
    renderColorPreviewModal();
    document.getElementById("color-preview-modal").hidden = false;
    document.body.classList.add("no-scroll");
  }

  function closeColorPreviewModal() {
    document.getElementById("color-preview-modal").hidden = true;
    restoreScrollIfNoModal();
  }

  function renderColorPreviewModal() {
    const color = Catalog().getColorById(state.previewModal.colorId);
    if (!color) return;

    const usageMap = Cart().getColorUsageMap();
    const available = Catalog().getAvailableStockGrams(color.id, usageMap);
    const selectedGrams = Number(state.builderSelection[color.id] || 0);

    document.getElementById("cp-swatch").style.background = color.hex;
    document.getElementById("cp-title").textContent = color.name;
    document.getElementById("cp-subtitle").textContent = `${color.subtitle} • ${color.material} ${color.finish}`;
    document.getElementById("cp-hex-chip").textContent = color.hex.toUpperCase();

    const stockEl = document.getElementById("cp-stock-label");
    stockEl.textContent = available > 0 ? `Disponível: ${Catalog().formatWeight(available)}` : "Esgotado";
    stockEl.style.color = available > 0 ? "var(--success)" : "var(--danger)";

    document.getElementById("cp-stage").className = `cp-stage ${state.previewModal.bg}`;
    document.querySelectorAll("[data-stage-bg]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.stageBg === state.previewModal.bg);
    });
    document.querySelectorAll("[data-preview-shape]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.previewShape === state.previewModal.shape);
    });

    document.getElementById("cp-object-render").innerHTML = Catalog().renderObjectPreviewSVG(
      color,
      state.previewModal.shape
    );

    document.getElementById("cp-weights-grid").innerHTML = Catalog()
      .getWeightOptions()
      .map((opt) => {
        const active = selectedGrams === opt.grams;
        const disabled = opt.grams > 0 && opt.grams > available;
        const priceTxt =
          opt.grams > 0 ? ` · ${Catalog().formatBRL(Catalog().getPriceForWeight(opt.grams, color.material))}` : "";
        return `
          <button type="button"
                  class="weight-btn ${active ? "active" : ""} ${opt.grams === 0 ? "zero-opt" : ""}"
                  data-cp-weight="${opt.grams}"
                  ${disabled ? "disabled" : ""}>
            ${opt.grams === 0 ? "Não incluir" : `${opt.label}${priceTxt}`}
          </button>
        `;
      })
      .join("");
  }

  // ==========================================================================
  // EXPERIMENTE AS CORES
  // ==========================================================================
  function renderExperimentSection() {
    const kits = Catalog().getPresetKits();
    const activeKit = kits.find((k) => k.id === state.activePresetKitId) || kits[1] || kits[0];
    state.activePresetKitId = activeKit.id;

    if (state.experimentColors.length > activeKit.colorCount) {
      state.experimentColors = state.experimentColors.slice(0, activeKit.colorCount);
    }

    const kitsGrid = document.getElementById("preset-kits-grid");
    if (kitsGrid) {
      kitsGrid.innerHTML = kits
        .map((kit) => {
          const isActive = kit.id === activeKit.id;
          return `
            <button type="button" class="preset-kit-card ${isActive ? "active" : ""}" data-kit-id="${kit.id}" role="radio" aria-checked="${isActive}">
              <div class="kit-card-top">
                <span class="kit-pill-badge ${kit.featured ? "featured" : ""}">${escapeHtml(kit.badge)}</span>
                <span class="kit-select-indicator" aria-hidden="true">✓</span>
              </div>
              <h3>${escapeHtml(kit.name)}</h3>
              <p class="kit-card-desc">${escapeHtml(kit.description)}</p>
              <div class="kit-card-pricing">
                <div>
                  ${kit.savings > 0 ? `<span class="price-strike">${Catalog().formatBRL(kit.individualTotal)}</span>` : ""}
                  <div class="kit-price-main">${Catalog().formatBRL(kit.price)}</div>
                </div>
                ${kit.savings > 0 ? `<span class="savings-pill">-${kit.savingsPercent}%</span>` : ""}
              </div>
            </button>
          `;
        })
        .join("");
    }

    const selectedCount = state.experimentColors.length;
    document.getElementById("exp-active-title").textContent = `${activeKit.name} — escolha ${activeKit.colorCount} cores (${activeKit.gramsPerColor} g cada)`;
    document.getElementById("exp-slots-counter").textContent = `${selectedCount} de ${activeKit.colorCount} cores selecionadas`;

    const slots = [];
    for (let i = 0; i < activeKit.colorCount; i++) {
      const cid = state.experimentColors[i];
      const color = cid ? Catalog().getColorById(cid) : null;
      if (color) {
        slots.push(`
          <span class="slot-chip">
            <span class="color-dot" style="background:${color.hex}"></span>
            ${escapeHtml(color.name)}
            <button type="button" class="slot-chip-remove" data-exp-remove-index="${i}" aria-label="Remover">✕</button>
          </span>
        `);
      } else {
        slots.push(`<span class="slot-chip empty">Cor ${i + 1}</span>`);
      }
    }
    document.getElementById("exp-slots-list").innerHTML = slots.join("");

    const usageMap = Cart().getColorUsageMap();
    document.getElementById("exp-color-grid").innerHTML = Catalog()
      .getColors()
      .map((color) => {
        const available = Catalog().getAvailableStockGrams(color.id, usageMap);
        const isSelected = state.experimentColors.includes(color.id);
        const canSelect = available >= activeKit.gramsPerColor;
        const isFull = selectedCount >= activeKit.colorCount && !isSelected;

        return `
          <div class="exp-color-tile-wrap">
            <button type="button" class="tile-preview-btn" data-open-preview="${color.id}" title="Ver tom em objeto 3D">3D</button>
            <button type="button"
                    class="exp-color-tile ${isSelected ? "selected" : ""}"
                    data-exp-color="${color.id}"
                    ${!canSelect || isFull ? "disabled" : ""}>
              ${isSelected ? `<span class="exp-tile-check" aria-hidden="true">✓</span>` : ""}
              ${Catalog().renderFilamentCoilSVG(color, activeKit.gramsPerColor)}
              <span class="exp-color-name">${escapeHtml(color.name)}</span>
              <span class="exp-color-meta">${canSelect ? escapeHtml(color.finish) : "Esgotado"}</span>
            </button>
          </div>
        `;
      })
      .join("");

    document.getElementById("exp-footer-weight").textContent = Catalog().formatWeight(activeKit.totalGrams);
    document.getElementById("exp-footer-individual").textContent = Catalog().formatBRL(activeKit.individualTotal);
    document.getElementById("exp-footer-price").textContent = Catalog().formatBRL(activeKit.price);
    document.getElementById("exp-footer-savings").textContent =
      activeKit.savings > 0 ? `Economize ${Catalog().formatBRL(activeKit.savings)}` : "Preço tabelado";

    const addBtn = document.getElementById("exp-add-cart-btn");
    const remaining = activeKit.colorCount - selectedCount;
    addBtn.disabled = remaining > 0;
    addBtn.textContent =
      remaining > 0
        ? `Faltam ${remaining} ${remaining === 1 ? "cor" : "cores"}`
        : `Adicionar ${activeKit.name} • ${Catalog().formatBRL(activeKit.price)}`;

    writeDraft(Config().storageKeys.experimentDraft, {
      kitId: state.activePresetKitId,
      colors: state.experimentColors
    });
  }

  // ==========================================================================
  // MONTE SEU KIT
  // ==========================================================================
  function renderBuilderCatalog() {
    const grid = document.getElementById("builder-color-grid");
    const emptyState = document.getElementById("builder-empty-filter");
    if (!grid) return;

    const usageMap = Cart().getColorUsageMap();
    const weightOptions = Catalog().getWeightOptions();
    const query = state.builderSearch.trim().toLowerCase();

    const filteredColors = Catalog()
      .getColors()
      .filter((color) => {
        const matchesCat = state.builderCategory === "all" || color.category === state.builderCategory;
        const matchesQuery =
          !query ||
          color.name.toLowerCase().includes(query) ||
          color.subtitle.toLowerCase().includes(query) ||
          color.finish.toLowerCase().includes(query);
        return matchesCat && matchesQuery;
      });

    if (filteredColors.length === 0) {
      grid.innerHTML = "";
      emptyState.hidden = false;
      return;
    }

    emptyState.hidden = true;
    grid.innerHTML = filteredColors
      .map((color) => {
        const available = Catalog().getAvailableStockGrams(color.id, usageMap);
        let selectedGrams = Number(state.builderSelection[color.id] || 0);
        if (selectedGrams > available) {
          selectedGrams = 0;
          delete state.builderSelection[color.id];
        }

        const isSelected = selectedGrams > 0;
        const price = isSelected ? Catalog().getPriceForWeight(selectedGrams, color.material) : 0;
        const perGram = isSelected ? Catalog().getPricePerGram(selectedGrams, color.material) : 0;
        const stockClass = available === 0 ? "out" : available < 1000 ? "low" : "";
        const stockText = available === 0 ? "Esgotado" : Catalog().formatWeight(available);

        return `
          <article class="filament-card ${isSelected ? "selected" : ""}">
            <div class="filament-card-head">
              <button type="button" class="filament-preview-trigger" data-open-preview="${color.id}" title="Ver tom de ${escapeHtml(color.name)} em objeto 3D" aria-label="Visualizar tom de ${escapeHtml(color.name)} em objeto 3D">
                <span class="layer-coil">${Catalog().renderFilamentCoilSVG(color, selectedGrams)}</span>
                <span class="layer-obj">${Catalog().renderMiniObjectSVG(color)}</span>
                <span class="preview-3d-badge">3D</span>
              </button>

              <div class="filament-info">
                <button type="button" class="filament-title-btn" data-open-preview="${color.id}">
                  <span class="color-dot" style="background:${color.hex}"></span>
                  <h3 class="filament-name">${escapeHtml(color.name)}</h3>
                </button>
                <div class="filament-meta-line">
                  <span>${escapeHtml(color.finish)}</span>
                  <span>•</span>
                  <span class="stock-dot ${stockClass}">${stockText}</span>
                </div>
              </div>
            </div>

            <div class="weight-pills-grid" role="group" aria-label="Peso para ${escapeHtml(color.name)}">
              ${weightOptions
                .map((opt) => {
                  const active = selectedGrams === opt.grams;
                  const disabled = opt.grams > 0 && opt.grams > available;
                  return `
                    <button type="button"
                            class="weight-btn ${active ? "active" : ""} ${opt.grams === 0 ? "zero-opt" : ""}"
                            data-builder-color="${color.id}"
                            data-builder-grams="${opt.grams}"
                            aria-label="${escapeHtml(opt.ariaLabel)}"
                            ${disabled ? "disabled" : ""}>
                      ${escapeHtml(opt.label)}
                    </button>
                  `;
                })
                .join("")}
            </div>

            <div class="filament-card-price">
              ${
                isSelected
                  ? `<strong class="card-price-main">${Catalog().formatBRL(price)}</strong>
                     <span class="card-price-gram">${Catalog().formatBRL(perGram)}/g</span>`
                  : `<span class="card-price-main muted">Selecione o peso</span>
                     <span class="card-price-gram">—</span>`
              }
            </div>
          </article>
        `;
      })
      .join("");
  }

  function renderBuilderSummary() {
    const summary = Catalog().calculateCustomKitSummary(state.builderSelection);
    const usageMap = Cart().getColorUsageMap();
    const weightOptions = Catalog().getWeightOptions().filter((o) => o.grams > 0);

    document.getElementById("summary-meta-text").textContent =
      summary.colorCount === 0
        ? "Escolha cores e pesos ao lado"
        : `${summary.colorCount} ${summary.colorCount === 1 ? "cor" : "cores"} • ${Catalog().formatWeight(summary.totalGrams)}`;

    const bonusBox = document.getElementById("summary-bonus-box");
    if (bonusBox && summary.bonusRule && summary.bonusRule.enabled) {
      const rule = summary.bonusRule;
      if (summary.bonusEligible) {
        bonusBox.className = "bonus-progress-box unlocked";
        bonusBox.innerHTML = `
          <strong>${escapeHtml(rule.label)} aplicado!</strong>
          <div class="bonus-bar-track"><div class="bonus-bar-fill" style="width:100%"></div></div>
        `;
      } else {
        const pct = Math.round(
          ((Math.min(1, summary.colorCount / rule.minColors) +
            Math.min(1, summary.totalGrams / rule.minTotalGrams)) /
            2) *
            100
        );
        bonusBox.className = "bonus-progress-box";
        bonusBox.innerHTML = `
          <div><strong>+${rule.discountPercent}% OFF</strong> a partir de ${rule.minColors} cores e ${Catalog().formatWeight(rule.minTotalGrams)}</div>
          <div class="bonus-bar-track"><div class="bonus-bar-fill" style="width:${pct}%"></div></div>
        `;
      }
    }

    const listEl = document.getElementById("summary-items-list");
    if (summary.items.length === 0) {
      listEl.innerHTML = `<div class="summary-empty">Sua paleta aparecerá aqui em tempo real.</div>`;
    } else {
      listEl.innerHTML = summary.items
        .map((item) => {
          const available = Catalog().getAvailableStockGrams(item.colorId, usageMap);
          return `
            <div class="summary-item-row">
              <div class="summary-item-left">
                <span class="color-dot" style="background:${item.hex}"></span>
                <div style="min-width:0">
                  <span class="summary-item-name">${escapeHtml(item.name)}</span>
                  <select class="summary-item-select" data-summary-weight-select="${item.colorId}" aria-label="Peso de ${escapeHtml(item.name)}">
                    ${weightOptions
                      .map(
                        (opt) =>
                          `<option value="${opt.grams}" ${opt.grams === item.grams ? "selected" : ""} ${opt.grams > available ? "disabled" : ""}>${opt.label}</option>`
                      )
                      .join("")}
                  </select>
                </div>
              </div>
              <div class="summary-item-right">
                <span class="summary-item-price">${Catalog().formatBRL(item.price)}</span>
                <button type="button" class="summary-remove-btn" data-summary-remove="${item.colorId}" aria-label="Remover">✕</button>
              </div>
            </div>
          `;
        })
        .join("");
    }

    document.getElementById("summary-color-count").textContent = String(summary.colorCount);
    document.getElementById("summary-total-weight").textContent = Catalog().formatWeight(summary.totalGrams);
    document.getElementById("summary-raw-subtotal").textContent = Catalog().formatBRL(summary.rawSubtotal);
    document.getElementById("summary-grand-total").textContent = Catalog().formatBRL(summary.total);
    document.getElementById("summary-avg-gram").textContent =
      summary.totalGrams > 0 ? `${Catalog().formatBRL(summary.averagePerGram)}/g` : "";

    const pixHint = document.getElementById("summary-pix-hint");
    if (pixHint) {
      if (summary.total > 0) {
        const pixPct = Config().payment.pixDiscountPercent || 5;
        const pixVal = Number((summary.total * (1 - pixPct / 100)).toFixed(2));
        pixHint.hidden = false;
        pixHint.textContent = `No Pix (${pixPct}% OFF): ${Catalog().formatBRL(pixVal)}`;
      } else {
        pixHint.hidden = true;
      }
    }

    const bonusRow = document.getElementById("summary-bonus-row");
    bonusRow.hidden = summary.bonusDiscount <= 0;
    document.getElementById("summary-bonus-label").textContent = summary.bonusLabel;
    document.getElementById("summary-bonus-value").textContent = `- ${Catalog().formatBRL(summary.bonusDiscount)}`;

    const progRow = document.getElementById("summary-progressive-row");
    progRow.hidden = summary.progressiveSavings <= 0;
    document.getElementById("summary-progressive-value").textContent = Catalog().formatBRL(summary.progressiveSavings);

    const addBtn = document.getElementById("builder-add-cart-btn");
    const clearBtn = document.getElementById("builder-clear-btn");
    addBtn.disabled = summary.colorCount === 0;
    addBtn.textContent =
      summary.colorCount > 0 ? `Adicionar • ${Catalog().formatBRL(summary.total)}` : "Adicionar ao Carrinho";
    clearBtn.disabled = summary.colorCount === 0;

    document.getElementById("mobile-bar-count").textContent = `${summary.colorCount} ${summary.colorCount === 1 ? "cor" : "cores"}`;
    document.getElementById("mobile-bar-weight").textContent = Catalog().formatWeight(summary.totalGrams);
    document.getElementById("mobile-bar-total").textContent = Catalog().formatBRL(summary.total);

    updateMobileBars();
    writeDraft(Config().storageKeys.builderDraft, state.builderSelection);
  }

  // ==========================================================================
  // FILAMENTOS 1 KG
  // ==========================================================================
  function renderSpoolsSection() {
    const grid = document.getElementById("spools-grid");
    if (!grid) return;

    const usageMap = Cart().getColorUsageMap();
    const price1Kg = Catalog().getPriceForWeight(1000, "PLA");
    const perGram = Catalog().getPricePerGram(1000, "PLA");
    const pix1Kg = Number((price1Kg * (1 - (Config().payment.pixDiscountPercent || 5) / 100)).toFixed(2));

    grid.innerHTML = Catalog()
      .getColors()
      .map((color) => {
        const availableGrams = Catalog().getAvailableStockGrams(color.id, usageMap);
        const spoolsAvailable = Math.floor(availableGrams / 1000);
        const inStock = spoolsAvailable >= 1;

        return `
          <article class="spool-card">
            <div class="spool-visual" data-open-preview="${color.id}" role="button" tabindex="0" title="Ver tom em objeto 3D">
              <span class="tile-preview-btn" aria-hidden="true">3D</span>
              ${Catalog().renderSpool1KgSVG(color)}
            </div>
            <div class="spool-meta-top">
              <span style="font-size:0.75rem;color:var(--ink-muted);font-weight:700">${escapeHtml(color.finish)}</span>
              <span class="stock-dot ${inStock ? (spoolsAvailable === 1 ? "low" : "") : "out"}" style="font-size:0.75rem">
                ${inStock ? `${spoolsAvailable} un.` : "Esgotado"}
              </span>
            </div>
            <h3>PLA 1 kg — ${escapeHtml(color.name)}</h3>
            <div class="spool-price-row">
              <div>
                <strong class="spool-price">${Catalog().formatBRL(price1Kg)}</strong>
                <div class="spool-pix-sub">${Catalog().formatBRL(pix1Kg)} no Pix</div>
              </div>
              <span class="spool-per-gram">${Catalog().formatBRL(perGram)}/g</span>
            </div>
            <button type="button" class="btn btn-primary btn-block btn-sm" data-add-spool="${color.id}" ${!inStock ? "disabled" : ""}>
              ${inStock ? "Adicionar ao Carrinho" : "Indisponível"}
            </button>
          </article>
        `;
      })
      .join("");
  }

  // ==========================================================================
  // CARRINHO + FRETE POR CEP NO CARRINHO + CUPOM
  // ==========================================================================
  function renderCartShippingOptions() {
    const box = document.getElementById("cart-shipping-options");
    if (!box) return;
    const res = state.shippingResult;

    if (!res || !res.ok) {
      box.hidden = true;
      box.innerHTML = "";
      return;
    }

    box.hidden = false;
    box.innerHTML = res.quotes
      .map((q) => {
        const selected = state.selectedShippingId === q.id;
        return `
          <label class="cart-ship-opt ${selected ? "selected" : ""}">
            <div class="cart-ship-left">
              <input type="radio" name="cartShippingOption" value="${q.id}" ${selected ? "checked" : ""} />
              <div>
                <strong>${escapeHtml(q.name)}</strong>
                <span>${escapeHtml(q.deadlineLabel)}</span>
              </div>
            </div>
            <strong>${q.price === 0 ? "Grátis" : Catalog().formatBRL(q.price)}</strong>
          </label>
        `;
      })
      .join("");
  }

  function renderCartUI(animateBadge = false) {
    const totals = computeOrderTotals();
    const cartSummary = totals.cart;

    const badge = document.getElementById("header-cart-badge");
    if (badge) {
      badge.textContent = String(cartSummary.totalUnits);
      if (animateBadge) {
        badge.classList.remove("bump");
        void badge.offsetWidth;
        badge.classList.add("bump");
      }
    }

    document.getElementById("cart-header-meta").textContent =
      `${cartSummary.totalUnits} ${cartSummary.totalUnits === 1 ? "item" : "itens"} • ${Catalog().formatWeight(cartSummary.totalWeightGrams)}`;

    const container = document.getElementById("cart-items-container");
    const footer = document.getElementById("cart-drawer-footer");

    if (cartSummary.items.length === 0) {
      container.innerHTML = `
        <div class="cart-empty-state">
          <img src="assets/icons/empty-cart.svg" alt="Ícone de carrinho vazio" />
          <h3>Carrinho vazio</h3>
          <p>Monte sua paleta ou escolha um kit para começar.</p>
          <button type="button" class="btn btn-primary btn-sm" id="cart-empty-cta">Montar minha paleta</button>
        </div>
      `;
      footer.hidden = true;
      document.getElementById("cart-empty-cta")?.addEventListener("click", () => {
        closeCartDrawer();
        switchMode("monte-seu-kit", true);
      });
      updateMobileBars();
      return;
    }

    footer.hidden = false;
    container.innerHTML = cartSummary.items
      .map((item) => {
        const lineTotal = item.unitPrice * item.quantity;
        const lineWeight = item.unitWeightGrams * item.quantity;
        const canRemoveSingleColor = item.type === "custom-kit" && item.colors.length > 1;

        return `
          <div class="cart-item-card">
            <div class="cart-item-top">
              <div>
                <span class="cart-type-badge">${escapeHtml(item.badge)}</span>
                <h4 class="cart-item-title">${escapeHtml(item.title)}</h4>
              </div>
              <button type="button" class="summary-remove-btn" data-cart-remove="${item.id}" aria-label="Remover item">✕</button>
            </div>

            <div class="cart-item-colors">
              ${item.colors
                .map(
                  (c) => `
                  <span class="cart-color-pill">
                    <span class="color-dot" style="background:${c.hex};width:9px;height:9px"></span>
                    ${escapeHtml(c.name)} · ${Catalog().formatWeight(c.grams)}
                    ${canRemoveSingleColor ? `<button type="button" class="cart-color-remove" data-cart-remove-color="${item.id}|${c.colorId}" aria-label="Remover ${escapeHtml(c.name)}">×</button>` : ""}
                  </span>
                `
                )
                .join("")}
            </div>

            <div class="cart-item-bottom">
              <div class="qty-control">
                <button type="button" class="qty-btn" data-cart-qty="${item.id}|-1" aria-label="Diminuir">−</button>
                <span class="qty-value">${item.quantity}</span>
                <button type="button" class="qty-btn" data-cart-qty="${item.id}|1" aria-label="Aumentar">+</button>
              </div>
              <div class="cart-item-price-block">
                <span class="cart-item-weight">${Catalog().formatWeight(lineWeight)}</span>
                <strong class="cart-item-subtotal">${Catalog().formatBRL(lineTotal)}</strong>
              </div>
            </div>
          </div>
        `;
      })
      .join("");

    // CEP salvo no input do carrinho
    const cartCepInput = document.getElementById("cart-cep-input");
    if (cartCepInput && state.shippingCep && !cartCepInput.value) {
      cartCepInput.value = Shipping().formatCep(state.shippingCep);
    }

    renderCartShippingOptions();

    // Cupom UI
    const appliedBox = document.getElementById("cart-coupon-applied");
    const couponRow = document.getElementById("cart-coupon-row");
    if (totals.coupon) {
      appliedBox.hidden = false;
      document.getElementById("cart-coupon-text").textContent =
        `Cupom ${totals.coupon.code} (${totals.coupon.percent}% OFF) ativo`;
      couponRow.hidden = false;
      document.getElementById("cart-coupon-row-label").textContent = `Cupom (${totals.coupon.code})`;
      document.getElementById("cart-coupon-discount").textContent = `- ${Catalog().formatBRL(totals.couponDiscount)}`;
    } else {
      appliedBox.hidden = true;
      couponRow.hidden = true;
    }

    document.getElementById("cart-total-weight").textContent = Catalog().formatWeight(cartSummary.totalWeightGrams);
    document.getElementById("cart-subtotal").textContent = Catalog().formatBRL(cartSummary.subtotal);
    document.getElementById("cart-shipping-method-label").textContent = totals.quote ? `(${totals.quote.name})` : "";
    document.getElementById("cart-shipping-value").textContent = totals.quote
      ? totals.quote.price === 0
        ? "Grátis"
        : Catalog().formatBRL(totals.quote.price)
      : "Calcule acima";
    document.getElementById("cart-grand-total").textContent = Catalog().formatBRL(totals.baseTotal);

    document.getElementById("cart-pix-preview").innerHTML =
      `<strong>${Catalog().formatBRL(totals.pixTotal)}</strong> no Pix (${totals.pixPercent}% OFF)`;
    document.getElementById("cart-card-preview").textContent =
      `ou até ${totals.maxInstallments}x de ${Catalog().formatBRL(totals.installmentValue)} sem juros`;

    updateMobileBars();
  }

  function openCartDrawer() {
    hideMiniCart();
    document.getElementById("cart-backdrop").hidden = false;
    document.getElementById("cart-drawer").hidden = false;
    document.body.classList.add("no-scroll");
  }

  function closeCartDrawer() {
    document.getElementById("cart-backdrop").hidden = true;
    document.getElementById("cart-drawer").hidden = true;
    restoreScrollIfNoModal();
  }

  // ==========================================================================
  // FRETE COMPARTILHADO (CARRINHO <-> CHECKOUT) + VIACEP
  // ==========================================================================
  async function calculateSharedShipping(rawCep, triggerViaCep = false) {
    const formatted = Shipping().formatCep(rawCep);
    const cartSummary = Cart().getSummary();

    const result = await Shipping().calculateShipping({
      destinationCep: formatted,
      cartSummary
    });

    if (!result.ok) {
      showToast(result.message, "error");
      return { ok: false };
    }

    state.shippingCep = formatted;
    state.shippingResult = result;
    if (!state.selectedShippingId || !result.quotes.some((q) => q.id === state.selectedShippingId)) {
      state.selectedShippingId = result.quotes[0]?.id || null;
    }
    saveCartMeta();

    // Sincroniza CEP entre carrinho e checkout
    const cartCep = document.getElementById("cart-cep-input");
    const coCep = document.getElementById("co-cep");
    if (cartCep) cartCep.value = formatted;
    if (coCep) coCep.value = formatted;

    Analytics()?.track("add_shipping_info", { value: cartSummary.subtotal });

    if (triggerViaCep) {
      await tryFillAddressViaCep(formatted);
    }

    renderCartUI(false);
    renderCheckoutShippingResults();
    renderCheckoutSummary();
    return { ok: true };
  }

  async function tryFillAddressViaCep(cep) {
    const digits = Shipping().sanitizeCep(cep);
    if (!Shipping().isValidCep(digits) || state.checkout.lastViaCepFetched === digits) return;

    const hint = document.getElementById("cep-status-hint");
    if (hint) hint.textContent = "Buscando endereço pelo CEP...";

    const addr = await Shipping().fetchAddressByCep(digits);
    state.checkout.lastViaCepFetched = digits;

    if (addr.ok) {
      const setIf = (id, value) => {
        const el = document.getElementById(id);
        if (el && value) {
          el.value = value;
          el.classList.remove("invalid");
        }
      };
      setIf("co-street", addr.street);
      setIf("co-neighborhood", addr.neighborhood);
      setIf("co-city", addr.city);
      setIf("co-state", addr.state);

      if (hint) hint.textContent = `Endereço preenchido: ${addr.city}/${addr.state}. Informe o número.`;
      document.getElementById("co-number")?.focus();
    } else if (addr.notFound) {
      if (hint) hint.textContent = "CEP não encontrado. Preencha o endereço manualmente.";
    } else {
      if (hint) hint.textContent = "Preencha o endereço abaixo.";
    }
  }

  // ==========================================================================
  // CHECKOUT EM 3 PASSOS
  // ==========================================================================
  function setCheckoutStep(stepNumber) {
    state.checkout.step = stepNumber;
    [1, 2, 3].forEach((n) => {
      const panel = document.getElementById(`checkout-step-${n}`);
      if (panel) panel.hidden = n !== stepNumber;
    });

    document.querySelectorAll("[data-goto-step]").forEach((dot) => {
      const n = Number(dot.dataset.gotoStep);
      dot.classList.toggle("active", n === stepNumber);
      dot.classList.toggle("completed", n < stepNumber);
    });

    renderCheckoutSummary();
    if (stepNumber === 2) {
      renderCheckoutShippingResults();
      const coCep = document.getElementById("co-cep");
      if (coCep && state.shippingCep) {
        coCep.value = state.shippingCep;
        if (!document.getElementById("co-street").value) {
          tryFillAddressViaCep(state.shippingCep);
        }
      }
    }
  }

  function openCheckoutModal() {
    const summary = Cart().getSummary();
    if (summary.items.length === 0) {
      showToast("Adicione produtos ao carrinho primeiro.", "error");
      return;
    }

    hideMiniCart();
    closeCartDrawer();
    document.getElementById("checkout-modal").hidden = false;
    document.body.classList.add("no-scroll");

    // Recalcula frete se o peso do carrinho mudou desde o último cálculo
    if (
      state.shippingCep &&
      (!state.shippingResult ||
        state.shippingResult.packageInfo.netWeightGrams !== summary.totalWeightGrams)
    ) {
      calculateSharedShipping(state.shippingCep, false);
    }

    setCheckoutStep(1);
    Analytics()?.track("begin_checkout", { value: summary.subtotal });
  }

  function closeCheckoutModal() {
    document.getElementById("checkout-modal").hidden = true;
    restoreScrollIfNoModal();
  }

  function renderCheckoutShippingResults() {
    const resultsBox = document.getElementById("shipping-results");
    const helper = document.getElementById("shipping-helper-text");
    const res = state.shippingResult;

    if (!resultsBox || !helper) return;
    if (!res) {
      resultsBox.hidden = true;
      helper.hidden = false;
      return;
    }

    helper.hidden = true;
    resultsBox.hidden = false;
    resultsBox.innerHTML = res.quotes
      .map((q) => {
        const selected = state.selectedShippingId === q.id;
        return `
          <label class="shipping-option-card ${selected ? "selected" : ""}">
            <div class="shipping-option-left">
              <input type="radio" name="shippingOption" value="${q.id}" ${selected ? "checked" : ""} />
              <div>
                <div class="shipping-option-name">${escapeHtml(q.name)} — ${escapeHtml(q.carrier)}</div>
                <div class="shipping-option-sub">Prazo estimado: ${escapeHtml(q.deadlineLabel)}</div>
              </div>
            </div>
            <div class="shipping-option-price">
              <strong>${q.price === 0 ? "Grátis" : Catalog().formatBRL(q.price)}</strong>
              <span>frete estimado</span>
            </div>
          </label>
        `;
      })
      .join("");
  }

  function renderCheckoutSummary() {
    const method = state.checkout.step === 3 ? state.checkout.paymentMethod : null;
    const totals = computeOrderTotals(method);

    document.getElementById("checkout-items-list").innerHTML = totals.cart.items
      .map((item) => {
        const colorsText = item.colors.map((c) => `${c.name} (${Catalog().formatWeight(c.grams)})`).join(", ");
        return `
          <div class="co-item-row">
            <div>
              <div class="co-item-title">${item.quantity}× ${escapeHtml(item.title)}</div>
              <div class="co-item-sub">${escapeHtml(colorsText)}</div>
            </div>
            <strong>${Catalog().formatBRL(item.unitPrice * item.quantity)}</strong>
          </div>
        `;
      })
      .join("");

    document.getElementById("co-summary-weight").textContent = Catalog().formatWeight(totals.cart.totalWeightGrams);
    document.getElementById("co-summary-subtotal").textContent = Catalog().formatBRL(totals.cart.subtotal);

    const couponRow = document.getElementById("co-summary-coupon-row");
    couponRow.hidden = !totals.coupon;
    if (totals.coupon) {
      document.getElementById("co-summary-coupon-label").textContent = `Cupom (${totals.coupon.code})`;
      document.getElementById("co-summary-coupon").textContent = `- ${Catalog().formatBRL(totals.couponDiscount)}`;
    }

    document.getElementById("co-summary-shipping-method").textContent = totals.quote ? `(${totals.quote.name})` : "";
    document.getElementById("co-summary-shipping").textContent = totals.quote
      ? totals.quote.price === 0
        ? "Grátis"
        : Catalog().formatBRL(totals.quote.price)
      : "A calcular";

    const pixRow = document.getElementById("co-summary-pix-row");
    pixRow.hidden = totals.activePixDiscount <= 0;
    document.getElementById("co-summary-pix-discount").textContent = `- ${Catalog().formatBRL(totals.activePixDiscount)}`;

    document.getElementById("co-summary-total").textContent = Catalog().formatBRL(totals.activeTotal);

    // Textos dinâmicos do Passo 3
    document.getElementById("co-pix-method-total").textContent =
      `${Catalog().formatBRL(totals.pixTotal)} à vista`;
    document.getElementById("co-card-method-total").textContent =
      `até ${totals.maxInstallments}x de ${Catalog().formatBRL(totals.installmentValue)}`;
    document.getElementById("co-pix-savings-strip").innerHTML =
      `Você economiza <strong>${Catalog().formatBRL(totals.pixDiscount)}</strong> pagando no Pix — total final: <strong>${Catalog().formatBRL(totals.pixTotal)}</strong>.`;

    const instList = document.getElementById("co-card-installments-list");
    if (instList) {
      const rows = [1, 2, 3, 6]
        .filter((n) => n <= totals.maxInstallments)
        .map((n) => `<span>${n}x de ${Catalog().formatBRL(totals.baseTotal / n)} sem juros</span>`);
      instList.innerHTML = rows.join("");
    }

    const submitBtn = document.getElementById("checkout-submit-btn");
    if (submitBtn) {
      if (state.checkout.paymentMethod === "pix") {
        submitBtn.textContent = `Gerar QR Code Pix • ${Catalog().formatBRL(totals.pixTotal)}`;
      } else {
        const provider = Config().payment.cardProviderName || "Mercado Pago";
        submitBtn.textContent = Config().payment.cardPaymentLink
          ? `Pagar no Cartão (${provider}) • ${Catalog().formatBRL(totals.baseTotal)}`
          : `Receber link de pagamento (${provider})`;
      }
    }
  }

  function getCheckoutFormData() {
    const val = (id) => (document.getElementById(id)?.value || "").trim();
    return {
      name: val("co-name"),
      email: val("co-email"),
      phone: val("co-phone"),
      cep: val("co-cep"),
      street: val("co-street"),
      number: val("co-number"),
      complement: val("co-complement"),
      neighborhood: val("co-neighborhood"),
      city: val("co-city"),
      state: val("co-state")
    };
  }

  function validateStep1() {
    const errEl = document.getElementById("step-1-error");
    const data = getCheckoutFormData();
    const ids = ["co-name", "co-email", "co-phone"];
    let firstInvalid = null;

    ids.forEach((id) => {
      const el = document.getElementById(id);
      el.classList.remove("invalid");
      if (!el.value.trim()) {
        el.classList.add("invalid");
        if (!firstInvalid) firstInvalid = el;
      }
    });

    if (data.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
      const el = document.getElementById("co-email");
      el.classList.add("invalid");
      if (!firstInvalid) firstInvalid = el;
    }

    if (data.phone.replace(/\D/g, "").length < 10) {
      const el = document.getElementById("co-phone");
      el.classList.add("invalid");
      if (!firstInvalid) firstInvalid = el;
    }

    if (firstInvalid) {
      errEl.hidden = false;
      errEl.textContent = "Preencha corretamente seu nome, e-mail e WhatsApp com DDD.";
      firstInvalid.focus();
      return false;
    }
    errEl.hidden = true;
    return true;
  }

  function validateStep2() {
    const errEl = document.getElementById("step-2-error");
    const data = getCheckoutFormData();
    const ids = ["co-cep", "co-street", "co-number", "co-neighborhood", "co-city", "co-state"];
    let firstInvalid = null;

    ids.forEach((id) => {
      const el = document.getElementById(id);
      el.classList.remove("invalid");
      if (!el.value.trim()) {
        el.classList.add("invalid");
        if (!firstInvalid) firstInvalid = el;
      }
    });

    if (!Shipping().isValidCep(data.cep)) {
      const el = document.getElementById("co-cep");
      el.classList.add("invalid");
      if (!firstInvalid) firstInvalid = el;
    }

    if (firstInvalid) {
      errEl.hidden = false;
      errEl.textContent = "Preencha todos os campos obrigatórios do endereço.";
      firstInvalid.focus();
      return false;
    }

    if (!getSelectedShippingQuote()) {
      errEl.hidden = false;
      errEl.textContent = "Clique em 'Buscar CEP e frete' e selecione PAC ou SEDEX.";
      document.getElementById("calc-shipping-btn")?.focus();
      return false;
    }

    errEl.hidden = true;
    return true;
  }

  function generateOrderCode() {
    const year = new Date().getFullYear();
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `CF-${year}-${rand}`;
  }

  function handleCheckoutSubmit() {
    if (!validateStep1()) {
      setCheckoutStep(1);
      return;
    }
    if (!validateStep2()) {
      setCheckoutStep(2);
      return;
    }

    const data = getCheckoutFormData();
    const totals = computeOrderTotals(state.checkout.paymentMethod);
    const orderCode = generateOrderCode();

    if (state.checkout.paymentMethod === "pix") {
      const pendingOrder = {
        orderCode,
        createdAt: new Date().toISOString(),
        status: "aguardando_pagamento",
        paymentMethod: "PIX",
        customer: data,
        shipping: {
          id: totals.quote.id,
          name: totals.quote.name,
          deadlineLabel: totals.quote.deadlineLabel,
          price: totals.quote.price
        },
        items: totals.cart.items,
        totalUnits: totals.cart.totalUnits,
        totalWeightGrams: totals.cart.totalWeightGrams,
        subtotal: totals.cart.subtotal,
        couponCode: totals.coupon ? totals.coupon.code : null,
        couponDiscount: totals.couponDiscount,
        pixDiscount: totals.pixDiscount,
        total: totals.pixTotal
      };

      const key = Config().storageKeys.pendingPixOrder || "cromafila_pending_pix_order_v3";
      writeDraft(key, pendingOrder);
      try {
        window.sessionStorage.setItem(key, JSON.stringify(pendingOrder));
      } catch (e) {
        // Silencioso
      }

      Analytics()?.track("generate_pix_order", { value: totals.pixTotal, order_id: orderCode });

      Cart().clearCart();
      state.couponCode = null;
      state.shippingResult = null;
      state.selectedShippingId = null;
      saveCartMeta();

      window.location.href = `pix.html?pedido=${encodeURIComponent(orderCode)}`;
      return;
    }

    // Pagamento via Cartão em Link Seguro (Mercado Pago / Pagar.me / Stripe)
    Analytics()?.track("add_payment_info", { payment_type: "card_link", value: totals.baseTotal });
    const configuredLink = String(Config().payment.cardPaymentLink || "").trim();

    if (configuredLink) {
      window.open(configuredLink, "_blank", "noopener,noreferrer");
      showToast("Abrindo link seguro de pagamento no cartão...", "success");
      return;
    }

    // Se ainda não houver link fixo configurado, solicita link seguro do pedido exato via WhatsApp
    const waClean = String(Config().brand.whatsappNumber || "").replace(/\D/g, "");
    const lines = [
      `Olá, *${Config().brand.fullName}*! Quero o link seguro para pagar no *Cartão de Crédito* (${Config().payment.cardProviderName}):`,
      "",
      `*Pedido:* #${orderCode}`,
      `*Cliente:* ${data.name}`,
      `*E-mail:* ${data.email}`,
      ""
    ];
    totals.cart.items.forEach((item, idx) => {
      lines.push(`${idx + 1}. ${item.quantity}× ${item.title} (${Catalog().formatBRL(item.unitPrice * item.quantity)})`);
      item.colors.forEach((c) => lines.push(`   • ${c.name}: ${Catalog().formatWeight(c.grams)}`));
    });
    lines.push("");
    if (totals.coupon) lines.push(`*Cupom (${totals.coupon.code}):* -${Catalog().formatBRL(totals.couponDiscount)}`);
    lines.push(`*Entrega:* ${totals.quote.name} (${totals.quote.deadlineLabel}) — ${Catalog().formatBRL(totals.quote.price)}`);
    lines.push(`*Total no cartão:* ${Catalog().formatBRL(totals.baseTotal)} (até ${totals.maxInstallments}x sem juros)`);
    lines.push(`*Endereço:* ${data.street}, ${data.number}${data.complement ? ` - ${data.complement}` : ""}, ${data.neighborhood}, ${data.city}/${data.state} • CEP ${data.cep}`);

    window.open(`https://wa.me/${waClean}?text=${encodeURIComponent(lines.join("\n"))}`, "_blank", "noopener,noreferrer");
    showToast("Abrindo WhatsApp para envio do link seguro de cartão...", "success");
  }

  // ==========================================================================
  // SINCRONIZAÇÃO GERAL
  // ==========================================================================
  function syncAllViews(animateBadge = false) {
    renderCartUI(animateBadge);
    renderExperimentSection();
    renderBuilderCatalog();
    renderBuilderSummary();
    renderSpoolsSection();

    if (!document.getElementById("color-preview-modal").hidden) renderColorPreviewModal();
    if (!document.getElementById("checkout-modal").hidden) renderCheckoutSummary();
  }

  // ==========================================================================
  // EVENTOS
  // ==========================================================================
  function bindEvents() {
    // Menu Mobile
    const mobileMenuBtn = document.getElementById("mobile-menu-btn");
    const mobileNav = document.getElementById("mobile-nav");
    const closeMobileMenu = () => {
      if (mobileNav) mobileNav.hidden = true;
      mobileMenuBtn?.setAttribute("aria-expanded", "false");
    };

    mobileMenuBtn?.addEventListener("click", () => {
      const open = !mobileNav.hidden;
      mobileNav.hidden = open;
      mobileMenuBtn.setAttribute("aria-expanded", String(!open));
    });

    document.querySelectorAll("[data-close-mobile]").forEach((el) => {
      el.addEventListener("click", closeMobileMenu);
    });

    document.querySelectorAll("[data-switch-mode]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.preventDefault();
        closeMobileMenu();
        switchMode(el.dataset.switchMode, true);
      });
    });

    document.querySelectorAll("[data-mode-tab]").forEach((btn) => {
      btn.addEventListener("click", () => switchMode(btn.dataset.modeTab, false));
    });

    // Políticas (LGPD, Termos, Trocas CDC)
    document.querySelectorAll("[data-open-policy]").forEach((btn) => {
      btn.addEventListener("click", () => openPolicyModal(btn.dataset.openPolicy));
    });
    document.getElementById("close-policy-modal-btn")?.addEventListener("click", closePolicyModal);
    document.getElementById("policy-modal")?.addEventListener("click", (e) => {
      if (e.target.id === "policy-modal") closePolicyModal();
    });

    // Mini-carrinho
    document.getElementById("close-mini-cart-btn")?.addEventListener("click", hideMiniCart);
    document.getElementById("mini-cart-view-btn")?.addEventListener("click", openCartDrawer);
    document.getElementById("mini-cart-checkout-btn")?.addEventListener("click", openCheckoutModal);

    // Barra fixa mobile do carrinho
    document.getElementById("mobile-cart-bar-open")?.addEventListener("click", openCartDrawer);
    document.getElementById("mobile-cart-checkout-btn")?.addEventListener("click", openCheckoutModal);

    // Prévia 3D
    document.addEventListener("click", (e) => {
      const trigger = e.target.closest("[data-open-preview]");
      if (trigger) {
        e.stopPropagation();
        openColorPreviewModal(trigger.dataset.openPreview);
      }
    });

    document.getElementById("close-color-preview-btn")?.addEventListener("click", closeColorPreviewModal);
    document.getElementById("color-preview-modal")?.addEventListener("click", (e) => {
      if (e.target.id === "color-preview-modal") closeColorPreviewModal();
    });
    document.querySelectorAll("[data-stage-bg]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.previewModal.bg = btn.dataset.stageBg;
        renderColorPreviewModal();
      });
    });
    document.querySelectorAll("[data-preview-shape]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.previewModal.shape = btn.dataset.previewShape;
        renderColorPreviewModal();
      });
    });
    document.getElementById("cp-weights-grid")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-cp-weight]");
      if (!btn || btn.disabled) return;
      const grams = Number(btn.dataset.cpWeight);
      const cid = state.previewModal.colorId;
      if (grams <= 0) delete state.builderSelection[cid];
      else state.builderSelection[cid] = grams;
      renderBuilderCatalog();
      renderBuilderSummary();
      renderColorPreviewModal();
      if (grams > 0) {
        const c = Catalog().getColorById(cid);
        showToast(`${c.name} (${Catalog().formatWeight(grams)}) na paleta!`, "success");
      }
    });

    // EXPERIMENTE AS CORES
    document.getElementById("preset-kits-grid")?.addEventListener("click", (e) => {
      const card = e.target.closest("[data-kit-id]");
      if (!card) return;
      state.activePresetKitId = card.dataset.kitId;
      renderExperimentSection();
    });

    document.getElementById("exp-color-grid")?.addEventListener("click", (e) => {
      if (e.target.closest("[data-open-preview]")) return;
      const btn = e.target.closest("[data-exp-color]");
      if (!btn || btn.disabled) return;
      const cid = btn.dataset.expColor;
      const activeKit = Catalog().getPresetKitById(state.activePresetKitId);
      const idx = state.experimentColors.indexOf(cid);
      if (idx >= 0) state.experimentColors.splice(idx, 1);
      else if (state.experimentColors.length < activeKit.colorCount) state.experimentColors.push(cid);
      renderExperimentSection();
    });

    document.getElementById("exp-slots-list")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-exp-remove-index]");
      if (!btn) return;
      state.experimentColors.splice(Number(btn.dataset.expRemoveIndex), 1);
      renderExperimentSection();
    });

    document.getElementById("exp-suggest-btn")?.addEventListener("click", () => {
      const activeKit = Catalog().getPresetKitById(state.activePresetKitId);
      const usageMap = Cart().getColorUsageMap();
      const valid = [];
      for (const cid of [...(activeKit.suggestedColors || []), ...Catalog().getColors().map((c) => c.id)]) {
        if (valid.length >= activeKit.colorCount) break;
        if (!valid.includes(cid) && Catalog().getAvailableStockGrams(cid, usageMap) >= activeKit.gramsPerColor) {
          valid.push(cid);
        }
      }
      state.experimentColors = valid;
      renderExperimentSection();
    });

    document.getElementById("exp-clear-btn")?.addEventListener("click", () => {
      state.experimentColors = [];
      renderExperimentSection();
    });

    document.getElementById("exp-add-cart-btn")?.addEventListener("click", () => {
      const kit = Catalog().getPresetKitById(state.activePresetKitId);
      const result = Cart().addPresetKit(state.activePresetKitId, state.experimentColors);
      if (!result.ok) {
        showToast(result.message, "error");
        return;
      }
      state.experimentColors = [];
      if (state.shippingCep) calculateSharedShipping(state.shippingCep, false);
      syncAllViews(true);
      Analytics()?.track("add_to_cart", { value: kit?.price || 0 });
      showMiniCart(kit ? kit.name : "Kit de filamentos");
    });

    // MONTE SEU KIT
    document.getElementById("builder-category-filters")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-category]");
      if (!btn) return;
      state.builderCategory = btn.dataset.category;
      document.querySelectorAll("#builder-category-filters .filter-pill").forEach((p) => p.classList.toggle("active", p === btn));
      renderBuilderCatalog();
    });

    document.getElementById("builder-search-input")?.addEventListener("input", (e) => {
      state.builderSearch = e.target.value;
      renderBuilderCatalog();
    });

    document.getElementById("builder-reset-filter-btn")?.addEventListener("click", () => {
      state.builderCategory = "all";
      state.builderSearch = "";
      document.getElementById("builder-search-input").value = "";
      document.querySelectorAll("#builder-category-filters .filter-pill").forEach((p) => {
        p.classList.toggle("active", p.dataset.category === "all");
      });
      renderBuilderCatalog();
    });

    document.getElementById("builder-color-grid")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-builder-color]");
      if (!btn || btn.disabled) return;
      const colorId = btn.dataset.builderColor;
      const grams = Number(btn.dataset.builderGrams);
      if (grams <= 0) delete state.builderSelection[colorId];
      else state.builderSelection[colorId] = grams;
      renderBuilderCatalog();
      renderBuilderSummary();
    });

    document.getElementById("summary-items-list")?.addEventListener("change", (e) => {
      const sel = e.target.closest("[data-summary-weight-select]");
      if (!sel) return;
      state.builderSelection[sel.dataset.summaryWeightSelect] = Number(sel.value);
      renderBuilderCatalog();
      renderBuilderSummary();
    });

    document.getElementById("summary-items-list")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-summary-remove]");
      if (!btn) return;
      delete state.builderSelection[btn.dataset.summaryRemove];
      renderBuilderCatalog();
      renderBuilderSummary();
    });

    const summaryPanel = document.getElementById("builder-summary-panel");
    const closeMobileSheet = () => {
      summaryPanel?.classList.remove("mobile-open");
      restoreScrollIfNoModal();
    };

    const handleAddCustomPalette = () => {
      const preCalc = Catalog().calculateCustomKitSummary(state.builderSelection);
      const result = Cart().addCustomKit(state.builderSelection);
      if (!result.ok) {
        showToast(result.message, "error");
        return;
      }
      state.builderSelection = {};
      closeMobileSheet();
      if (state.shippingCep) calculateSharedShipping(state.shippingCep, false);
      syncAllViews(true);
      Analytics()?.track("add_to_cart", { value: preCalc.total });
      showMiniCart(`Paleta Personalizada (${preCalc.colorCount} ${preCalc.colorCount === 1 ? "cor" : "cores"})`);
    };

    document.getElementById("builder-add-cart-btn")?.addEventListener("click", handleAddCustomPalette);
    document.getElementById("mobile-bar-add-btn")?.addEventListener("click", handleAddCustomPalette);
    document.getElementById("builder-clear-btn")?.addEventListener("click", () => {
      state.builderSelection = {};
      closeMobileSheet();
      renderBuilderCatalog();
      renderBuilderSummary();
    });

    document.getElementById("open-mobile-summary-btn")?.addEventListener("click", () => {
      summaryPanel?.classList.add("mobile-open");
      document.body.classList.add("no-scroll");
    });
    document.getElementById("close-mobile-summary-btn")?.addEventListener("click", closeMobileSheet);
    summaryPanel?.addEventListener("click", (e) => {
      if (e.target === summaryPanel) closeMobileSheet();
    });

    // FILAMENTOS 1 KG
    document.getElementById("spools-grid")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-add-spool]");
      if (!btn || btn.disabled) return;
      const color = Catalog().getColorById(btn.dataset.addSpool);
      const result = Cart().addSpool1Kg(btn.dataset.addSpool, 1);
      if (!result.ok) {
        showToast(result.message, "error");
        return;
      }
      if (state.shippingCep) calculateSharedShipping(state.shippingCep, false);
      syncAllViews(true);
      Analytics()?.track("add_to_cart", { value: Catalog().getPriceForWeight(1000, "PLA") });
      showMiniCart(`Carretel PLA 1 kg — ${color?.name || ""}`);
    });

    // CARRINHO + FRETE NO CARRINHO + CUPOM
    document.getElementById("open-cart-btn")?.addEventListener("click", openCartDrawer);
    document.getElementById("close-cart-btn")?.addEventListener("click", closeCartDrawer);
    document.getElementById("continue-shopping-btn")?.addEventListener("click", closeCartDrawer);
    document.getElementById("cart-backdrop")?.addEventListener("click", closeCartDrawer);

    document.getElementById("cart-items-container")?.addEventListener("click", (e) => {
      const qtyBtn = e.target.closest("[data-cart-qty]");
      if (qtyBtn) {
        const [itemId, deltaStr] = qtyBtn.dataset.cartQty.split("|");
        const res = Cart().updateQuantity(itemId, Number(deltaStr));
        if (!res.ok && res.message) showToast(res.message, "error");
        if (state.shippingCep && Cart().getSummary().totalUnits > 0) {
          calculateSharedShipping(state.shippingCep, false);
        }
        syncAllViews(false);
        return;
      }

      const removeColorBtn = e.target.closest("[data-cart-remove-color]");
      if (removeColorBtn) {
        const [itemId, colorId] = removeColorBtn.dataset.cartRemoveColor.split("|");
        Cart().removeColorFromCustomKit(itemId, colorId);
        syncAllViews(false);
        return;
      }

      const removeBtn = e.target.closest("[data-cart-remove]");
      if (removeBtn) {
        Cart().removeItem(removeBtn.dataset.cartRemove);
        syncAllViews(false);
      }
    });

    // Frete no Carrinho
    const cartCepInput = document.getElementById("cart-cep-input");
    cartCepInput?.addEventListener("input", (e) => {
      e.target.value = Shipping().formatCep(e.target.value);
    });
    document.getElementById("cart-calc-shipping-btn")?.addEventListener("click", async () => {
      const btn = document.getElementById("cart-calc-shipping-btn");
      btn.disabled = true;
      btn.textContent = "...";
      await calculateSharedShipping(cartCepInput.value, false);
      btn.disabled = false;
      btn.textContent = "Calcular";
    });
    document.getElementById("cart-shipping-options")?.addEventListener("change", (e) => {
      if (e.target.name === "cartShippingOption") {
        state.selectedShippingId = e.target.value;
        saveCartMeta();
        renderCartUI(false);
        renderCheckoutShippingResults();
        renderCheckoutSummary();
      }
    });

    // Cupom no Carrinho
    document.getElementById("cart-apply-coupon-btn")?.addEventListener("click", () => {
      const input = document.getElementById("cart-coupon-input");
      const code = (input?.value || "").trim().toUpperCase();
      const map = Config().coupons || {};
      const coupon = map[code];
      const subtotal = Cart().getSummary().subtotal;

      if (!coupon) {
        showToast("Cupom inválido ou expirado.", "error");
        return;
      }
      if (subtotal < Number(coupon.minSubtotal || 0)) {
        showToast(`Cupom ${code} válido para pedidos a partir de ${Catalog().formatBRL(coupon.minSubtotal)}.`, "error");
        return;
      }

      state.couponCode = code;
      saveCartMeta();
      if (input) input.value = "";
      renderCartUI(false);
      renderCheckoutSummary();
      showToast(`Cupom ${code} aplicado (${coupon.percent}% OFF)!`, "success");
    });

    document.getElementById("cart-remove-coupon-btn")?.addEventListener("click", () => {
      state.couponCode = null;
      saveCartMeta();
      renderCartUI(false);
      renderCheckoutSummary();
    });

    // CHECKOUT MULTI-PASSO
    document.getElementById("proceed-checkout-btn")?.addEventListener("click", openCheckoutModal);
    document.getElementById("close-checkout-btn")?.addEventListener("click", closeCheckoutModal);

    document.getElementById("co-phone")?.addEventListener("input", (e) => {
      const digits = e.target.value.replace(/\D/g, "").slice(0, 11);
      if (digits.length > 6) {
        e.target.value = `(${digits.slice(0, 2)}) ${digits.slice(2, digits.length - 4)}-${digits.slice(-4)}`;
      } else if (digits.length > 2) {
        e.target.value = `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
      } else {
        e.target.value = digits;
      }
    });

    const coCepInput = document.getElementById("co-cep");
    coCepInput?.addEventListener("input", (e) => {
      e.target.value = Shipping().formatCep(e.target.value);
      if (Shipping().isValidCep(e.target.value)) {
        calculateSharedShipping(e.target.value, true);
      }
    });

    document.getElementById("calc-shipping-btn")?.addEventListener("click", async () => {
      const btn = document.getElementById("calc-shipping-btn");
      btn.disabled = true;
      btn.textContent = "Buscando...";
      await calculateSharedShipping(coCepInput.value, true);
      btn.disabled = false;
      btn.textContent = "Buscar CEP e frete";
    });

    document.getElementById("shipping-results")?.addEventListener("change", (e) => {
      if (e.target.name === "shippingOption") {
        state.selectedShippingId = e.target.value;
        saveCartMeta();
        renderCheckoutShippingResults();
        renderCheckoutSummary();
        renderCartUI(false);
      }
    });

    // Navegação dos Passos 1 -> 2 -> 3
    document.getElementById("step-1-next-btn")?.addEventListener("click", () => {
      if (validateStep1()) setCheckoutStep(2);
    });
    document.getElementById("step-2-back-btn")?.addEventListener("click", () => setCheckoutStep(1));
    document.getElementById("step-2-next-btn")?.addEventListener("click", () => {
      if (validateStep2()) setCheckoutStep(3);
    });
    document.getElementById("step-3-back-btn")?.addEventListener("click", () => setCheckoutStep(2));

    document.querySelectorAll("[data-goto-step]").forEach((dot) => {
      dot.addEventListener("click", () => {
        const target = Number(dot.dataset.gotoStep);
        if (target < state.checkout.step) {
          setCheckoutStep(target);
        } else if (target === 2 && validateStep1()) {
          setCheckoutStep(2);
        } else if (target === 3 && validateStep1() && validateStep2()) {
          setCheckoutStep(3);
        }
      });
    });

    // Forma de Pagamento no Passo 3
    document.querySelectorAll("[data-pay-method]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const method = btn.dataset.payMethod;
        state.checkout.paymentMethod = method;
        document.querySelectorAll("[data-pay-method]").forEach((b) => {
          const active = b === btn;
          b.classList.toggle("active", active);
          b.setAttribute("aria-checked", String(active));
        });
        document.getElementById("subpanel-pix").hidden = method !== "pix";
        document.getElementById("subpanel-card").hidden = method !== "card";
        renderCheckoutSummary();
      });
    });

    document.getElementById("checkout-submit-btn")?.addEventListener("click", handleCheckoutSubmit);

    document.getElementById("checkout-wa-support-btn")?.addEventListener("click", () => {
      const waClean = String(Config().brand.whatsappNumber || "").replace(/\D/g, "");
      window.open(
        `https://wa.me/${waClean}?text=${encodeURIComponent(`Olá, ${Config().brand.fullName}! Estou no checkout e tenho uma dúvida.`)}`,
        "_blank",
        "noopener,noreferrer"
      );
    });

    // ESC fecha modais/drawer
    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      if (!document.getElementById("policy-modal").hidden) closePolicyModal();
      else if (!document.getElementById("color-preview-modal").hidden) closeColorPreviewModal();
      else if (!document.getElementById("checkout-modal").hidden) closeCheckoutModal();
      else if (!document.getElementById("cart-drawer").hidden) closeCartDrawer();
    });
  }

  function init() {
    Cart().init();

    const expDraft = readDraft(Config().storageKeys.experimentDraft, null);
    if (expDraft && expDraft.kitId) {
      state.activePresetKitId = expDraft.kitId;
      state.experimentColors = Array.isArray(expDraft.colors) ? expDraft.colors : [];
    }

    const builderDraft = readDraft(Config().storageKeys.builderDraft, null);
    if (builderDraft && typeof builderDraft === "object") {
      state.builderSelection = builderDraft;
    }

    const cartMeta = readDraft(Config().storageKeys.cartMeta, null);
    if (cartMeta && typeof cartMeta === "object") {
      state.couponCode = cartMeta.couponCode || null;
      state.shippingCep = cartMeta.shippingCep || "";
      state.selectedShippingId = cartMeta.selectedShippingId || null;
    }

    hydrateBrand();
    renderPricingStrip();
    bindEvents();
    switchMode("monte-seu-kit", false);
    syncAllViews(false);

    // Restaura cotação de frete se houver CEP salvo e itens no carrinho
    if (state.shippingCep && Cart().getSummary().totalUnits > 0) {
      calculateSharedShipping(state.shippingCep, false);
    }
  }

  document.addEventListener("DOMContentLoaded", init);
  return { init, switchMode, openCartDrawer, closeCartDrawer };
})();
