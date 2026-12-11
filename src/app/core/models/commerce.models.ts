export interface ProductVariant {
  id: string;
  name: string;
  label: string;
  priceDelta?: number;
  available: boolean;
}

export interface Product {
  id: number;
  slug: string;
  name: string;
  category: string;
  subcategory: string | null;
  price: number;
  originalPrice?: number;
  description: string;
  ingredients?: string;
  usage?: string;
  image: string | null;
  gallery: string[];
  badge?: string;
  rating: number;
  reviewCount: number;
  stock: number;
  variants: ProductVariant[];
  concerns: string[];
  isFeatured?: boolean;
  isNew?: boolean;
}

export interface Category {
  name: string;
  slug: string;
  image: string | null;
  subcategories: string[];
}

export interface Concern {
  id: number;
  name: string;
  slug: string;
  image: string | null;
  description: string | null;
  productCount: number;
}

export interface CartItem {
  product: Product;
  variant: ProductVariant;
  quantity: number;
  lineTotal: number;
}

export interface CheckoutDetails {
  fullName: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  state: string;
  pinCode: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
}

export interface ApiErrorResponse {
  success: false;
  message: string;
  errors?: Array<{ field: string; message: string }>;
}

export interface Customer {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  role: 'customer' | 'admin' | 'staff';
}

export interface AuthResult {
  user: Customer;
  accessToken: string;
}

export interface CartSnapshot {
  cartId: number;
  items: CartItem[];
  itemCount: number;
  subtotal: number;
}

export interface Address extends Omit<CheckoutDetails, 'email'> {
  id: number;
  email: string | null;
  isDefault: boolean;
}

export interface OrderItem {
  productId: number;
  variantId: number | string;
  productName: string;
  variantName: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface Order {
  id: number;
  orderNumber: string;
  status: 'received' | 'processing' | 'shipped' | 'delivered' | 'cancelled';
  fullName: string;
  phone: string;
  email: string | null;
  address: string;
  city: string;
  state: string;
  pinCode: string;
  subtotal: number;
  deliveryCharge: number;
  total: number;
  whatsappUrl: string;
  createdAt: string;
  items: OrderItem[];
}

export interface OrderSummary {
  id: number;
  orderNumber: string;
  status: Order['status'];
  subtotal: number;
  deliveryCharge: number;
  total: number;
  createdAt: string;
  items: Array<
    Pick<OrderItem, 'productName' | 'variantName' | 'unitPrice' | 'quantity' | 'lineTotal'>
  >;
}

export interface HomepageBanner {
  id: number;
  title: string;
  subtitle: string | null;
  image: string | null;
  linkUrl: string | null;
  sortOrder: number;
}

export interface ExternalCatalogue {
  id: number;
  name: string;
  url: string;
  isActive: boolean;
  sortOrder: number;
}

export interface StoreSettings {
  featuredPromotion?: { productSlug: string; image: string } | null;
  announcement: string;
  whatsappNumber: string;
  deliveryCharge: number;
  freeDeliveryMinimum: number;
}
