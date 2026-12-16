/**
 * ============================================================================
 * CONFIGURAÇÕES CENTRALIZADAS DA LOJA — CROMAFILA 3D
 * ============================================================================
 * Edite este único arquivo para alterar:
 *  - Nome da loja, slogan, logotipo e contatos
 *  - Número de WhatsApp (fictício por padrão)
 *  - CEP de origem para simulação de frete
 *  - Tabela de preços progressivos por peso
 *  - Kits da seção "Experimente as Cores"
 *  - Regras de desconto do "Monte seu Kit"
 *  - Catálogo de cores, materiais e estoque fictício
 *  - Parâmetros da simulação de frete (PAC / SEDEX)
 */

window.StoreConfig = {
  // 1. IDENTIDADE DA MARCA (fácil de renomear)
  brand: {
    name: "CromaFila",
    accent: "3D",
    fullName: "CromaFila 3D",
    tagline: "Você escolhe as cores. Você escolhe as quantidades. Nós montamos sua paleta.",
    description: "Filamentos 3D fracionados com precisão para makers, prototipagem e impressão multicolorida.",
    logoPath: "assets/icons/logo-mark.svg",
    email: "contato@cromafila-exemplo.com.br",
    instagram: "@cromafila3d.demo",
    // Número fictício configurável (formato DDI + DDD + Número, somente dígitos)
    // IMPORTANTE: Substitua pelo seu número real ao publicar a loja em produção.
    whatsappNumber: "5500999990000",
    whatsappDisplay: "(00) 99999-0000 (Número Fictício)",
    isPrototype: true
  },

  // 2. CHAVES DE PERSISTÊNCIA (localStorage)
  storageKeys: {
    cart: "cromafila_cart_v1",
    builderDraft: "cromafila_builder_draft_v1",
    experimentDraft: "cromafila_experiment_draft_v1",
    preferences: "cromafila_prefs_v1"
  },

  // 3. MATERIAIS DISPONÍVEIS
  materials: {
    PLA: {
      id: "PLA",
      name: "PLA Premium",
      diameter: "1.75 mm",
      tolerance: "±0.02 mm",
      printTemp: "195–215 °C",
      bedTemp: "50–60 °C",
      description: "Fácil de imprimir, excelente acabamento superficial e baixa deformação."
    }
  },

  // 4. TABELA DE PRECIFICAÇÃO PROGRESSIVA (em R$ por faixa de peso)
  // IMPORTANTE: Cada faixa possui preço próprio (não é multiplicação linear de 50 g).
  pricing: {
    PLA: {
      50: 10.00,
      100: 16.00,
      250: 35.00,
      500: 64.00,
      1000: 110.00
    }
  },

  // Opções exibidas no seletor do "Monte seu Kit" (0 = Não incluir)
  weightOptions: [
    { grams: 0, label: "Não incluir", shortLabel: "0 g" },
    { grams: 50, label: "50 g", shortLabel: "50 g" },
    { grams: 100, label: "100 g", shortLabel: "100 g" },
    { grams: 250, label: "250 g", shortLabel: "250 g" },
    { grams: 500, label: "500 g", shortLabel: "500 g" },
    { grams: 1000, label: "1 kg", shortLabel: "1 kg" }
  ],

  // 5. DESCONTO ADICIONAL OPCIONAL PARA PALETAS PERSONALIZADAS ("Monte seu Kit")
  // Além da tabela progressiva por cor, pedidos personalizados com várias cores ganham bônus.
  customPaletteDiscount: {
    enabled: true,
    minColors: 4,
    minTotalGrams: 500,
    discountPercent: 5,
    label: "Desconto Paleta Personalizada (5%)"
  },

  // 6. KITS DA MODALIDADE "EXPERIMENTE AS CORES"
  // Compartilham o mesmo catálogo e estoque do "Monte seu Kit".
  presetKits: [
    {
      id: "kit-mini",
      name: "Kit Mini",
      badge: "Ideal para testar",
      description: "5 cores diferentes à sua escolha com 50 g cada. Perfeito para detalhes, chaveiros e testes multicolor.",
      material: "PLA",
      colorCount: 5,
      gramsPerColor: 50,
      totalGrams: 250,
      price: 45.00, // Individual: 5 × R$ 10,00 = R$ 50,00 (Economia de R$ 5,00)
      suggestedColors: ["preto", "branco", "vermelho", "azul", "amarelo"]
    },
    {
      id: "kit-experimente",
      name: "Kit Experimente",
      badge: "Mais popular",
      featured: true,
      description: "5 cores à sua escolha com 100 g de cada material. Equilíbrio ideal entre variedade e rendimento.",
      material: "PLA",
      colorCount: 5,
      gramsPerColor: 100,
      totalGrams: 500,
      price: 72.00, // Individual: 5 × R$ 16,00 = R$ 80,00 (Economia de R$ 8,00)
      suggestedColors: ["preto", "branco", "azul-claro", "rosa", "verde"]
    },
    {
      id: "kit-multicolor",
      name: "Kit Multicolor",
      badge: "Maior economia",
      description: "10 cores à sua escolha com 100 g cada (1 kg no total). Um estúdio completo de cores sem comprar 10 carretéis.",
      material: "PLA",
      colorCount: 10,
      gramsPerColor: 100,
      totalGrams: 1000,
      price: 139.00, // Individual: 10 × R$ 16,00 = R$ 160,00 (Economia de R$ 21,00)
      suggestedColors: [
        "preto", "branco", "cinza", "vermelho", "azul",
        "amarelo", "verde", "rosa", "roxo", "laranja"
      ]
    }
  ],

  // 7. CATÁLOGO COMPARTILHADO DE CORES E ESTOQUE FICTÍCIO (em gramas)
  // Utilizado simultaneamente por: Experimente as Cores, Monte seu Kit e Filamentos de 1 kg.
  catalog: [
    {
      id: "preto",
      sku: "CF-PLA-001",
      name: "Preto",
      subtitle: "Preto Ônix",
      material: "PLA",
      brand: "CromaLab PLA",
      finish: "Semi-brilho",
      category: "neutros",
      hex: "#18181B",
      hexDark: "#09090B",
      hexLight: "#3F3F46",
      stockGrams: 5000
    },
    {
      id: "branco",
      sku: "CF-PLA-002",
      name: "Branco",
      subtitle: "Branco Polar",
      material: "PLA",
      brand: "CromaLab PLA",
      finish: "Fosco",
      category: "neutros",
      hex: "#F4F4F5",
      hexDark: "#D4D4D8",
      hexLight: "#FFFFFF",
      isLight: true,
      stockGrams: 4500
    },
    {
      id: "cinza",
      sku: "CF-PLA-003",
      name: "Cinza",
      subtitle: "Cinza Titânio",
      material: "PLA",
      brand: "CromaLab PLA",
      finish: "Fosco",
      category: "neutros",
      hex: "#71717A",
      hexDark: "#52525B",
      hexLight: "#A1A1AA",
      stockGrams: 3500
    },
    {
      id: "vermelho",
      sku: "CF-PLA-004",
      name: "Vermelho",
      subtitle: "Vermelho Carmim",
      material: "PLA",
      brand: "CromaLab PLA",
      finish: "Semi-brilho",
      category: "vibrantes",
      hex: "#DC2626",
      hexDark: "#991B1B",
      hexLight: "#F87171",
      stockGrams: 3000
    },
    {
      id: "azul",
      sku: "CF-PLA-005",
      name: "Azul",
      subtitle: "Azul Cobalto",
      material: "PLA",
      brand: "CromaLab PLA",
      finish: "Semi-brilho",
      category: "vibrantes",
      hex: "#2563EB",
      hexDark: "#1D4ED8",
      hexLight: "#60A5FA",
      stockGrams: 4000
    },
    {
      id: "azul-claro",
      sku: "CF-PLA-006",
      name: "Azul-claro",
      subtitle: "Azul Celeste",
      material: "PLA",
      brand: "CromaLab PLA",
      finish: "Semi-brilho",
      category: "vibrantes",
      hex: "#38BDF8",
      hexDark: "#0284C7",
      hexLight: "#7DD3FC",
      stockGrams: 2500
    },
    {
      id: "amarelo",
      sku: "CF-PLA-007",
      name: "Amarelo",
      subtitle: "Amarelo Solar",
      material: "PLA",
      brand: "CromaLab PLA",
      finish: "Semi-brilho",
      category: "vibrantes",
      hex: "#FACC15",
      hexDark: "#CA8A04",
      hexLight: "#FEF08A",
      isLight: true,
      stockGrams: 2500
    },
    {
      id: "verde",
      sku: "CF-PLA-008",
      name: "Verde",
      subtitle: "Verde Esmeralda",
      material: "PLA",
      brand: "CromaLab PLA",
      finish: "Semi-brilho",
      category: "vibrantes",
      hex: "#10B981",
      hexDark: "#047857",
      hexLight: "#6EE7B7",
      stockGrams: 3000
    },
    {
      id: "verde-escuro",
      sku: "CF-PLA-009",
      name: "Verde-escuro",
      subtitle: "Verde Floresta",
      material: "PLA",
      brand: "CromaLab PLA",
      finish: "Fosco",
      category: "terrosos",
      hex: "#166534",
      hexDark: "#14532D",
      hexLight: "#22C55E",
      stockGrams: 2000
    },
    {
      id: "rosa",
      sku: "CF-PLA-010",
      name: "Rosa",
      subtitle: "Rosa Magenta",
      material: "PLA",
      brand: "CromaLab PLA",
      finish: "Semi-brilho",
      category: "vibrantes",
      hex: "#EC4899",
      hexDark: "#BE185D",
      hexLight: "#F472B6",
      stockGrams: 2500
    },
    {
      id: "roxo",
      sku: "CF-PLA-011",
      name: "Roxo",
      subtitle: "Roxo Ametista",
      material: "PLA",
      brand: "CromaLab PLA",
      finish: "Semi-brilho",
      category: "vibrantes",
      hex: "#7C3AED",
      hexDark: "#5B21B6",
      hexLight: "#A78BFA",
      stockGrams: 2500
    },
    {
      id: "laranja",
      sku: "CF-PLA-012",
      name: "Laranja",
      subtitle: "Laranja Tangerina",
      material: "PLA",
      brand: "CromaLab PLA",
      finish: "Semi-brilho",
      category: "vibrantes",
      hex: "#F97316",
      hexDark: "#C2410C",
      hexLight: "#FDBA74",
      stockGrams: 2000
    },
    {
      id: "marrom",
      sku: "CF-PLA-013",
      name: "Marrom",
      subtitle: "Marrom Cacau",
      material: "PLA",
      brand: "CromaLab PLA",
      finish: "Fosco",
      category: "terrosos",
      hex: "#78350F",
      hexDark: "#451A03",
      hexLight: "#B45309",
      stockGrams: 2000
    },
    {
      id: "bege",
      sku: "CF-PLA-014",
      name: "Bege",
      subtitle: "Bege Areia",
      material: "PLA",
      brand: "CromaLab PLA",
      finish: "Fosco",
      category: "terrosos",
      hex: "#D6C5A7",
      hexDark: "#A89373",
      hexLight: "#EFE6D5",
      isLight: true,
      stockGrams: 2000
    },
    {
      id: "prata",
      sku: "CF-PLA-015",
      name: "Prata",
      subtitle: "Prata Metálico",
      material: "PLA",
      brand: "CromaLab Silk",
      finish: "Metálico",
      category: "especiais",
      hex: "#94A3B8",
      hexDark: "#475569",
      hexLight: "#E2E8F0",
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
      hex: "#D97706",
      hexDark: "#92400E",
      hexLight: "#FDE68A",
      stockGrams: 750 // Estoque menor proposital para demonstrar validação de estoque em 1 kg
    }
  ],

  // 8. CONFIGURAÇÃO DE FRETE SIMULADO (PREPARADO PARA SUPERFRETE)
  shipping: {
    mode: "SIMULATION", // Futuro: "SUPERFRETE_BACKEND"
    backendEndpoint: "/api/shipping/superfrete-quote", // Nunca colocar token no front-end!
    originCep: "01310-100", // CEP de origem fictício e configurável (SP)
    originCity: "São Paulo - SP",
    packagingTareGrams: 120, // Peso estimado da caixa + proteção
    services: [
      {
        id: "pac",
        code: "1",
        name: "PAC",
        carrier: "Correios",
        description: "Entrega econômica rastreável",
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
        description: "Entrega expressa prioritária",
        basePrice: 28.90,
        pricePerKg: 13.80,
        minDaysBase: 2,
        maxDaysBase: 4
      }
    ]
  }
};
