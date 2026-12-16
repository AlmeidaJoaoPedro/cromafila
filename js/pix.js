/**
 * ============================================================================
 * CONTROLADOR DA PÁGINA DE PAGAMENTO VIA PIX — pix.js
 * ============================================================================
 * Exibe chave Pix, botão de copiar, valor total com desconto Pix, código do
 * pedido e instruções. NÃO simula nem afirma confirmação de pagamento.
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
      const formatted = Number.isInteger(kg)
        ? String(kg)
        : kg.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
      return `${formatted} kg`;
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
        showToast("Não foi possível copiar automaticamente. Copie a chave manualmente.", "error");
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
    if (contactEl) contactEl.textContent = `WhatsApp: ${brand.whatsappDisplay}`;
  }

  function buildReceiptWhatsAppUrl(config, order, orderCode) {
    const waNumber = String(config.brand.whatsappNumber || "").replace(/\D/g, "");
    const lines = [
      `Olá, *${config.brand.fullName}*! Estou enviando o comprovante do pagamento via Pix:`
    ];
    if (orderCode) lines.push(`*Pedido:* #${orderCode}`);
    if (order?.customer?.name) lines.push(`*Cliente:* ${order.customer.name}`);
    if (order && typeof order.total === "number") lines.push(`*Valor total:* ${formatBRL(order.total)}`);
    lines.push("");
    lines.push("Segue o comprovante em anexo para conferência.");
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

    const discRow = document.getElementById("pix-summary-discount-row");
    const pixDisc = Number(order.pixDiscount || 0);
    if (pixDisc > 0) {
      discRow.hidden = false;
      document.getElementById("pix-summary-discount").textContent = `- ${formatBRL(pixDisc)}`;
    } else {
      discRow.hidden = true;
    }

    const shipName = order.shipping?.name ? `(${order.shipping.name})` : "";
    const shipPrice = Number(order.shipping?.price || 0);
    document.getElementById("pix-summary-shipping-method").textContent = shipName;
    document.getElementById("pix-summary-shipping").textContent =
      shipPrice === 0 ? "Grátis" : formatBRL(shipPrice);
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

    if (activeOrder && typeof activeOrder.total === "number") {
      document.getElementById("pix-amount-card").hidden = false;
      document.getElementById("pix-total-value").textContent = formatBRL(activeOrder.total);

      const parts = [`Produtos: ${formatBRL(activeOrder.subtotal)}`];
      if (activeOrder.pixDiscount > 0) {
        parts.push(`Desconto Pix: -${formatBRL(activeOrder.pixDiscount)}`);
      }
      if (activeOrder.shipping) {
        const sp = Number(activeOrder.shipping.price || 0);
        parts.push(`Frete (${activeOrder.shipping.name}): ${sp === 0 ? "Grátis" : formatBRL(sp)}`);
      }
      document.getElementById("pix-amount-breakdown").textContent = parts.join(" • ");

      const step2 = document.getElementById("pix-step-2-text");
      if (step2) {
        step2.innerHTML = `Abra a área Pix do seu banco, cole a chave, confira o recebedor e informe o valor exato de <strong>${formatBRL(activeOrder.total)}</strong>.`;
      }
    }

    const payment = config.payment || {};
    const pixKeyPanel = document.getElementById("pix-key-panel");
    const pixUnavailable = document.getElementById("pix-key-unavailable");

    if (isValidConfiguredPixKey(payment.pixKey)) {
      const cleanKey = String(payment.pixKey).trim();
      pixKeyPanel.hidden = false;
      pixUnavailable.hidden = true;

      const typeText = payment.pixKeyType ? `Chave Pix (${payment.pixKeyType})` : "Chave Pix";
      document.getElementById("pix-key-type-label").textContent = typeText;
      document.getElementById("pix-recipient-name").textContent = payment.pixRecipient || config.brand.fullName;
      document.getElementById("pix-key-text").textContent = cleanKey;

      const copyBtn = document.getElementById("pix-copy-key-btn");
      copyBtn?.addEventListener("click", async () => {
        const ok = await copyText(cleanKey, "Chave Pix copiada!");
        if (ok && copyBtn) {
          const original = copyBtn.textContent;
          copyBtn.textContent = "Chave copiada ✓";
          copyBtn.disabled = true;
          setTimeout(() => {
            copyBtn.textContent = original;
            copyBtn.disabled = false;
          }, 2200);
        }
      });
    } else {
      pixKeyPanel.hidden = true;
      pixUnavailable.hidden = false;
    }

    document.getElementById("pix-send-receipt-btn")?.addEventListener("click", () => {
      window.open(buildReceiptWhatsAppUrl(config, activeOrder, effectiveOrderCode), "_blank", "noopener,noreferrer");
    });

    if (activeOrder) {
      renderOrderSummary(activeOrder);
    } else {
      orderView.classList.add("single-col");
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
