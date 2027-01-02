export type UserRole = 'customer' | 'admin';

export type OrderStatus =
  | 'awaiting_payment'
  | 'processing'
  | 'packed'
  | 'shipped'
  | 'completed'
  | 'cancelled';

export type PaymentStatus =
  | 'unpaid'
  | 'pending_verification'
  | 'paid'
  | 'cancelled';

export type DeliveryMethod = 'courier' | 'pickup';
export type PaymentMethodType = 'bank_transfer' | 'qris' | 'cod';

export interface Profile {
  id: string;
  full_name: string;
  username: string | null;
  email: string;
  whatsapp: string | null;
  address: string | null;
  role: UserRole;
  created_at: string;
  updated_at: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  created_at: string;
}

export interface ProductVariant {
  id: string;
  product_id: string;
  name: string;
  unit_label: string;
  stock_multiplier: number;
  sell_price: number;
  cost_price: number;
  is_active: boolean;
  created_at: string;
}

export interface Product {
  id: string;
  category_id: string;
  name: string;
  slug: string;
  description: string | null;
  image_url: string | null;
  unit: string;
  sell_price: number;
  cost_price: number;
  stock: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  category?: Category | null;
  variants?: ProductVariant[];
}

export interface PaymentMethod {
  id: string;
  name: string;
  type: PaymentMethodType;
  account_number: string | null;
  account_name: string | null;
  qris_image_url: string | null;
  instructions: string | null;
  is_active: boolean;
  created_at: string;
}

export interface StoreSettings {
  id: number;
  store_name: string;
  logo_url: string | null;
  admin_whatsapp: string;
  shipping_fee: number;
  store_address?: string | null;
  store_lat?: number | null;
  store_lng?: number | null;
  shipping_per_km?: number;
  shipping_min_fee?: number;
  low_stock_threshold: number;
  wa_template_admin: string;
  wa_template_customer: string;
  updated_at: string;
}

export interface Order {
  id: string;
  invoice_number: string;
  user_id: string;
  customer_name: string;
  customer_whatsapp: string;
  shipping_address: string;
  delivery_method: DeliveryMethod;
  shipping_fee: number;
  distance_km?: number | null;
  customer_lat?: number | null;
  customer_lng?: number | null;
  subtotal: number;
  total_amount: number;
  total_cost: number;
  payment_method_id: string | null;
  payment_method_name: string;
  payment_status: PaymentStatus;
  order_status: OrderStatus;
  courier_name: string | null;
  tracking_number: string | null;
  notes: string | null;
  stock_restored: boolean;
  created_at: string;
  updated_at: string;
  items?: OrderItem[];
  payments?: Payment[];
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string;
  variant_id: string | null;
  product_name: string;
  variant_name: string | null;
  unit: string;
  quantity: number;
  stock_multiplier: number;
  sell_price: number;
  cost_price: number;
  subtotal: number;
}

export interface Payment {
  id: string;
  order_id: string;
  user_id: string;
  proof_image_url: string;
  sender_name: string | null;
  notes: string | null;
  status: 'pending' | 'verified' | 'rejected';
  verified_by: string | null;
  verified_at: string | null;
  created_at: string;
}

export interface Expense {
  id: string;
  title: string;
  category: string;
  amount: number;
  expense_date: string;
  notes: string | null;
  created_by: string | null;
  created_at: string;
}

export interface CartItem {
  productId: string;
  variantId: string | null;
  name: string;
  variantName: string | null;
  unit: string;
  price: number;
  stockMultiplier: number;
  maxStock: number;
  imageUrl: string | null;
  quantity: number;
}
