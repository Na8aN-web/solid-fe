// src/services/cart/types.ts
// The UI's view of a cart: built from the API's { items, itemCount, subtotal }
// by normalizeCart, every amount in naira.

export interface CartItem {
  product: {
    _id: string;
    id: string;
    name: string;
    partNumber?: string;
    image: string;
    images: string[];
    brand?: { _id: string; name: string };
    category?: { _id: string; name: string };
    stockStatus: string;
    salesPrice: number;
    displayPrice: number;
    regularPrice?: number;
    discount?: number;
    minOrderQuantity?: number;
    [key: string]: any;
  };
  quantity: number;
  /** What an order charges per unit (the bulk tier reached, for bulk buyers). */
  unitPrice: number;
  totalPrice: number;
}

export interface Cart {
  products: CartItem[];
  itemCount: number;
  /** Same as subtotal. */
  total: number;
  subtotal: number;
}

export interface cartState {
  cart: Cart | null;
  loading: boolean;
  error: string | null;
}
