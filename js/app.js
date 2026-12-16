/**
 * ============================================================================
 * CONTROLADOR PRINCIPAL — app.js (v2)
 * ============================================================================
 */

window.App = (function () {
  const Config = () => window.StoreConfig;
  const Catalog = () => window.CatalogModule;
  const Cart = () => window.CartModule;
  const Shipping = () => window.ShippingModule;

  const state = {
    activeMode: "monte-seu-kit", // 'monte-seu-kit' | 'experimente' | 'filamentos-1kg'
    activePresetKitId: "kit-experimente",
    experimentColors: [],
    builderSelection: {},
    builderCategory: "all",
    builderSearch: "",
    previewModal: {
      colorId: null,
      shape: "vase",
      bg: "light"
    },
    checkout: {
      finishTab: "whatsapp",
      paymentMethod: "pix",
      shippingResult: null,
      selectedShippingId: null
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
  // HIDRATAÇÃO DE MARCA, PIX E CONTATOS
  // ==========================================================================
  function hydrateBrand() {
    const { brand, payment, shipping } = Config();
    document.title = `${brand.fullName} — Filamentos 3D Fracionados`;

    document.querySelectorAll("[data-brand-name]").forEach((el) => (el.textContent = brand.name));
    document.querySelectorAll("[data-brand-accent]").forEach((el) => (el.textContent = brand.accent));
    document.querySelectorAll("[data-brand-full]").forEach((el) => (el.textContent = brand.fullName));
    document.querySelectorAll("[data-brand-tagline]").forEach((el) => (el.textContent = brand.tagline));

    const logoImg = document.getElementById("header-logo-img");
    if (logoImg && brand.logoPath) logoImg.src = brand.logoPath;

    const waFooter = document.getElementById("footer-whatsapp-text");
    if (waFooter) waFooter.textContent = `WhatsApp: ${brand.whatsappDisplay}`;

    const emailFooter = document.getElementById("footer-email-text");
    if (emailFooter) emailFooter.textContent = brand.email;

    const originFooter = document.getElementById("footer-origin-text");
    if (originFooter) originFooter.textContent = `Origem: ${shipping.originCity}`;

    const yearEl = document.getElementById("footer-year");
    if (yearEl) yearEl.textContent = String(new Date().getFullYear());

    // PIX configurável
    const pixTypeEl = document.getElementById("pix-key-type-label");
    const pixRecipEl = document.getElementById("pix-recipient-name");
    const pixKeyEl = document.getElementById("pix-key-value");
    const pixNoteEl = document.getElementById("pix-note-text");
    if (pixTypeEl) pixTypeEl.textContent = payment.pixKeyType;
    if (pixRecipEl) pixRecipEl.textContent = payment.pixRecipient;
    if (pixKeyEl) pixKeyEl.textContent = payment.pixKey;
    if (pixNoteEl) pixNoteEl.textContent = payment.pixNote;

    const price1kg = Catalog().getPriceForWeight(1000, "PLA");
    const perGram1kg = Catalog().getPricePerGram(1000, "PLA");
    const spoolsPill = document.getElementById("spools-price-pill");
    if (spoolsPill) {
      spoolsPill.innerHTML = `PLA 1 kg • <strong>${Catalog().formatBRL(price1kg)}</strong> (${Catalog().formatBRL(perGram1kg)}/g)`;
    }
  }

  // ==========================================================================
  // TROCA DE MODALIDADE (ABAS LIMPAS — SEM POLUIÇÃO)
  // ==========================================================================
  function switchMode(mode, shouldScroll = false) {
    const valid = ["monte-seu-kit", "experimente", "filamentos-1kg"];
    if (!valid.includes(mode)) return;
    state.activeMode = mode;

    // Atualiza abas
    document.querySelectorAll("[data-mode-tab]").forEach((btn) => {
      const active = btn.dataset.modeTab === mode;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", String(active));
    });

    // Atualiza links do header
    document.querySelectorAll(".desktop-nav .nav-link[data-switch-mode]").forEach((a) => {
      a.classList.toggle("active", a.dataset.switchMode === mode);
    });

    // Mostra apenas o painel ativo
    valid.forEach((m) => {
      const panel = document.getElementById(`mode-${m}`);
      if (panel) panel.hidden = m !== mode;
    });

    updateMobileSummaryBarVisibility();

    if (shouldScroll) {
      document.getElementById("loja")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function updateMobileSummaryBarVisibility() {
    const bar = document.getElementById("mobile-summary-bar");
    const count = Object.keys(state.builderSelection).length;
    const show = state.activeMode === "monte-seu-kit" && count > 0;
    if (bar) bar.hidden = !show;
    document.body.classList.toggle("has-mobile-bar", show);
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
    // Sugere fundo escuro automaticamente para cores muito claras (ex: Branco)
    state.previewModal.bg = color.id === "branco" ? "dark" : "light";

    renderColorPreviewModal();
    document.getElementById("color-preview-modal").hidden = false;
    document.body.classList.add("no-scroll");
  }

  function closeColorPreviewModal() {
    document.getElementById("color-preview-modal").hidden = true;
    if (
      document.getElementById("cart-drawer").hidden &&
      document.getElementById("checkout-modal").hidden &&
      document.getElementById("confirmation-modal").hidden
    ) {
      document.body.classList.remove("no-scroll");
    }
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
    stockEl.textContent =
      available > 0 ? `Disponível: ${Catalog().formatWeight(available)}` : "Esgotado";
    stockEl.style.color = available > 0 ? "var(--success)" : "var(--danger)";

    const stage = document.getElementById("cp-stage");
    stage.className = `cp-stage ${state.previewModal.bg}`;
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

    const weightsGrid = document.getElementById("cp-weights-grid");
    weightsGrid.innerHTML = Catalog()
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
  // MODALIDADE 1 — EXPERIMENTE AS CORES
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

    const titleEl = document.getElementById("exp-active-title");
    const counterEl = document.getElementById("exp-slots-counter");
    const selectedCount = state.experimentColors.length;
    if (titleEl) titleEl.textContent = `${activeKit.name} — escolha ${activeKit.colorCount} cores (${activeKit.gramsPerColor} g cada)`;
    if (counterEl) counterEl.textContent = `${selectedCount} de ${activeKit.colorCount} cores selecionadas`;

    const slotsListEl = document.getElementById("exp-slots-list");
    if (slotsListEl) {
      const chips = [];
      for (let i = 0; i < activeKit.colorCount; i++) {
        const cid = state.experimentColors[i];
        const color = cid ? Catalog().getColorById(cid) : null;
        if (color) {
          chips.push(`
            <span class="slot-chip">
              <span class="color-dot" style="background:${color.hex}"></span>
              ${escapeHtml(color.name)}
              <button type="button" class="slot-chip-remove" data-exp-remove-index="${i}" aria-label="Remover">✕</button>
            </span>
          `);
        } else {
          chips.push(`<span class="slot-chip empty">Cor ${i + 1}</span>`);
        }
      }
      slotsListEl.innerHTML = chips.join("");
    }

    const usageMap = Cart().getColorUsageMap();
    const colorGrid = document.getElementById("exp-color-grid");
    if (colorGrid) {
      colorGrid.innerHTML = Catalog()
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
    }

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
  // MODALIDADE 2 — MONTE SEU KIT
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
    updateMobileSummaryBarVisibility();

    writeDraft(Config().storageKeys.builderDraft, state.builderSelection);
  }

  // ==========================================================================
  // MODALIDADE 3 — FILAMENTOS DE 1 KG
  // ==========================================================================
  function renderSpoolsSection() {
    const grid = document.getElementById("spools-grid");
    if (!grid) return;

    const usageMap = Cart().getColorUsageMap();
    const price1Kg = Catalog().getPriceForWeight(1000, "PLA");
    const perGram = Catalog().getPricePerGram(1000, "PLA");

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
              <strong class="spool-price">${Catalog().formatBRL(price1Kg)}</strong>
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
  // CARRINHO
  // ==========================================================================
  function renderCartUI(cartSummary, animateBadge = false) {
    const badge = document.getElementById("header-cart-badge");
    if (badge) {
      badge.textContent = String(cartSummary.totalUnits);
      if (animateBadge) {
        badge.classList.remove("bump");
        void badge.offsetWidth;
        badge.classList.add("bump");
      }
    }

    document.getElementById("cart-header-meta").textContent = `${cartSummary.totalUnits} ${cartSummary.totalUnits === 1 ? "item" : "itens"} • ${Catalog().formatWeight(cartSummary.totalWeightGrams)}`;

    const container = document.getElementById("cart-items-container");
    const footer = document.getElementById("cart-drawer-footer");

    if (cartSummary.items.length === 0) {
      container.innerHTML = `
        <div class="cart-empty-state">
          <img src="assets/icons/empty-cart.svg" alt="Carrinho vazio" />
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
              <button type="button" class="summary-remove-btn" data-cart-remove="${item.id}" aria-label="Remover">✕</button>
            </div>

            <div class="cart-item-colors">
              ${item.colors
                .map(
                  (c) => `
                  <span class="cart-color-pill">
                    <span class="color-dot" style="background:${c.hex};width:9px;height:9px"></span>
                    ${escapeHtml(c.name)} · ${Catalog().formatWeight(c.grams)}
                    ${canRemoveSingleColor ? `<button type="button" class="cart-color-remove" data-cart-remove-color="${item.id}|${c.colorId}">×</button>` : ""}
                  </span>
                `
                )
                .join("")}
            </div>

            <div class="cart-item-bottom">
              <div class="qty-control">
                <button type="button" class="qty-btn" data-cart-qty="${item.id}|-1">−</button>
                <span class="qty-value">${item.quantity}</span>
                <button type="button" class="qty-btn" data-cart-qty="${item.id}|1">+</button>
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

    document.getElementById("cart-total-weight").textContent = Catalog().formatWeight(cartSummary.totalWeightGrams);
    document.getElementById("cart-subtotal").textContent = Catalog().formatBRL(cartSummary.subtotal);

    const discRow = document.getElementById("cart-discounts-row");
    discRow.hidden = cartSummary.totalDiscounts <= 0;
    document.getElementById("cart-total-discounts").textContent = `- ${Catalog().formatBRL(cartSummary.totalDiscounts)}`;
  }

  function openCartDrawer() {
    document.getElementById("cart-backdrop").hidden = false;
    document.getElementById("cart-drawer").hidden = false;
    document.body.classList.add("no-scroll");
  }

  function closeCartDrawer() {
    document.getElementById("cart-backdrop").hidden = true;
    document.getElementById("cart-drawer").hidden = true;
    if (
      document.getElementById("checkout-modal").hidden &&
      document.getElementById("confirmation-modal").hidden &&
      document.getElementById("color-preview-modal").hidden
    ) {
      document.body.classList.remove("no-scroll");
    }
  }

  // ==========================================================================
  // CHECKOUT (SEM PRÉ-VISUALIZAÇÃO DA MENSAGEM WHATSAPP)
  // ==========================================================================
  function getSelectedShippingQuote() {
    const res = state.checkout.shippingResult;
    if (!res || !res.ok || !Array.isArray(res.quotes)) return null;
    return res.quotes.find((q) => q.id === state.checkout.selectedShippingId) || null;
  }

  function openCheckoutModal() {
    const summary = Cart().getSummary();
    if (summary.items.length === 0) {
      showToast("Adicione produtos ao carrinho primeiro.", "error");
      return;
    }

    closeCartDrawer();
    document.getElementById("checkout-modal").hidden = false;
    document.body.classList.add("no-scroll");

    if (
      state.checkout.shippingResult &&
      state.checkout.shippingResult.packageInfo.netWeightGrams !== summary.totalWeightGrams
    ) {
      state.checkout.shippingResult = null;
      state.checkout.selectedShippingId = null;
      renderShippingResults();
    }

    renderCheckoutSummary();
  }

  function closeCheckoutModal() {
    document.getElementById("checkout-modal").hidden = true;
    document.body.classList.remove("no-scroll");
  }

  function renderCheckoutSummary() {
    const summary = Cart().getSummary();
    const quote = getSelectedShippingQuote();
    const shippingPrice = quote ? quote.price : 0;
    const grandTotal = Number((summary.subtotal + shippingPrice).toFixed(2));

    document.getElementById("checkout-items-list").innerHTML = summary.items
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

    document.getElementById("co-summary-weight").textContent = Catalog().formatWeight(summary.totalWeightGrams);
    document.getElementById("co-summary-subtotal").textContent = Catalog().formatBRL(summary.subtotal);

    const discRow = document.getElementById("co-summary-discount-row");
    discRow.hidden = summary.totalDiscounts <= 0;
    document.getElementById("co-summary-discount").textContent = `- ${Catalog().formatBRL(summary.totalDiscounts)}`;

    document.getElementById("co-summary-shipping-method").textContent = quote ? `(${quote.name})` : "";
    document.getElementById("co-summary-shipping").textContent = quote ? Catalog().formatBRL(quote.price) : "A calcular";
    document.getElementById("co-summary-total").textContent = Catalog().formatBRL(grandTotal);

    const instSelect = document.getElementById("mock-card-installments");
    if (instSelect) {
      instSelect.innerHTML = [1, 2, 3, 4, 5, 6]
        .map((n) => `<option value="${n}x">${n}x de ${Catalog().formatBRL(grandTotal / n)} sem juros</option>`)
        .join("");
    }
  }

  function renderShippingResults() {
    const resultsBox = document.getElementById("shipping-results");
    const helper = document.getElementById("shipping-helper-text");
    const res = state.checkout.shippingResult;

    if (!res) {
      resultsBox.hidden = true;
      helper.hidden = false;
      return;
    }

    helper.hidden = true;
    resultsBox.hidden = false;

    resultsBox.innerHTML = `
      <div class="shipping-pkg-meta">
        <span><strong>Destino:</strong> ${escapeHtml(res.destinationCep)} (${escapeHtml(res.regionName)})</span>
        <span><strong>Caixa est.:</strong> ${escapeHtml(res.packageInfo.dimensionsLabel)} • ${res.packageInfo.weightKg.toFixed(2)} kg</span>
      </div>
      ${res.quotes
        .map((q) => {
          const selected = state.checkout.selectedShippingId === q.id;
          return `
            <label class="shipping-option-card ${selected ? "selected" : ""}">
              <div class="shipping-option-left">
                <input type="radio" name="shippingOption" value="${q.id}" ${selected ? "checked" : ""} />
                <div>
                  <div class="shipping-option-name">${escapeHtml(q.name)} (Simulação)</div>
                  <div class="shipping-option-sub">${escapeHtml(q.deadlineLabel)}</div>
                </div>
              </div>
              <div class="shipping-option-price">
                <strong>${Catalog().formatBRL(q.price)}</strong>
                <span>estimado</span>
              </div>
            </label>
          `;
        })
        .join("")}
      <div class="shipping-disclaimer">Valores simulados para demonstração.</div>
    `;
  }

  async function handleCalculateShipping() {
    const cepInput = document.getElementById("co-cep");
    const btn = document.getElementById("calc-shipping-btn");
    cepInput.value = Shipping().formatCep(cepInput.value);

    btn.disabled = true;
    btn.textContent = "...";

    const result = await Shipping().calculateShipping({
      destinationCep: cepInput.value,
      cartSummary: Cart().getSummary()
    });

    btn.disabled = false;
    btn.textContent = "Calcular";

    if (!result.ok) {
      showToast(result.message, "error");
      cepInput.classList.add("invalid");
      cepInput.focus();
      return;
    }

    cepInput.classList.remove("invalid");
    state.checkout.shippingResult = result;
    state.checkout.selectedShippingId = result.quotes[0]?.id || null;

    renderShippingResults();
    renderCheckoutSummary();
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

  function validateCheckoutForm() {
    const errorEl = document.getElementById("checkout-form-error");
    const data = getCheckoutFormData();
    const requiredIds = [
      "co-name", "co-email", "co-phone", "co-cep",
      "co-street", "co-number", "co-neighborhood", "co-city", "co-state"
    ];

    let firstInvalid = null;
    requiredIds.forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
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

    if (!Shipping().isValidCep(data.cep)) {
      const el = document.getElementById("co-cep");
      el.classList.add("invalid");
      if (!firstInvalid) firstInvalid = el;
    }

    if (firstInvalid) {
      errorEl.hidden = false;
      errorEl.textContent = "Preencha os campos obrigatórios destacados.";
      firstInvalid.focus();
      return false;
    }

    if (!getSelectedShippingQuote()) {
      errorEl.hidden = false;
      errorEl.textContent = "Calcule e selecione uma opção de entrega.";
      document.getElementById("calc-shipping-btn")?.focus();
      return false;
    }

    errorEl.hidden = true;
    return true;
  }

  function buildWhatsAppMessage() {
    const data = getCheckoutFormData();
    const summary = Cart().getSummary();
    const quote = getSelectedShippingQuote();
    const grandTotal = Number((summary.subtotal + (quote ? quote.price : 0)).toFixed(2));

    const lines = [
      `Olá, *${Config().brand.fullName}*! Gostaria de fazer meu pedido:`,
      "",
      `*Cliente:* ${data.name}`,
      `*Telefone:* ${data.phone}`,
      `*E-mail:* ${data.email}`,
      "",
      "*ITENS:*"
    ];

    summary.items.forEach((item, idx) => {
      lines.push(`${idx + 1}. *${item.quantity}× ${item.title}* — ${Catalog().formatBRL(item.unitPrice * item.quantity)}`);
      item.colors.forEach((c) => {
        lines.push(`   • ${c.name}: ${Catalog().formatWeight(c.grams)}`);
      });
    });

    lines.push("");
    lines.push(`*Peso total:* ${Catalog().formatWeight(summary.totalWeightGrams)}`);
    lines.push(`*Subtotal:* ${Catalog().formatBRL(summary.subtotal)}`);
    if (quote) {
      lines.push(`*Frete (simulado):* ${quote.name} (${quote.deadlineLabel}) — ${Catalog().formatBRL(quote.price)}`);
    }
    lines.push(`*TOTAL:* ${Catalog().formatBRL(grandTotal)}`);
    lines.push("");
    lines.push("*ENDEREÇO:*");
    lines.push(`${data.street}, ${data.number}${data.complement ? ` - ${data.complement}` : ""}`);
    lines.push(`${data.neighborhood} — ${data.city}/${data.state} • CEP ${data.cep}`);

    return lines.join("\n");
  }

  function handleFinishWhatsApp() {
    if (!validateCheckoutForm()) return;
    const msg = buildWhatsAppMessage();
    const waNumber = Config().brand.whatsappNumber.replace(/\D/g, "");
    window.open(`https://wa.me/${waNumber}?text=${encodeURIComponent(msg)}`, "_blank", "noopener,noreferrer");
    showToast("Abrindo WhatsApp com seu pedido...", "success");
  }

  function handleConfirmDemoPayment() {
    if (!validateCheckoutForm()) return;

    const data = getCheckoutFormData();
    const summary = Cart().getSummary();
    const quote = getSelectedShippingQuote();
    const grandTotal = Number((summary.subtotal + quote.price).toFixed(2));
    const orderCode = `#CF-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const methodLabel =
      state.checkout.paymentMethod === "pix"
        ? "PIX"
        : `Cartão (${document.getElementById("mock-card-installments")?.value || "1x"} • Demo)`;

    document.getElementById("confirm-receipt-content").innerHTML = `
      <div class="receipt-row"><span>Pedido</span><strong>${orderCode}</strong></div>
      <div class="receipt-row"><span>Cliente</span><strong>${escapeHtml(data.name)}</strong></div>
      <div class="receipt-row"><span>Pagamento</span><strong>${escapeHtml(methodLabel)}</strong></div>
      <div class="receipt-row"><span>Entrega</span><strong>${escapeHtml(quote.name)} (${escapeHtml(quote.deadlineLabel)})</strong></div>
      <div class="receipt-row"><span>Itens</span><strong>${summary.totalUnits} (${Catalog().formatWeight(summary.totalWeightGrams)})</strong></div>
      <div class="summary-divider"></div>
      <div class="receipt-row"><span>Total</span><strong>${Catalog().formatBRL(grandTotal)}</strong></div>
    `;

    Cart().clearCart();
    state.checkout.shippingResult = null;
    state.checkout.selectedShippingId = null;
    renderShippingResults();

    closeCheckoutModal();
    document.getElementById("confirmation-modal").hidden = false;
    document.body.classList.add("no-scroll");
  }

  // ==========================================================================
  // SINCRONIZAÇÃO GERAL
  // ==========================================================================
  function syncAllViews(animateBadge = false) {
    renderCartUI(Cart().getSummary(), animateBadge);
    renderExperimentSection();
    renderBuilderCatalog();
    renderBuilderSummary();
    renderSpoolsSection();

    if (!document.getElementById("color-preview-modal").hidden) {
      renderColorPreviewModal();
    }
    if (!document.getElementById("checkout-modal").hidden) {
      renderCheckoutSummary();
    }
  }

  // ==========================================================================
  // EVENTOS
  // ==========================================================================
  function bindEvents() {
    // Menu Mobile
    const mobileMenuBtn = document.getElementById("mobile-menu-btn");
    const mobileNav = document.getElementById("mobile-nav");
    mobileMenuBtn?.addEventListener("click", () => {
      const open = !mobileNav.hidden;
      mobileNav.hidden = open;
      mobileMenuBtn.setAttribute("aria-expanded", String(!open));
    });

    const closeMobileMenu = () => {
      if (mobileNav) mobileNav.hidden = true;
      mobileMenuBtn?.setAttribute("aria-expanded", "false");
    };

    // Links que trocam de aba + rolam para a loja
    document.querySelectorAll("[data-switch-mode]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.preventDefault();
        closeMobileMenu();
        switchMode(el.dataset.switchMode, true);
      });
    });

    document.querySelectorAll("[data-go-top]").forEach((el) => {
      el.addEventListener("click", () => closeMobileMenu());
    });

    // Abas da loja
    document.querySelectorAll("[data-mode-tab]").forEach((btn) => {
      btn.addEventListener("click", () => switchMode(btn.dataset.modeTab, false));
    });

    // Abrir Modal de Prévia 3D de qualquer seção (delegação global limpa)
    document.addEventListener("click", (e) => {
      const trigger = e.target.closest("[data-open-preview]");
      if (trigger) {
        e.stopPropagation();
        openColorPreviewModal(trigger.dataset.openPreview);
      }
    });

    // Controles do Modal de Prévia 3D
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
      if (grams <= 0) {
        delete state.builderSelection[cid];
      } else {
        state.builderSelection[cid] = grams;
      }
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
      if (idx >= 0) {
        state.experimentColors.splice(idx, 1);
      } else if (state.experimentColors.length < activeKit.colorCount) {
        state.experimentColors.push(cid);
      }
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
      const result = Cart().addPresetKit(state.activePresetKitId, state.experimentColors);
      if (!result.ok) {
        showToast(result.message, "error");
        return;
      }
      state.experimentColors = [];
      syncAllViews(true);
      showToast(result.message, "success", { label: "Carrinho", onClick: openCartDrawer });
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
      if (document.getElementById("cart-drawer").hidden && document.getElementById("checkout-modal").hidden) {
        document.body.classList.remove("no-scroll");
      }
    };

    const handleAddCustomPalette = () => {
      const result = Cart().addCustomKit(state.builderSelection);
      if (!result.ok) {
        showToast(result.message, "error");
        return;
      }
      state.builderSelection = {};
      closeMobileSheet();
      syncAllViews(true);
      showToast(result.message, "success", { label: "Carrinho", onClick: openCartDrawer });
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
      const result = Cart().addSpool1Kg(btn.dataset.addSpool, 1);
      if (!result.ok) {
        showToast(result.message, "error");
        return;
      }
      syncAllViews(true);
      showToast(result.message, "success", { label: "Carrinho", onClick: openCartDrawer });
    });

    // CARRINHO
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

    // CHECKOUT
    document.getElementById("proceed-checkout-btn")?.addEventListener("click", openCheckoutModal);
    document.getElementById("close-checkout-btn")?.addEventListener("click", closeCheckoutModal);

    document.getElementById("co-cep")?.addEventListener("input", (e) => {
      e.target.value = Shipping().formatCep(e.target.value);
    });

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

    document.getElementById("calc-shipping-btn")?.addEventListener("click", handleCalculateShipping);
    document.getElementById("shipping-results")?.addEventListener("change", (e) => {
      if (e.target.name === "shippingOption") {
        state.checkout.selectedShippingId = e.target.value;
        renderShippingResults();
        renderCheckoutSummary();
      }
    });

    document.querySelectorAll("[data-finish-tab]").forEach((tab) => {
      tab.addEventListener("click", () => {
        const target = tab.dataset.finishTab;
        state.checkout.finishTab = target;
        document.querySelectorAll("[data-finish-tab]").forEach((t) => {
          t.classList.toggle("active", t === tab);
          t.setAttribute("aria-selected", String(t === tab));
        });
        document.getElementById("panel-whatsapp").hidden = target !== "whatsapp";
        document.getElementById("panel-payment").hidden = target !== "payment";
      });
    });

    document.querySelectorAll("[data-pay-method]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const method = btn.dataset.payMethod;
        state.checkout.paymentMethod = method;
        document.querySelectorAll("[data-pay-method]").forEach((b) => b.classList.toggle("active", b === btn));
        document.getElementById("subpanel-pix").hidden = method !== "pix";
        document.getElementById("subpanel-card").hidden = method !== "card";
      });
    });

    document.getElementById("mock-card-number")?.addEventListener("input", (e) => {
      const digits = e.target.value.replace(/\D/g, "").slice(0, 16);
      e.target.value = digits.replace(/(\d{4})(?=\d)/g, "$1 ");
    });
    document.getElementById("mock-card-exp")?.addEventListener("input", (e) => {
      const digits = e.target.value.replace(/\D/g, "").slice(0, 4);
      e.target.value = digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
    });

    document.getElementById("copy-pix-btn")?.addEventListener("click", async () => {
      const key = Config().payment.pixKey;
      try {
        await navigator.clipboard.writeText(key);
        showToast("Chave PIX copiada!", "success");
      } catch (e) {
        const ta = document.createElement("textarea");
        ta.value = key;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        ta.remove();
        showToast("Chave PIX copiada!", "success");
      }
    });

    document.getElementById("finish-whatsapp-btn")?.addEventListener("click", handleFinishWhatsApp);
    document.getElementById("confirm-demo-payment-btn")?.addEventListener("click", handleConfirmDemoPayment);

    document.getElementById("close-confirmation-btn")?.addEventListener("click", () => {
      document.getElementById("confirmation-modal").hidden = true;
      document.body.classList.remove("no-scroll");
      syncAllViews(false);
    });

    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      if (!document.getElementById("color-preview-modal").hidden) closeColorPreviewModal();
      else if (!document.getElementById("confirmation-modal").hidden) {
        document.getElementById("confirmation-modal").hidden = true;
        document.body.classList.remove("no-scroll");
      } else if (!document.getElementById("checkout-modal").hidden) closeCheckoutModal();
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

    hydrateBrand();
    renderPricingStrip();
    bindEvents();
    switchMode("monte-seu-kit", false);
    syncAllViews(false);
  }

  document.addEventListener("DOMContentLoaded", init);
  return { init, switchMode, openCartDrawer, closeCartDrawer };
})();
