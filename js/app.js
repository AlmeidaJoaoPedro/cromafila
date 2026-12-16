/**
 * ============================================================================
 * CONTROLADOR PRINCIPAL DA LOJA — app.js (v3)
 * ============================================================================
 */

window.App = (function () {
  const Config = () => window.StoreConfig;
  const Catalog = () => window.CatalogModule;
  const Cart = () => window.CartModule;
  const Shipping = () => window.ShippingModule;

  const MODES = ["monte-seu-kit", "kits-prontos", "filamentos-1kg"];

  const state = {
    activeMode: "monte-seu-kit",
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
    shipping: {
      cep: "",
      result: null,
      selectedId: null
    },
    checkout: {
      step: 1, // 1 = Dados e Entrega | 2 = Pagamento
      paymentMethod: "pix" // 'pix' | 'card-link'
    }
  };

  function readStorage(key, fallback) {
    try {
      const raw = window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function writeStorage(key, value) {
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
  // ANALYTICS OPCIONAL (GA4 / META PIXEL — CARREGADO APENAS SE ID FOR DEFINIDO)
  // ==========================================================================
  function initOptionalAnalytics() {
    const analytics = Config().analytics || {};
    if (analytics.ga4Id) {
      const s = document.createElement("script");
      s.async = true;
      s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(analytics.ga4Id)}`;
      document.head.appendChild(s);
      window.dataLayer = window.dataLayer || [];
      window.gtag = function () { window.dataLayer.push(arguments); };
      window.gtag("js", new Date());
      window.gtag("config", analytics.ga4Id);
    }
  }

  // ==========================================================================
  // HIDRATAÇÃO DE MARCA, CONTATOS E REGRAS
  // ==========================================================================
  function hydrateBrand() {
    const { brand, shipping } = Config();
    document.querySelectorAll("[data-brand-name]").forEach((el) => (el.textContent = brand.name));
    document.querySelectorAll("[data-brand-accent]").forEach((el) => (el.textContent = brand.accent));
    document.querySelectorAll("[data-brand-full]").forEach((el) => (el.textContent = brand.fullName));
    document.querySelectorAll("[data-brand-tagline]").forEach((el) => (el.textContent = brand.tagline));

    const logoImg = document.getElementById("header-logo-img");
    if (logoImg && brand.logoPath) logoImg.src = brand.logoPath;

    const topDispatch = document.getElementById("top-dispatch-text");
    if (topDispatch) topDispatch.textContent = brand.dispatchHeadline;

    const topFree = document.getElementById("top-free-ship-text");
    if (topFree && shipping.freeShippingThreshold > 0) {
      topFree.textContent = `Frete grátis acima de ${Catalog().formatBRL(shipping.freeShippingThreshold)}`;
    }

    const aboutWa = document.getElementById("about-wa-display");
    if (aboutWa) aboutWa.textContent = brand.whatsappDisplay;

    const waClean = String(brand.whatsappNumber || "").replace(/\D/g, "");
    const footerWa = document.getElementById("footer-wa-link");
    if (footerWa) {
      footerWa.href = `https://wa.me/${waClean}`;
      footerWa.textContent = `WhatsApp: ${brand.whatsappDisplay}`;
    }

    const footerEmail = document.getElementById("footer-email-link");
    if (footerEmail) {
      footerEmail.href = `mailto:${brand.email}`;
      footerEmail.textContent = brand.email;
    }

    const footerHours = document.getElementById("footer-hours-text");
    if (footerHours) footerHours.textContent = brand.businessHours;

    const footerOrigin = document.getElementById("footer-origin-text");
    if (footerOrigin) footerOrigin.textContent = `Envio a partir de ${shipping.originCity}`;

    const footerLegal = document.getElementById("footer-legal-text");
    if (footerLegal) footerLegal.textContent = brand.legalEntity;

    const fab = document.getElementById("whatsapp-fab");
    if (fab) {
      fab.href = `https://wa.me/${waClean}?text=${encodeURIComponent(
        `Olá, ${brand.fullName}! Tenho uma dúvida sobre os filamentos fracionados.`
      )}`;
    }

    const yearEl = document.getElementById("footer-year");
    if (yearEl) yearEl.textContent = String(new Date().getFullYear());

    const price1kg = Catalog().getPriceForWeight(1000, "PLA");
    const perGram1kg = Catalog().getPricePerGram(1000, "PLA");
    const spoolsPill = document.getElementById("spools-price-pill");
    if (spoolsPill) {
      spoolsPill.innerHTML = `PLA 1 kg • <strong>${Catalog().formatBRL(price1kg)}</strong> (${Catalog().formatBRL(perGram1kg)}/g)`;
    }
  }

  // ==========================================================================
  // NAVEGAÇÃO POR ABAS + SINCRONIA DE HASH (#monte-seu-kit, #kits-prontos, #filamentos-1kg)
  // ==========================================================================
  function switchMode(mode, shouldScroll = false, updateHash = true) {
    if (!MODES.includes(mode)) return;
    state.activeMode = mode;

    document.querySelectorAll("[data-mode-tab]").forEach((btn) => {
      const active = btn.dataset.modeTab === mode;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", String(active));
    });

    document.querySelectorAll(".desktop-nav .nav-link[data-switch-mode]").forEach((a) => {
      a.classList.toggle("active", a.dataset.switchMode === mode);
    });

    MODES.forEach((m) => {
      const panel = document.getElementById(m);
      if (panel) panel.hidden = m !== mode;
    });

    updateMobileSummaryBarVisibility();

    if (updateHash && window.history && typeof window.history.replaceState === "function") {
      try {
        window.history.replaceState(null, "", `#${mode}`);
      } catch (e) {
        // Silencioso
      }
    }

    if (shouldScroll) {
      document.getElementById("loja")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function applyHashRoute() {
    const hash = (window.location.hash || "").replace(/^#/, "");
    if (MODES.includes(hash)) {
      switchMode(hash, true, false);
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
  // PREÇO PROGRESSIVO & PIX CALCULATION HELPERS
  // ==========================================================================
  function getPixDiscountAmount(subtotal) {
    const pct = Number(Config().payment.pixDiscountPercent || 0);
    if (pct <= 0 || subtotal <= 0) return 0;
    return Number(((subtotal * pct) / 100).toFixed(2));
  }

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
  // MODAL DE PRÉVIA 3D (OU FOTO REAL QUANDO photoUrl FOR PREENCHIDO)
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
    restoreBodyScrollIfNoModal();
  }

  function restoreBodyScrollIfNoModal() {
    const anyOpen = [
      "cart-drawer",
      "checkout-modal",
      "color-preview-modal",
      "policy-modal"
    ].some((id) => {
      const el = document.getElementById(id);
      return el && !el.hidden;
    });
    if (!anyOpen) document.body.classList.remove("no-scroll");
  }

  function renderColorPreviewModal() {
    const color = Catalog().getColorById(state.previewModal.colorId);
    if (!color) return;

    const usageMap = Cart().getColorUsageMap();
    const available = Catalog().getAvailableStockGrams(color.id, usageMap);
    const lowStock = Catalog().isLowStock(available);
    const selectedGrams = Number(state.builderSelection[color.id] || 0);

    document.getElementById("cp-swatch").style.background = color.hex;
    document.getElementById("cp-title").textContent = color.name;
    document.getElementById("cp-subtitle").textContent = `${color.subtitle} • ${color.material} ${color.finish}`;
    document.getElementById("cp-hex-chip").textContent = color.hex.toUpperCase();

    const stockEl = document.getElementById("cp-stock-label");
    if (available === 0) {
      stockEl.textContent = "Esgotado";
      stockEl.style.color = "var(--danger)";
    } else if (lowStock) {
      stockEl.textContent = `Últimas unidades (${Catalog().formatWeight(available)})`;
      stockEl.style.color = "var(--warning)";
    } else {
      stockEl.textContent = `Em estoque (${Catalog().formatWeight(available)})`;
      stockEl.style.color = "var(--success)";
    }

    const stage = document.getElementById("cp-stage");
    stage.className = `cp-stage ${state.previewModal.bg}`;
    document.querySelectorAll("[data-stage-bg]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.stageBg === state.previewModal.bg);
    });
    document.querySelectorAll("[data-preview-shape]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.previewShape === state.previewModal.shape);
    });

    const renderTarget = document.getElementById("cp-object-render");
    if (color.photoUrl) {
      renderTarget.innerHTML = `<img src="${escapeHtml(color.photoUrl)}" alt="Foto real do filamento PLA ${escapeHtml(color.name)}" class="cp-real-photo" />`;
    } else {
      renderTarget.innerHTML = Catalog().renderObjectPreviewSVG(color, state.previewModal.shape);
    }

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
            ${opt.grams === 0 ? "Remover" : `${opt.label}${priceTxt}`}
          </button>
        `;
      })
      .join("");
  }

  // ==========================================================================
  // MODAL DE POLÍTICAS (CDC & LGPD)
  // ==========================================================================
  const POLICY_CONTENT = {
    trocas: {
      title: "Política de Troca e Devolução (CDC)",
      html: `
        <p>Seguimos integralmente o Código de Defesa do Consumidor (Lei nº 8.078/1990) para garantir uma compra tranquila:</p>
        <ul>
          <li><strong>Direito de arrependimento (7 dias):</strong> você pode solicitar a devolução em até 7 dias corridos após o recebimento, desde que a embalagem selada a vácuo não tenha sido violada e o filamento esteja sem sinais de uso.</li>
          <li><strong>Defeito de fabricação ou erro no envio:</strong> caso receba alguma cor incorreta, embalagem danificada ou problema de qualidade, faremos a troca ou reembolso integral sem custo adicional de frete.</li>
          <li><strong>Como solicitar:</strong> entre em contato pelo WhatsApp <strong>(71) 99290-5495</strong> ou e-mail <strong>jpedro.amsilva@gmail.com</strong> informando o código do pedido e uma foto do produto.</li>
        </ul>
      `
    },
    privacidade: {
      title: "Política de Privacidade (LGPD)",
      html: `
        <p>Respeitamos sua privacidade em conformidade com a Lei Geral de Proteção de Dados (LGPD — Lei nº 13.709/2018):</p>
        <ul>
          <li><strong>Dados coletados:</strong> utilizamos nome, e-mail, WhatsApp e endereço apenas para calcular entrega, identificar seu pedido, enviar o rastreio e prestar atendimento.</li>
          <li><strong>Dados financeiros:</strong> este site <strong>não</strong> coleta nem armazena números de cartão de crédito ou senhas bancárias. Pagamentos no cartão são processados exclusivamente via link seguro do Mercado Pago.</li>
          <li><strong>Armazenamento local:</strong> usamos o <code>localStorage</code> do seu próprio navegador apenas para manter sua paleta e carrinho salvos entre visitas.</li>
          <li><strong>Seus direitos:</strong> você pode solicitar a exclusão ou atualização de qualquer dado de contato pelo e-mail <strong>jpedro.amsilva@gmail.com</strong>.</li>
        </ul>
      `
    }
  };

  function openPolicyModal(policyKey) {
    const data = POLICY_CONTENT[policyKey];
    if (!data) return;
    document.getElementById("policy-modal-title").textContent = data.title;
    document.getElementById("policy-modal-body").innerHTML = data.html;
    document.getElementById("policy-modal").hidden = false;
    document.body.classList.add("no-scroll");
  }

  function closePolicyModal() {
    document.getElementById("policy-modal").hidden = true;
    restoreBodyScrollIfNoModal();
  }

  // ==========================================================================
  // CAMINHO 1 — MONTE LIVRE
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
        const lowStock = Catalog().isLowStock(available);
        let selectedGrams = Number(state.builderSelection[color.id] || 0);
        if (selectedGrams > available) {
          selectedGrams = 0;
          delete state.builderSelection[color.id];
        }

        const isSelected = selectedGrams > 0;
        const price = isSelected ? Catalog().getPriceForWeight(selectedGrams, color.material) : 0;
        const perGram = isSelected ? Catalog().getPricePerGram(selectedGrams, color.material) : 0;

        let stockBadge = `<span class="stock-dot">Em estoque</span>`;
        if (available === 0) {
          stockBadge = `<span class="stock-dot out">Esgotado</span>`;
        } else if (lowStock) {
          stockBadge = `<span class="urgency-pill">Últimas unidades</span>`;
        }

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
                  ${stockBadge}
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
                  : `<span class="card-price-main muted">A partir de R$ 10,00</span>
                     <span class="card-price-gram">50 g</span>`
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

    const pixHint = document.getElementById("summary-pix-hint");
    if (pixHint) {
      const pixVal = Number((summary.total - getPixDiscountAmount(summary.total)).toFixed(2));
      pixHint.textContent = summary.total > 0 ? `${Catalog().formatBRL(pixVal)} no Pix (5% OFF)` : "";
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
      summary.colorCount > 0 ? `Adicionar ao Carrinho • ${Catalog().formatBRL(summary.total)}` : "Adicionar ao Carrinho";
    clearBtn.disabled = summary.colorCount === 0;

    document.getElementById("mobile-bar-count").textContent = `${summary.colorCount} ${summary.colorCount === 1 ? "cor" : "cores"}`;
    document.getElementById("mobile-bar-weight").textContent = Catalog().formatWeight(summary.totalGrams);
    document.getElementById("mobile-bar-total").textContent = Catalog().formatBRL(summary.total);
    updateMobileSummaryBarVisibility();

    writeStorage(Config().storageKeys.builderDraft, state.builderSelection);
  }

  // ==========================================================================
  // CAMINHO 2 — KITS PRONTOS (1 CLIQUE) + KITS PERSONALIZÁVEIS
  // ==========================================================================
  function renderReadyKitsSection() {
    const grid = document.getElementById("ready-kits-grid");
    if (!grid) return;

    const usageMap = Cart().getColorUsageMap();

    grid.innerHTML = Catalog()
      .getReadyKits()
      .map((rk) => {
        const allInStock = rk.resolvedColors.every(
          (c) => Catalog().getAvailableStockGrams(c.id, usageMap) >= rk.gramsPerColor
        );
        const pixPrice = Number((rk.price - getPixDiscountAmount(rk.price)).toFixed(2));

        return `
          <article class="ready-kit-card ${rk.featured ? "featured" : ""}">
            <div class="kit-card-top">
              <span class="kit-pill-badge ${rk.featured ? "featured" : ""}">${escapeHtml(rk.badge)}</span>
              <span class="ready-kit-weight">${escapeHtml(rk.subtitle)}</span>
            </div>

            <h3>${escapeHtml(rk.name)}</h3>
            <p class="kit-card-desc">${escapeHtml(rk.description)}</p>

            <div class="ready-kit-swatches">
              ${rk.resolvedColors
                .map(
                  (c) => `
                  <button type="button" class="swatch-pill" data-open-preview="${c.id}" title="Ver ${escapeHtml(c.name)} em 3D">
                    <span class="color-dot" style="background:${c.hex};width:10px;height:10px"></span>
                    ${escapeHtml(c.name)}
                  </button>
                `
                )
                .join("")}
            </div>

            <div class="ready-kit-compare">
              Em rolos de 1 kg custaria <s>${Catalog().formatBRL(rk.fullSpoolsCost)}</s>
            </div>

            <div class="ready-kit-footer">
              <div>
                <div class="kit-price-main">${Catalog().formatBRL(rk.price)}</div>
                <small class="pix-inline-hint">${Catalog().formatBRL(pixPrice)} no Pix</small>
              </div>
              <button type="button" class="btn btn-primary btn-sm" data-add-ready-kit="${rk.id}" ${!allInStock ? "disabled" : ""}>
                ${allInStock ? "+ Adicionar" : "Indisponível"}
              </button>
            </div>
          </article>
        `;
      })
      .join("");
  }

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
    document.getElementById("exp-active-title").textContent = `${activeKit.name} — selecione ${activeKit.colorCount} cores (${activeKit.gramsPerColor} g cada)`;
    document.getElementById("exp-slots-counter").textContent = `${selectedCount} de ${activeKit.colorCount} cores selecionadas`;

    const slotsListEl = document.getElementById("exp-slots-list");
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

    const usageMap = Cart().getColorUsageMap();
    document.getElementById("exp-color-grid").innerHTML = Catalog()
      .getColors()
      .map((color) => {
        const available = Catalog().getAvailableStockGrams(color.id, usageMap);
        const lowStock = Catalog().isLowStock(available);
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
              <span class="exp-color-meta">${!canSelect ? "Esgotado" : lowStock ? "Últimas un." : escapeHtml(color.finish)}</span>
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
        ? `Escolha mais ${remaining} ${remaining === 1 ? "cor" : "cores"}`
        : `Adicionar ${activeKit.name} • ${Catalog().formatBRL(activeKit.price)}`;

    writeStorage(Config().storageKeys.experimentDraft, {
      kitId: state.activePresetKitId,
      colors: state.experimentColors
    });
  }

  // ==========================================================================
  // CAMINHO 3 — ROLOS DE 1 KG
  // ==========================================================================
  function renderSpoolsSection() {
    const grid = document.getElementById("spools-grid");
    if (!grid) return;

    const usageMap = Cart().getColorUsageMap();
    const price1Kg = Catalog().getPriceForWeight(1000, "PLA");
    const pixPrice = Number((price1Kg - getPixDiscountAmount(price1Kg)).toFixed(2));

    grid.innerHTML = Catalog()
      .getColors()
      .map((color) => {
        const availableGrams = Catalog().getAvailableStockGrams(color.id, usageMap);
        const spoolsAvailable = Math.floor(availableGrams / 1000);
        const inStock = spoolsAvailable >= 1;

        const stockHtml = !inStock
          ? `<span class="stock-dot out" style="font-size:0.74rem">Esgotado em 1 kg</span>`
          : spoolsAvailable === 1
          ? `<span class="urgency-pill">Última unidade</span>`
          : `<span class="stock-dot" style="font-size:0.74rem">Em estoque</span>`;

        return `
          <article class="spool-card">
            <div class="spool-visual" data-open-preview="${color.id}" role="button" tabindex="0" title="Ver tom em objeto 3D">
              <span class="tile-preview-btn" aria-hidden="true">3D</span>
              ${Catalog().renderSpool1KgSVG(color)}
            </div>
            <div class="spool-meta-top">
              <span style="font-size:0.75rem;color:var(--ink-muted);font-weight:700">${escapeHtml(color.finish)}</span>
              ${stockHtml}
            </div>
            <h3>PLA 1 kg — ${escapeHtml(color.name)}</h3>
            <div class="spool-price-row">
              <div>
                <strong class="spool-price">${Catalog().formatBRL(price1Kg)}</strong>
                <small class="pix-inline-hint">${Catalog().formatBRL(pixPrice)} no Pix</small>
              </div>
              <span class="spool-per-gram">R$ 0,11/g</span>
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
  // FRETE COMPARTILHADO ENTRE CARRINHO E CHECKOUT
  // ==========================================================================
  function getSelectedShippingQuote() {
    const res = state.shipping.result;
    if (!res || !res.ok || !Array.isArray(res.quotes)) return null;
    return res.quotes.find((q) => q.id === state.shipping.selectedId) || res.quotes[0] || null;
  }

  async function recalculateShippingForCep(rawCep, triggerViaCep = false) {
    const formatted = Shipping().formatCep(rawCep);
    state.shipping.cep = formatted;

    // Sincroniza inputs de CEP (carrinho e checkout)
    const cartCep = document.getElementById("cart-cep-input");
    const coCep = document.getElementById("co-cep");
    if (cartCep && cartCep.value !== formatted) cartCep.value = formatted;
    if (coCep && coCep.value !== formatted) coCep.value = formatted;

    const summary = Cart().getSummary();
    if (!Shipping().isValidCep(formatted)) {
      return { ok: false, message: "Informe um CEP válido com 8 dígitos." };
    }
    if (summary.items.length === 0) {
      return { ok: false, message: "Adicione itens ao carrinho para calcular o frete." };
    }

    const [shipRes, address] = await Promise.all([
      Shipping().calculateShipping({ destinationCep: formatted, cartSummary: summary }),
      triggerViaCep ? Shipping().lookupAddressByCep(formatted) : Promise.resolve(null)
    ]);

    if (address) {
      const setIf = (id, val) => {
        const el = document.getElementById(id);
        if (el && val) el.value = val;
      };
      setIf("co-street", address.street);
      setIf("co-neighborhood", address.neighborhood);
      setIf("co-city", address.city);
      setIf("co-state", address.state);
      const statusEl = document.getElementById("co-cep-status");
      if (statusEl) statusEl.textContent = "Endereço encontrado ✓";
    }

    if (!shipRes.ok) return shipRes;

    state.shipping.result = shipRes;
    const stillExists = shipRes.quotes.some((q) => q.id === state.shipping.selectedId);
    if (!stillExists) {
      state.shipping.selectedId = shipRes.quotes[0]?.id || null;
    }

    writeStorage(Config().storageKeys.shippingState, {
      cep: state.shipping.cep,
      selectedId: state.shipping.selectedId
    });

    renderCartShippingResults();
    renderCheckoutShippingResults();
    renderCartTotals(Cart().getSummary());
    renderCheckoutSummary();
    return shipRes;
  }

  function renderCartShippingResults() {
    const box = document.getElementById("cart-ship-results");
    if (!box) return;
    const res = state.shipping.result;
    if (!res || !res.ok) {
      box.hidden = true;
      return;
    }

    box.hidden = false;
    box.innerHTML = res.quotes
      .map((q) => {
        const checked = state.shipping.selectedId === q.id;
        return `
          <label class="cart-ship-opt ${checked ? "selected" : ""}">
            <div class="cart-ship-opt-left">
              <input type="radio" name="cartShipOpt" value="${q.id}" ${checked ? "checked" : ""} />
              <div>
                <strong>${escapeHtml(q.name)}</strong>
                <span>${escapeHtml(q.deadlineLabel)}</span>
              </div>
            </div>
            <strong class="${q.price === 0 ? "text-success" : ""}">${q.price === 0 ? "Grátis" : Catalog().formatBRL(q.price)}</strong>
          </label>
        `;
      })
      .join("");
  }

  function renderCheckoutShippingResults() {
    const resultsBox = document.getElementById("shipping-results");
    const helper = document.getElementById("shipping-helper-text");
    if (!resultsBox || !helper) return;

    const res = state.shipping.result;
    if (!res || !res.ok) {
      resultsBox.hidden = true;
      helper.hidden = false;
      return;
    }

    helper.hidden = true;
    resultsBox.hidden = false;

    resultsBox.innerHTML = `
      <div class="shipping-pkg-meta">
        <span><strong>Destino:</strong> ${escapeHtml(res.destinationCep)} (${escapeHtml(res.regionName)})</span>
        <span><strong>Embalagem:</strong> ${escapeHtml(res.packageInfo.dimensionsLabel)} • ${res.packageInfo.weightKg.toFixed(2)} kg</span>
      </div>
      ${res.quotes
        .map((q) => {
          const selected = state.shipping.selectedId === q.id;
          return `
            <label class="shipping-option-card ${selected ? "selected" : ""}">
              <div class="shipping-option-left">
                <input type="radio" name="shippingOption" value="${q.id}" ${selected ? "checked" : ""} />
                <div>
                  <div class="shipping-option-name">${escapeHtml(q.name)}</div>
                  <div class="shipping-option-sub">${escapeHtml(q.description)} • <strong>${escapeHtml(q.deadlineLabel)}</strong></div>
                </div>
              </div>
              <div class="shipping-option-price">
                <strong class="${q.price === 0 ? "text-success" : ""}">${q.price === 0 ? "Grátis" : Catalog().formatBRL(q.price)}</strong>
                <span>${escapeHtml(q.carrier)}</span>
              </div>
            </label>
          `;
        })
        .join("")}
      <div class="shipping-note-subtle">${escapeHtml(res.note)}</div>
    `;
  }

  // ==========================================================================
  // CARRINHO COM BARRA DE FRETE GRÁTIS
  // ==========================================================================
  function renderCartTotals(cartSummary) {
    const quote = getSelectedShippingQuote();
    const shipPrice = quote ? quote.price : 0;
    const totalWithShip = Number((cartSummary.subtotal + shipPrice).toFixed(2));
    const pixTotal = Number((cartSummary.subtotal - getPixDiscountAmount(cartSummary.subtotal) + shipPrice).toFixed(2));

    document.getElementById("cart-total-weight").textContent = Catalog().formatWeight(cartSummary.totalWeightGrams);
    document.getElementById("cart-subtotal").textContent = Catalog().formatBRL(totalWithShip);

    const pixPreview = document.getElementById("cart-pix-preview");
    if (pixPreview) {
      pixPreview.textContent = cartSummary.subtotal > 0 ? `${Catalog().formatBRL(pixTotal)} no Pix (5% OFF)` : "";
    }

    const discRow = document.getElementById("cart-discounts-row");
    discRow.hidden = cartSummary.totalDiscounts <= 0;
    document.getElementById("cart-total-discounts").textContent = `- ${Catalog().formatBRL(cartSummary.totalDiscounts)}`;

    const shipRow = document.getElementById("cart-ship-summary-row");
    if (quote) {
      shipRow.hidden = false;
      document.getElementById("cart-ship-summary-name").textContent = `(${quote.name})`;
      document.getElementById("cart-ship-summary-val").textContent =
        quote.price === 0 ? "Grátis" : Catalog().formatBRL(quote.price);
    } else {
      shipRow.hidden = true;
    }
  }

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

    // Barra de Frete Grátis
    const freeBar = document.getElementById("cart-freeship-bar");
    const freeStatus = Shipping().getFreeShippingStatus(cartSummary.subtotal);
    if (freeBar && freeStatus.enabled && cartSummary.items.length > 0) {
      freeBar.hidden = false;
      freeBar.classList.toggle("unlocked", freeStatus.unlocked);
      document.getElementById("cart-freeship-text").innerHTML = freeStatus.unlocked
        ? `🎉 <strong>Você ganhou Frete Grátis!</strong>`
        : `Faltam <strong>${Catalog().formatBRL(freeStatus.remaining)}</strong> para ganhar <strong>Frete Grátis</strong>`;
      document.getElementById("cart-freeship-fill").style.width = `${freeStatus.progressPct}%`;
    } else if (freeBar) {
      freeBar.hidden = true;
    }

    const container = document.getElementById("cart-items-container");
    const footer = document.getElementById("cart-drawer-footer");

    if (cartSummary.items.length === 0) {
      state.shipping.result = null;
      container.innerHTML = `
        <div class="cart-empty-state">
          <img src="assets/icons/empty-cart.svg" alt="Carrinho vazio" />
          <h3>Seu carrinho está vazio</h3>
          <p>Monte sua paleta a partir de R$ 10 ou escolha um kit pronto.</p>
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

    // Se já havia CEP calculado e o peso/frete grátis mudou, recalcula silenciosamente
    if (
      state.shipping.result &&
      (state.shipping.result.packageInfo.netWeightGrams !== cartSummary.totalWeightGrams ||
        state.shipping.result.freeShippingUnlocked !== freeStatus.unlocked) &&
      Shipping().isValidCep(state.shipping.cep)
    ) {
      recalculateShippingForCep(state.shipping.cep, false);
    } else {
      renderCartShippingResults();
      renderCartTotals(cartSummary);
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
    restoreBodyScrollIfNoModal();
  }

  // ==========================================================================
  // CHECKOUT EM 2 PASSOS (PASSO 1: DADOS/VIACEP/FRETE | PASSO 2: PIX / LINK)
  // ==========================================================================
  function setCheckoutStep(step) {
    state.checkout.step = step;
    document.getElementById("checkout-step-1").hidden = step !== 1;
    document.getElementById("checkout-step-2").hidden = step !== 2;

    document.querySelectorAll("[data-stepper]").forEach((el) => {
      const s = Number(el.dataset.stepper);
      el.classList.toggle("active", s === step);
      el.classList.toggle("done", s < step);
    });

    if (step === 2) {
      const data = getCheckoutFormData();
      const quote = getSelectedShippingQuote();
      document.getElementById("step2-address-recap").innerHTML = `
        <strong>Entrega para ${escapeHtml(data.name)}</strong>
        <div>${escapeHtml(data.street)}, ${escapeHtml(data.number)}${data.complement ? ` - ${escapeHtml(data.complement)}` : ""} • ${escapeHtml(data.neighborhood)}, ${escapeHtml(data.city)}/${escapeHtml(data.state)} (${escapeHtml(data.cep)})</div>
        <div>Frete: <strong>${escapeHtml(quote.name)}</strong> (${escapeHtml(quote.deadlineLabel)})</div>
      `;
    }

    renderCheckoutSummary();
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

    if (state.shipping.cep) {
      const coCep = document.getElementById("co-cep");
      if (coCep && !coCep.value) coCep.value = state.shipping.cep;
      if (state.shipping.result) {
        renderCheckoutShippingResults();
      } else if (Shipping().isValidCep(state.shipping.cep)) {
        recalculateShippingForCep(state.shipping.cep, true);
      }
    }

    setCheckoutStep(1);
  }

  function closeCheckoutModal() {
    document.getElementById("checkout-modal").hidden = true;
    restoreBodyScrollIfNoModal();
  }

  function renderCheckoutSummary() {
    const summary = Cart().getSummary();
    const quote = getSelectedShippingQuote();
    const shippingPrice = quote ? quote.price : 0;
    const isPix = state.checkout.paymentMethod === "pix";
    const pixDiscount = getPixDiscountAmount(summary.subtotal);
    const activePixDiscount = isPix ? pixDiscount : 0;
    const grandTotal = Number((summary.subtotal - activePixDiscount + shippingPrice).toFixed(2));
    const totalWithPix = Number((summary.subtotal - pixDiscount + shippingPrice).toFixed(2));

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

    const pixRow = document.getElementById("co-summary-pix-row");
    pixRow.hidden = activePixDiscount <= 0;
    document.getElementById("co-summary-pix-discount").textContent = `- ${Catalog().formatBRL(activePixDiscount)}`;

    document.getElementById("co-summary-shipping-method").textContent = quote ? `(${quote.name})` : "";
    document.getElementById("co-summary-shipping").textContent = quote
      ? quote.price === 0 ? "Grátis" : Catalog().formatBRL(quote.price)
      : "A calcular";
    document.getElementById("co-summary-total").textContent = Catalog().formatBRL(grandTotal);

    const payPixPreview = document.getElementById("pay-pix-preview-price");
    if (payPixPreview) {
      payPixPreview.textContent = `Total no Pix: ${Catalog().formatBRL(totalWithPix)}`;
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
      errorEl.textContent = "Preencha corretamente os campos obrigatórios destacados.";
      firstInvalid.focus();
      return false;
    }

    if (!getSelectedShippingQuote()) {
      errorEl.hidden = false;
      errorEl.textContent = "Calcule e selecione uma opção de entrega antes de avançar.";
      document.getElementById("calc-shipping-btn")?.focus();
      return false;
    }

    errorEl.hidden = true;
    return true;
  }

  function generateOrderCode() {
    const year = new Date().getFullYear();
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `CF-${year}-${rand}`;
  }

  /**
   * Gera o pedido com status aguardando_pagamento e redireciona para pix.html.
   */
  function handleProceedToPix() {
    if (!validateStep1()) {
      setCheckoutStep(1);
      return;
    }

    const data = getCheckoutFormData();
    const summary = Cart().getSummary();
    const quote = getSelectedShippingQuote();
    const pixDiscount = getPixDiscountAmount(summary.subtotal);
    const grandTotal = Number((summary.subtotal - pixDiscount + quote.price).toFixed(2));
    const orderCode = generateOrderCode();

    const pendingOrder = {
      orderCode,
      createdAt: new Date().toISOString(),
      status: "aguardando_pagamento",
      paymentMethod: "PIX",
      customer: data,
      shipping: {
        id: quote.id,
        name: quote.name,
        deadlineLabel: quote.deadlineLabel,
        price: quote.price
      },
      items: summary.items,
      totalUnits: summary.totalUnits,
      totalWeightGrams: summary.totalWeightGrams,
      subtotal: summary.subtotal,
      discounts: summary.totalDiscounts,
      pixDiscount,
      total: grandTotal
    };

    const key = Config().storageKeys.pendingPixOrder || "cromafila_pending_pix_order_v3";
    writeStorage(key, pendingOrder);
    try {
      window.sessionStorage.setItem(key, JSON.stringify(pendingOrder));
    } catch (e) {
      // Silencioso
    }

    Cart().clearCart();
    state.shipping.result = null;
    window.location.href = `pix.html?pedido=${encodeURIComponent(orderCode)}`;
  }

  /**
   * Envia o pedido para o WhatsApp solicitando link seguro de pagamento no cartão (Mercado Pago).
   */
  function handleRequestCardLinkWhatsApp() {
    if (!validateStep1()) {
      setCheckoutStep(1);
      return;
    }

    const data = getCheckoutFormData();
    const summary = Cart().getSummary();
    const quote = getSelectedShippingQuote();
    const grandTotal = Number((summary.subtotal + quote.price).toFixed(2));
    const orderCode = generateOrderCode();

    const lines = [
      `Olá, *${Config().brand.fullName}*! Quero finalizar o pedido *#${orderCode}* no cartão (link ${Config().payment.cardProviderName}):`,
      "",
      `*Cliente:* ${data.name}`,
      `*WhatsApp:* ${data.phone}`,
      `*E-mail:* ${data.email}`,
      "",
      "*ITENS:*"
    ];

    summary.items.forEach((item, idx) => {
      lines.push(`${idx + 1}. *${item.quantity}× ${item.title}* — ${Catalog().formatBRL(item.unitPrice * item.quantity)}`);
      item.colors.forEach((c) => lines.push(`   • ${c.name}: ${Catalog().formatWeight(c.grams)}`));
    });

    lines.push("");
    lines.push(`*Peso total:* ${Catalog().formatWeight(summary.totalWeightGrams)}`);
    lines.push(`*Subtotal:* ${Catalog().formatBRL(summary.subtotal)}`);
    lines.push(`*Entrega:* ${quote.name} (${quote.deadlineLabel}) — ${quote.price === 0 ? "Grátis" : Catalog().formatBRL(quote.price)}`);
    lines.push(`*TOTAL (cartão até ${Config().payment.cardMaxInstallments}x):* ${Catalog().formatBRL(grandTotal)}`);
    lines.push("");
    lines.push("*ENDEREÇO DE ENTREGA:*");
    lines.push(`${data.street}, ${data.number}${data.complement ? ` - ${data.complement}` : ""}`);
    lines.push(`${data.neighborhood} — ${data.city}/${data.state} • CEP ${data.cep}`);

    const waNumber = Config().brand.whatsappNumber.replace(/\D/g, "");
    window.open(`https://wa.me/${waNumber}?text=${encodeURIComponent(lines.join("\n"))}`, "_blank", "noopener,noreferrer");
    showToast("Abrindo WhatsApp para enviar seu pedido...", "success");
  }

  // ==========================================================================
  // SINCRONIZAÇÃO GERAL
  // ==========================================================================
  function syncAllViews(animateBadge = false) {
    renderCartUI(Cart().getSummary(), animateBadge);
    renderReadyKitsSection();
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

    // Links com âncoras distintas que trocam de modo
    document.querySelectorAll("[data-switch-mode]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.preventDefault();
        closeMobileMenu();
        switchMode(el.dataset.switchMode, true, true);
      });
    });

    document.querySelectorAll("[data-mode-tab]").forEach((btn) => {
      btn.addEventListener("click", () => switchMode(btn.dataset.modeTab, false, true));
    });

    window.addEventListener("hashchange", applyHashRoute);

    // Prévia 3D global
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

    // Políticas (CDC / LGPD)
    document.querySelectorAll("[data-open-policy]").forEach((btn) => {
      btn.addEventListener("click", () => openPolicyModal(btn.dataset.openPolicy));
    });
    document.getElementById("close-policy-btn")?.addEventListener("click", closePolicyModal);
    document.getElementById("policy-modal")?.addEventListener("click", (e) => {
      if (e.target.id === "policy-modal") closePolicyModal();
    });

    // Kits Prontos (1 clique)
    document.getElementById("ready-kits-grid")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-add-ready-kit]");
      if (!btn || btn.disabled) return;
      const res = Cart().addReadyKit(btn.dataset.addReadyKit);
      if (!res.ok) {
        showToast(res.message, "error");
        return;
      }
      syncAllViews(true);
      openCartDrawer();
    });

    // Kits Personalizáveis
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
      const result = Cart().addPresetKit(state.activePresetKitId, state.experimentColors);
      if (!result.ok) {
        showToast(result.message, "error");
        return;
      }
      state.experimentColors = [];
      syncAllViews(true);
      openCartDrawer();
    });

    // MONTE LIVRE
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
      restoreBodyScrollIfNoModal();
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
      openCartDrawer();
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

    // ROLOS 1 KG
    document.getElementById("spools-grid")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-add-spool]");
      if (!btn || btn.disabled) return;
      const result = Cart().addSpool1Kg(btn.dataset.addSpool, 1);
      if (!result.ok) {
        showToast(result.message, "error");
        return;
      }
      syncAllViews(true);
      openCartDrawer();
    });

    // CARRINHO + FRETE NO CARRINHO
    document.getElementById("open-cart-btn")?.addEventListener("click", openCartDrawer);
    document.getElementById("close-cart-btn")?.addEventListener("click", closeCartDrawer);
    document.getElementById("continue-shopping-btn")?.addEventListener("click", closeCartDrawer);
    document.getElementById("cart-backdrop")?.addEventListener("click", closeCartDrawer);

    document.getElementById("cart-cep-input")?.addEventListener("input", (e) => {
      e.target.value = Shipping().formatCep(e.target.value);
    });

    document.getElementById("cart-calc-ship-btn")?.addEventListener("click", async () => {
      const btn = document.getElementById("cart-calc-ship-btn");
      const input = document.getElementById("cart-cep-input");
      btn.disabled = true;
      btn.textContent = "...";
      const res = await recalculateShippingForCep(input.value, true);
      btn.disabled = false;
      btn.textContent = "Calcular";
      if (!res.ok) showToast(res.message, "error");
    });

    document.getElementById("cart-ship-results")?.addEventListener("change", (e) => {
      if (e.target.name === "cartShipOpt") {
        state.shipping.selectedId = e.target.value;
        renderCartShippingResults();
        renderCheckoutShippingResults();
        renderCartTotals(Cart().getSummary());
      }
    });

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

    // CHECKOUT 2 PASSOS + VIACEP AUTOMÁTICO
    document.getElementById("proceed-checkout-btn")?.addEventListener("click", openCheckoutModal);
    document.getElementById("close-checkout-btn")?.addEventListener("click", closeCheckoutModal);

    document.getElementById("co-cep")?.addEventListener("input", async (e) => {
      e.target.value = Shipping().formatCep(e.target.value);
      const digits = Shipping().sanitizeCep(e.target.value);
      if (digits.length === 8) {
        const statusEl = document.getElementById("co-cep-status");
        if (statusEl) statusEl.textContent = "Buscando endereço...";
        const res = await recalculateShippingForCep(e.target.value, true);
        if (!res.ok && statusEl) statusEl.textContent = "";
      }
    });

    document.getElementById("calc-shipping-btn")?.addEventListener("click", async () => {
      const btn = document.getElementById("calc-shipping-btn");
      const input = document.getElementById("co-cep");
      btn.disabled = true;
      btn.textContent = "Buscando...";
      const res = await recalculateShippingForCep(input.value, true);
      btn.disabled = false;
      btn.textContent = "Buscar CEP e frete";
      if (!res.ok) {
        showToast(res.message, "error");
        input.classList.add("invalid");
      } else {
        input.classList.remove("invalid");
      }
    });

    document.getElementById("shipping-results")?.addEventListener("change", (e) => {
      if (e.target.name === "shippingOption") {
        state.shipping.selectedId = e.target.value;
        renderCheckoutShippingResults();
        renderCartShippingResults();
        renderCheckoutSummary();
      }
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

    document.getElementById("checkout-next-step-btn")?.addEventListener("click", () => {
      if (validateStep1()) setCheckoutStep(2);
    });

    document.getElementById("checkout-back-step-btn")?.addEventListener("click", () => {
      setCheckoutStep(1);
    });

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
        document.getElementById("subpanel-card-link").hidden = method !== "card-link";
        renderCheckoutSummary();
      });
    });

    document.getElementById("checkout-go-pix-btn")?.addEventListener("click", handleProceedToPix);
    document.getElementById("finish-whatsapp-btn")?.addEventListener("click", handleRequestCardLinkWhatsApp);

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

    const expDraft = readStorage(Config().storageKeys.experimentDraft, null);
    if (expDraft && expDraft.kitId) {
      state.activePresetKitId = expDraft.kitId;
      state.experimentColors = Array.isArray(expDraft.colors) ? expDraft.colors : [];
    }

    const builderDraft = readStorage(Config().storageKeys.builderDraft, null);
    if (builderDraft && typeof builderDraft === "object") {
      state.builderSelection = builderDraft;
    }

    const savedShip = readStorage(Config().storageKeys.shippingState, null);
    if (savedShip && savedShip.cep) {
      state.shipping.cep = savedShip.cep;
      state.shipping.selectedId = savedShip.selectedId || null;
      const cartCep = document.getElementById("cart-cep-input");
      if (cartCep) cartCep.value = savedShip.cep;
    }

    initOptionalAnalytics();
    hydrateBrand();
    renderPricingStrip();
    bindEvents();

    const initialHash = (window.location.hash || "").replace(/^#/, "");
    switchMode(MODES.includes(initialHash) ? initialHash : "monte-seu-kit", false, false);
    syncAllViews(false);

    if (Cart().getSummary().items.length > 0 && Shipping().isValidCep(state.shipping.cep)) {
      recalculateShippingForCep(state.shipping.cep, false);
    }
  }

  document.addEventListener("DOMContentLoaded", init);
  return { init, switchMode, openCartDrawer, closeCartDrawer };
})();
