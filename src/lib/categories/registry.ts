export const DEFAULT_BUSINESS_CURRENCY = "INR" as const;
export const DEFAULT_BUSINESS_TIMEZONE = "Asia/Kolkata" as const;
export const DEFAULT_CATEGORY_SLUG = "clothing_apparel" as const;
export const LEGACY_CLOTHING_CATEGORY_LABEL = "Retail / Clothing" as const;

export const BUSINESS_CATEGORY_SLUGS = [
  "clothing_apparel",
  "footwear_shoes",
  "grocery_general",
  "electronics_mobiles_watches",
  "jewelry_precious_metals",
  "cosmetics_beauty",
  "restaurant_cafe",
  "furniture",
  "hardware_electrical",
  "bakery",
  "pharmacy",
  "dental_clinic",
  "wholesale_distribution",
  "other_retail",
] as const;

export type BusinessCategorySlug = (typeof BUSINESS_CATEGORY_SLUGS)[number];

export type BusinessCategoryIconName =
  | "Shirt"
  | "Footprints"
  | "ShoppingBasket"
  | "Smartphone"
  | "Gem"
  | "Sparkles"
  | "Stethoscope"
  | "UtensilsCrossed"
  | "Armchair"
  | "Wrench"
  | "Croissant"
  | "Pill"
  | "Truck"
  | "Store";

export type IndustryModuleKey =
  | "variants_matrix"
  | "barcode_labels"
  | "exchanges_returns"
  | "gst_slabs"
  | "size_run_alerts"
  | "decimal_units"
  | "batch_expiry"
  | "fast_qsr_pos"
  | "customer_khata"
  | "serial_imei_tracking"
  | "warranty_management"
  | "service_repairs"
  | "gst_b2b_invoices"
  | "metal_rate_engine"
  | "decimal_weights"
  | "hallmark_registry"
  | "custom_orders"
  | "tester_consumption"
  | "loyalty_rewards"
  | "tables_and_kot"
  | "recipe_bom"
  | "modifiers_addons"
  | "partial_payments"
  | "godown_warehouse"
  | "delivery_challan"
  | "quotations_estimates"
  | "custom_cake_orders"
  | "fefo_batch_expiry"
  | "schedule_register"
  | "strip_unit_split"
  | "b2b_tiered_pricing"
  | "credit_aging_khata"
  | "challan_eway"
  | "flexible_attributes";

export interface InventoryCapabilities {
  trackStock: boolean;
  allowDecimalQuantity: boolean;
  supportVariants: boolean;
  supportBatchExpiry: boolean;
  supportSerialNumbers: boolean;
  supportWeightBased: boolean;
  defaultLowStockThreshold: number;
}

export interface ProductAttributeTemplate {
  key: string;
  label: string;
  placeholder: string;
}

export interface StarterProductCategory {
  name: string;
  description: string;
}

export interface DashboardCategoryConfig {
  terminalSubtitle: string;
  primarySalesLabel: string;
  requireCustomerPhoneAtPos: boolean;
  recommendedWidgets: readonly string[];
}

export interface BusinessCategoryDefinition {
  slug: BusinessCategorySlug;
  displayName: string;
  description: string;
  icon: BusinessCategoryIconName;
  exampleBusinessName: string;
  exampleSkuPlaceholder: string;
  exampleProductPlaceholder: string;
  suggestedInvoicePrefix: string;
  defaultProductUnit: string;
  supportedUnits: readonly string[];
  defaultInventoryCapabilities: InventoryCapabilities;
  defaultProductAttributes: readonly ProductAttributeTemplate[];
  defaultStarterProductCategories: readonly StarterProductCategory[];
  defaultIndustryModules: readonly IndustryModuleKey[];
  defaultDashboardConfig: DashboardCategoryConfig;
  legacyNames: readonly string[];
}

export interface CurrencyOption {
  code: string;
  label: string;
}

export interface TimezoneOption {
  value: string;
  label: string;
}

export const SUPPORTED_CURRENCIES: readonly CurrencyOption[] = [
  { code: "INR", label: "INR (₹) — Indian Rupee" },
  { code: "USD", label: "USD ($) — US Dollar" },
  { code: "AED", label: "AED — UAE Dirham" },
  { code: "GBP", label: "GBP (£) — British Pound" },
  { code: "EUR", label: "EUR (€) — Euro" },
  { code: "SGD", label: "SGD ($) — Singapore Dollar" },
] as const;

export const SUPPORTED_TIMEZONES: readonly TimezoneOption[] = [
  { value: "Asia/Kolkata", label: "Asia/Kolkata (IST, UTC+05:30)" },
  { value: "Asia/Dubai", label: "Asia/Dubai (GST, UTC+04:00)" },
  { value: "Asia/Singapore", label: "Asia/Singapore (SGT, UTC+08:00)" },
  { value: "Europe/London", label: "Europe/London (GMT/BST)" },
  { value: "America/New_York", label: "America/New_York (EST/EDT)" },
  { value: "UTC", label: "UTC (Coordinated Universal Time)" },
] as const;

export const SUPPORTED_CURRENCY_CODES: readonly string[] = SUPPORTED_CURRENCIES.map(
  (option) => option.code
);

const SUPPORTED_CURRENCY_SET = new Set<string>(SUPPORTED_CURRENCY_CODES);

export function isSupportedCurrency(code: unknown): code is string {
  return (
    typeof code === "string" &&
    SUPPORTED_CURRENCY_SET.has(code.trim().toUpperCase())
  );
}

export function isValidIanaTimezone(timeZone: unknown): timeZone is string {
  if (typeof timeZone !== "string") return false;
  const trimmed = timeZone.trim();
  if (!trimmed || trimmed.length > 64) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: trimmed });
    return true;
  } catch {
    return false;
  }
}

export const BUSINESS_CATEGORY_REGISTRY: readonly BusinessCategoryDefinition[] = [
  {
    slug: "clothing_apparel",
    displayName: "Clothing & Apparel",
    description: "Apparel boutiques, menswear, womenswear, ethnic & fashion retail",
    icon: "Shirt",
    exampleBusinessName: "e.g. Vastra Fashion Boutique",
    exampleSkuPlaceholder: "e.g. SHT-BLK-M",
    exampleProductPlaceholder: "e.g. Slim Fit Cotton Formal Shirt",
    suggestedInvoicePrefix: "INV",
    defaultProductUnit: "pcs",
    supportedUnits: ["pcs", "set", "pair"],
    defaultInventoryCapabilities: {
      trackStock: true,
      allowDecimalQuantity: false,
      supportVariants: true,
      supportBatchExpiry: false,
      supportSerialNumbers: false,
      supportWeightBased: false,
      defaultLowStockThreshold: 5,
    },
    defaultProductAttributes: [
      { key: "size", label: "Size", placeholder: "S, M, L, XL, 32" },
      { key: "color", label: "Color", placeholder: "Navy, Black" },
      { key: "fabric", label: "Fabric / Material", placeholder: "100% Cotton" },
      { key: "brand", label: "Brand", placeholder: "In-house / Brand" },
      { key: "hsn_code", label: "HSN Code", placeholder: "6205" },
    ],
    defaultStarterProductCategories: [
      { name: "Men's Wear", description: "Shirts, trousers, formal & ethnic apparel" },
      { name: "Women's Wear", description: "Sarees, kurtis, tops & dresses" },
      { name: "Kids Wear", description: "Children apparel and sets" },
      { name: "T-Shirts", description: "Polo, crew-neck & casual tees" },
      { name: "Shirts", description: "Formal, casual & linen shirts" },
      { name: "Jeans", description: "Denim trousers & casual pants" },
      { name: "Accessories", description: "Belts, wallets, caps & socks" },
      { name: "Footwear", description: "Casual, formal & ethnic footwear" },
    ],
    defaultIndustryModules: [
      "variants_matrix",
      "barcode_labels",
      "exchanges_returns",
      "gst_slabs",
    ],
    defaultDashboardConfig: {
      terminalSubtitle: "Apparel & Fashion Retail Terminal",
      primarySalesLabel: "Today's Sales",
      requireCustomerPhoneAtPos: false,
      recommendedWidgets: [
        "sales_summary",
        "low_stock_alerts",
        "recent_invoices",
        "top_moving_variants",
      ],
    },
    legacyNames: ["Retail / Clothing", "Clothing & Apparel"],
  },
  {
    slug: "footwear_shoes",
    displayName: "Footwear & Shoes",
    description: "Shoe showrooms, sports footwear, sandals & leather goods",
    icon: "Footprints",
    exampleBusinessName: "e.g. StepUp Footwear Studio",
    exampleSkuPlaceholder: "e.g. SNK-WHT-UK9",
    exampleProductPlaceholder: "e.g. Running Mesh Sneaker UK 9",
    suggestedInvoicePrefix: "FTW",
    defaultProductUnit: "pair",
    supportedUnits: ["pair", "pcs", "box"],
    defaultInventoryCapabilities: {
      trackStock: true,
      allowDecimalQuantity: false,
      supportVariants: true,
      supportBatchExpiry: false,
      supportSerialNumbers: false,
      supportWeightBased: false,
      defaultLowStockThreshold: 4,
    },
    defaultProductAttributes: [
      { key: "size", label: "UK / EU Size", placeholder: "UK 7, UK 8, UK 9" },
      { key: "color", label: "Color", placeholder: "White / Charcoal" },
      { key: "article_code", label: "Article Code", placeholder: "ART-402" },
      { key: "brand", label: "Brand", placeholder: "Brand name" },
    ],
    defaultStarterProductCategories: [
      { name: "Men's Footwear", description: "Formal shoes, casuals & sandals" },
      { name: "Women's Footwear", description: "Heels, flats, ethnic & casuals" },
      { name: "Kids Footwear", description: "School shoes & kids sandals" },
      { name: "Sports & Sneakers", description: "Running, training & lifestyle sneakers" },
      { name: "Shoe Care & Socks", description: "Polish, insoles, laces & socks" },
    ],
    defaultIndustryModules: [
      "variants_matrix",
      "size_run_alerts",
      "exchanges_returns",
      "barcode_labels",
    ],
    defaultDashboardConfig: {
      terminalSubtitle: "Footwear Showroom Terminal",
      primarySalesLabel: "Today's Footwear Sales",
      requireCustomerPhoneAtPos: false,
      recommendedWidgets: [
        "sales_summary",
        "broken_size_runs",
        "low_stock_alerts",
        "recent_invoices",
      ],
    },
    legacyNames: ["Footwear & Shoes"],
  },
  {
    slug: "grocery_general",
    displayName: "Grocery & General Store",
    description: "Supermarkets, kirana stores, provisions & daily essentials",
    icon: "ShoppingBasket",
    exampleBusinessName: "e.g. FreshMart Superstore",
    exampleSkuPlaceholder: "e.g. GRN-RICE-5KG",
    exampleProductPlaceholder: "e.g. Sona Masoori Rice (5 kg)",
    suggestedInvoicePrefix: "GRC",
    defaultProductUnit: "kg",
    supportedUnits: ["kg", "g", "L", "ml", "pcs", "pack"],
    defaultInventoryCapabilities: {
      trackStock: true,
      allowDecimalQuantity: true,
      supportVariants: false,
      supportBatchExpiry: true,
      supportSerialNumbers: false,
      supportWeightBased: true,
      defaultLowStockThreshold: 10,
    },
    defaultProductAttributes: [
      { key: "unit", label: "Pack / Weight", placeholder: "1 kg, 500 g, 1 L" },
      { key: "mrp", label: "MRP", placeholder: "120.00" },
      { key: "expiry_date", label: "Expiry Date", placeholder: "YYYY-MM-DD" },
      { key: "brand", label: "Brand", placeholder: "Brand name" },
    ],
    defaultStarterProductCategories: [
      { name: "Rice & Grains", description: "Rice, wheat, pulses, flours & staples" },
      { name: "Dairy Products", description: "Milk, curd, butter, paneer & cheese" },
      { name: "Beverages", description: "Tea, coffee, juices & soft drinks" },
      { name: "Snacks", description: "Biscuits, namkeen, chips & ready snacks" },
      { name: "Personal Care", description: "Soaps, shampoos, toothpaste & grooming" },
      { name: "Household Items", description: "Detergents, cleaners, tissues & home essentials" },
      { name: "Frozen Foods", description: "Ice creams, frozen vegetables & ready-to-cook items" },
    ],
    defaultIndustryModules: [
      "decimal_units",
      "batch_expiry",
      "fast_qsr_pos",
      "customer_khata",
    ],
    defaultDashboardConfig: {
      terminalSubtitle: "Grocery & Mart Checkout",
      primarySalesLabel: "Today's Counter Sales",
      requireCustomerPhoneAtPos: false,
      recommendedWidgets: [
        "sales_summary",
        "near_expiry_alerts",
        "low_stock_alerts",
        "recent_invoices",
      ],
    },
    legacyNames: ["Grocery & General Store", "General Retail"],
  },
  {
    slug: "electronics_mobiles_watches",
    displayName: "Electronics, Mobiles & Watches",
    description: "Smartphones, consumer electronics, appliances & wristwatches",
    icon: "Smartphone",
    exampleBusinessName: "e.g. Horizon Mobile & Tech Hub",
    exampleSkuPlaceholder: "e.g. MOB-IP15-128",
    exampleProductPlaceholder: "e.g. Smartphone 5G 128GB",
    suggestedInvoicePrefix: "ELC",
    defaultProductUnit: "pcs",
    supportedUnits: ["pcs", "box", "set"],
    defaultInventoryCapabilities: {
      trackStock: true,
      allowDecimalQuantity: false,
      supportVariants: true,
      supportBatchExpiry: false,
      supportSerialNumbers: true,
      supportWeightBased: false,
      defaultLowStockThreshold: 2,
    },
    defaultProductAttributes: [
      { key: "serial_imei", label: "IMEI / Serial No", placeholder: "15-digit IMEI or Serial" },
      { key: "brand", label: "Brand & Model", placeholder: "Brand / Model code" },
      { key: "warranty_months", label: "Warranty (Months)", placeholder: "12" },
      { key: "hsn_code", label: "HSN Code", placeholder: "8517" },
    ],
    defaultStarterProductCategories: [
      { name: "Smartphones", description: "Android phones, iPhones & feature phones" },
      { name: "Accessories", description: "Cases, screen guards, cables & mounts" },
      { name: "Chargers", description: "Fast adapters, GaN chargers & power banks" },
      { name: "Computers", description: "Laptops, desktops, monitors & peripherals" },
      { name: "Smart Watches", description: "Smartwatches, fitness bands & wristwear" },
      { name: "Audio Devices", description: "Earbuds, headphones, speakers & mics" },
    ],
    defaultIndustryModules: [
      "serial_imei_tracking",
      "warranty_management",
      "service_repairs",
      "gst_b2b_invoices",
    ],
    defaultDashboardConfig: {
      terminalSubtitle: "Electronics, Mobile & Watch Terminal",
      primarySalesLabel: "Today's Sales",
      requireCustomerPhoneAtPos: true,
      recommendedWidgets: [
        "sales_summary",
        "active_repairs",
        "low_stock_alerts",
        "recent_invoices",
      ],
    },
    legacyNames: [
      "Electronics, Mobiles & Watches",
      "Electronics & Accessories",
      "Electronics & Mobile",
    ],
  },
  {
    slug: "jewelry_precious_metals",
    displayName: "Jewelry & Precious Metals",
    description: "Gold, silver, diamond, hallmark jewelry & bullion showrooms",
    icon: "Gem",
    exampleBusinessName: "e.g. Sri Lakshmi Gold & Diamonds",
    exampleSkuPlaceholder: "e.g. GLD-RNG-22K",
    exampleProductPlaceholder: "e.g. 22K Hallmarked Gold Ring",
    suggestedInvoicePrefix: "JWL",
    defaultProductUnit: "g",
    supportedUnits: ["g", "mg", "ct", "pcs"],
    defaultInventoryCapabilities: {
      trackStock: true,
      allowDecimalQuantity: true,
      supportVariants: false,
      supportBatchExpiry: false,
      supportSerialNumbers: true,
      supportWeightBased: true,
      defaultLowStockThreshold: 1,
    },
    defaultProductAttributes: [
      { key: "metal_type", label: "Metal Type", placeholder: "Gold, Silver, Platinum" },
      { key: "purity", label: "Purity / Karat", placeholder: "22K (916), 18K, 925" },
      { key: "net_weight_g", label: "Net Weight (g)", placeholder: "8.450" },
      { key: "huid", label: "HUID Hallmark", placeholder: "6-char HUID" },
    ],
    defaultStarterProductCategories: [
      { name: "Gold Jewelry", description: "Chains, rings, bangles & necklaces" },
      { name: "Silver Articles", description: "Silver ornaments, idols & puja ware" },
      { name: "Diamond & Gemstone", description: "Studded jewelry & certified stones" },
      { name: "Coins & Bullion", description: "Gold & silver coins and bars" },
      { name: "Custom & Repair Work", description: "Made-to-order & polishing services" },
    ],
    defaultIndustryModules: [
      "metal_rate_engine",
      "decimal_weights",
      "hallmark_registry",
      "custom_orders",
    ],
    defaultDashboardConfig: {
      terminalSubtitle: "Jewelry & Bullion Billing Terminal",
      primarySalesLabel: "Today's Bullion & Jewelry Sales",
      requireCustomerPhoneAtPos: true,
      recommendedWidgets: [
        "sales_summary",
        "daily_metal_rates",
        "custom_orders_due",
        "recent_invoices",
      ],
    },
    legacyNames: ["Jewelry & Precious Metals", "Jewelry & Watches"],
  },
  {
    slug: "cosmetics_beauty",
    displayName: "Cosmetics & Beauty",
    description: "Beauty boutiques, skincare, fragrances & salon supply stores",
    icon: "Sparkles",
    exampleBusinessName: "e.g. Glow Studio Cosmetics",
    exampleSkuPlaceholder: "e.g. LIP-MAT-04",
    exampleProductPlaceholder: "e.g. Matte Velvet Lipstick Shade 04",
    suggestedInvoicePrefix: "COS",
    defaultProductUnit: "pcs",
    supportedUnits: ["pcs", "ml", "g", "set"],
    defaultInventoryCapabilities: {
      trackStock: true,
      allowDecimalQuantity: false,
      supportVariants: true,
      supportBatchExpiry: true,
      supportSerialNumbers: false,
      supportWeightBased: false,
      defaultLowStockThreshold: 5,
    },
    defaultProductAttributes: [
      { key: "shade", label: "Shade / Tone", placeholder: "Ruby Red, Warm Beige" },
      { key: "volume", label: "Net Volume", placeholder: "50 ml, 30 g" },
      { key: "batch_no", label: "Batch No", placeholder: "B2026-09" },
      { key: "expiry_date", label: "Expiry Date", placeholder: "YYYY-MM-DD" },
    ],
    defaultStarterProductCategories: [
      { name: "Skincare", description: "Serums, cleansers, moisturizers & SPF" },
      { name: "Makeup & Shades", description: "Foundations, lipsticks & palettes" },
      { name: "Hair Care", description: "Shampoos, oils, masks & styling" },
      { name: "Fragrances", description: "Perfumes, mists & deodorants" },
      { name: "Tools & Gift Sets", description: "Brushes, sponges & curated kits" },
    ],
    defaultIndustryModules: [
      "variants_matrix",
      "batch_expiry",
      "tester_consumption",
      "loyalty_rewards",
    ],
    defaultDashboardConfig: {
      terminalSubtitle: "Cosmetics & Beauty Counter",
      primarySalesLabel: "Today's Beauty Sales",
      requireCustomerPhoneAtPos: false,
      recommendedWidgets: [
        "sales_summary",
        "near_expiry_alerts",
        "low_stock_alerts",
        "recent_invoices",
      ],
    },
    legacyNames: ["Cosmetics & Beauty"],
  },
  {
    slug: "restaurant_cafe",
    displayName: "Restaurant & Cafe",
    description: "Dine-in restaurants, cafes, QSR counters & cloud kitchens",
    icon: "UtensilsCrossed",
    exampleBusinessName: "e.g. Aroma Bistro & Cafe",
    exampleSkuPlaceholder: "e.g. COF-CAP-REG",
    exampleProductPlaceholder: "e.g. Classic Cappuccino (Regular)",
    suggestedInvoicePrefix: "KOT",
    defaultProductUnit: "plate",
    supportedUnits: ["plate", "cup", "pcs", "combo", "ml"],
    defaultInventoryCapabilities: {
      trackStock: true,
      allowDecimalQuantity: true,
      supportVariants: true,
      supportBatchExpiry: true,
      supportSerialNumbers: false,
      supportWeightBased: false,
      defaultLowStockThreshold: 5,
    },
    defaultProductAttributes: [
      { key: "dietary_type", label: "Dietary Type", placeholder: "Veg / Non-Veg / Vegan" },
      { key: "portion", label: "Portion / Size", placeholder: "Regular, Large, Full" },
      { key: "station", label: "Kitchen Station", placeholder: "Hot Kitchen / Bar" },
    ],
    defaultStarterProductCategories: [
      { name: "Starters & Snacks", description: "Appetizers, fries & quick bites" },
      { name: "Main Course", description: "Meals, curries, bowls & specials" },
      { name: "Beverages & Coffee", description: "Coffee, tea, coolers & shakes" },
      { name: "Desserts", description: "Pastries, ice creams & sweets" },
      { name: "Combos & Meals", description: "Value combos & takeaway boxes" },
    ],
    defaultIndustryModules: [
      "tables_and_kot",
      "recipe_bom",
      "modifiers_addons",
      "fast_qsr_pos",
    ],
    defaultDashboardConfig: {
      terminalSubtitle: "Restaurant & Cafe POS",
      primarySalesLabel: "Today's Dining & Takeaway",
      requireCustomerPhoneAtPos: false,
      recommendedWidgets: [
        "sales_summary",
        "active_tables_kot",
        "peak_hours_chart",
        "recent_invoices",
      ],
    },
    legacyNames: ["Restaurant & Cafe"],
  },
  {
    slug: "furniture",
    displayName: "Furniture",
    description: "Home & office furniture, mattresses, modular units & decor",
    icon: "Armchair",
    exampleBusinessName: "e.g. TimberCraft Home & Office",
    exampleSkuPlaceholder: "e.g. SOF-3STR-OAK",
    exampleProductPlaceholder: "e.g. Solid Teak 3-Seater Sofa",
    suggestedInvoicePrefix: "FRN",
    defaultProductUnit: "pcs",
    supportedUnits: ["pcs", "set", "sqft"],
    defaultInventoryCapabilities: {
      trackStock: true,
      allowDecimalQuantity: false,
      supportVariants: true,
      supportBatchExpiry: false,
      supportSerialNumbers: false,
      supportWeightBased: false,
      defaultLowStockThreshold: 2,
    },
    defaultProductAttributes: [
      { key: "dimensions", label: "Dimensions (LxWxH)", placeholder: "72 x 34 x 32 in" },
      { key: "material", label: "Material / Wood", placeholder: "Sheesham, Engineered Wood" },
      { key: "finish", label: "Finish / Upholstery", placeholder: "Walnut / Linen Grey" },
      { key: "warranty", label: "Warranty", placeholder: "36 months" },
    ],
    defaultStarterProductCategories: [
      { name: "Living Room", description: "Sofas, coffee tables & TV units" },
      { name: "Bedroom & Mattresses", description: "Beds, wardrobes & orthopedic mattresses" },
      { name: "Dining & Kitchen", description: "Dining sets, chairs & crockery units" },
      { name: "Office Furniture", description: "Ergonomic chairs & workstations" },
      { name: "Home Decor & Fittings", description: "Lighting, mirrors & accessories" },
    ],
    defaultIndustryModules: [
      "custom_orders",
      "partial_payments",
      "godown_warehouse",
      "delivery_challan",
    ],
    defaultDashboardConfig: {
      terminalSubtitle: "Furniture Showroom & Order Desk",
      primarySalesLabel: "Today's Bookings & Sales",
      requireCustomerPhoneAtPos: true,
      recommendedWidgets: [
        "sales_summary",
        "pending_deliveries",
        "low_stock_alerts",
        "recent_invoices",
      ],
    },
    legacyNames: ["Furniture"],
  },
  {
    slug: "hardware_electrical",
    displayName: "Hardware & Electrical",
    description: "Tools, wiring, plumbing, paints, fasteners & electricals",
    icon: "Wrench",
    exampleBusinessName: "e.g. Metro Hardware & Electricals",
    exampleSkuPlaceholder: "e.g. WIR-25SQ-90M",
    exampleProductPlaceholder: "e.g. Copper Flame-Retardant Wire (2.5 sqmm)",
    suggestedInvoicePrefix: "HRD",
    defaultProductUnit: "pcs",
    supportedUnits: ["pcs", "m", "ft", "kg", "box", "coil", "L"],
    defaultInventoryCapabilities: {
      trackStock: true,
      allowDecimalQuantity: true,
      supportVariants: true,
      supportBatchExpiry: false,
      supportSerialNumbers: false,
      supportWeightBased: true,
      defaultLowStockThreshold: 10,
    },
    defaultProductAttributes: [
      { key: "brand", label: "Brand", placeholder: "Manufacturer" },
      { key: "gauge_spec", label: "Size / Gauge / Watt", placeholder: "2.5 sqmm, 1/2 inch, 12W" },
      { key: "uom", label: "Sale Unit", placeholder: "meter, pcs, box, kg" },
      { key: "hsn_code", label: "HSN Code", placeholder: "8544" },
    ],
    defaultStarterProductCategories: [
      { name: "Electricals & Wiring", description: "Wires, switches, MCBs & LED lighting" },
      { name: "Tools & Fasteners", description: "Hand tools, power tools, screws & bolts" },
      { name: "Plumbing & Sanitary", description: "Pipes, valves, taps & fittings" },
      { name: "Paints & Adhesives", description: "Paints, primers, sealants & tapes" },
      { name: "Safety & Hardware", description: "Locks, hinges, helmets & consumables" },
    ],
    defaultIndustryModules: [
      "decimal_units",
      "quotations_estimates",
      "customer_khata",
      "gst_b2b_invoices",
    ],
    defaultDashboardConfig: {
      terminalSubtitle: "Hardware & Electrical Counter",
      primarySalesLabel: "Today's Counter & Contractor Sales",
      requireCustomerPhoneAtPos: false,
      recommendedWidgets: [
        "sales_summary",
        "contractor_credit_due",
        "low_stock_alerts",
        "recent_invoices",
      ],
    },
    legacyNames: ["Hardware & Electrical"],
  },
  {
    slug: "bakery",
    displayName: "Bakery",
    description: "Bakeries, custom cake studios, patisseries & confectioneries",
    icon: "Croissant",
    exampleBusinessName: "e.g. Golden Crust Bakehouse",
    exampleSkuPlaceholder: "e.g. CAK-TRF-500G",
    exampleProductPlaceholder: "e.g. Belgian Chocolate Truffle Cake (500 g)",
    suggestedInvoicePrefix: "BKR",
    defaultProductUnit: "pcs",
    supportedUnits: ["pcs", "kg", "g", "box"],
    defaultInventoryCapabilities: {
      trackStock: true,
      allowDecimalQuantity: true,
      supportVariants: true,
      supportBatchExpiry: true,
      supportSerialNumbers: false,
      supportWeightBased: true,
      defaultLowStockThreshold: 5,
    },
    defaultProductAttributes: [
      { key: "weight", label: "Weight", placeholder: "250 g, 500 g, 1 kg" },
      { key: "egg_preference", label: "Egg / Eggless", placeholder: "Eggless / Regular" },
      { key: "shelf_life_hours", label: "Shelf Life", placeholder: "24h / 3 days" },
    ],
    defaultStarterProductCategories: [
      { name: "Cakes & Pastries", description: "Fresh cream, truffle & custom cakes" },
      { name: "Breads & Buns", description: "Loaves, sourdough, pav & burger buns" },
      { name: "Cookies & Biscuits", description: "Butter cookies, rusks & tea cakes" },
      { name: "Savories & Puffs", description: "Veg/paneer puffs, rolls & sandwiches" },
      { name: "Beverages & Chocolates", description: "Hot drinks, pralines & gift hampers" },
    ],
    defaultIndustryModules: [
      "custom_cake_orders",
      "batch_expiry",
      "decimal_weights",
      "fast_qsr_pos",
    ],
    defaultDashboardConfig: {
      terminalSubtitle: "Bakery & Cake Order Counter",
      primarySalesLabel: "Today's Counter & Cake Sales",
      requireCustomerPhoneAtPos: false,
      recommendedWidgets: [
        "sales_summary",
        "cake_pickups_today",
        "low_stock_alerts",
        "recent_invoices",
      ],
    },
    legacyNames: ["Bakery"],
  },
  {
    slug: "pharmacy",
    displayName: "Pharmacy",
    description: "Medical stores, chemists, wellness & surgical supply counters",
    icon: "Pill",
    exampleBusinessName: "e.g. CarePlus Medical & Pharmacy",
    exampleSkuPlaceholder: "e.g. MED-PARA-650",
    exampleProductPlaceholder: "e.g. Paracetamol 650mg (Strip of 15)",
    suggestedInvoicePrefix: "PHM",
    defaultProductUnit: "strip",
    supportedUnits: ["strip", "tab", "bottle", "pcs", "box"],
    defaultInventoryCapabilities: {
      trackStock: true,
      allowDecimalQuantity: true,
      supportVariants: false,
      supportBatchExpiry: true,
      supportSerialNumbers: false,
      supportWeightBased: false,
      defaultLowStockThreshold: 10,
    },
    defaultProductAttributes: [
      { key: "composition", label: "Salt / Composition", placeholder: "Paracetamol IP 650mg" },
      { key: "batch_no", label: "Batch No", placeholder: "PCM-2604" },
      { key: "expiry_date", label: "Expiry Date", placeholder: "MM/YYYY" },
      { key: "schedule", label: "Drug Schedule", placeholder: "OTC / H / H1" },
      { key: "mrp", label: "MRP", placeholder: "35.00" },
    ],
    defaultStarterProductCategories: [
      { name: "Tablets", description: "Prescription & OTC tablet strips" },
      { name: "Capsules", description: "Antibiotic, vitamin & specialty capsules" },
      { name: "Syrups", description: "Pediatric, cough & general oral liquids" },
      { name: "First Aid", description: "Bandages, antiseptics, dressings & tapes" },
      { name: "Medical Devices", description: "Thermometers, BP monitors, glucometers & nebulizers" },
      { name: "Healthcare Products", description: "Supplements, wellness, baby & elder care" },
    ],
    defaultIndustryModules: [
      "fefo_batch_expiry",
      "schedule_register",
      "strip_unit_split",
      "gst_slabs",
    ],
    defaultDashboardConfig: {
      terminalSubtitle: "Pharmacy Dispensing & Billing",
      primarySalesLabel: "Today's Dispensed Sales",
      requireCustomerPhoneAtPos: false,
      recommendedWidgets: [
        "sales_summary",
        "expiring_batches_30d",
        "low_stock_alerts",
        "recent_invoices",
      ],
    },
    legacyNames: ["Pharmacy"],
  },
  {
    slug: "dental_clinic",
    displayName: "Dental Clinic",
    description: "Dental clinics, oral care centers, consumables & clinical supplies",
    icon: "Stethoscope",
    exampleBusinessName: "e.g. SmileCare Dental Studio",
    exampleSkuPlaceholder: "e.g. DNT-COMP-A2",
    exampleProductPlaceholder: "e.g. Nano-Hybrid Composite Syringe A2",
    suggestedInvoicePrefix: "DNT",
    defaultProductUnit: "pcs",
    supportedUnits: ["pcs", "box", "pack", "kit", "ml"],
    defaultInventoryCapabilities: {
      trackStock: true,
      allowDecimalQuantity: false,
      supportVariants: true,
      supportBatchExpiry: true,
      supportSerialNumbers: false,
      supportWeightBased: false,
      defaultLowStockThreshold: 5,
    },
    defaultProductAttributes: [
      { key: "manufacturer", label: "Brand / Manufacturer", placeholder: "3M, Dentsply, Septodont" },
      { key: "batch_no", label: "Lot / Batch No", placeholder: "LOT-2026-08" },
      { key: "expiry_date", label: "Expiry Date", placeholder: "MM/YYYY" },
      { key: "sterile_status", label: "Sterilization Grade", placeholder: "Autoclavable / Single-use" },
    ],
    defaultStarterProductCategories: [
      { name: "Dental Instruments", description: "Handpieces, mirrors, scalers & forceps" },
      { name: "Dental Consumables", description: "Gloves, cotton rolls, syringes & bibs" },
      { name: "Dental Materials", description: "Composites, cements, impression & restorative materials" },
      { name: "Medicines", description: "Antibiotics, analgesics, gels & prescription drugs" },
      { name: "PPE & Safety", description: "Masks, face shields, gowns & protective eyewear" },
      { name: "Sterilization Supplies", description: "Autoclave pouches, disinfectants & biological indicators" },
      { name: "Oral Care Products", description: "Toothbrushes, mouthwashes, floss & desensitizing pastes" },
    ],
    defaultIndustryModules: [
      "fefo_batch_expiry",
      "schedule_register",
      "exchanges_returns",
      "gst_slabs",
    ],
    defaultDashboardConfig: {
      terminalSubtitle: "Dental Clinic Billing & Supply Desk",
      primarySalesLabel: "Today's Clinical & Supply Billing",
      requireCustomerPhoneAtPos: true,
      recommendedWidgets: [
        "sales_summary",
        "expiring_batches_30d",
        "low_stock_alerts",
        "recent_invoices",
      ],
    },
    legacyNames: ["Dental Clinic", "Dental", "Dental & Oral Care"],
  },
  {
    slug: "wholesale_distribution",
    displayName: "Wholesale & Distribution",
    description: "Stockists, B2B distributors, agencies & bulk trade suppliers",
    icon: "Truck",
    exampleBusinessName: "e.g. Apex Traders & Distributors",
    exampleSkuPlaceholder: "e.g. WHL-CASE-24",
    exampleProductPlaceholder: "e.g. Master Carton (24 Units)",
    suggestedInvoicePrefix: "WHL",
    defaultProductUnit: "case",
    supportedUnits: ["case", "box", "pcs", "kg", "ton"],
    defaultInventoryCapabilities: {
      trackStock: true,
      allowDecimalQuantity: true,
      supportVariants: false,
      supportBatchExpiry: true,
      supportSerialNumbers: false,
      supportWeightBased: true,
      defaultLowStockThreshold: 20,
    },
    defaultProductAttributes: [
      { key: "pack_size", label: "Units per Case", placeholder: "24 pcs / case" },
      { key: "moq", label: "Minimum Order Qty", placeholder: "5" },
      { key: "hsn_code", label: "HSN Code", placeholder: "8-digit HSN" },
      { key: "gst_rate", label: "GST Rate (%)", placeholder: "5 / 12 / 18" },
    ],
    defaultStarterProductCategories: [
      { name: "Bulk Cartons & Cases", description: "Full-case & pallet inventory" },
      { name: "Fast-Moving Trade Lines", description: "High-velocity agency SKUs" },
      { name: "Institutional Supplies", description: "B2B contract & bulk packs" },
      { name: "Packaging & Dispatch", description: "Outer cartons, tapes & wraps" },
      { name: "Clearance Lots", description: "Seasonal or promotional stock" },
    ],
    defaultIndustryModules: [
      "b2b_tiered_pricing",
      "credit_aging_khata",
      "challan_eway",
      "gst_b2b_invoices",
    ],
    defaultDashboardConfig: {
      terminalSubtitle: "Wholesale Order & B2B Invoicing",
      primarySalesLabel: "Today's Trade Billing",
      requireCustomerPhoneAtPos: true,
      recommendedWidgets: [
        "sales_summary",
        "receivables_aging",
        "low_stock_alerts",
        "recent_invoices",
      ],
    },
    legacyNames: ["Wholesale & Distribution"],
  },
  {
    slug: "other_retail",
    displayName: "Other Retail",
    description: "Books, stationery, gifts, sports, pet care & specialty retail",
    icon: "Store",
    exampleBusinessName: "e.g. City Corner Book & Gift Mart",
    exampleSkuPlaceholder: "e.g. STY-NBK-A4",
    exampleProductPlaceholder: "e.g. Ruled Spiral Notebook A4",
    suggestedInvoicePrefix: "RTL",
    defaultProductUnit: "pcs",
    supportedUnits: ["pcs", "pack", "box", "set", "kg"],
    defaultInventoryCapabilities: {
      trackStock: true,
      allowDecimalQuantity: false,
      supportVariants: false,
      supportBatchExpiry: false,
      supportSerialNumbers: false,
      supportWeightBased: false,
      defaultLowStockThreshold: 5,
    },
    defaultProductAttributes: [
      { key: "brand", label: "Brand / Publisher", placeholder: "Brand or maker" },
      { key: "variant", label: "Type / Edition", placeholder: "Standard / Deluxe" },
      { key: "hsn_code", label: "HSN Code", placeholder: "Optional HSN" },
    ],
    defaultStarterProductCategories: [
      { name: "Featured Products", description: "Primary showroom & shelf items" },
      { name: "Best Sellers", description: "High-demand everyday items" },
      { name: "Accessories & Add-ons", description: "Complementary items & refills" },
      { name: "Gift & Combo Packs", description: "Bundled packs and hampers" },
      { name: "General / Miscellaneous", description: "Uncategorized items" },
    ],
    defaultIndustryModules: [
      "flexible_attributes",
      "barcode_labels",
      "exchanges_returns",
      "gst_slabs",
    ],
    defaultDashboardConfig: {
      terminalSubtitle: "Retail Billing Terminal",
      primarySalesLabel: "Today's Sales",
      requireCustomerPhoneAtPos: false,
      recommendedWidgets: [
        "sales_summary",
        "low_stock_alerts",
        "recent_invoices",
        "top_products",
      ],
    },
    legacyNames: ["Other Retail"],
  },
] as const;

export const BUSINESS_CATEGORY_MAP: Readonly<
  Record<BusinessCategorySlug, BusinessCategoryDefinition>
> = Object.fromEntries(
  BUSINESS_CATEGORY_REGISTRY.map((entry) => [entry.slug, entry])
) as Readonly<Record<BusinessCategorySlug, BusinessCategoryDefinition>>;

const LEGACY_LOOKUP: ReadonlyMap<string, BusinessCategorySlug> = (() => {
  const map = new Map<string, BusinessCategorySlug>();
  for (const category of BUSINESS_CATEGORY_REGISTRY) {
    map.set(category.slug.toLowerCase(), category.slug);
    map.set(category.displayName.toLowerCase(), category.slug);
    for (const legacyName of category.legacyNames) {
      map.set(legacyName.toLowerCase(), category.slug);
    }
  }
  return map;
})();

export function isValidBusinessCategorySlug(
  value: unknown
): value is BusinessCategorySlug {
  return (
    typeof value === "string" &&
    Object.prototype.hasOwnProperty.call(BUSINESS_CATEGORY_MAP, value)
  );
}

/**
 * Strictly validates an explicit category slug submitted during onboarding or
 * category configuration. Returns null when unrecognized.
 */
export function parseBusinessCategorySlug(
  value: unknown
): BusinessCategorySlug | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return isValidBusinessCategorySlug(trimmed) ? trimmed : null;
}

export function getBusinessCategoryBySlug(
  slug: BusinessCategorySlug
): BusinessCategoryDefinition {
  return BUSINESS_CATEGORY_MAP[slug];
}

/**
 * Backward-compatible resolver for existing tenant rows. Prefers `categorySlug`
 * when present, falls back to legacy `category` labels (such as "Retail / Clothing"),
 * and safely handles unknown historical strings without throwing.
 */
export function resolveBusinessCategory(input: {
  categorySlug?: string | null;
  category?: string | null;
}): BusinessCategoryDefinition {
  const exactSlug = parseBusinessCategorySlug(input.categorySlug);
  if (exactSlug) {
    return BUSINESS_CATEGORY_MAP[exactSlug];
  }

  const rawCategory = input.category?.trim();
  if (!rawCategory) {
    return BUSINESS_CATEGORY_MAP[DEFAULT_CATEGORY_SLUG];
  }

  const mappedSlug = LEGACY_LOOKUP.get(rawCategory.toLowerCase());
  if (mappedSlug) {
    return BUSINESS_CATEGORY_MAP[mappedSlug];
  }

  return BUSINESS_CATEGORY_MAP.other_retail;
}

export function getStarterCategoriesForBusiness(input: {
  categorySlug?: string | null;
  category?: string | null;
}): readonly StarterProductCategory[] {
  return resolveBusinessCategory(input).defaultStarterProductCategories;
}
