// src/services/wishlist/types.ts
// Wishlist products are product cards (see normalizeProduct), prices in naira.

export interface WishlistProduct {
  _id: string;
  name: string;
  partNumber?: string;
  image: string;
  images: string[];
  salesPrice: number;
  displayPrice: number;
  regularPrice?: number;
  discount?: number;
  discountPrice?: number;
  rating?: number;
  numReviews?: number;
  averageRating?: number;
  numOfReviews?: number;
  stockStatus?: string;
  brand?: { _id: string; name: string };
  category?: { _id: string; name: string };
  brandName?: string;
  categoryName?: string;
  minOrderQuantity?: number;
  [key: string]: any;
}

export interface Wishlist {
  products: WishlistProduct[];
}

export interface WishlistState {
  wishlist: Wishlist | null;
  loading: boolean;
  error: string | null;
}
