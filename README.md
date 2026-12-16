# CromaFila 3D (v3) — Loja de Filamentos PLA Fracionados

> **"Você escolhe as cores. Você escolhe as quantidades. Nós montamos sua paleta."**

Loja front-end em **HTML5 + CSS3 + JavaScript puro**, otimizada para conversão, celular e publicação direta no **GitHub Pages** ou domínio próprio `.com.br`.

## O que foi evoluído na v3

1. **Zero textos de demonstração e zero campos de cartão no site**: removidos todos os avisos de "protótipo/demonstrativo", placeholders e inputs inseguros de cartão. O pagamento ocorre via **Pix com 5% OFF** (redirecionamento para `pix.html` com a chave configurada `05599460584`, sem simular confirmação automática) ou via **Link Seguro de Cartão (Mercado Pago)** solicitado pelo WhatsApp.
2. **Proposta de valor e preço na Hero**: entrada explícita a partir de **R$ 10,00 (50 g)**, comparativo de custo frente a rolos fechados de 1 kg e prazo de postagem (**envio em até 24h úteis para Salvador e região**).
3. **Navegação corrigida com âncoras distintas**: `#monte-seu-kit`, `#kits-prontos`, `#filamentos-1kg`, `#como-chega`, `#quem-somos` e `#faq`, com sincronia de hash na URL.
4. **Kits Prontos em 1 clique + Monte Livre**: cards prontos (*Kit Teste 50 g*, *Kit Iniciante*, *Kit Terra & Decoração* e *Kit Vibrante*) para eliminar paralisia de escolha, além dos kits personalizáveis e do montador livre.
5. **Como chega + Ficha Técnica + Quem Somos + FAQ + Políticas**: explicação da embalagem a vácuo com sílica, compatibilidade (Bambu Lab/AMS, Creality, Elegoo, Anycubic), urgência honesta (*Últimas unidades*), modais de Política de Troca (CDC) e Privacidade (LGPD) e botão flutuante do WhatsApp.
6. **Frete no Carrinho + Barra de Frete Grátis + ViaCEP automático**: cálculo por CEP direto no carrinho, barra de progresso para frete grátis acima de R$ 199,00 e checkout em 2 passos com preenchimento automático de endereço via ViaCEP.
7. **Pronto para fotos reais e Analytics**: basta preencher `photoUrl` nas cores ou `ga4Id` / `metaPixelId` em `js/config.js`.

## Onde Editar (`js/config.js`)

| Item | Campo em `js/config.js` |
| :--- | :--- |
| **Chave Pix e desconto Pix** | `StoreConfig.payment` (`pixKey`, `pixKeyType`, `pixRecipient`, `pixDiscountPercent`) |
| **WhatsApp, e-mail e CNPJ/MEI** | `StoreConfig.brand` (`whatsappNumber`, `email`, `legalEntity`) |
| **Frete grátis e origem** | `StoreConfig.shipping` (`freeShippingThreshold`, `originCep`) |
| **Preços e kits prontos** | `StoreConfig.pricing.PLA`, `StoreConfig.readyKits`, `StoreConfig.presetKits` |
| **Fotos reais das cores** | `StoreConfig.catalog[i].photoUrl` (ex: `"assets/images/preto.jpg"`) |
| **Google Analytics 4 / Meta Pixel** | `StoreConfig.analytics` (`ga4Id`, `metaPixelId`) |
