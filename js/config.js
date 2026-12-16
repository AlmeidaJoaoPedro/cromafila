/**
 * ============================================================================
 * CONFIGURAÇÕES CENTRALIZADAS — CROMAFILA 3D
 * ============================================================================
 * Altere neste único arquivo: marca, contatos, chave Pix, preços, frete grátis,
 * kits prontos, catálogo de cores, estoque e IDs de analytics.
 */

window.StoreConfig = {
  // 1. IDENTIDADE DA MARCA E CONTATOS
  brand: {
    name: "CromaFila",
    accent: "3D",
    fullName: "CromaFila 3D",
    tagline: "Você escolhe as cores. Você escolhe as quantidades. Nós montamos sua paleta.",
    logoPath: "assets/icons/logo-mark.svg",
    email: "jpedro.amsilva@gmail.com",
    whatsappNumber: "5571992905495",
    whatsappDisplay: "(71) 99290-5495",
    instagramHandle: "@cromafila3d",
    instagramUrl: "",
    businessHours: "Seg a Sáb, 9h às 19h",
    cityState: "Salvador - BA",
    dispatchHeadline: "Envio em até 24h úteis para Salvador e região",
    // Preencha quando formalizar/quiser exibir o CNPJ/MEI no rodapé
    legalEntity: "CromaFila 3D • Salvador, BA"
  },

  // 2. PAGAMENTO (PIX REAL + LINK SEGURO DE CARTÃO VIA WHATSAPP)
  payment: {
    pixKey: "05599460584",
    pixKeyType: "CPF",
    pixRecipient: "João Pedro Almeida",
    pixDiscountPercent: 5,
    cardMaxInstallments: 6,
    cardProviderName: "Mercado Pago"
  },

  // 3. ANALYTICS E PIXEL (preencha os IDs para ativar automaticamente)
  analytics: {
    ga4Id: "",        // Ex: "G-XXXXXXXXXX"
    metaPixelId: ""   // Ex: "123456789012345"
  },

  // 4. CHAVES DE PERSISTÊNCIA (localStorage / sessionStorage)
  storageKeys: {
    cart: "cromafila_cart_v3",
    builderDraft: "cromafila_builder_draft_v3",
    experimentDraft: "cromafila_experiment_draft_v3",
    shippingState: "cromafila_shipping_v3",
    pendingPixOrder: "cromafila_pending_pix_order_v3"
  },

  // 5. ESPECIFICAÇÕES TÉCNICAS DO MATERIAL
  materials: {
    PLA: {
      id: "PLA",
      name: "PLA Premium",
      diameter: "1.75 mm",
      tolerance: "±0.02 mm",
      printTemp: "195–215 °C",
      bedTemp: "50–60 °C",
      metersPer50g: "~16,5 m",
      compatibility: "Bambu Lab (A1, P1, X1 e AMS), Creality, Elegoo, Anycubic e impressoras FDM 1.75 mm"
    }
  },

  // 6. TABELA DE PRECIFICAÇÃO PROGRESSIVA POR COR (em R$)
  pricing: {
    PLA: {
      50: 10.00,
      100: 16.00,
      250: 35.00,
      500: 64.00,
      1000: 110.00
    }
  },

  weightOptions: [
    { grams: 0, label: "—", ariaLabel: "Não incluir" },
    { grams: 50, label: "50 g", ariaLabel: "50 gramas" },
    { grams: 100, label: "100 g", ariaLabel: "100 gramas" },
    { grams: 250, label: "250 g", ariaLabel: "250 gramas" },
    { grams: 500, label: "500 g", ariaLabel: "500 gramas" },
    { grams: 1000, label: "1 kg", ariaLabel: "1 quilo" }
  ],

  // 7. BÔNUS AUTOMÁTICO PARA PALETAS PERSONALIZADAS ("Monte Livre")
  customPaletteDiscount: {
    enabled: true,
    minColors: 4,
    minTotalGrams: 500,
    discountPercent: 5,
    label: "Desconto Paleta (5%)"
  },

  // 8. KITS PRONTOS COM 1 CLIQUE (combate paralisia de escolha)
  readyKits: [
    {
      id: "ready-teste-50g",
      kitId: "kit-mini",
      name: "Kit Teste 50 g",
      badge: "Porta de entrada",
      subtitle: "5 cores × 50 g (250 g)",
      description: "Ideal para o primeiro pedido, chaveiros e detalhes multicoloridos.",
      colors: ["preto", "branco", "vermelho", "azul", "amarelo"],
      gramsPerColor: 50,
      price: 45.00
    },
    {
      id: "ready-iniciante",
      kitId: "kit-experimente",
      name: "Kit Iniciante",
      badge: "Mais vendido",
      featured: true,
      subtitle: "5 cores × 100 g (500 g)",
      description: "As 5 cores essenciais que resolvem 80% dos projetos 3D.",
      colors: ["preto", "branco", "cinza", "azul", "vermelho"],
      gramsPerColor: 100,
      price: 72.00
    },
    {
      id: "ready-terra",
      kitId: "kit-experimente",
      name: "Kit Terra & Decoração",
      badge: "Estética fosca",
      subtitle: "5 cores × 100 g (500 g)",
      description: "Tons neutros e naturais para vasos, organizadores e arquitetura.",
      colors: ["preto", "branco", "bege", "marrom", "verde-escuro"],
      gramsPerColor: 100,
      price: 72.00
    },
    {
      id: "ready-vibrante",
      kitId: "kit-experimente",
      name: "Kit Vibrante",
      badge: "Multicolorido",
      subtitle: "5 cores × 100 g (500 g)",
      description: "Cores vivas para colecionáveis, peças criativas e placas.",
      colors: ["rosa", "azul-claro", "amarelo", "roxo", "laranja"],
      gramsPerColor: 100,
      price: 72.00
    }
  ],

  // 9. KITS PERSONALIZÁVEIS COM DESCONTO
  presetKits: [
    {
      id: "kit-mini",
      name: "Kit Mini",
      badge: "A partir de R$ 45",
      description: "5 cores à sua escolha × 50 g (250 g total).",
      material: "PLA",
      colorCount: 5,
      gramsPerColor: 50,
      totalGrams: 250,
      price: 45.00,
      suggestedColors: ["preto", "branco", "vermelho", "azul", "amarelo"]
    },
    {
      id: "kit-experimente",
      name: "Kit Experimente",
      badge: "Mais popular",
      featured: true,
      description: "5 cores à sua escolha × 100 g (500 g total).",
      material: "PLA",
      colorCount: 5,
      gramsPerColor: 100,
      totalGrams: 500,
      price: 72.00,
      suggestedColors: ["preto", "branco", "azul-claro", "rosa", "verde"]
    },
    {
      id: "kit-multicolor",
      name: "Kit Multicolor",
      badge: "Maior economia",
      description: "10 cores à sua escolha × 100 g (1 kg total).",
      material: "PLA",
      colorCount: 10,
      gramsPerColor: 100,
      totalGrams: 1000,
      price: 139.00,
      suggestedColors: [
        "preto", "branco", "cinza", "vermelho", "azul",
        "amarelo", "verde", "rosa", "roxo", "laranja"
      ]
    }
  ],

  // 10. CATÁLOGO COMPARTILHADO DE CORES E ESTOQUE (em gramas)
  // Dica: quando tirar fotos reais, basta preencher photoUrl: "assets/images/preto.jpg"
  lowStockThresholdGrams: 1000,
  catalog: [
    {
      id: "preto",
      sku: "CF-PLA-001",
      name: "Preto",
      subtitle: "Preto Ônix",
      material: "PLA",
      brand: "CromaLab",
      finish: "Semi-brilho",
      category: "neutros",
      hex: "#1C1D22",
      hexDark: "#0B0C0F",
      hexLight: "#434652",
      photoUrl: "",
      stockGrams: 5000
    },
    {
      id: "branco",
      sku: "CF-PLA-002",
      name: "Branco",
      subtitle: "Branco Polar",
      material: "PLA",
      brand: "CromaLab",
      finish: "Fosco",
      category: "neutros",
      hex: "#F2F3F5",
      hexDark: "#CFD4DC",
      hexLight: "#FFFFFF",
      isLight: true,
      photoUrl: "",
      stockGrams: 4500
    },
    {
      id: "cinza",
      sku: "CF-PLA-003",
      name: "Cinza",
      subtitle: "Cinza Titânio",
      material: "PLA",
      brand: "CromaLab",
      finish: "Fosco",
      category: "neutros",
      hex: "#787D87",
      hexDark: "#50545C",
      hexLight: "#A6ABB5",
      photoUrl: "",
      stockGrams: 3500
    },
    {
      id: "vermelho",
      sku: "CF-PLA-004",
      name: "Vermelho",
      subtitle: "Vermelho Carmim",
      material: "PLA",
      brand: "CromaLab",
      finish: "Semi-brilho",
      category: "vibrantes",
      hex: "#D92626",
      hexDark: "#961616",
      hexLight: "#F86666",
      photoUrl: "",
      stockGrams: 3000
    },
    {
      id: "azul",
      sku: "CF-PLA-005",
      name: "Azul",
      subtitle: "Azul Cobalto",
      material: "PLA",
      brand: "CromaLab",
      finish: "Semi-brilho",
      category: "vibrantes",
      hex: "#2563EB",
      hexDark: "#1A42A8",
      hexLight: "#6698FA",
      photoUrl: "",
      stockGrams: 4000
    },
    {
      id: "azul-claro",
      sku: "CF-PLA-006",
      name: "Azul-claro",
      subtitle: "Azul Celeste",
      material: "PLA",
      brand: "CromaLab",
      finish: "Semi-brilho",
      category: "vibrantes",
      hex: "#38BDF8",
      hexDark: "#0284C7",
      hexLight: "#8BE0FF",
      photoUrl: "",
      stockGrams: 2500
    },
    {
      id: "amarelo",
      sku: "CF-PLA-007",
      name: "Amarelo",
      subtitle: "Amarelo Solar",
      material: "PLA",
      brand: "CromaLab",
      finish: "Semi-brilho",
      category: "vibrantes",
      hex: "#F5C419",
      hexDark: "#B98A08",
      hexLight: "#FFE375",
      isLight: true,
      photoUrl: "",
      stockGrams: 2500
    },
    {
      id: "verde",
      sku: "CF-PLA-008",
      name: "Verde",
      subtitle: "Verde Esmeralda",
      material: "PLA",
      brand: "CromaLab",
      finish: "Semi-brilho",
      category: "vibrantes",
      hex: "#10B981",
      hexDark: "#057A55",
      hexLight: "#6EE7B7",
      photoUrl: "",
      stockGrams: 3000
    },
    {
      id: "verde-escuro",
      sku: "CF-PLA-009",
      name: "Verde-escuro",
      subtitle: "Verde Floresta",
      material: "PLA",
      brand: "CromaLab",
      finish: "Fosco",
      category: "terrosos",
      hex: "#1C5D3A",
      hexDark: "#103923",
      hexLight: "#37875B",
      photoUrl: "",
      stockGrams: 900
    },
    {
      id: "rosa",
      sku: "CF-PLA-010",
      name: "Rosa",
      subtitle: "Rosa Magenta",
      material: "PLA",
      brand: "CromaLab",
      finish: "Semi-brilho",
      category: "vibrantes",
      hex: "#EC4899",
      hexDark: "#B31D63",
      hexLight: "#F988C0",
      photoUrl: "",
      stockGrams: 2500
    },
    {
      id: "roxo",
      sku: "CF-PLA-011",
      name: "Roxo",
      subtitle: "Roxo Ametista",
      material: "PLA",
      brand: "CromaLab",
      finish: "Semi-brilho",
      category: "vibrantes",
      hex: "#7C3AED",
      hexDark: "#521FB0",
      hexLight: "#B088FA",
      photoUrl: "",
      stockGrams: 2500
    },
    {
      id: "laranja",
      sku: "CF-PLA-012",
      name: "Laranja",
      subtitle: "Laranja Tangerina",
      material: "PLA",
      brand: "CromaLab",
      finish: "Semi-brilho",
      category: "vibrantes",
      hex: "#F97316",
      hexDark: "#BA440A",
      hexLight: "#FDBA74",
      photoUrl: "",
      stockGrams: 2000
    },
    {
      id: "marrom",
      sku: "CF-PLA-013",
      name: "Marrom",
      subtitle: "Marrom Cacau",
      material: "PLA",
      brand: "CromaLab",
      finish: "Fosco",
      category: "terrosos",
      hex: "#7A4322",
      hexDark: "#4B250F",
      hexLight: "#A66B44",
      photoUrl: "",
      stockGrams: 2000
    },
    {
      id: "bege",
      sku: "CF-PLA-014",
      name: "Bege",
      subtitle: "Bege Areia",
      material: "PLA",
      brand: "CromaLab",
      finish: "Fosco",
      category: "terrosos",
      hex: "#D6C5A7",
      hexDark: "#A69271",
      hexLight: "#EFE5D4",
      isLight: true,
      photoUrl: "",
      stockGrams: 2000
    },
    {
      id: "prata",
      sku: "CF-PLA-015",
      name: "Prata",
      subtitle: "Prata Silk",
      material: "PLA",
      brand: "CromaLab Silk",
      finish: "Metálico",
      category: "especiais",
      hex: "#9CA8B8",
      hexDark: "#536073",
      hexLight: "#E5ECF4",
      photoUrl: "",
      stockGrams: 3000
    },
    {
      id: "dourado",
      sku: "CF-PLA-016",
      name: "Dourado",
      subtitle: "Dourado Silk",
      material: "PLA",
      brand: "CromaLab Silk",
      finish: "Metálico",
      category: "especiais",
      hex: "#D6931E",
      hexDark: "#8C5808",
      hexLight: "#FCE08B",
      photoUrl: "",
      stockGrams: 750
    }
  ],

  // 11. FRETE E REGRA DE FRETE GRÁTIS (pronto para plugar SuperFrete / Melhor Envio)
  shipping: {
    mode: "ESTIMATE", // Futuro: "SUPERFRETE_BACKEND"
    backendEndpoint: "/api/shipping/superfrete-quote",
    originCep: "41820-020",
    originCity: "Salvador - BA",
    freeShippingThreshold: 199.00,
    packagingTareGrams: 120,
    services: [
      {
        id: "pac",
        code: "1",
        name: "PAC",
        carrier: "Correios",
        description: "Entrega econômica com rastreio",
        basePrice: 17.90,
        pricePerKg: 7.50,
        minDaysBase: 5,
        maxDaysBase: 8
      },
      {
        id: "sedex",
        code: "2",
        name: "SEDEX",
        carrier: "Correios",
        description: "Entrega expressa com rastreio",
        basePrice: 28.90,
        pricePerKg: 13.80,
        minDaysBase: 2,
        maxDaysBase: 4
      }
    ]
  }
};
