import type {
  FoodCategory,
  GalleryImageEntry,
  LoyaltyReward,
  PublicCafeSettings,
  PublicInstagramCardSettings,
  PublicWifiInfo,
} from '../types';

export const DEFAULT_LOYALTY_REWARDS: LoyaltyReward[] = [
  {
    id: 'reward-filter-coffee',
    title: 'Complimentary Filter Coffee',
    description: 'Enjoy a freshly brewed brass cup of Filter Coffee on us.',
    pointsRequired: 10,
    discountAmount: 50,
    isActive: true,
  },
  {
    id: 'reward-snacks-voucher',
    title: '₹100 Off Snacks & Combos',
    description: 'Redeem 20 loyalty points for ₹100 off your cafe bill.',
    pointsRequired: 20,
    discountAmount: 100,
    isActive: true,
  },
  {
    id: 'reward-combo-feast',
    title: '₹200 Off Meal Order',
    description: 'Redeem 40 loyalty points for ₹200 off any order above ₹240.',
    pointsRequired: 40,
    discountAmount: 200,
    isActive: true,
  },
];

export const DEFAULT_WIFI_SETTINGS: PublicWifiInfo = {
  isEnabled: true,
  ssid: "JOY'S CAFE Guest Wi-Fi",
  password: '',
  securityType: 'WPA',
  qrVersion: 1,
};

export const DEFAULT_INSTAGRAM_CARD_SETTINGS: PublicInstagramCardSettings = {
  isEnabled: true,
  instagramUsername: '@joyscafe',
  tagline: 'Good Food. Great Moments.',
  thankYouMessage:
    'Every meal is special because of people like you. Your next happy meal awaits!',
  locationText: 'VISIT AGAIN SOON!',
  logoUrl: '',
  backgroundUrls: [
    '/src/assets/images/hero_joys_cafe_1796896818326.jpg',
    '/src/assets/images/gallery_chai_snacks_spread_1796899270433.jpg',
    '/src/assets/images/showcase_snacks_dosa_1796896819338.jpg',
    '/src/assets/images/showcase_combo_meals_1796896818305.jpg',
    '/src/assets/images/showcase_rice_biryani_1796896819898.jpg',
    '/src/assets/images/showcase_beverages_1796896820746.jpg',
  ],
  enabledTemplates: ['burgundy-luxury', 'minimal-aesthetic', 'food-lover'],
};

export const LEGACY_GOOGLE_MAPS_URL =
  "https://www.google.co.in/maps/place/Joy's+Cafe/@28.5406295,77.1851131";

export const CANONICAL_GOOGLE_MAPS_STORAGE_URL =
  "https://www.google.com/maps/place/Joy's+Cafe/@28.5406295,77.1660587,15z/data=!3m6!1s0x390d1d0175a1c903:0xa6b8e4c1fa190772!8m2!3d28.5406295!4d77.1851131!16s%2Fg%2F11n43rnlqy";

export const DEFAULT_PUBLIC_SETTINGS: PublicCafeSettings = {
  cafeName: "JOY'S CAFE",
  logoUrl: '',
  heroImageUrl: '/src/assets/images/hero_joys_cafe_1796896818326.jpg',
  aboutImageUrl: '/src/assets/images/cafe_interior_atmosphere_1796896821515.jpg',
  contactNumber: '',
  whatsappNumber: '',
  address: 'Saket / Mehrauli Area, New Delhi (See Google Maps)',
  googleMapsUrl:
    "https://www.google.com/maps/place/Joy's+Cafe/@28.5406295,77.1660587,15z/data=!4m10!1m2!2m1!1sjoy+cafe+!3m6!1s0x390d1d0175a1c903:0xa6b8e4c1fa190772!8m2!3d28.5406295!4d77.1851131!15sCghqb3kgY2FmZVoKIghqb3kgY2FmZZIBBGNhZmWaAURDaTlEUVVsUlFVTnZaRU5vZEhsalJqbHZUMnhvVWxsc1kzcFBXRkY2WTNwQ1NVMXNVbE5WUkdkMFl6Rk9abFJ0WXhBQuABAPoBBAgxEDA!16s%2Fg%2F11n43rnlqy?entry=ttu&g_ep=EgoyMDI2MTIwNy4wIKXMDSoASAFQAw%3D%3D",
  openingHours: 'Daily: 8:00 AM – 10:30 PM',
  snacksTiming: '12:00 PM to 3:00 PM | Evening: 7:00 PM to 10:30 PM',
  ordersPaused: false,
  pauseMessage:
    'Online ordering is temporarily paused. Please check back shortly or visit the counter.',
  dineInEnabled: true,
  takeawayEnabled: true,
  deliveryEnabled: false,
  guestCheckoutEnabled: true,
  loyaltyEarnPerRupees: 100,
  loyaltyPointsPerUnit: 1,
  loyaltyRedemptionRupeesPerPoint: 0,
  loyaltyMinRedeemPoints: 10,
  loyaltyRewards: DEFAULT_LOYALTY_REWARDS,
  waConfigured: false,
  wifi: DEFAULT_WIFI_SETTINGS,
  instagramCard: DEFAULT_INSTAGRAM_CARD_SETTINGS,
};

export const DEFAULT_GALLERY_IMAGES: GalleryImageEntry[] = [
  {
    id: 1,
    title: 'Warm Dining Atmosphere',
    category: 'Cafe Interior',
    imageUrl: '/src/assets/images/cafe_interior_atmosphere_1796896821515.jpg',
    caption: 'Sunlit seating and relaxed neighborhood cafe warmth.',
    sortOrder: 1,
    isActive: true,
  },
  {
    id: 2,
    title: 'Burgundy & Teak Cafe Seating',
    category: 'Restaurant Seating',
    imageUrl: '/src/assets/images/gallery_cafe_seating_1796899270669.jpg',
    caption: 'Handcrafted wooden tables and cozy upholstered chairs.',
    sortOrder: 2,
    isActive: true,
  },
  {
    id: 3,
    title: 'Chai, Masala Dosa & Grilled Sandwiches',
    category: 'Snacks',
    imageUrl: '/src/assets/images/gallery_chai_snacks_spread_1796899270433.jpg',
    caption: 'Freshly toasted tiffins and crisp dosas straight from the kitchen.',
    sortOrder: 3,
    isActive: true,
  },
  {
    id: 4,
    title: 'Crisp Golden Masala Dosa',
    category: 'Snacks',
    imageUrl: '/src/assets/images/showcase_snacks_dosa_1796896819338.jpg',
    caption: 'Served hot with aromatic sambar and fresh coconut chutney.',
    sortOrder: 4,
    isActive: true,
  },
  {
    id: 5,
    title: 'Special Indian Combo Thalis',
    category: 'Combo Meals',
    imageUrl: '/src/assets/images/showcase_combo_meals_1796896818305.jpg',
    caption: 'Combo meals served with mint chutney & cucumber salad.',
    sortOrder: 5,
    isActive: true,
  },
  {
    id: 6,
    title: 'Aromatic Biryani & Rice Bowls',
    category: 'Rice Dishes',
    imageUrl: '/src/assets/images/showcase_rice_biryani_1796896819898.jpg',
    caption: 'Fragrant basmati rice layered with herbs and spices.',
    sortOrder: 6,
    isActive: true,
  },
  {
    id: 7,
    title: 'Filter Coffee & Fresh Coolers',
    category: 'Beverages',
    imageUrl: '/src/assets/images/showcase_beverages_1796896820746.jpg',
    caption: 'Brewed coffee, spiced buttermilk, mojitos, and fresh juices.',
    sortOrder: 7,
    isActive: true,
  },
  {
    id: 8,
    title: "Signature Table Spread at JOY'S CAFE",
    category: 'Cafe Interior',
    imageUrl: '/src/assets/images/hero_joys_cafe_1796896818326.jpg',
    caption: 'Good food and great moments shared around the table.',
    sortOrder: 8,
    isActive: true,
  },
];

interface SeedOption {
  optionGroup: string;
  label: string;
  price: number;
  isDefault?: boolean;
}

interface SeedItem {
  name: string;
  slug: string;
  price: number;
  description: string;
  vegType: 'veg' | 'egg' | 'non_veg';
  illustrationKey: string;
  isPopular?: boolean;
  isBestSeller?: boolean;
  options?: SeedOption[];
}

interface SeedCategory {
  slug: string;
  name: string;
  description: string;
  timingNotice: string;
  footerNotice: string;
  sortOrder: number;
  items: SeedItem[];
}

const RAW_MENU_DATA: SeedCategory[] = [
  {
    slug: 'snacks-and-more',
    name: "SNACK'S & MORE",
    description:
      'Freshly prepared South Indian tiffins, golden parathas, toasted sandwiches, pastas, and cafe omelettes.',
    timingNotice: '12:00 PM to 3:00 PM | Evening: 7:00 PM to 10:30 PM',
    footerNotice: '',
    sortOrder: 1,
    items: [
      {
        name: 'Plain Dosa',
        slug: 'plain-dosa',
        price: 140,
        description:
          'Crisp golden fermented rice-and-lentil crepe served hot with sambar and coconut chutney.',
        vegType: 'veg',
        illustrationKey: 'dosa',
      },
      {
        name: 'Masala Dosa',
        slug: 'masala-dosa',
        price: 160,
        description:
          'Signature crisp dosa filled with spiced potato masala, served with sambar and chutneys.',
        vegType: 'veg',
        illustrationKey: 'dosa_masala',
        isPopular: true,
        isBestSeller: true,
      },
      {
        name: 'Paneer Dosa',
        slug: 'paneer-dosa',
        price: 180,
        description:
          'Golden tawa dosa stuffed with lightly spiced grated cottage cheese, herbs, and onions.',
        vegType: 'veg',
        illustrationKey: 'dosa_paneer',
        isPopular: true,
      },
      {
        name: 'Egg Dosa',
        slug: 'egg-dosa',
        price: 180,
        description:
          'Crisp dosa layered with seasoned beaten egg and black pepper, served with sambar and chutney.',
        vegType: 'egg',
        illustrationKey: 'dosa_egg',
      },
      {
        name: 'Appam with Aloo Masala (4 Pcs)',
        slug: 'appam-with-aloo-masala',
        price: 190,
        description:
          'Four lacy, soft-centered fermented rice hoppers paired with comforting homestyle aloo masala.',
        vegType: 'veg',
        illustrationKey: 'appam',
        isPopular: true,
      },
      {
        name: 'Appam with Veg Kurma (4 Pcs)',
        slug: 'appam-with-veg-kurma',
        price: 190,
        description:
          'Four delicate appams served with aromatic coconut-spiced mixed vegetable kurma.',
        vegType: 'veg',
        illustrationKey: 'appam',
      },
      {
        name: 'Appam with Egg Masala (4 Pcs)',
        slug: 'appam-with-egg-masala',
        price: 210,
        description:
          'Four soft lacy appams accompanied by rich, slow-simmered South Indian egg masala.',
        vegType: 'egg',
        illustrationKey: 'appam_egg',
        isBestSeller: true,
      },
      {
        name: 'Uttapam',
        slug: 'uttapam',
        price: 160,
        description:
          'Thick, fluffy rice-lentil pancake topped with finely chopped onions, tomatoes, and coriander.',
        vegType: 'veg',
        illustrationKey: 'uttapam',
      },
      {
        name: 'Idly Sambhar (4 Pcs)',
        slug: 'idly-sambhar',
        price: 160,
        description:
          'Four steamed, pillowy rice cakes served with piping hot vegetable sambar and fresh chutney.',
        vegType: 'veg',
        illustrationKey: 'idly',
        isPopular: true,
      },
      {
        name: 'Upma',
        slug: 'upma',
        price: 170,
        description:
          'Warm roasted semolina tempered with mustard seeds, curry leaves, green chillies, and veggies.',
        vegType: 'veg',
        illustrationKey: 'upma',
      },
      {
        name: 'Aloo Paratha',
        slug: 'aloo-paratha',
        price: 110,
        description:
          'Whole-wheat flatbread generously stuffed with spiced mashed potatoes, served warm.',
        vegType: 'veg',
        illustrationKey: 'paratha',
        isBestSeller: true,
      },
      {
        name: 'Onion Paratha',
        slug: 'onion-paratha',
        price: 120,
        description:
          'Flaky golden paratha filled with finely diced red onions, ajwain, and fresh coriander.',
        vegType: 'veg',
        illustrationKey: 'paratha',
      },
      {
        name: 'Paneer Paratha',
        slug: 'paneer-paratha',
        price: 140,
        description:
          'Tawa-roasted paratha stuffed with seasoned fresh paneer crumble and mild spices.',
        vegType: 'veg',
        illustrationKey: 'paratha',
        isPopular: true,
      },
      {
        name: 'Mix Paratha',
        slug: 'mix-paratha',
        price: 150,
        description:
          'Hearty stuffed paratha combining spiced potatoes, paneer, onions, and seasonal vegetables.',
        vegType: 'veg',
        illustrationKey: 'paratha',
      },
      {
        name: 'Veg Sandwich with Tea',
        slug: 'veg-sandwich-with-tea',
        price: 110,
        description:
          'Crisp garden vegetable sandwich paired with a freshly brewed hot cup of tea.',
        vegType: 'veg',
        illustrationKey: 'sandwich_tea',
      },
      {
        name: 'Grilled Cheese Sandwich with Coffee',
        slug: 'grilled-cheese-sandwich-with-coffee',
        price: 120,
        description:
          'Golden grilled cheese melt served alongside a hot cup of cafe coffee.',
        vegType: 'veg',
        illustrationKey: 'sandwich_coffee',
        isPopular: true,
      },
      {
        name: 'Potato Grilled Sandwich',
        slug: 'potato-grilled-sandwich',
        price: 130,
        description:
          'Toasted double-layered sandwich packed with spiced mashed potato filling and green chutney.',
        vegType: 'veg',
        illustrationKey: 'sandwich',
      },
      {
        name: 'Paneer Grilled Sandwich',
        slug: 'paneer-grilled-sandwich',
        price: 140,
        description:
          'Crisp grilled sandwich filled with herb-tossed cottage cheese cubes, bell peppers, and seasoning.',
        vegType: 'veg',
        illustrationKey: 'sandwich',
        isBestSeller: true,
      },
      {
        name: 'Maggi',
        slug: 'maggi',
        price: 110,
        description:
          'Classic comforting hot masala noodles cooked fresh to order with crisp veggies.',
        vegType: 'veg',
        illustrationKey: 'maggi',
        isPopular: true,
      },
      {
        name: 'Pasta Red Sauce',
        slug: 'pasta-red-sauce',
        price: 140,
        description:
          'Penne pasta tossed in tangy roasted tomato basil arrabbiata sauce with herbs and veggies.',
        vegType: 'veg',
        illustrationKey: 'pasta_red',
      },
      {
        name: 'Pasta White Sauce',
        slug: 'pasta-white-sauce',
        price: 160,
        description:
          'Creamy bechamel penne pasta finished with sweet corn, bell peppers, garlic, and Italian herbs.',
        vegType: 'veg',
        illustrationKey: 'pasta_white',
        isBestSeller: true,
      },
      {
        name: 'Bread Omelette with Tea',
        slug: 'bread-omelette-with-tea',
        price: 120,
        description:
          'Fluffy spiced omelette folded with toasted bread slices, served with a steaming cup of tea.',
        vegType: 'egg',
        illustrationKey: 'omelette_tea',
        isPopular: true,
      },
      {
        name: 'Cheese Omelette with Tea',
        slug: 'cheese-omelette-with-tea',
        price: 130,
        description:
          'Soft farm-egg omelette melted with rich cheddar cheese, served alongside hot tea.',
        vegType: 'egg',
        illustrationKey: 'omelette_tea',
      },
      {
        name: 'Tomato Cheese Omelette with Tea',
        slug: 'tomato-cheese-omelette-with-tea',
        price: 140,
        description:
          'Savory omelette folded with juicy tomatoes, herbs, and melted cheese, paired with tea.',
        vegType: 'egg',
        illustrationKey: 'omelette_tea',
      },
    ],
  },
  {
    slug: 'combo-meals',
    name: 'COMBO MEALS',
    description:
      'Wholesome Indian thali-style meal combos freshly cooked to order for lunch and dinner.',
    timingNotice: '',
    footerNotice: 'Combo Meal Served With Mint Chutney & Cucumber Salad.',
    sortOrder: 2,
    items: [
      {
        name: 'Dal Tadka with Roti (5 Pcs)',
        slug: 'dal-tadka-with-roti',
        price: 190,
        description:
          'Tempered yellow lentils finished with cumin-garlic tadka, 5 soft rotis, mint chutney & cucumber salad.',
        vegType: 'veg',
        illustrationKey: 'combo_dal',
        isPopular: true,
      },
      {
        name: 'Dal Tadka with Rice & Roti (4 Pcs)',
        slug: 'dal-tadka-with-rice-and-roti',
        price: 210,
        description:
          'Aromatic dal tadka served with steamed rice, 4 soft rotis, mint chutney & cucumber salad.',
        vegType: 'veg',
        illustrationKey: 'combo_dal_rice',
        isBestSeller: true,
      },
      {
        name: 'Dal Tadka with Paneer Bhurji & Roti',
        slug: 'dal-tadka-with-paneer-bhurji-and-roti',
        price: 230,
        description:
          'Tempered dal paired with spiced scrambled cottage cheese, soft rotis, mint chutney & cucumber salad.',
        vegType: 'veg',
        illustrationKey: 'combo_paneer',
        isPopular: true,
      },
      {
        name: 'Paneer Masala with Roti (5 Pcs)',
        slug: 'paneer-masala-with-roti',
        price: 210,
        description:
          'Rich tomato-cashew paneer masala curry served with 5 warm rotis, mint chutney & cucumber salad.',
        vegType: 'veg',
        illustrationKey: 'combo_paneer',
        isBestSeller: true,
      },
      {
        name: 'Paneer Curry with Rice & Roti (4 Pcs)',
        slug: 'paneer-curry-with-rice-and-roti',
        price: 230,
        description:
          'Homestyle paneer curry paired with steamed rice, 4 rotis, mint chutney & cucumber salad.',
        vegType: 'veg',
        illustrationKey: 'combo_paneer_rice',
      },
      {
        name: 'Dal Tadka with Egg Bhurji & Roti',
        slug: 'dal-tadka-with-egg-bhurji-and-roti',
        price: 230,
        description:
          'Comforting dal tadka with masala egg bhurji, warm rotis, mint chutney & cucumber salad.',
        vegType: 'egg',
        illustrationKey: 'combo_egg',
      },
      {
        name: 'Egg Curry with Rice (2 Pcs)',
        slug: 'egg-curry-with-rice',
        price: 210,
        description:
          'Two simmered eggs in spiced onion-tomato gravy served with steamed rice, mint chutney & cucumber salad.',
        vegType: 'egg',
        illustrationKey: 'combo_egg_rice',
      },
      {
        name: 'Egg Masala with Rice & Roti (4 Pcs)',
        slug: 'egg-masala-with-rice-and-roti',
        price: 240,
        description:
          'Hearty spiced egg masala served with steamed rice, 4 rotis, mint chutney & cucumber salad.',
        vegType: 'egg',
        illustrationKey: 'combo_egg_rice',
        isBestSeller: true,
      },
    ],
  },
  {
    slug: 'rice-and-indian-meals',
    name: 'RICE & INDIAN MEALS',
    description:
      'Fragrant biryanis, wok-tossed fried rice, South Indian comfort rice bowls, and accompaniments.',
    timingNotice: '',
    footerNotice: '',
    sortOrder: 3,
    items: [
      {
        name: 'Veg Fried Rice',
        slug: 'veg-fried-rice',
        price: 190,
        description:
          'Fluffy long-grain rice wok-tossed with crisp carrots, beans, spring onions, and light soy.',
        vegType: 'veg',
        illustrationKey: 'fried_rice',
      },
      {
        name: 'Veg Pulao',
        slug: 'veg-pulao',
        price: 210,
        description:
          'Whole-spice infused basmati rice cooked with garden vegetables and aromatic ghee.',
        vegType: 'veg',
        illustrationKey: 'pulao',
      },
      {
        name: 'Curd Rice',
        slug: 'curd-rice',
        price: 190,
        description:
          'Creamy South Indian yogurt rice tempered with mustard seeds, curry leaves, and ginger.',
        vegType: 'veg',
        illustrationKey: 'curd_rice',
        isPopular: true,
      },
      {
        name: 'Lemon Rice',
        slug: 'lemon-rice',
        price: 210,
        description:
          'Tangy turmeric rice tempered with roasted peanuts, curry leaves, and fresh lemon juice.',
        vegType: 'veg',
        illustrationKey: 'lemon_rice',
      },
      {
        name: 'Egg Fried Rice',
        slug: 'egg-fried-rice',
        price: 210,
        description:
          'Wok-seared basmati rice tossed with scrambled eggs, spring onions, and cracked pepper.',
        vegType: 'egg',
        illustrationKey: 'egg_fried_rice',
        isPopular: true,
      },
      {
        name: 'Veg Biryani',
        slug: 'veg-biryani',
        price: 230,
        description:
          'Layered saffron basmati rice slow-cooked with spiced vegetables, mint, and caramelized onions.',
        vegType: 'veg',
        illustrationKey: 'biryani_veg',
        isBestSeller: true,
      },
      {
        name: 'Egg Biryani',
        slug: 'egg-biryani',
        price: 240,
        description:
          'Fragrant spiced biryani layered with masala-coated eggs, fried onions, and fresh herbs.',
        vegType: 'egg',
        illustrationKey: 'biryani_egg',
        isBestSeller: true,
      },
      {
        name: 'Steam Rice',
        slug: 'steam-rice',
        price: 40,
        description:
          'Fluffy, freshly steamed plain white rice available in Half (₹40) or Full (₹70) portion.',
        vegType: 'veg',
        illustrationKey: 'steam_rice',
        options: [
          { optionGroup: 'Portion', label: 'Half (₹40)', price: 40, isDefault: true },
          { optionGroup: 'Portion', label: 'Full (₹70)', price: 70 },
        ],
      },
      {
        name: 'Curd',
        slug: 'curd',
        price: 40,
        description:
          'Cool, fresh homemade plain yogurt available in Half (₹40) or Full (₹70) portion.',
        vegType: 'veg',
        illustrationKey: 'curd_bowl',
        options: [
          { optionGroup: 'Portion', label: 'Half (₹40)', price: 40, isDefault: true },
          { optionGroup: 'Portion', label: 'Full (₹70)', price: 70 },
        ],
      },
      {
        name: 'Mix Raita',
        slug: 'mix-raita',
        price: 40,
        description:
          'Chilled yogurt whisked with finely diced cucumber, tomato, onion, and roasted cumin.',
        vegType: 'veg',
        illustrationKey: 'raita',
        options: [
          { optionGroup: 'Portion', label: 'Half (₹40)', price: 40, isDefault: true },
          { optionGroup: 'Portion', label: 'Full (₹70)', price: 70 },
        ],
      },
      {
        name: 'Butter Roti',
        slug: 'butter-roti',
        price: 15,
        description: 'Soft whole-wheat tawa roti brushed lightly with melted butter.',
        vegType: 'veg',
        illustrationKey: 'roti',
      },
    ],
  },
  {
    slug: 'beverages',
    name: 'BEVERAGES',
    description:
      'Authentic filter coffee, brewed teas, chilled shakes, coolers, and fresh pressed juices.',
    timingNotice: '',
    footerNotice: '',
    sortOrder: 4,
    items: [
      {
        name: 'Tea / Coffee',
        slug: 'tea-coffee',
        price: 30,
        description: 'Freshly brewed hot masala tea or classic cafe coffee.',
        vegType: 'veg',
        illustrationKey: 'tea_coffee',
        isPopular: true,
        options: [
          { optionGroup: 'Choice', label: 'Hot Tea', price: 30, isDefault: true },
          { optionGroup: 'Choice', label: 'Hot Coffee', price: 30 },
        ],
      },
      {
        name: 'Filter Coffee',
        slug: 'filter-coffee',
        price: 50,
        description:
          'Traditional South Indian decoction filter coffee frothed with creamy hot milk.',
        vegType: 'veg',
        illustrationKey: 'filter_coffee',
        isBestSeller: true,
        isPopular: true,
      },
      {
        name: 'Tea With Butter Toast',
        slug: 'tea-with-butter-toast',
        price: 50,
        description:
          'Crisp golden buttered toast paired with a steaming cup of brewed Indian chai.',
        vegType: 'veg',
        illustrationKey: 'tea_toast',
      },
      {
        name: 'Cold Coffee',
        slug: 'cold-coffee',
        price: 70,
        description:
          'Chilled, velvety blended iced coffee topped with rich foam and cocoa dusting.',
        vegType: 'veg',
        illustrationKey: 'cold_coffee',
        isBestSeller: true,
      },
      {
        name: 'Ice Tea',
        slug: 'ice-tea',
        price: 90,
        description:
          'Refreshing chilled brewed lemon iced tea served over ice with mint.',
        vegType: 'veg',
        illustrationKey: 'ice_tea',
      },
      {
        name: 'Mojito',
        slug: 'mojito',
        price: 90,
        description:
          'Sparkling virgin lime-and-mint cooler crushed with fresh mint leaves and ice.',
        vegType: 'veg',
        illustrationKey: 'mojito',
        isPopular: true,
      },
      {
        name: 'Fruit Punch',
        slug: 'fruit-punch',
        price: 90,
        description:
          'Vibrant tropical blend of chilled seasonal fruit juices served over crushed ice.',
        vegType: 'veg',
        illustrationKey: 'fruit_punch',
      },
      {
        name: 'Butter Milk',
        slug: 'butter-milk',
        price: 50,
        description:
          'Cool spiced chaas whisked with roasted cumin, fresh coriander, and ginger.',
        vegType: 'veg',
        illustrationKey: 'buttermilk',
      },
      {
        name: 'Sweet / Salted Lassi',
        slug: 'sweet-salted-lassi',
        price: 80,
        description:
          'Thick, creamy churned yogurt lassi prepared either Sweet or Salted to your taste.',
        vegType: 'veg',
        illustrationKey: 'lassi',
        options: [
          { optionGroup: 'Taste', label: 'Sweet', price: 80, isDefault: true },
          { optionGroup: 'Taste', label: 'Salted', price: 80 },
        ],
      },
      {
        name: 'Soft Drink (250ml)',
        slug: 'soft-drink-250ml',
        price: 25,
        description: 'Chilled 250ml bottled carbonated beverage.',
        vegType: 'veg',
        illustrationKey: 'soft_drink',
      },
      {
        name: 'Fresh Lime Water Sweet / Salted',
        slug: 'fresh-lime-water',
        price: 40,
        description:
          'Freshly squeezed nimbu pani served chilled in your choice of Sweet or Salted.',
        vegType: 'veg',
        illustrationKey: 'lime_water',
        options: [
          { optionGroup: 'Taste', label: 'Sweet', price: 40, isDefault: true },
          { optionGroup: 'Taste', label: 'Salted', price: 40 },
        ],
      },
      {
        name: 'Fresh Lime Soda Sweet / Salted',
        slug: 'fresh-lime-soda',
        price: 50,
        description:
          'Sparkling fresh lime soda served chilled in Sweet or Salted preparation.',
        vegType: 'veg',
        illustrationKey: 'lime_soda',
        isPopular: true,
        options: [
          { optionGroup: 'Taste', label: 'Sweet', price: 50, isDefault: true },
          { optionGroup: 'Taste', label: 'Salted', price: 50 },
        ],
      },
      {
        name: 'Mineral Water',
        slug: 'mineral-water',
        price: 25,
        description: 'Sealed chilled 1L mineral water bottle.',
        vegType: 'veg',
        illustrationKey: 'mineral_water',
      },
      {
        name: 'Banana Shake',
        slug: 'banana-shake',
        price: 120,
        description:
          'Thick, creamy fresh ripe banana milkshake blended smooth and chilled.',
        vegType: 'veg',
        illustrationKey: 'banana_shake',
      },
      {
        name: 'Carrot Beetroot Juice',
        slug: 'carrot-beetroot-juice',
        price: 120,
        description:
          'Freshly pressed nutrient-rich carrot and beetroot wellness juice.',
        vegType: 'veg',
        illustrationKey: 'carrot_juice',
      },
    ],
  },
];

export const VERIFIED_DISH_PHOTOS: Record<string, string> = {
  'masala-dosa': '/src/assets/images/showcase_snacks_dosa_1796896819338.jpg',
  'idly-sambhar': '/src/assets/images/dish_idly_sambhar_1796901790989.jpg',
  'aloo-paratha': '/src/assets/images/dish_aloo_paratha_1796901789846.jpg',
  'dal-tadka-with-rice-and-roti': '/src/assets/images/dish_dal_tadka_combo_1796901789221.jpg',
  'paneer-masala-with-roti': '/src/assets/images/dish_paneer_masala_combo_1796901791414.jpg',
  'veg-biryani': '/src/assets/images/dish_veg_biryani_1796901791261.jpg',
  'egg-biryani': '/src/assets/images/showcase_rice_biryani_1796896819898.jpg',
  'filter-coffee': '/src/assets/images/dish_filter_coffee_1796901793293.jpg',
};

let nextItemId = 1;
let nextOptionId = 1;

export const DEFAULT_MENU_CATEGORIES: FoodCategory[] = RAW_MENU_DATA.map((cat, catIdx) => {
  const categoryId = catIdx + 1;
  return {
    id: categoryId,
    slug: cat.slug,
    name: cat.name,
    description: cat.description,
    timingNotice: cat.timingNotice,
    footerNotice: cat.footerNotice,
    sortOrder: cat.sortOrder,
    isActive: true,
    items: cat.items.map((item, itemIdx) => {
      const itemId = nextItemId++;
      return {
        id: itemId,
        categoryId,
        categoryName: cat.name,
        categorySlug: cat.slug,
        name: item.name,
        slug: item.slug,
        description: item.description,
        price: item.price,
        imageUrl: VERIFIED_DISH_PHOTOS[item.slug] || '',
        illustrationKey: item.illustrationKey,
        vegType: item.vegType,
        isAvailable: true,
        isPopular: Boolean(item.isPopular),
        isBestSeller: Boolean(item.isBestSeller),
        sortOrder: itemIdx + 1,
        options: (item.options || []).map((opt, optIdx) => ({
          id: nextOptionId++,
          foodItemId: itemId,
          optionGroup: opt.optionGroup,
          label: opt.label,
          price: opt.price,
          isDefault: Boolean(opt.isDefault),
          sortOrder: optIdx + 1,
        })),
      };
    }),
  };
});
