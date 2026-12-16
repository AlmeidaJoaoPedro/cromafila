/**
 * ============================================================================
 * PÁGINA DE PAGAMENTO VIA PIX — pix.js
 * ============================================================================
 * Renderiza QR Code EMV real, Pix Copia e Cola, chave Pix, valor com 5% OFF,
 * código do pedido, instruções e bloco de pós-venda.
 * Não simula nem afirma confirmação automática de pagamento.
 */

(function () {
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
      return `${Number.isInteger(kg) ? kg : kg.toLocaleString("pt-BR", { maximumFractionDigits: 2 })} kg`;
    }
    return `${g} g`;
  }

  function formatDateTime(iso) {
    if (!iso) return "";
    try {
      return new Date(iso).toLocaleString("pt-BR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
      });
    } catch (e) {
      return "";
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

  function isValidConfiguredPixKey(key) {
    const cleaned = String(key || "").trim();
    if (!cleaned) return false;
    const forbidden = [/insira/i, /placeholder/i, /sua[_\s-]?chave/i, /exemplo/i, /nao-pagar/i, /teste/i, /demo/i];
    return !forbidden.some((rx) => rx.test(cleaned));
  }

  function showToast(message, type = "default") {
    const container = document.getElementById("toast-container");
    if (!container) return;
    const toast = document.createElement("div");
    toast.className = `toast ${type}`;
    toast.innerHTML = `<span>${escapeHtml(message)}</span>`;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transition = "opacity 0.2s ease";
      setTimeout(() => toast.remove(), 220);
    }, 3000);
  }

  async function copyText(text, successMsg) {
    try {
      await navigator.clipboard.writeText(text);
      showToast(successMsg, "success");
      return true;
    } catch (err) {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand("copy");
        showToast(successMsg, "success");
        ta.remove();
        return true;
      } catch (e) {
        ta.remove();
        showToast("Selecione e copie o código manualmente.", "error");
        return false;
      }
    }
  }

  function loadPendingOrder() {
    const key = window.StoreConfig?.storageKeys?.pendingPixOrder || "cromafila_pending_pix_order_v3";
    for (const store of [window.sessionStorage, window.localStorage]) {
      try {
        const raw = store.getItem(key);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === "object" && parsed.orderCode) return parsed;
        }
      } catch (e) {
        // Silencioso
      }
    }
    return null;
  }

  function getUrlOrderCode() {
    try {
      const code = (new URLSearchParams(window.location.search).get("pedido") || "").trim();
      return code || null;
    } catch (e) {
      return null;
    }
  }

  function hydrateBrand(config) {
    const { brand } = config;
    document.title = `Pagamento via Pix — ${brand.fullName}`;
    document.querySelectorAll("[data-brand-name]").forEach((el) => (el.textContent = brand.name));
    document.querySelectorAll("[data-brand-accent]").forEach((el) => (el.textContent = brand.accent));
    document.querySelectorAll("[data-brand-full]").forEach((el) => (el.textContent = brand.fullName));

    const logo = document.getElementById("pix-header-logo");
    if (logo && brand.logoPath) logo.src = brand.logoPath;

    const yearEl = document.getElementById("pix-footer-year");
    if (yearEl) yearEl.textContent = String(new Date().getFullYear());

    const contactEl = document.getElementById("pix-footer-contact");
    if (contactEl) contactEl.textContent = `Atendimento: ${brand.supportHours} • WhatsApp ${brand.whatsappDisplay}`;

    const repCode = config.repurchaseCouponCode || "PALETA10";
    const repEl = document.getElementById("postsale-coupon-code");
    if (repEl) repEl.textContent = repCode;
    document.getElementById("copy-repurchase-coupon-btn")?.addEventListener("click", () => {
      copyText(repCode, `Cupom ${repCode} copiado!`);
    });
  }

  function buildReceiptWhatsAppUrl(config, order, orderCode) {
    const waNumber = String(config.brand.whatsappNumber || "").replace(/\D/g, "");
    const lines = [
      `Olá, *${config.brand.fullName}*! Segue o comprovante do meu pagamento via Pix:`
    ];
    if (orderCode) lines.push(`*Pedido:* #${orderCode}`);
    if (order?.customer?.name) lines.push(`*Cliente:* ${order.customer.name}`);
    if (order && typeof order.total === "number") lines.push(`*Valor pago no Pix:* ${formatBRL(order.total)}`);
    lines.push("");
    lines.push("Aguardo a confirmação e o código de rastreio.");
    return `https://wa.me/${waNumber}?text=${encodeURIComponent(lines.join("\n"))}`;
  }

  function renderOrderSummary(order) {
    const aside = document.getElementById("pix-summary-aside");
    const itemsContainer = document.getElementById("pix-summary-items");
    const customerBox = document.getElementById("pix-customer-box");
    if (!aside || !order || !Array.isArray(order.items) || order.items.length === 0) return;

    aside.hidden = false;

    itemsContainer.innerHTML = order.items
      .map((item) => {
        const colorsText = (item.colors || [])
          .map((c) => `${c.name} (${formatWeight(c.grams)})`)
          .join(", ");
        return `
          <div class="co-item-row">
            <div>
              <div class="co-item-title">${item.quantity}× ${escapeHtml(item.title)}</div>
              <div class="co-item-sub">${escapeHtml(colorsText)}</div>
            </div>
            <strong>${formatBRL(item.unitPrice * item.quantity)}</strong>
          </div>
        `;
      })
      .join("");

    document.getElementById("pix-summary-weight").textContent = formatWeight(order.totalWeightGrams);
    document.getElementById("pix-summary-subtotal").textContent = formatBRL(order.subtotal);

    const couponRow = document.getElementById("pix-summary-coupon-row");
    if (order.couponDiscount > 0) {
      couponRow.hidden = false;
      document.getElementById("pix-summary-coupon-label").textContent = `Cupom (${order.couponCode || ""})`;
      document.getElementById("pix-summary-coupon").textContent = `- ${formatBRL(order.couponDiscount)}`;
    } else {
      couponRow.hidden = true;
    }

    const shipName = order.shipping?.name ? `(${order.shipping.name})` : "";
    document.getElementById("pix-summary-shipping-method").textContent = shipName;
    document.getElementById("pix-summary-shipping").textContent =
      order.shipping?.price === 0 ? "Grátis" : formatBRL(order.shipping?.price || 0);

    const pixDiscRow = document.getElementById("pix-summary-pix-disc-row");
    if (order.pixDiscount > 0) {
      pixDiscRow.hidden = false;
      document.getElementById("pix-summary-pix-disc").textContent = `- ${formatBRL(order.pixDiscount)}`;
    } else {
      pixDiscRow.hidden = true;
    }

    document.getElementById("pix-summary-total").textContent = formatBRL(order.total);

    if (order.customer) {
      const c = order.customer;
      const addr1 = `${c.street}, ${c.number}${c.complement ? ` - ${c.complement}` : ""}`;
      const addr2 = `${c.neighborhood} — ${c.city}/${c.state} • CEP ${c.cep}`;
      customerBox.innerHTML = `
        <div class="pix-customer-title">Endereço de entrega</div>
        <div><strong>${escapeHtml(c.name)}</strong></div>
        <div>${escapeHtml(addr1)}</div>
        <div>${escapeHtml(addr2)}</div>
      `;
    }
  }

  function init() {
    const config = window.StoreConfig;
    if (!config) return;

    hydrateBrand(config);

    const storedOrder = loadPendingOrder();
    const urlCode = getUrlOrderCode();
    const activeOrder =
      storedOrder && (!urlCode || storedOrder.orderCode === urlCode) ? storedOrder : null;
    const effectiveOrderCode = activeOrder?.orderCode || urlCode;

    const orderView = document.getElementById("pix-order-view");
    const emptyState = document.getElementById("pix-empty-state");

    if (!activeOrder && !effectiveOrderCode) {
      orderView.hidden = true;
      emptyState.hidden = false;
      return;
    }

    emptyState.hidden = true;
    orderView.hidden = false;

    // 1. Código do pedido
    if (effectiveOrderCode) {
      document.getElementById("pix-order-id-box").hidden = false;
      document.getElementById("pix-order-code").textContent = `#${effectiveOrderCode}`;
      document.getElementById("copy-order-code-btn")?.addEventListener("click", () => {
        copyText(`#${effectiveOrderCode}`, "Código do pedido copiado!");
      });
    }

    if (activeOrder?.createdAt) {
      document.getElementById("pix-order-date").textContent = `Gerado em ${formatDateTime(activeOrder.createdAt)}`;
    }

    // 2. Valor total do pedido
    if (activeOrder && typeof activeOrder.total === "number") {
      document.getElementById("pix-amount-card").hidden = false;
      document.getElementById("pix-total-value").textContent = formatBRL(activeOrder.total);

      const discPill = document.getElementById("pix-discount-pill");
      if (activeOrder.pixDiscount > 0) {
        discPill.textContent = `Economia de ${formatBRL(activeOrder.pixDiscount)}`;
        discPill.hidden = false;
      } else {
        discPill.hidden = true;
      }

      const parts = [`Produtos: ${formatBRL(activeOrder.subtotal)}`];
      if (activeOrder.couponDiscount > 0) parts.push(`Cupom: -${formatBRL(activeOrder.couponDiscount)}`);
      if (activeOrder.shipping) {
        parts.push(
          `Frete (${activeOrder.shipping.name}): ${activeOrder.shipping.price === 0 ? "Grátis" : formatBRL(activeOrder.shipping.price)}`
        );
      }
      document.getElementById("pix-amount-breakdown").textContent = parts.join(" • ");

      const step2 = document.getElementById("pix-step-2-text");
      if (step2) {
        step2.innerHTML = `Confira o recebedor (<strong>${escapeHtml(config.payment.pixRecipient)}</strong>) e o valor exato de <strong>${formatBRL(activeOrder.total)}</strong> antes de confirmar no banco.`;
      }
    }

    // 3. QR Code EMV real + Copia e Cola + Chave Pix
    const payment = config.payment || {};
    const qrPanel = document.getElementById("pix-qr-panel");
    const unavailable = document.getElementById("pix-key-unavailable");

    if (isValidConfiguredPixKey(payment.pixKey) && window.PixQRModule) {
      const cleanKey = String(payment.pixKey).trim();
      qrPanel.hidden = false;
      unavailable.hidden = true;

      const brCode = window.PixQRModule.buildPixPayload({
        pixKey: cleanKey,
        merchantName: payment.pixRecipient || config.brand.fullName,
        merchantCity: payment.pixMerchantCity || "Salvador",
        amount: activeOrder ? activeOrder.total : undefined,
        txid: effectiveOrderCode || "CROMAFILA"
      });

      document.getElementById("pix-qr-container").innerHTML =
        window.PixQRModule.renderQRCodeSVG(brCode, 4);
      document.getElementById("pix-brcode-text").textContent = brCode;
      document.getElementById("pix-key-type-label").textContent = `Chave Pix (${payment.pixKeyType || "CPF"})`;
      document.getElementById("pix-recipient-name").textContent = payment.pixRecipient || config.brand.fullName;
      document.getElementById("pix-key-text").textContent = cleanKey;

      const copyBrBtn = document.getElementById("pix-copy-brcode-btn");
      copyBrBtn?.addEventListener("click", async () => {
        const ok = await copyText(brCode, "Pix Copia e Cola copiado!");
        if (ok && copyBrBtn) {
          const orig = copyBrBtn.textContent;
          copyBrBtn.textContent = "Copiado ✓";
          copyBrBtn.disabled = true;
          setTimeout(() => {
            copyBrBtn.textContent = orig;
            copyBrBtn.disabled = false;
          }, 2200);
        }
      });

      const copyKeyBtn = document.getElementById("pix-copy-key-btn");
      copyKeyBtn?.addEventListener("click", async () => {
        const ok = await copyText(cleanKey, "Chave Pix copiada!");
        if (ok && copyKeyBtn) {
          const orig = copyKeyBtn.textContent;
          copyKeyBtn.textContent = "Copiada ✓";
          copyKeyBtn.disabled = true;
          setTimeout(() => {
            copyKeyBtn.textContent = orig;
            copyKeyBtn.disabled = false;
          }, 2200);
        }
      });
    } else {
      qrPanel.hidden = true;
      unavailable.hidden = false;
    }

    // 4. Botão de comprovante / acompanhamento no WhatsApp
    document.getElementById("pix-send-receipt-btn")?.addEventListener("click", () => {
      window.open(buildReceiptWhatsAppUrl(config, activeOrder, effectiveOrderCode), "_blank", "noopener,noreferrer");
    });

    // 5. Resumo lateral
    if (activeOrder) {
      renderOrderSummary(activeOrder);
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
