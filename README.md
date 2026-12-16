# CromaFila 3D (v2) — Protótipo de E-commerce de Filamentos Fracionados

> **"Você escolhe as cores. Você escolhe as quantidades. Nós montamos sua paleta."**

Protótipo front-end enxuto em **HTML5 + CSS3 + JavaScript puro**, pronto para rodar no VS Code (Live Server) e publicar no **GitHub Pages**.

## Novidades da v2

- **Prévia do tom do filamento em objeto 3D**: no **Monte seu Kit**, passar o mouse sobre a bobina mostra o tom aplicado em um objeto 3D; clicar/tocar abre a prévia ampliada com 3 objetos (**Vaso Low-Poly**, **Cubo 3D** e **Orgânico**), troca de fundo (**Claro / Escuro**) e seleção rápida de peso.
- **Página limpa e menos poluída**: removida a ilustração gigante do Hero, textos enxugados e modalidades organizadas em **abas** (`Monte seu Kit` | `Experimente as Cores` | `Filamentos 1 kg`) para evitar excesso de conteúdo empilhado.
- **Checkout direto**: removida a caixa de pré-visualização da mensagem do WhatsApp; o botão **Finalizar pelo WhatsApp** envia o pedido formatado diretamente para `(71) 99290-5495`, e a opção **PIX ou Cartão** já está pronta para receber sua chave PIX em `js/config.js`.
- **Meta tags do WhatsApp (Open Graph)**: capa `assets/images/og-cromafila.png` (1200×630 PNG) com a logo da CromaFila já configurada em `index.html`.
- **Ajustes mobile**: inputs com `16px` para evitar zoom automático no iPhone Safari e respiro no rodapé quando a barra fixa da paleta está visível.

## Onde Editar Configurações (`js/config.js`)

| Configuração | Onde editar em `js/config.js` |
| :--- | :--- |
| **Chave PIX** | `StoreConfig.payment.pixKey` |
| **WhatsApp e E-mail** | `StoreConfig.brand.whatsappNumber` / `email` |
| **Nome da loja** | `StoreConfig.brand.name` / `accent` / `fullName` |
| **Preços progressivos** | `StoreConfig.pricing.PLA` |
| **Cores e estoque** | `StoreConfig.catalog` |
| **CEP de origem (frete)** | `StoreConfig.shipping.originCep` |

> **Nota sobre o link da capa do WhatsApp (`og:image`):** no `index.html`, as tags estão apontando para `https://almeidajoaopedro.github.io/cromafila/assets/images/og-cromafila.png`. Se o nome do seu repositório no GitHub for diferente de `cromafila`, basta trocar `/cromafila/` pelo nome exato do repositório nas linhas 11–22 do `index.html`.
