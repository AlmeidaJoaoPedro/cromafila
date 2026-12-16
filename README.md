# CromaFila 3D — Protótipo de E-commerce de Filamentos 3D Fracionados

> **"Você escolhe as cores. Você escolhe as quantidades. Nós montamos sua paleta."**

Protótipo front-end funcional de um e-commerce especializado na venda de filamentos 3D fracionados (PLA 1.75 mm), construído exclusivamente com **HTML5**, **CSS3** e **JavaScript puro (Vanilla JS)** — sem frameworks, sem build step e 100% compatível com **GitHub Pages** ou abertura direta pelo navegador (`index.html`).

---

## Estrutura de Arquivos

```text
/
├── index.html
├── css/
│   └── style.css
├── js/
│   ├── config.js       # Configurações centralizadas (marca, preços, cores, estoque, WhatsApp, frete)
│   ├── catalog.js      # Catálogo compartilhado, tabela progressiva, estoque e SVGs dos filamentos
│   ├── cart.js         # Carrinho unificado para as 3 modalidades + persistência em localStorage
│   ├── shipping.js     # Simulação de frete (PAC/SEDEX) preparada para futura API SuperFrete
│   └── app.js          # Controlador da interface, navegação, checkout e interações
├── assets/
│   ├── images/
│   │   ├── hero-filaments.svg
│   │   ├── how-step-1.svg
│   │   ├── how-step-2.svg
│   │   ├── how-step-3.svg
│   │   └── palette-box.svg
│   └── icons/
│       ├── favicon.svg
│       ├── logo-mark.svg
│       └── empty-cart.svg
└── README.md
```

---

## Como Executar Localmente

Nenhuma instalação (`npm`, Node.js ou servidor) é necessária:

1. Baixe ou clone este repositório.
2. Abra o arquivo `index.html` diretamente no navegador (Chrome, Edge, Firefox ou Safari).
3. Todas as interações, filtros, cálculos progressivos, carrinho com `localStorage`, simulação de frete e checkout funcionarão imediatamente.

---

## Como Publicar Gratuitamente no GitHub Pages

1. Crie um novo repositório público no GitHub (ex.: `cromafila-3d`).
2. Envie todos os arquivos mantendo `index.html` na **raiz** do repositório:
   ```bash
   git init
   git add .
   git commit -m "Publica protótipo CromaFila 3D"
   git branch -M main
   git remote add origin https://github.com/SEU-USUARIO/cromafila-3d.git
   git push -u origin main
   ```
3. No GitHub, acesse **Settings → Pages**.
4. Em **Build and deployment → Source**, selecione **Deploy from a branch**.
5. Escolha a branch `main` e a pasta `/ (root)`, depois clique em **Save**.
6. Aguarde cerca de 1 a 2 minutos e acesse o link gerado em `https://SEU-USUARIO.github.io/cromafila-3d/`.

---

## Onde Modificar Configurações da Loja

Todas as informações comerciais estão centralizadas em um único arquivo: **`js/config.js`**.
Você não precisa alterar a lógica do carrinho nem do checkout ao mudar preços ou cores.

| O que alterar | Onde encontrar em `js/config.js` |
| :--- | :--- |
| **Nome da loja, slogan e logotipo** | `StoreConfig.brand` (`name`, `accent`, `fullName`, `tagline`, `logoPath`) |
| **Número de WhatsApp** | `StoreConfig.brand.whatsappNumber` (formato `55DDDNUMERO`, somente dígitos) e `whatsappDisplay` |
| **Tabela de preços progressivos** | `StoreConfig.pricing.PLA` (`50`, `100`, `250`, `500`, `1000`) |
| **Desconto bônus do Monte seu Kit** | `StoreConfig.customPaletteDiscount` (`enabled`, `minColors`, `minTotalGrams`, `discountPercent`) |
| **Kits do "Experimente as Cores"** | `StoreConfig.presetKits` (quantidade de cores, peso por cor e preço do kit) |
| **Catálogo de cores e estoque fictício** | `StoreConfig.catalog` (adicione, remova ou altere `stockGrams`, `hex`, `finish`, `brand`) |
| **CEP de origem e simulação de frete** | `StoreConfig.shipping` (`originCep`, `originCity`, `packagingTareGrams`, `services`) |

---

## Funcionalidades Implementadas (Protótipo Front-End)

- **Identidade visual própria e responsiva**: layout minimalista adaptado para desktop, tablet e smartphone, com menu mobile e ilustrações SVG dedicadas.
- **Catálogo e estoque unificados**: as 16 cores de PLA (Preto, Branco, Cinza, Vermelho, Azul, Azul-claro, Amarelo, Verde, Verde-escuro, Rosa, Roxo, Laranja, Marrom, Bege, Prata e Dourado) compartilham exatamente o mesmo estoque entre todas as modalidades.
- **Experimente as Cores**: kits personalizáveis (`Kit Mini`, `Kit Experimente` e `Kit Multicolor`) com livre escolha das cores, contagem de slots, cálculo automático de economia em relação à compra avulsa e validação de estoque.
- **Monte seu Kit (funcionalidade principal)**: seleção individual de peso (`Não incluir`, `50 g`, `100 g`, `250 g`, `500 g`, `1 kg`) por cor, filtros por categoria e busca por nome, representação visual em bobinas SVG que mudam de espessura conforme o peso, resumo dinâmico lateral fixo no desktop e barra/sheet expansível no celular.
- **Precificação progressiva real**: cada faixa de peso possui valor próprio na tabela central (`R$ 10` / `R$ 16` / `R$ 35` / `R$ 64` / `R$ 110`) com exibição do preço por grama e economia percentual.
- **Filamentos de 1 kg**: seção de carretéis completos compartilhando catálogo, preço da faixa de 1.000 g e estoque unificado.
- **Carrinho de compras persistente**: suporta itens das 3 modalidades, evita duplicações mesclando combinações idênticas, permite remover cores individuais dentro de paletas personalizadas, altera quantidades com checagem de estoque e persiste tudo em `localStorage`.
- **Simulação de frete (`js/shipping.js`)**: cálculo demonstrativo de PAC e SEDEX considerando CEP de origem, CEP de destino, peso bruto e dimensões estimadas da embalagem, com aviso explícito de simulação e estrutura pronta para integração futura com a SuperFrete.
- **Checkout completo com 2 modos de finalização**:
  - **Opção A — WhatsApp**: monta automaticamente a mensagem detalhada com cliente, produtos, cores, pesos, valores, frete e endereço, com pré-visualização, botão de copiar e link `wa.me` configurável.
  - **Opção B — Simulação de pagamento**: telas demonstrativas de **PIX** e **Cartão de Crédito** com confirmação de pedido fictício.

---

## Funcionalidades que Dependem de Integrações Reais (Próxima Fase)

Para evoluir este protótipo para uma loja em produção, serão necessários um backend seguro e integrações externas:

1. **Cotação e emissão de etiquetas reais (SuperFrete)**: a API oficial exige autenticação via token Bearer, que deve ficar protegido no servidor (proxy backend no endpoint indicado em `js/shipping.js`).
2. **Gateway de pagamento real**: integração com Mercado Pago, Pagar.me, Stripe ou Asaas para geração real de QR Code PIX, webhooks de confirmação e tokenização de cartão de crédito.
3. **Banco de dados e controle real de estoque**: persistência de pedidos, clientes, reserva transacional de gramas em estoque e painel administrativo.
4. **Preenchimento automático de endereço por CEP**: integração com ViaCEP ou BrasilAPI para autocompletar rua, bairro, cidade e UF.
5. **Notificações transacionais**: envio automático de confirmação de pedido e código de rastreio por e-mail ou WhatsApp Business API.
