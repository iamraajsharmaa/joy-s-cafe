export type PageRoute =
  | 'home'
  | 'menu'
  | 'about'
  | 'gallery'
  | 'contact'
  | 'wifi'
  | 'feedback'
  | 'orders'
  | 'rewards'
  | 'cart'
  | 'admin-login'
  | 'admin-dashboard';

export interface FoodItemOption {
  id: number;
  foodItemId: number;
  optionGroup: string;
  label: string;
  price: number;
  isDefault: boolean;
  sortOrder: number;
}

export interface FoodItem {
  id: number;
  categoryId: number;
  categoryName?: string;
  categorySlug?: string;
  name: string;
  slug: string;
  description: string;
  price: number;
  imageUrl: string;
  illustrationKey: string;
  vegType: 'veg' | 'egg' | 'non_veg';
  isAvailable: boolean;
  isPopular: boolean;
  isBestSeller: boolean;
  sortOrder: number;
  options: FoodItemOption[];
}

export interface FoodCategory {
  id: number;
  slug: string;
  name: string;
  description: string;
  timingNotice: string;
  footerNotice: string;
  sortOrder: number;
  isActive: boolean;
  items: FoodItem[];
}

export interface CartEntry {
  key: string; // `${foodItemId}:${optionId || 'base'}`
  foodItemId: number;
  optionId: number | null;
  name: string;
  optionLabel: string;
  unitPrice: number;
  quantity: number;
  vegType: 'veg' | 'egg' | 'non_veg';
  imageUrl: string;
  illustrationKey: string;
}

export interface OrderItem {
  id: number;
  orderId: number;
  foodItemId: number | null;
  foodName: string;
  optionLabel: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export type OrderStatus =
  | 'Pending Acceptance'
  | 'Accepted'
  | 'Preparing'
  | 'Ready'
  | 'Completed'
  | 'Rejected'
  | 'Cancelled';

export type PaymentStatus = 'Unpaid' | 'Paid' | 'Refunded';

export interface OrderHistoryEntry {
  status: string;
  changedBy: string;
  note?: string;
  timestamp: string;
}

export interface OrderRecord {
  id: number;
  orderNumber: string;
  customerId: number | null;
  customerName: string;
  customerPhone: string;
  orderType: 'dine_in' | 'takeaway' | 'delivery';
  tableNumber: string;
  deliveryAddress: string;
  specialInstructions: string;
  subtotal: number;
  discountAmount: number;
  loyaltyPointsRedeemed: number;
  totalAmount: number;
  paymentMethod: string;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  loyaltyPointsCredited: boolean;
  whatsappOptIn?: boolean;
  idempotencyKey?: string;
  statusHistory?: OrderHistoryEntry[];
  acceptedAt?: string;
  rejectedAt?: string;
  rejectionReason?: string;
  createdAt: string;
  updatedAt: string;
  items: OrderItem[];
}

export interface LoyaltyReward {
  id: string;
  title: string;
  description: string;
  pointsRequired: number;
  discountAmount: number;
  isActive: boolean;
}

export type InstagramCardTemplate = 'burgundy-luxury' | 'minimal-aesthetic' | 'food-lover';

export interface PublicWifiInfo {
  isEnabled: boolean;
  ssid: string;
  password: string;
  securityType: 'WPA' | 'WPA2' | 'WPA3' | 'nopass';
  qrVersion: number;
}

export interface GalleryImageEntry {
  id: number;
  title: string;
  category: string;
  imageUrl: string;
  caption: string;
  sortOrder: number;
  isActive: boolean;
  createdAt?: string;
}

export interface PublicInstagramCardSettings {
  isEnabled: boolean;
  instagramUsername: string;
  tagline: string;
  thankYouMessage: string;
  locationText: string;
  logoUrl: string;
  backgroundUrls: string[];
  enabledTemplates: InstagramCardTemplate[];
}

export interface PublicCafeSettings {
  cafeName: string;
  logoUrl: string;
  heroImageUrl: string;
  aboutImageUrl: string;
  contactNumber: string;
  whatsappNumber: string;
  address: string;
  googleMapsUrl: string;
  openingHours: string;
  snacksTiming: string;
  ordersPaused: boolean;
  pauseMessage: string;
  dineInEnabled: boolean;
  takeawayEnabled: boolean;
  deliveryEnabled: boolean;
  guestCheckoutEnabled: boolean;
  loyaltyEarnPerRupees: number;
  loyaltyPointsPerUnit: number;
  loyaltyRedemptionRupeesPerPoint: number;
  loyaltyMinRedeemPoints: number;
  loyaltyRewards: LoyaltyReward[];
  waConfigured: boolean;
  wifi: PublicWifiInfo;
  instagramCard: PublicInstagramCardSettings;
}

export interface CustomerSession {
  token: string;
  id: number | null;
  name: string;
  phone: string;
  email: string;
  pointsBalance: number;
}

export interface AdminSession {
  token: string;
  id: number;
  displayName: string;
  username: string;
  email: string;
}

export interface FeedbackEntry {
  id: number;
  orderId?: number | null;
  customerName: string;
  customerPhone?: string;
  overallRating: number;
  foodRating: number;
  serviceRating: number;
  staffRating: number;
  comment: string;
  status?: 'pending' | 'approved' | 'rejected';
  adminReply?: string;
  repliedAt?: string | null;
  createdAt: string;
}
