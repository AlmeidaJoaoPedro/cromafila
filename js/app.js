/**
 * ============================================================================
 * CONTROLADOR PRINCIPAL DA INTERFACE — app.js
 * ============================================================================
 * Conecta StoreConfig, CatalogModule, CartModule e ShippingModule à UI.
 */

window.App = (function () {
  const Config = () => window.StoreConfig;
  const Catalog = () => window.CatalogModule;
  const Cart = () => window.CartModule;
  const Shipping = () => window.ShippingModule;

  // Estado reativo da interface
  const state = {
    activePresetKitId: "kit-experimente",
    experimentColors: [], // array de colorIds selecionados no Experimente as Cores
    builderSelection: {}, // { [colorId]: grams } no Monte seu Kit
    builderCategory: "all",
    builderSearch: "",
    mobileSummaryOpen: false,
    checkout: {
      finishTab: "whatsapp", // 'whatsapp' | 'payment'
      paymentMethod: "pix", // 'pix' | 'card'
      shippingResult: null,
      selectedShippingId: null
    }
  };

  // Utilitários de storage para rascunhos de personalização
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
      // Silencioso em modo restrito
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

  // ==========================================================================
  // TOAST FEEDBACK
  // ==========================================================================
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
      toast.style.transform = "translateY(8px)";
      toast.style.transition = "all 0.2s ease";
      setTimeout(() => toast.remove(), 220);
    }, 3600);
  }

  // ==========================================================================
  // HIDRATAÇÃO DA IDENTIDADE CENTRALIZADA
  // ==========================================================================
  function hydrateBrand() {
    const { brand, shipping } = Config();
    document.title = `${brand.fullName} — Filamentos 3D Fracionados Sob Medida`;

    document.querySelectorAll("[data-brand-name]").forEach((el) => {
      el.textContent = brand.name;
    });
    document.querySelectorAll("[data-brand-accent]").forEach((el) => {
      el.textContent = brand.accent;
    });
    document.querySelectorAll("[data-brand-full]").forEach((el) => {
      el.textContent = brand.fullName;
    });
    document.querySelectorAll("[data-brand-tagline]").forEach((el) => {
      el.textContent = brand.tagline;
    });

    const logoImg = document.getElementById("header-logo-img");
    if (logoImg && brand.logoPath) logoImg.src = brand.logoPath;

    const waFooter = document.getElementById("footer-whatsapp-text");
    if (waFooter) waFooter.textContent = `WhatsApp: ${brand.whatsappDisplay}`;

    const emailFooter = document.getElementById("footer-email-text");
    if (emailFooter) emailFooter.textContent = brand.email;

    const originFooter = document.getElementById("footer-origin-text");
    if (originFooter) {
      originFooter.textContent = `Origem simulada: CEP ${shipping.originCep} (${shipping.originCity})`;
    }

    const waCheckoutDisplay = document.getElementById("wa-number-display");
    if (waCheckoutDisplay) waCheckoutDisplay.textContent = brand.whatsappDisplay;

    const yearEl = document.getElementById("footer-year");
    if (yearEl) yearEl.textContent = String(new Date().getFullYear());

    const price1kg = Catalog().getPriceForWeight(1000, "PLA");
    const perGram1kg = Catalog().getPricePerGram(1000, "PLA");
    const spoolsPill = document.getElementById("spools-price-pill");
    if (spoolsPill) {
      spoolsPill.innerHTML = `PLA 1 kg • <strong>${Catalog().formatBRL(price1kg)}</strong> <span>(${Catalog().formatBRL(perGram1kg)}/g)</span>`;
    }
  }

  // ==========================================================================
  // TABELA DE PREÇOS PROGRESSIVOS (MONTE SEU KIT)
  // ==========================================================================
  function renderPricingStrip() {
    const container = document.getElementById("pricing-strip");
    if (!container) return;

    const table = Catalog().getPricingTable("PLA");
    const weights = Object.keys(table)
      .map(Number)
      .sort((a, b) => a - b);

    container.innerHTML = weights
      .map((grams) => {
        const price = table[grams];
        const perGram = Catalog().getPricePerGram(grams, "PLA");
        const savingsPct = Catalog().getTierSavingsPercent(grams, "PLA");
        return `
          <div class="pricing-tier-pill">
            <div class="pricing-tier-top">
              <span class="pricing-tier-weight">${Catalog().formatWeight(grams)}</span>
              ${
                savingsPct > 0
                  ? `<span class="pricing-tier-save">-${savingsPct}% / g</span>`
                  : `<span class="mini-tag">Base</span>`
              }
            </div>
            <div class="pricing-tier-price">${Catalog().formatBRL(price)}</div>
            <div class="pricing-tier-gram">${Catalog().formatBRL(perGram)} / grama</div>
          </div>
        `;
      })
      .join("");
  }

  // ==========================================================================
  // MODALIDADE 1 — EXPERIMENTE AS CORES
  // ==========================================================================
  function renderExperimentSection() {
    const kits = Catalog().getPresetKits();
    const activeKit =
      kits.find((k) => k.id === state.activePresetKitId) || kits[1] || kits[0];
    state.activePresetKitId = activeKit.id;

    // Garante que o número de cores selecionadas não exceda o kit atual
    if (state.experimentColors.length > activeKit.colorCount) {
      state.experimentColors = state.experimentColors.slice(0, activeKit.colorCount);
    }

    // 1. Renderiza cards de escolha do kit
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
              <div class="kit-specs-row">
                <span class="kit-spec-tag">${kit.colorCount} cores</span>
                <span class="kit-spec-tag">${kit.gramsPerColor} g cada</span>
                <span class="kit-spec-tag">Total ${Catalog().formatWeight(kit.totalGrams)}</span>
              </div>
              <p class="kit-card-desc">${escapeHtml(kit.description)}</p>
              <div class="kit-card-pricing">
                <div>
                  ${
                    kit.savings > 0
                      ? `<span class="price-strike">${Catalog().formatBRL(kit.individualTotal)}</span>`
                      : ""
                  }
                  <div class="kit-price-main">${Catalog().formatBRL(kit.price)}</div>
                </div>
                ${
                  kit.savings > 0
                    ? `<span class="savings-pill">Economize ${Catalog().formatBRL(kit.savings)} (${kit.savingsPercent}%)</span>`
                    : ""
                }
              </div>
            </button>
          `;
        })
        .join("");
    }

    // 2. Atualiza cabeçalho do personalizador
    const badgeEl = document.getElementById("exp-active-badge");
    const titleEl = document.getElementById("exp-active-title");
    const descEl = document.getElementById("exp-active-desc");
    if (badgeEl) badgeEl.textContent = `${activeKit.name} • ${activeKit.colorCount} × ${activeKit.gramsPerColor} g`;
    if (titleEl) titleEl.textContent = `Escolha ${activeKit.colorCount} cores para o seu ${activeKit.name}`;
    if (descEl) {
      descEl.textContent = `Cada cor escolhida inclui ${activeKit.gramsPerColor} g de PLA 1.75 mm. Estoque compartilhado em tempo real com toda a loja.`;
    }

    // 3. Slots selecionados
    const counterEl = document.getElementById("exp-slots-counter");
    const weightEl = document.getElementById("exp-slots-weight");
    const slotsListEl = document.getElementById("exp-slots-list");

    const selectedCount = state.experimentColors.length;
    if (counterEl) {
      counterEl.textContent = `${selectedCount} de ${activeKit.colorCount} cores selecionadas`;
    }
    if (weightEl) {
      weightEl.textContent = `Peso total do kit: ${Catalog().formatWeight(activeKit.totalGrams)}`;
    }

    if (slotsListEl) {
      const chipsHtml = [];
      for (let i = 0; i < activeKit.colorCount; i++) {
        const cid = state.experimentColors[i];
        if (cid) {
          const color = Catalog().getColorById(cid);
          if (color) {
            chipsHtml.push(`
              <span class="slot-chip">
                <span class="color-dot" style="background:${color.hex}"></span>
                ${escapeHtml(color.name)} (${activeKit.gramsPerColor} g)
                <button type="button" class="slot-chip-remove" data-exp-remove-index="${i}" aria-label="Remover ${escapeHtml(color.name)}">✕</button>
              </span>
            `);
          }
        } else {
          chipsHtml.push(`<span class="slot-chip empty">Cor ${i + 1}</span>`);
        }
      }
      slotsListEl.innerHTML = chipsHtml.join("");
    }

    // 4. Grid de cores disponíveis (estoque compartilhado)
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
            <button type="button"
                    class="exp-color-tile ${isSelected ? "selected" : ""}"
                    data-exp-color="${color.id}"
                    ${!canSelect || isFull ? "disabled" : ""}
                    title="${
                      !canSelect
                        ? `Estoque insuficiente para ${activeKit.gramsPerColor} g`
                        : isFull
                        ? "Kit completo — remova uma cor para trocar"
                        : `Selecionar ${color.name}`
                    }">
              ${isSelected ? `<span class="exp-tile-check" aria-hidden="true">✓</span>` : ""}
              ${Catalog().renderFilamentCoilSVG(color, activeKit.gramsPerColor)}
              <span class="exp-color-name">${escapeHtml(color.name)}</span>
              <span class="exp-color-meta">${
                canSelect ? `${escapeHtml(color.finish)} • ${Catalog().formatWeight(available)}` : "Sem estoque"
              }</span>
            </button>
          `;
        })
        .join("");
    }

    // 5. Rodapé do personalizador
    const fWeight = document.getElementById("exp-footer-weight");
    const fInd = document.getElementById("exp-footer-individual");
    const fPrice = document.getElementById("exp-footer-price");
    const fSav = document.getElementById("exp-footer-savings");
    const addBtn = document.getElementById("exp-add-cart-btn");

    if (fWeight) fWeight.textContent = Catalog().formatWeight(activeKit.totalGrams);
    if (fInd) fInd.textContent = Catalog().formatBRL(activeKit.individualTotal);
    if (fPrice) fPrice.textContent = Catalog().formatBRL(activeKit.price);
    if (fSav) {
      fSav.textContent =
        activeKit.savings > 0
          ? `Economize ${Catalog().formatBRL(activeKit.savings)} (${activeKit.savingsPercent}%)`
          : "Preço tabelado";
    }

    if (addBtn) {
      const remaining = activeKit.colorCount - selectedCount;
      if (remaining > 0) {
        addBtn.disabled = true;
        addBtn.textContent = `Escolha mais ${remaining} ${remaining === 1 ? "cor" : "cores"}`;
      } else {
        addBtn.disabled = false;
        addBtn.textContent = `Adicionar ${activeKit.name} • ${Catalog().formatBRL(activeKit.price)}`;
      }
    }

    writeDraft(Config().storageKeys.experimentDraft, {
      kitId: state.activePresetKitId,
      colors: state.experimentColors
    });
  }

  // ==========================================================================
  // MODALIDADE 2 — MONTE SEU KIT (CORE FEATURE)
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
        const matchesCat =
          state.builderCategory === "all" || color.category === state.builderCategory;
        const matchesQuery =
          !query ||
          color.name.toLowerCase().includes(query) ||
          color.subtitle.toLowerCase().includes(query) ||
          color.finish.toLowerCase().includes(query);
        return matchesCat && matchesQuery;
      });

    if (filteredColors.length === 0) {
      grid.innerHTML = "";
      if (emptyState) emptyState.hidden = false;
      return;
    }

    if (emptyState) emptyState.hidden = true;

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
        const stockText =
          available === 0
            ? "Esgotado"
            : `Disp.: ${Catalog().formatWeight(available)}`;

        return `
          <article class="filament-card ${isSelected ? "selected" : ""}" data-color-card="${color.id}">
            <div class="filament-card-head">
              <div class="filament-visual-box">
                ${Catalog().renderFilamentCoilSVG(color, selectedGrams)}
              </div>
              <div class="filament-info">
                <div class="filament-title-row">
                  <span class="color-dot" style="background:${color.hex}"></span>
                  <h3 class="filament-name">${escapeHtml(color.name)}</h3>
                </div>
                <div class="filament-sub">${escapeHtml(color.subtitle)} • ${escapeHtml(color.brand)}</div>
                <div class="filament-tags">
                  <span class="mini-tag">${escapeHtml(color.material)} 1.75mm</span>
                  <span class="mini-tag">${escapeHtml(color.finish)}</span>
                  <span class="stock-tag ${stockClass}">${stockText}</span>
                </div>
              </div>
            </div>

            <div>
              <div class="weight-selector-label">
                <span>Quantidade desta cor</span>
                ${
                  isSelected
                    ? `<span class="text-success">Selecionado: ${Catalog().formatWeight(selectedGrams)}</span>`
                    : `<span>A partir de ${Catalog().formatBRL(Catalog().getPriceForWeight(50, color.material))}</span>`
                }
              </div>
              <div class="weight-pills-grid" role="group" aria-label="Selecionar peso para ${escapeHtml(color.name)}">
                ${weightOptions
                  .map((opt) => {
                    const active = selectedGrams === opt.grams;
                    const disabled = opt.grams > 0 && opt.grams > available;
                    return `
                      <button type="button"
                              class="weight-btn ${active ? "active" : ""} ${opt.grams === 0 ? "zero-opt" : ""}"
                              data-builder-color="${color.id}"
                              data-builder-grams="${opt.grams}"
                              ${disabled ? "disabled" : ""}>
                        ${escapeHtml(opt.label)}
                      </button>
                    `;
                  })
                  .join("")}
              </div>
            </div>

            <div class="filament-card-price">
              ${
                isSelected
                  ? `
                    <strong class="card-price-main">${Catalog().formatBRL(price)}</strong>
                    <span class="card-price-gram">${Catalog().formatBRL(perGram)}/g</span>
                  `
                  : `
                    <span class="card-price-main muted">Não incluído na paleta</span>
                    <span class="card-price-gram">—</span>
                  `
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

    // Meta
    const metaEl = document.getElementById("summary-meta-text");
    if (metaEl) {
      metaEl.textContent =
        summary.colorCount === 0
          ? "Selecione quantidades nos cards ao lado"
          : `${summary.colorCount} ${summary.colorCount === 1 ? "cor" : "cores"} • ${Catalog().formatWeight(summary.totalGrams)} no total`;
    }

    // Progresso do desconto bônus
    const bonusBox = document.getElementById("summary-bonus-box");
    if (bonusBox && summary.bonusRule && summary.bonusRule.enabled) {
      const rule = summary.bonusRule;
      if (summary.bonusEligible) {
        bonusBox.className = "bonus-progress-box unlocked";
        bonusBox.innerHTML = `
          <strong>🎉 ${escapeHtml(rule.label)} aplicado!</strong>
          <div>Você desbloqueou ${rule.discountPercent}% extras nesta paleta personalizada.</div>
          <div class="bonus-bar-track"><div class="bonus-bar-fill" style="width:100%"></div></div>
        `;
      } else {
        const missingColors = Math.max(0, rule.minColors - summary.colorCount);
        const missingGrams = Math.max(0, rule.minTotalGrams - summary.totalGrams);
        const pctColors = Math.min(1, summary.colorCount / rule.minColors);
        const pctGrams = Math.min(1, summary.totalGrams / rule.minTotalGrams);
        const progressPct = Math.round(((pctColors + pctGrams) / 2) * 100);
        const hints = [];
        if (missingColors > 0) hints.push(`+${missingColors} ${missingColors === 1 ? "cor" : "cores"}`);
        if (missingGrams > 0) hints.push(`+${Catalog().formatWeight(missingGrams)}`);

        bonusBox.className = "bonus-progress-box";
        bonusBox.innerHTML = `
          <div><strong>Ganhe ${rule.discountPercent}% extra</strong> escolhendo ${rule.minColors}+ cores e ${Catalog().formatWeight(rule.minTotalGrams)}+</div>
          <div style="color:var(--ink-muted);margin-top:2px;">Falta: ${hints.join(" e ")}</div>
          <div class="bonus-bar-track"><div class="bonus-bar-fill" style="width:${progressPct}%"></div></div>
        `;
      }
    }

    // Lista de itens selecionados
    const listEl = document.getElementById("summary-items-list");
    if (listEl) {
      if (summary.items.length === 0) {
        listEl.innerHTML = `
          <div class="summary-empty">
            Escolha os pesos das suas cores favoritas para ver o cálculo em tempo real aqui.
          </div>
        `;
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
                    <select class="summary-item-select" data-summary-weight-select="${item.colorId}" aria-label="Alterar peso de ${escapeHtml(item.name)}">
                      ${weightOptions
                        .map((opt) => {
                          const disabled = opt.grams > available;
                          return `<option value="${opt.grams}" ${opt.grams === item.grams ? "selected" : ""} ${disabled ? "disabled" : ""}>${opt.label}</option>`;
                        })
                        .join("")}
                    </select>
                  </div>
                </div>
                <div class="summary-item-right">
                  <span class="summary-item-price">${Catalog().formatBRL(item.price)}</span>
                  <button type="button" class="summary-remove-btn" data-summary-remove="${item.colorId}" aria-label="Remover ${escapeHtml(item.name)}">✕</button>
                </div>
              </div>
            `;
          })
          .join("");
      }
    }

    // Totais
    document.getElementById("summary-color-count").textContent = String(summary.colorCount);
    document.getElementById("summary-total-weight").textContent = Catalog().formatWeight(summary.totalGrams);
    document.getElementById("summary-raw-subtotal").textContent = Catalog().formatBRL(summary.rawSubtotal);
    document.getElementById("summary-grand-total").textContent = Catalog().formatBRL(summary.total);

    const avgGramEl = document.getElementById("summary-avg-gram");
    if (avgGramEl) {
      avgGramEl.textContent =
        summary.totalGrams > 0 ? `Média: ${Catalog().formatBRL(summary.averagePerGram)}/g` : "";
    }

    const bonusRow = document.getElementById("summary-bonus-row");
    if (bonusRow) {
      bonusRow.hidden = summary.bonusDiscount <= 0;
      document.getElementById("summary-bonus-label").textContent = summary.bonusLabel;
      document.getElementById("summary-bonus-value").textContent = `- ${Catalog().formatBRL(summary.bonusDiscount)}`;
    }

    const progRow = document.getElementById("summary-progressive-row");
    if (progRow) {
      progRow.hidden = summary.progressiveSavings <= 0;
      document.getElementById("summary-progressive-value").textContent = Catalog().formatBRL(summary.progressiveSavings);
    }

    const addBtn = document.getElementById("builder-add-cart-btn");
    const clearBtn = document.getElementById("builder-clear-btn");
    if (addBtn) {
      addBtn.disabled = summary.colorCount === 0;
      addBtn.textContent =
        summary.colorCount > 0
          ? `Adicionar Paleta • ${Catalog().formatBRL(summary.total)}`
          : "Adicionar Paleta ao Carrinho";
    }
    if (clearBtn) clearBtn.disabled = summary.colorCount === 0;

    // Barra compacta mobile
    const mobileBar = document.getElementById("mobile-summary-bar");
    if (mobileBar) {
      mobileBar.hidden = summary.colorCount === 0;
      document.getElementById("mobile-bar-count").textContent = `${summary.colorCount} ${summary.colorCount === 1 ? "cor" : "cores"}`;
      document.getElementById("mobile-bar-weight").textContent = Catalog().formatWeight(summary.totalGrams);
      document.getElementById("mobile-bar-total").textContent = Catalog().formatBRL(summary.total);
    }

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
            <div class="spool-visual">
              ${Catalog().renderSpool1KgSVG(color)}
            </div>
            <div class="spool-meta-top">
              <span class="spool-brand">${escapeHtml(color.brand)}</span>
              <span class="stock-tag ${inStock ? (spoolsAvailable === 1 ? "low" : "") : "out"}">
                ${
                  inStock
                    ? `${spoolsAvailable} ${spoolsAvailable === 1 ? "carretel" : "carretéis"}`
                    : "Esgotado em 1 kg"
                }
              </span>
            </div>
            <h3>PLA 1 kg — ${escapeHtml(color.name)}</h3>
            <div class="spool-specs">
              <span class="color-dot" style="background:${color.hex}"></span>
              <span>${escapeHtml(color.subtitle)}</span>
              <span>•</span>
              <span>${escapeHtml(color.material)} 1.75 mm</span>
              <span>•</span>
              <span>1.000 g</span>
            </div>
            <div class="spool-price-row">
              <strong class="spool-price">${Catalog().formatBRL(price1Kg)}</strong>
              <span class="spool-per-gram">${Catalog().formatBRL(perGram)}/g</span>
            </div>
            <button type="button"
                    class="btn btn-primary btn-block"
                    data-add-spool="${color.id}"
                    ${!inStock ? "disabled" : ""}>
              ${inStock ? "Adicionar ao Carrinho" : "Indisponível em 1 kg"}
            </button>
          </article>
        `;
      })
      .join("");
  }

  // ==========================================================================
  // CARRINHO DE COMPRAS (DRAWER + BADGE)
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

    const meta = document.getElementById("cart-header-meta");
    if (meta) {
      meta.textContent = `${cartSummary.totalUnits} ${cartSummary.totalUnits === 1 ? "item" : "itens"} • ${Catalog().formatWeight(cartSummary.totalWeightGrams)}`;
    }

    const container = document.getElementById("cart-items-container");
    const footer = document.getElementById("cart-drawer-footer");
    if (!container || !footer) return;

    if (cartSummary.items.length === 0) {
      container.innerHTML = `
        <div class="cart-empty-state">
          <img src="assets/icons/empty-cart.svg" alt="Carrinho vazio" />
          <h3>Seu carrinho está vazio</h3>
          <p>Comece escolhendo um kit em Experimente as Cores ou monte sua paleta sob medida.</p>
          <a href="#monte-seu-kit" class="btn btn-primary" id="cart-empty-cta">Montar minha paleta</a>
        </div>
      `;
      footer.hidden = true;
      const emptyCta = document.getElementById("cart-empty-cta");
      if (emptyCta) emptyCta.addEventListener("click", closeCartDrawer);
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
              <button type="button" class="summary-remove-btn" data-cart-remove="${item.id}" aria-label="Remover item do carrinho">✕</button>
            </div>

            <div class="cart-item-colors">
              ${item.colors
                .map(
                  (c) => `
                  <span class="cart-color-pill">
                    <span class="color-dot" style="background:${c.hex};width:10px;height:10px"></span>
                    ${escapeHtml(c.name)} · ${Catalog().formatWeight(c.grams)}
                    ${
                      canRemoveSingleColor
                        ? `<button type="button" class="cart-color-remove" data-cart-remove-color="${item.id}|${c.colorId}" title="Remover ${escapeHtml(c.name)} desta paleta">×</button>`
                        : ""
                    }
                  </span>
                `
                )
                .join("")}
            </div>

            <div class="cart-item-bottom">
              <div class="qty-control" aria-label="Quantidade do item">
                <button type="button" class="qty-btn" data-cart-qty="${item.id}|-1" aria-label="Diminuir quantidade">−</button>
                <span class="qty-value">${item.quantity}</span>
                <button type="button" class="qty-btn" data-cart-qty="${item.id}|1" aria-label="Aumentar quantidade">+</button>
              </div>
              <div class="cart-item-price-block">
                <span class="cart-item-weight">Peso: ${Catalog().formatWeight(lineWeight)}</span>
                <strong class="cart-item-subtotal">${Catalog().formatBRL(lineTotal)}</strong>
              </div>
            </div>
          </div>
        `;
      })
      .join("");

    document.getElementById("cart-total-weight").textContent = Catalog().formatWeight(
      cartSummary.totalWeightGrams
    );
    document.getElementById("cart-subtotal").textContent = Catalog().formatBRL(cartSummary.subtotal);

    const discRow = document.getElementById("cart-discounts-row");
    if (discRow) {
      discRow.hidden = cartSummary.totalDiscounts <= 0;
      document.getElementById("cart-total-discounts").textContent = `- ${Catalog().formatBRL(
        cartSummary.totalDiscounts
      )}`;
    }
  }

  function openCartDrawer() {
    document.getElementById("cart-backdrop").hidden = false;
    document.getElementById("cart-drawer").hidden = false;
    document.body.classList.add("no-scroll");
  }

  function closeCartDrawer() {
    document.getElementById("cart-backdrop").hidden = true;
    document.getElementById("cart-drawer").hidden = true;
    if (document.getElementById("checkout-modal").hidden && document.getElementById("confirmation-modal").hidden) {
      document.body.classList.remove("no-scroll");
    }
  }

  // ==========================================================================
  // CHECKOUT, FRETE SIMULADO, WHATSAPP & PAGAMENTO DEMO
  // ==========================================================================
  function getSelectedShippingQuote() {
    const res = state.checkout.shippingResult;
    if (!res || !res.ok || !Array.isArray(res.quotes)) return null;
    return res.quotes.find((q) => q.id === state.checkout.selectedShippingId) || null;
  }

  function openCheckoutModal() {
    const summary = Cart().getSummary();
    if (summary.items.length === 0) {
      showToast("Adicione produtos ao carrinho antes de ir para o checkout.", "error");
      return;
    }

    closeCartDrawer();
    document.getElementById("checkout-modal").hidden = false;
    document.body.classList.add("no-scroll");

    // Invalida cotação anterior caso peso tenha mudado
    if (
      state.checkout.shippingResult &&
      state.checkout.shippingResult.packageInfo.netWeightGrams !== summary.totalWeightGrams
    ) {
      state.checkout.shippingResult = null;
      state.checkout.selectedShippingId = null;
      renderShippingResults();
    }

    renderCheckoutSummary();
    updateWhatsAppPreview();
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

    const itemsList = document.getElementById("checkout-items-list");
    if (itemsList) {
      itemsList.innerHTML = summary.items
        .map((item) => {
          const colorsText = item.colors
            .map((c) => `${c.name} (${Catalog().formatWeight(c.grams)})`)
            .join(", ");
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
    }

    document.getElementById("co-summary-weight").textContent = Catalog().formatWeight(
      summary.totalWeightGrams
    );
    document.getElementById("co-summary-subtotal").textContent = Catalog().formatBRL(
      summary.subtotal
    );

    const discRow = document.getElementById("co-summary-discount-row");
    if (discRow) {
      discRow.hidden = summary.totalDiscounts <= 0;
      document.getElementById("co-summary-discount").textContent = `- ${Catalog().formatBRL(
        summary.totalDiscounts
      )}`;
    }

    const shipLabel = document.getElementById("co-summary-shipping-method");
    const shipVal = document.getElementById("co-summary-shipping");
    if (quote) {
      shipLabel.textContent = `(${quote.name} • Simulação)`;
      shipVal.textContent = Catalog().formatBRL(quote.price);
    } else {
      shipLabel.textContent = "";
      shipVal.textContent = "A calcular";
    }

    document.getElementById("co-summary-total").textContent = Catalog().formatBRL(grandTotal);

    // Atualiza opções de parcelamento fictício no cartão
    const instSelect = document.getElementById("mock-card-installments");
    if (instSelect) {
      const options = [];
      for (let n = 1; n <= 6; n++) {
        const val = grandTotal / n;
        options.push(
          `<option value="${n}x">${n}x de ${Catalog().formatBRL(val)} sem juros (simulação)</option>`
        );
      }
      instSelect.innerHTML = options.join("");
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
        <span><strong>Origem:</strong> ${escapeHtml(res.originCep)} (${escapeHtml(res.originCity)})</span>
        <span><strong>Destino:</strong> ${escapeHtml(res.destinationCep)} — ${escapeHtml(res.regionName)}</span>
        <span><strong>Embalagem est.:</strong> ${escapeHtml(res.packageInfo.dimensionsLabel)} (${res.packageInfo.weightKg.toFixed(2)} kg bruto)</span>
      </div>

      ${res.quotes
        .map((q) => {
          const selected = state.checkout.selectedShippingId === q.id;
          return `
            <label class="shipping-option-card ${selected ? "selected" : ""}">
              <div class="shipping-option-left">
                <input type="radio" name="shippingOption" value="${q.id}" ${selected ? "checked" : ""} />
                <div>
                  <div class="shipping-option-name">${escapeHtml(q.name)} (${escapeHtml(q.carrier)} • Simulação)</div>
                  <div class="shipping-option-sub">${escapeHtml(q.description)} • Prazo estimado: <strong>${escapeHtml(q.deadlineLabel)}</strong></div>
                </div>
              </div>
              <div class="shipping-option-price">
                <strong>${Catalog().formatBRL(q.price)}</strong>
                <span>valor simulado</span>
              </div>
            </label>
          `;
        })
        .join("")}

      <div class="shipping-disclaimer">
        ⚠️ ${escapeHtml(res.disclaimer)}
      </div>
    `;
  }

  async function handleCalculateShipping() {
    const cepInput = document.getElementById("co-cep");
    const btn = document.getElementById("calc-shipping-btn");
    const summary = Cart().getSummary();

    if (!cepInput) return;
    cepInput.value = Shipping().formatCep(cepInput.value);

    btn.disabled = true;
    btn.textContent = "Calculando...";

    const result = await Shipping().calculateShipping({
      destinationCep: cepInput.value,
      cartSummary: summary
    });

    btn.disabled = false;
    btn.textContent = "Calcular frete";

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
    updateWhatsAppPreview();
    showToast("Opções simuladas de frete atualizadas!", "success");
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
    const form = document.getElementById("checkout-form");
    const errorEl = document.getElementById("checkout-form-error");
    const data = getCheckoutFormData();

    const requiredIds = [
      "co-name",
      "co-email",
      "co-phone",
      "co-cep",
      "co-street",
      "co-number",
      "co-neighborhood",
      "co-city",
      "co-state"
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

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (data.email && !emailRegex.test(data.email)) {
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
      errorEl.textContent = "Por favor, preencha corretamente todos os campos obrigatórios destacados em vermelho.";
      firstInvalid.focus();
      firstInvalid.scrollIntoView({ behavior: "smooth", block: "center" });
      return false;
    }

    if (!getSelectedShippingQuote()) {
      errorEl.hidden = false;
      errorEl.textContent = "Calcule e selecione uma modalidade de frete simulada (PAC ou SEDEX) antes de finalizar.";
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
    const shippingPrice = quote ? quote.price : 0;
    const grandTotal = Number((summary.subtotal + shippingPrice).toFixed(2));
    const brandName = Config().brand.fullName;

    const lines = [
      `Olá, *${brandName}*! Gostaria de finalizar meu pedido:`,
      "",
      `*Cliente:* ${data.name || "[Nome a preencher]"}`,
      `*Telefone:* ${data.phone || "[Telefone]"}`,
      `*E-mail:* ${data.email || "[E-mail]"}`,
      "",
      "*PRODUTOS SELECIONADOS:*"
    ];

    summary.items.forEach((item, idx) => {
      lines.push(
        `${idx + 1}. *${item.quantity}× ${item.title}* — ${Catalog().formatBRL(item.unitPrice * item.quantity)}`
      );
      item.colors.forEach((c) => {
        lines.push(
          `   • ${c.name}: ${Catalog().formatWeight(c.grams)}${
            item.type === "custom-kit" ? ` (${Catalog().formatBRL(c.price)})` : ""
          }`
        );
      });
    });

    lines.push("");
    lines.push(`*Peso total:* ${Catalog().formatWeight(summary.totalWeightGrams)}`);
    lines.push(`*Subtotal:* ${Catalog().formatBRL(summary.subtotal)}`);
    if (summary.totalDiscounts > 0) {
      lines.push(`*Descontos aplicados:* -${Catalog().formatBRL(summary.totalDiscounts)}`);
    }
    if (quote) {
      lines.push(
        `*Entrega (Simulação):* ${quote.name} (${quote.deadlineLabel}) — ${Catalog().formatBRL(quote.price)}`
      );
    } else {
      lines.push("*Entrega:* A calcular");
    }
    lines.push(`*VALOR TOTAL:* ${Catalog().formatBRL(grandTotal)}`);
    lines.push("");
    lines.push("*ENDEREÇO DE ENTREGA:*");
    const addrLine = `${data.street || "[Rua]"}, ${data.number || "[Nº]"}${
      data.complement ? ` - ${data.complement}` : ""
    }`;
    lines.push(addrLine);
    lines.push(
      `${data.neighborhood || "[Bairro]"} — ${data.city || "[Cidade]"}/${data.state || "[UF]"}`
    );
    lines.push(`CEP: ${data.cep || "[00000-000]"}`);
    lines.push("");
    lines.push("_Mensagem gerada pelo protótipo demonstrativo._");

    return lines.join("\n");
  }

  function updateWhatsAppPreview() {
    const previewEl = document.getElementById("wa-message-preview");
    if (previewEl) {
      previewEl.textContent = buildWhatsAppMessage();
    }
  }

  function handleFinishWhatsApp() {
    if (!validateCheckoutForm()) return;

    const msg = buildWhatsAppMessage();
    const waNumber = Config().brand.whatsappNumber.replace(/\D/g, "");
    const url = `https://wa.me/${waNumber}?text=${encodeURIComponent(msg)}`;
    window.open(url, "_blank", "noopener,noreferrer");
    showToast("WhatsApp aberto com o resumo completo do seu pedido!", "success");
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
        ? "PIX (Simulação)"
        : `Cartão de Crédito (${document.getElementById("mock-card-installments")?.value || "1x"} • Simulação)`;

    const receiptEl = document.getElementById("confirm-receipt-content");
    if (receiptEl) {
      receiptEl.innerHTML = `
        <div class="receipt-row"><span>Código do pedido</span><strong>${orderCode}</strong></div>
        <div class="receipt-row"><span>Cliente</span><strong>${escapeHtml(data.name)}</strong></div>
        <div class="receipt-row"><span>Pagamento</span><strong>${escapeHtml(methodLabel)}</strong></div>
        <div class="receipt-row"><span>Entrega simulada</span><strong>${escapeHtml(quote.name)} (${escapeHtml(quote.deadlineLabel)})</strong></div>
        <div class="receipt-row"><span>Endereço</span><strong>${escapeHtml(data.street)}, ${escapeHtml(data.number)} — ${escapeHtml(data.city)}/${escapeHtml(data.state)}</strong></div>
        <div class="receipt-row"><span>Itens</span><strong>${summary.totalUnits} (${Catalog().formatWeight(summary.totalWeightGrams)})</strong></div>
        <div class="summary-divider"></div>
        <div class="receipt-row"><span>Total simulado</span><strong style="font-size:1.1rem">${Catalog().formatBRL(grandTotal)}</strong></div>
      `;
    }

    // Limpa carrinho e reseta cotação
    Cart().clearCart();
    state.checkout.shippingResult = null;
    state.checkout.selectedShippingId = null;
    renderShippingResults();

    closeCheckoutModal();
    document.getElementById("confirmation-modal").hidden = false;
    document.body.classList.add("no-scroll");
  }

  // ==========================================================================
  // RENDERIZAÇÃO COMPLETA SINCRONIZADA COM ESTOQUE DO CARRINHO
  // ==========================================================================
  function syncAllViews(animateBadge = false) {
    const cartSummary = Cart().getSummary();
    renderCartUI(cartSummary, animateBadge);
    renderExperimentSection();
    renderBuilderCatalog();
    renderBuilderSummary();
    renderSpoolsSection();

    if (!document.getElementById("checkout-modal").hidden) {
      renderCheckoutSummary();
      updateWhatsAppPreview();
    }
  }

  // ==========================================================================
  // EVENTOS DA INTERFACE
  // ==========================================================================
  function bindEvents() {
    // Menu Mobile
    const mobileMenuBtn = document.getElementById("mobile-menu-btn");
    const mobileNav = document.getElementById("mobile-nav");
    if (mobileMenuBtn && mobileNav) {
      mobileMenuBtn.addEventListener("click", () => {
        const isOpen = !mobileNav.hidden;
        mobileNav.hidden = isOpen;
        mobileMenuBtn.setAttribute("aria-expanded", String(!isOpen));
      });
      mobileNav.querySelectorAll("a").forEach((link) => {
        link.addEventListener("click", () => {
          mobileNav.hidden = true;
          mobileMenuBtn.setAttribute("aria-expanded", "false");
        });
      });
    }

    // Navegação ativa por scroll
    const navSections = ["inicio", "experimente", "monte-seu-kit", "filamentos-1kg"];
    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              const id = entry.target.id;
              document.querySelectorAll(".desktop-nav .nav-link").forEach((a) => {
                a.classList.toggle("active", a.dataset.nav === id);
              });
            }
          });
        },
        { rootMargin: "-35% 0px -55% 0px" }
      );
      navSections.forEach((id) => {
        const sec = document.getElementById(id);
        if (sec) observer.observe(sec);
      });
    }

    // EXPERIMENTE AS CORES — seleção de kit
    document.getElementById("preset-kits-grid")?.addEventListener("click", (e) => {
      const card = e.target.closest("[data-kit-id]");
      if (!card) return;
      state.activePresetKitId = card.dataset.kitId;
      renderExperimentSection();
    });

    // EXPERIMENTE AS CORES — seleção de cor
    document.getElementById("exp-color-grid")?.addEventListener("click", (e) => {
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

    // EXPERIMENTE AS CORES — remover slot clicando no X
    document.getElementById("exp-slots-list")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-exp-remove-index]");
      if (!btn) return;
      const idx = Number(btn.dataset.expRemoveIndex);
      state.experimentColors.splice(idx, 1);
      renderExperimentSection();
    });

    // EXPERIMENTE AS CORES — sugerir combinação
    document.getElementById("exp-suggest-btn")?.addEventListener("click", () => {
      const activeKit = Catalog().getPresetKitById(state.activePresetKitId);
      const usageMap = Cart().getColorUsageMap();
      const valid = [];

      const candidates = [
        ...(activeKit.suggestedColors || []),
        ...Catalog().getColors().map((c) => c.id)
      ];

      for (const cid of candidates) {
        if (valid.length >= activeKit.colorCount) break;
        if (valid.includes(cid)) continue;
        if (Catalog().getAvailableStockGrams(cid, usageMap) >= activeKit.gramsPerColor) {
          valid.push(cid);
        }
      }

      state.experimentColors = valid;
      renderExperimentSection();
      showToast("Combinação sugerida aplicada! Você pode trocar qualquer cor.", "default");
    });

    // EXPERIMENTE AS CORES — limpar cores
    document.getElementById("exp-clear-btn")?.addEventListener("click", () => {
      state.experimentColors = [];
      renderExperimentSection();
    });

    // EXPERIMENTE AS CORES — adicionar ao carrinho
    document.getElementById("exp-add-cart-btn")?.addEventListener("click", () => {
      const result = Cart().addPresetKit(state.activePresetKitId, state.experimentColors);
      if (!result.ok) {
        showToast(result.message, "error");
        return;
      }
      state.experimentColors = [];
      syncAllViews(true);
      showToast(result.message, "success", {
        label: "Ver carrinho",
        onClick: openCartDrawer
      });
    });

    // MONTE SEU KIT — filtros de categoria
    document.getElementById("builder-category-filters")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-category]");
      if (!btn) return;
      state.builderCategory = btn.dataset.category;
      document
        .querySelectorAll("#builder-category-filters .filter-pill")
        .forEach((p) => p.classList.toggle("active", p === btn));
      renderBuilderCatalog();
    });

    // MONTE SEU KIT — busca por cor
    document.getElementById("builder-search-input")?.addEventListener("input", (e) => {
      state.builderSearch = e.target.value;
      renderBuilderCatalog();
    });

    document.getElementById("builder-reset-filter-btn")?.addEventListener("click", () => {
      state.builderCategory = "all";
      state.builderSearch = "";
      const input = document.getElementById("builder-search-input");
      if (input) input.value = "";
      document.querySelectorAll("#builder-category-filters .filter-pill").forEach((p) => {
        p.classList.toggle("active", p.dataset.category === "all");
      });
      renderBuilderCatalog();
    });

    // MONTE SEU KIT — seleção de peso nos cards
    document.getElementById("builder-color-grid")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-builder-color]");
      if (!btn || btn.disabled) return;
      const colorId = btn.dataset.builderColor;
      const grams = Number(btn.dataset.builderGrams);

      if (grams <= 0) {
        delete state.builderSelection[colorId];
      } else {
        state.builderSelection[colorId] = grams;
      }

      renderBuilderCatalog();
      renderBuilderSummary();
    });

    // MONTE SEU KIT — editar peso ou remover diretamente no Resumo Dinâmico
    document.getElementById("summary-items-list")?.addEventListener("change", (e) => {
      const sel = e.target.closest("[data-summary-weight-select]");
      if (!sel) return;
      const colorId = sel.dataset.summaryWeightSelect;
      const grams = Number(sel.value);
      if (grams > 0) {
        state.builderSelection[colorId] = grams;
        renderBuilderCatalog();
        renderBuilderSummary();
      }
    });

    document.getElementById("summary-items-list")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-summary-remove]");
      if (!btn) return;
      const colorId = btn.dataset.summaryRemove;
      delete state.builderSelection[colorId];
      renderBuilderCatalog();
      renderBuilderSummary();
    });

    // MONTE SEU KIT — adicionar paleta ao carrinho
    const handleAddCustomPalette = () => {
      const result = Cart().addCustomKit(state.builderSelection);
      if (!result.ok) {
        showToast(result.message, "error");
        return;
      }
      state.builderSelection = {};
      closeMobileSummarySheet();
      syncAllViews(true);
      showToast(result.message, "success", {
        label: "Ver carrinho",
        onClick: openCartDrawer
      });
    };

    document.getElementById("builder-add-cart-btn")?.addEventListener("click", handleAddCustomPalette);
    document.getElementById("mobile-bar-add-btn")?.addEventListener("click", handleAddCustomPalette);

    // MONTE SEU KIT — limpar seleção
    document.getElementById("builder-clear-btn")?.addEventListener("click", () => {
      state.builderSelection = {};
      closeMobileSummarySheet();
      renderBuilderCatalog();
      renderBuilderSummary();
      showToast("Seleção da paleta limpa.");
    });

    // MONTE SEU KIT — sheet expansível mobile
    const summaryPanel = document.getElementById("builder-summary-panel");
    const openMobileSummarySheet = () => {
      if (summaryPanel) {
        summaryPanel.classList.add("mobile-open");
        document.body.classList.add("no-scroll");
      }
    };
    const closeMobileSummarySheet = () => {
      if (summaryPanel) {
        summaryPanel.classList.remove("mobile-open");
        if (document.getElementById("cart-drawer").hidden && document.getElementById("checkout-modal").hidden) {
          document.body.classList.remove("no-scroll");
        }
      }
    };

    document.getElementById("open-mobile-summary-btn")?.addEventListener("click", openMobileSummarySheet);
    document.getElementById("close-mobile-summary-btn")?.addEventListener("click", closeMobileSummarySheet);
    summaryPanel?.addEventListener("click", (e) => {
      if (e.target === summaryPanel) closeMobileSummarySheet();
    });

    // FILAMENTOS DE 1 KG — adicionar ao carrinho
    document.getElementById("spools-grid")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-add-spool]");
      if (!btn || btn.disabled) return;
      const result = Cart().addSpool1Kg(btn.dataset.addSpool, 1);
      if (!result.ok) {
        showToast(result.message, "error");
        return;
      }
      syncAllViews(true);
      showToast(result.message, "success", {
        label: "Ver carrinho",
        onClick: openCartDrawer
      });
    });

    // CARRINHO — abrir / fechar
    document.getElementById("open-cart-btn")?.addEventListener("click", openCartDrawer);
    document.getElementById("close-cart-btn")?.addEventListener("click", closeCartDrawer);
    document.getElementById("continue-shopping-btn")?.addEventListener("click", closeCartDrawer);
    document.getElementById("cart-backdrop")?.addEventListener("click", closeCartDrawer);

    // CARRINHO — alterar quantidade / remover item / remover cor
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

    // CHECKOUT — abrir / fechar
    document.getElementById("proceed-checkout-btn")?.addEventListener("click", openCheckoutModal);
    document.getElementById("close-checkout-btn")?.addEventListener("click", closeCheckoutModal);

    // CHECKOUT — máscaras e atualização da prévia do WhatsApp
    document.getElementById("co-cep")?.addEventListener("input", (e) => {
      e.target.value = Shipping().formatCep(e.target.value);
      updateWhatsAppPreview();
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
      updateWhatsAppPreview();
    });

    document.getElementById("checkout-form")?.addEventListener("input", () => {
      updateWhatsAppPreview();
    });
    document.getElementById("checkout-form")?.addEventListener("change", () => {
      updateWhatsAppPreview();
    });

    // CHECKOUT — calcular frete e selecionar modalidade
    document.getElementById("calc-shipping-btn")?.addEventListener("click", handleCalculateShipping);
    document.getElementById("shipping-results")?.addEventListener("change", (e) => {
      if (e.target.name === "shippingOption") {
        state.checkout.selectedShippingId = e.target.value;
        renderShippingResults();
        renderCheckoutSummary();
        updateWhatsAppPreview();
      }
    });

    // CHECKOUT — abas Opção A (WhatsApp) / Opção B (Pagamento Simulado)
    document.querySelectorAll("[data-finish-tab]").forEach((tab) => {
      tab.addEventListener("click", () => {
        const target = tab.dataset.finishTab;
        state.checkout.finishTab = target;
        document.querySelectorAll("[data-finish-tab]").forEach((t) => {
          const active = t === tab;
          t.classList.toggle("active", active);
          t.setAttribute("aria-selected", String(active));
        });
        document.getElementById("panel-whatsapp").hidden = target !== "whatsapp";
        document.getElementById("panel-payment").hidden = target !== "payment";
      });
    });

    // CHECKOUT — método PIX vs Cartão
    document.querySelectorAll("[data-pay-method]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const method = btn.dataset.payMethod;
        state.checkout.paymentMethod = method;
        document.querySelectorAll("[data-pay-method]").forEach((b) => {
          b.classList.toggle("active", b === btn);
        });
        document.getElementById("subpanel-pix").hidden = method !== "pix";
        document.getElementById("subpanel-card").hidden = method !== "card";
      });
    });

    // CHECKOUT — prévia interativa do cartão fictício
    document.getElementById("mock-card-number")?.addEventListener("input", (e) => {
      const digits = e.target.value.replace(/\D/g, "").slice(0, 16);
      const formatted = digits.replace(/(\d{4})(?=\d)/g, "$1 ");
      e.target.value = formatted;
      document.getElementById("mock-card-num-preview").textContent =
        formatted || "0000 0000 0000 0000";
    });
    document.getElementById("mock-card-holder")?.addEventListener("input", (e) => {
      document.getElementById("mock-card-name-preview").textContent =
        e.target.value.trim().toUpperCase() || "NOME FICTÍCIO";
    });
    document.getElementById("mock-card-exp")?.addEventListener("input", (e) => {
      const digits = e.target.value.replace(/\D/g, "").slice(0, 4);
      const formatted = digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
      e.target.value = formatted;
      document.getElementById("mock-card-exp-preview").textContent = formatted || "12/30";
    });

    // Copiar mensagem WhatsApp e PIX demo
    const copyToClipboard = async (text, label) => {
      try {
        await navigator.clipboard.writeText(text);
        showToast(`${label} copiado!`, "success");
      } catch (err) {
        const ta = document.createElement("textarea");
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        ta.remove();
        showToast(`${label} copiado!`, "success");
      }
    };

    document.getElementById("copy-wa-msg-btn")?.addEventListener("click", () => {
      copyToClipboard(buildWhatsAppMessage(), "Texto do pedido");
    });

    document.getElementById("copy-pix-btn")?.addEventListener("click", () => {
      const code = document.getElementById("pix-demo-code")?.textContent || "";
      copyToClipboard(code, "Código PIX fictício");
    });

    // Botões finais de checkout
    document.getElementById("finish-whatsapp-btn")?.addEventListener("click", handleFinishWhatsApp);
    document.getElementById("confirm-demo-payment-btn")?.addEventListener("click", handleConfirmDemoPayment);

    // Fechar modal de confirmação
    document.getElementById("close-confirmation-btn")?.addEventListener("click", () => {
      document.getElementById("confirmation-modal").hidden = true;
      document.body.classList.remove("no-scroll");
      syncAllViews(false);
    });

    // Tecla ESC fecha drawers/modais
    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      if (!document.getElementById("confirmation-modal").hidden) {
        document.getElementById("confirmation-modal").hidden = true;
        document.body.classList.remove("no-scroll");
      } else if (!document.getElementById("checkout-modal").hidden) {
        closeCheckoutModal();
      } else if (!document.getElementById("cart-drawer").hidden) {
        closeCartDrawer();
      }
    });
  }

  // ==========================================================================
  // INICIALIZAÇÃO
  // ==========================================================================
  function init() {
    Cart().init();

    // Restaura rascunhos do usuário (preferências salvas no localStorage)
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
    syncAllViews(false);
  }

  document.addEventListener("DOMContentLoaded", init);

  return {
    init,
    openCartDrawer,
    closeCartDrawer
  };
})();
