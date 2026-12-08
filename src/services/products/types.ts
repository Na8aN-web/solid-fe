// Product cards and products, as normalizeProduct returns them: every amount
// in naira, plus the older field names the UI still reads (categoryName,
// brandName, rating, numReviews, images, price, stock).

export interface NamedRef {
  _id: string;
  name: string;
}

export interface Fitment {
  maker: NamedRef;
  model: NamedRef;
  engine?: NamedRef;
  yearFrom: number;
  yearTo: number;
}

export interface Product {
  _id: string;
  name: string;
  partNumber?: string;
  image: string;
  images: string[];
  /** The caller's price: the first bulk tier for tiered-price buyers, else salesPrice. */
  displayPrice: number;
  regularPrice: number;
  salesPrice: number;
  discount: number;
  discountPrice: number;
  averageRating: number;
  numOfReviews: number;
  stockStatus: "In Stock" | "Out of Stock" | string;
  minOrderQuantity?: number;
  category?: NamedRef;
  brand?: NamedRef;
  createdBy?: string;

  // Full product only (GET /products/:id)
  briefDescription?: string;
  fullDescription?: string;
  department?: NamedRef;
  vehicleType?: NamedRef;
  fitments?: Fitment[];
  weight?: number;
  packageSize?: { length?: number; width?: number; height?: number };
  material?: string;
  quantityInStock?: number;
  units?: string;
  tieredPricingType?: "Fixed" | "Dynamic";
  tieredPricing?: { quantity: number; price: number }[];
  isFeatured?: boolean;
  isNewArrival?: boolean;
  isDealOfTheDay?: boolean;
  listingStatus?: "draft" | "pending" | "published" | "rejected";
  rejectionReason?: string;
  archivedAt?: string;
  createdAt?: string;
  updatedAt?: string;

  // Aliases added by normalizeProduct
  categoryName?: string;
  brandName?: string;
  rating: number;
  numReviews: number;
  price: number;
  stock?: number;
  favorite?: boolean;
  [key: string]: any;
}

/** Home page lists (new, featured, deals, top) are product cards too. */
export type NewProduct = Product;

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  hasMore: boolean;
  totalPages: number;
}

/** What GET /products' meta.filters offers for filter menus. */
export interface ProductFilterOptions {
  categories: NamedRef[];
  brands: NamedRef[];
  departments: NamedRef[];
  vehicleTypes: NamedRef[];
  makers: NamedRef[];
  models: NamedRef[];
  engines: NamedRef[];
  years: { min: number; max: number };
  /** In kobo, as the API sends it. */
  price: { min: number; max: number };
}

export interface ProductsResponse {
  products: Product[];
  pagination: PaginationMeta;
  filters?: ProductFilterOptions;
}

export interface ProductState {
  products: Product[];
  newArrivals: NewProduct[];
  featuredProducts: NewProduct[];
  dealsOfTheDay: NewProduct[];
  relatedProducts: Product[];
  product: Product | null;
  loading: boolean;
  error: string | null;
  currentPage: number;
  itemsPerPage: number;
  totalProducts: number;
  filters: {
    category: string[];
    maker: string[];
    model: string[];
    year: string[];
    minPrice: number;
    maxPrice: number;
  };
  sortBy: string;
  availableFilters: ProductFilterOptions | null;
}

export interface SearchProductsQuery {
  name?: string;
  page?: number;
  limit?: number;
}
