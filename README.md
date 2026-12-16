# CromaFila 3D (v3) — E-commerce de Filamentos 3D Fracionados

> **"Você escolhe as cores. Você escolhe as quantidades. Nós montamos sua paleta."**

Loja front-end estática em **HTML5 + CSS3 + JavaScript puro**, otimizada para mobile, SEO e conversão, pronta para rodar no VS Code (Live Server) e publicar gratuitamente no **GitHub Pages**.

---

## Principais Recursos da v3

- **Sem textos de demonstração ou placeholders**: interface 100% pronta para o cliente final.
- **Pix com 5% OFF + QR Code EMV real**: chave Pix CPF `05599460584` configurada; a página `pix.html` gera QR Code escaneável padrão BACEN (com valor exato com 5% de desconto + código do pedido) e **Pix Copia e Cola** sem dependências externas. Sem confirmação falsa de pagamento.
- **Cartão seguro sem campos de cartão no site**: removidos todos os inputs de número/CVV/validade; exibe parcelamento em até 6x sem juros e encaminha para link seguro de pagamento (Mercado Pago, Pagar.me ou Stripe).
- **Frete por CEP já no carrinho + ViaCEP**: o cliente calcula PAC/SEDEX dentro do carrinho (antes do checkout), o CEP e o frete ficam salvos em `localStorage`, e no checkout o endereço é preenchido automaticamente via **ViaCEP**.
- **Checkout em 3 passos (Mobile-first)**: Passo 1 (Dados) → Passo 2 (Entrega + ViaCEP) → Passo 3 (Pagamento), com teclados móveis corretos (`numeric`, `tel`, `email`).
- **Mini-carrinho ao adicionar + barra fixa mobile**: feedback instantâneo ao adicionar itens e barra fixa inferior no celular para finalizar em 1 toque.
- **Cupons de desconto & Pós-venda**: suporte a cupons no carrinho (`PALETA10` e `BEMVINDO5`) e seção de pós-venda na página Pix com orientação de rastreio, convite de foto da impressão e cupom de recompra.
- **FAQ, Políticas (LGPD, Termos, CDC), WhatsApp flutuante, SEO Schema.org e GA4/Meta Pixel**.

---

## Configurações Rápidas em `js/config.js`

| O que configurar | Campo em `js/config.js` |
| :--- | :--- |
| **Chave Pix (CPF)** | `StoreConfig.payment.pixKey` (já definida como `05599460584`) |
| **Desconto no Pix (%)** | `StoreConfig.payment.pixDiscountPercent` (padrão: `5`) |
| **Link de pagamento no Cartão** | `StoreConfig.payment.cardPaymentLink` (Mercado Pago / Pagar.me / Stripe) |
| **Cupons de desconto** | `StoreConfig.coupons` (`PALETA10`, `BEMVINDO5`) |
| **Google Analytics 4 (GA4)** | `StoreConfig.analytics.ga4MeasurementId` (ex.: `G-XXXXXXXXXX`) |
| **Meta Pixel (Facebook/Instagram)** | `StoreConfig.analytics.metaPixelId` (ex.: `123456789012345`) |
| **Instagram, WhatsApp e horário** | `StoreConfig.brand` |
| **Preços, cores e estoque** | `StoreConfig.pricing` e `StoreConfig.catalog` |

---

## O que ainda requer Backend (para automatizar 100%)

1. **Confirmação imediata/automática de Pix (Webhook)**: hoje o QR Code EMV é real e pagável em qualquer banco, mas a baixa automática na tela exige API bancária / Mercado Pago / Efí Pay com webhook em backend.
2. **Link dinâmico automático por pedido no cartão**: com backend, a loja pode gerar um Checkout Pro / Payment Link único via API com o valor exato do pedido; enquanto isso, você pode usar um link configurado em `cardPaymentLink` ou enviar o link exato pelo WhatsApp com 1 clique.
3. **Cotação em tempo real pela SuperFrete**: basta ativar um proxy backend no endpoint previsto em `StoreConfig.shipping.backendEndpoint` e trocar `mode` para `"SUPERFRETE_BACKEND"`.
