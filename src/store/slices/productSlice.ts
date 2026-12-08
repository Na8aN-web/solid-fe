// src/store/slices/productSlice.ts
import {
  createSlice,
  createAsyncThunk,
  PayloadAction,
} from "@reduxjs/toolkit";
import axiosInstance, { getApiErrorMessage } from "../../services/api/axios";
import { normalizeProduct, normalizeProducts, toKobo } from "../../services/api/normalize";
import {
  Product,
  ProductsResponse,
  ProductState,
  NewProduct,
  SearchProductsQuery,
} from "../../services/products/types";

const initialState: ProductState = {
  products: [],
  product: null,
  newArrivals: [],
  featuredProducts: [],
  dealsOfTheDay: [],
  relatedProducts: [],
  loading: false,
  error: null,
  currentPage: 1,
  itemsPerPage: 16,
  totalProducts: 0,
  filters: {
    category: [],
    maker: [],
    model: [],
    year: [],
    minPrice: 0,
    maxPrice: 100000,
  },
  sortBy: "",
  availableFilters: null,
};

// ---------- helpers ----------

/** The UI's sort keys, as the API's `sort` values. */
const SORT_MAP: Record<string, string> = {
  "name-asc": "name",
  "name-desc": "-name",
  "price-asc": "price",
  "price-desc": "-price",
  "rating-desc": "-rating",
  "rating-asc": "rating",
  newest: "-createdAt",
  oldest: "createdAt",
};
const API_SORTS = new Set([
  "-createdAt", "createdAt", "price", "-price", "rating", "-rating", "name", "-name", "relevance",
]);
const toApiSort = (sort?: string, hasQuery = false): string | undefined => {
  if (!sort) return undefined;
  const mapped = SORT_MAP[sort] ?? sort;
  if (!API_SORTS.has(mapped)) return undefined;
  if (mapped === "relevance" && !hasQuery) return undefined;
  return mapped;
};

export interface ProductListFilters {
  q?: string;
  categories?: string[];
  brands?: string[];
  vehicleTypes?: string[];
  departments?: string[];
  makers?: string[];
  models?: string[];
  engines?: string[];
  year?: number;
  rating?: number;
  /** Naira. */
  minPrice?: number;
  /** Naira. */
  maxPrice?: number;
  stockStatus?: "In Stock" | "Out of Stock";
  seller?: string;
  page?: number;
  limit?: number;
  sortBy?: string;
}

const buildListParams = (
  filters: ProductListFilters,
  page: number,
  limit: number
): URLSearchParams => {
  const params = new URLSearchParams();
  params.append("page", String(page));
  params.append("limit", String(Math.min(Math.max(limit, 1), 100)));
  const q = filters.q?.trim();
  if (q && q.length >= 2) params.append("q", q);
  const sort = toApiSort(filters.sortBy, !!q);
  if (sort) params.append("sort", sort);
  const lists: [string, string[] | undefined][] = [
    ["category", filters.categories],
    ["brand", filters.brands],
    ["vehicleType", filters.vehicleTypes],
    ["department", filters.departments],
    ["maker", filters.makers],
    ["model", filters.models],
    ["engine", filters.engines],
  ];
  for (const [key, values] of lists) {
    if (values && values.length > 0) params.append(key, values.join(","));
  }
  if (filters.year) params.append("year", String(filters.year));
  if (filters.rating) params.append("rating", String(filters.rating));
  if (filters.minPrice !== undefined && filters.minPrice > 0) {
    params.append("minPrice", String(toKobo(filters.minPrice)));
  }
  if (filters.maxPrice !== undefined && filters.maxPrice > 0) {
    params.append("maxPrice", String(toKobo(filters.maxPrice)));
  }
  if (filters.stockStatus) params.append("stockStatus", filters.stockStatus);
  if (filters.seller) params.append("seller", filters.seller);
  return params;
};

/** A paginated product list from the API, cards normalized. */
const toProductsResponse = (response: any): ProductsResponse => {
  const pagination = response.meta?.pagination;
  return {
    products: normalizeProducts<Product>(response.data),
    pagination: pagination ?? {
      page: 1,
      limit: Array.isArray(response.data) ? response.data.length : 0,
      total: Array.isArray(response.data) ? response.data.length : 0,
      totalPages: 1,
      hasMore: false,
    },
    filters: response.meta?.filters,
  };
};

// ---------- thunks ----------

/** GET /products: the catalog (products on sale), with filters and search. */
export const fetchProducts = createAsyncThunk<
  ProductsResponse,
  ProductListFilters | void,
  { rejectValue: string }
>("products/fetchProducts", async (filters, { rejectWithValue, getState }) => {
  try {
    const state = getState() as { products: ProductState };
    const f = filters || {};
    const params = buildListParams(
      { ...f, sortBy: f.sortBy ?? state.products.sortBy },
      f.page || state.products.currentPage,
      f.limit || state.products.itemsPerPage
    );
    const response = await axiosInstance.get(`/products?${params.toString()}`);
    return toProductsResponse(response);
  } catch (error: any) {
    return rejectWithValue(getApiErrorMessage(error, "Failed to fetch products"));
  }
});

/** Search: GET /products?q= (words in any order, part numbers). */
export const searchProducts = createAsyncThunk<
  ProductsResponse,
  SearchProductsQuery & ProductListFilters,
  { rejectValue: string }
>("products/search", async ({ name, ...filters }, { dispatch, rejectWithValue }) => {
  const result = await dispatch(fetchProducts({ ...filters, q: name ?? filters.q }));
  if (fetchProducts.fulfilled.match(result)) return result.payload;
  return rejectWithValue((result.payload as string) || "Failed to search products");
});

export const fetchProductById = createAsyncThunk<
  { product: Product },
  string,
  { rejectValue: string }
>("product/fetchById", async (id, { rejectWithValue }) => {
  try {
    const response = await axiosInstance.get(`/products/${id}`);
    return { product: normalizeProduct<Product>(response.data) };
  } catch (error: any) {
    return rejectWithValue(getApiErrorMessage(error, "Failed to fetch product"));
  }
});

export const fetchRelatedProducts = createAsyncThunk<Product[], string, { rejectValue: string }>(
  "products/fetchRelated",
  async (productId, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.get(`/products/related/${productId}`);
      return normalizeProducts<Product>(response.data);
    } catch (error: any) {
      return rejectWithValue(getApiErrorMessage(error, "Failed to fetch related products"));
    }
  }
);

export const fetchProductCount = createAsyncThunk<number, void, { rejectValue: string }>(
  "products/fetchProductCount",
  async (_, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.get<{ count: number }>("/products/count");
      return response.data.count;
    } catch (error: any) {
      return rejectWithValue(getApiErrorMessage(error, "Failed to fetch product count"));
    }
  }
);

const shortList = (name: string, path: string, fallback: string) =>
  createAsyncThunk<NewProduct[], number | void, { rejectValue: string }>(
    `products/${name}`,
    async (limit, { rejectWithValue }) => {
      try {
        const response = await axiosInstance.get(path, {
          params: limit ? { limit } : undefined,
        });
        return normalizeProducts<NewProduct>(response.data);
      } catch (error: any) {
        return rejectWithValue(getApiErrorMessage(error, fallback));
      }
    }
  );

export const newProducts = shortList("newProducts", "/products/new", "Failed to fetch new products");
export const featuredProducts = shortList("featuredProducts", "/products/featured", "Failed to fetch featured products");
export const dealsOfTheDay = shortList("dealsOfTheDay", "/products/deals", "Failed to fetch deals");
export const topRatedProducts = shortList("topRatedProducts", "/products/top", "Failed to fetch top products");

export const fetchProductsByCategory = createAsyncThunk<
  ProductsResponse,
  { categoryId: string; page?: number; limit?: number },
  { rejectValue: string }
>("products/fetchByCategory", async ({ categoryId, page, limit }, { dispatch, rejectWithValue }) => {
  const result = await dispatch(fetchProducts({ categories: [categoryId], page, limit }));
  if (fetchProducts.fulfilled.match(result)) return result.payload;
  return rejectWithValue((result.payload as string) || "Failed to fetch products by category");
});

/** A brand's products, by the brand's id. */
export const fetchProductsByBrand = createAsyncThunk<ProductsResponse, string, { rejectValue: string }>(
  "products/fetchByBrand",
  async (brandId, { dispatch, rejectWithValue }) => {
    const result = await dispatch(fetchProducts({ brands: [brandId] }));
    if (fetchProducts.fulfilled.match(result)) return result.payload;
    return rejectWithValue((result.payload as string) || "Failed to fetch products by brand");
  }
);

const productSlice = createSlice({
  name: "products",
  initialState,
  reducers: {
    setCurrentPage: (state, action: PayloadAction<number>) => {
      state.currentPage = action.payload;
    },
    setItemsPerPage: (state, action: PayloadAction<number>) => {
      state.itemsPerPage = action.payload;
      state.currentPage = 1; // Reset to first page when changing items per page
    },
    setSortBy: (state, action: PayloadAction<string>) => {
      state.sortBy = action.payload;
    },
    toggleFavorite: (state, action: PayloadAction<string>) => {
      const product = state.products.find((p) => p._id === action.payload);
      if (product) {
        product.favorite = !product.favorite;
      }
    },
    addFilter: (
      state,
      action: PayloadAction<{ key: keyof typeof state.filters; value: string }>
    ) => {
      const { key, value } = action.payload;
      if (Array.isArray(state.filters[key])) {
        const filterArray = state.filters[key] as string[];
        if (!filterArray.includes(value)) {
          filterArray.push(value);
        }
      }
    },
    removeFilter: (
      state,
      action: PayloadAction<{
        key: "category" | "maker" | "model" | "year";
        value: string;
      }>
    ) => {
      const { key, value } = action.payload;
      state.filters[key] = state.filters[key].filter((v) => v !== value);
    },
    setPriceRange: (
      state,
      action: PayloadAction<{ min: number; max: number }>
    ) => {
      state.filters.minPrice = action.payload.min;
      state.filters.maxPrice = action.payload.max;
    },
    clearFilters: (state) => {
      state.filters = {
        category: [],
        maker: [],
        model: [],
        year: [],
        minPrice: 0,
        maxPrice: 100000,
      };
    },
  },
  extraReducers: (builder) => {
    builder.addCase(fetchProducts.pending, (state) => {
      state.loading = true;
      state.error = null;
    });
    builder.addCase(fetchProducts.fulfilled, (state, action) => {
      state.loading = false;
      state.products = action.payload.products;
      state.totalProducts = action.payload.pagination.total;
      if (action.payload.filters) state.availableFilters = action.payload.filters;
    });
    builder.addCase(fetchProducts.rejected, (state, action) => {
      state.loading = false;
      state.error = action.payload as string;
    });
    builder.addCase(fetchProductCount.fulfilled, (state, action) => {
      state.totalProducts = action.payload;
    });
    builder.addCase(fetchProductCount.rejected, (state, action) => {
      state.error = action.payload as string;
    });
    builder.addCase(fetchProductById.pending, (state) => {
      state.loading = true;
      state.error = null;
    });

    builder.addCase(fetchProductById.fulfilled, (state, action) => {
      state.loading = false;
      state.product = action.payload.product;
    });

    builder.addCase(fetchProductById.rejected, (state, action) => {
      state.loading = false;
      state.error = action.payload as string;
    });

    builder.addCase(newProducts.pending, (state) => {
      state.loading = true;
      state.error = null;
    });

    builder.addCase(newProducts.fulfilled, (state, action) => {
      state.loading = false;
      state.newArrivals = action.payload;
    });

    builder.addCase(newProducts.rejected, (state, action) => {
      state.loading = false;
      state.error = action.payload as string;
    });

    builder.addCase(featuredProducts.pending, (state) => {
      state.loading = true;
      state.error = null;
    });

    builder.addCase(featuredProducts.fulfilled, (state, action) => {
      state.loading = false;
      state.featuredProducts = action.payload;
    });

    builder.addCase(featuredProducts.rejected, (state, action) => {
      state.loading = false;
      state.error = action.payload as string;
    });

    builder.addCase(fetchRelatedProducts.pending, (state) => {
      state.loading = true;
      state.error = null;
    });
    builder.addCase(fetchRelatedProducts.fulfilled, (state, action) => {
      state.loading = false;
      state.relatedProducts = action.payload;
    });
    builder.addCase(fetchRelatedProducts.rejected, (state, action) => {
      state.loading = false;
      state.error = action.payload as string;
    });

    builder.addCase(dealsOfTheDay.pending, (state) => {
      state.loading = true;
      state.error = null;
    });

    builder.addCase(dealsOfTheDay.fulfilled, (state, action) => {
      state.loading = false;
      state.dealsOfTheDay = action.payload;
    });

    builder.addCase(dealsOfTheDay.rejected, (state, action) => {
      state.loading = false;
      state.error = action.payload as string;
    });

    builder.addCase(fetchProductsByCategory.pending, (state) => {
      state.loading = true;
      state.error = null;
    });
    builder.addCase(fetchProductsByCategory.fulfilled, (state, action) => {
      state.loading = false;
      state.products = action.payload.products;
      state.totalProducts = action.payload.pagination.total;
    });
    builder.addCase(fetchProductsByCategory.rejected, (state, action) => {
      state.loading = false;
      state.error = action.payload as string;
    });

    builder.addCase(fetchProductsByBrand.pending, (state) => {
      state.loading = true;
      state.error = null;
    });
    builder.addCase(fetchProductsByBrand.fulfilled, (state, action) => {
      state.loading = false;
      state.products = action.payload.products;
      state.totalProducts = action.payload.pagination.total;
    });
    builder.addCase(fetchProductsByBrand.rejected, (state, action) => {
      state.loading = false;
      state.error = action.payload as string;
    });

    // NEW: Add case for search products
    builder.addCase(searchProducts.pending, (state) => {
      state.loading = true;
      state.error = null;
    });
    builder.addCase(searchProducts.fulfilled, (state, action) => {
      state.loading = false;
      state.products = action.payload.products;
      state.totalProducts = action.payload.pagination.total;
    });
    builder.addCase(searchProducts.rejected, (state, action) => {
      state.loading = false;
      state.error = action.payload as string;
    });
  },
});

export const {
  setCurrentPage,
  setItemsPerPage,
  setSortBy,
  toggleFavorite,
  addFilter,
  removeFilter,
  setPriceRange,
  clearFilters,
} = productSlice.actions;

export default productSlice.reducer;
