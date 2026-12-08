// src/store/slices/adminDashboardSlice.ts
import { createSlice, createAsyncThunk, PayloadAction } from "@reduxjs/toolkit";
import axiosInstance, {
  PaginationMeta,
  getApiErrorMessage,
} from "../../services/api/axios";
import {
  formatNaira,
  normalizeOrder,
  normalizeOrders,
  normalizeProduct,
  normalizeProducts,
  toKobo,
  toNaira,
} from "../../services/api/normalize";
import { ApiUser } from "../../services/auth/types";
import type { Product as CatalogProduct } from "../../services/products/types";

// Types
export interface DashboardMetrics {
  totalRevenue: number;
  totalCustomers: number;
  totalProducts: number;
  totalOrders: number;
  paidOrders: number;
  awaitingReview: {
    kycs: number;
    reviews: number;
    listings: number;
    refunds: number;
  };
  // The API gives no trends yet; kept at 0 for the cards.
  revenueChange: number;
  customersChange: number;
  productsChange: number;
  ordersChange: number;
}

// USER
export type User = ApiUser;

export type OrderStatus =
  | "Pending"
  | "Processing"
  | "Shipped"
  | "Delivered"
  | "Cancelled";

/** A row of the dashboard's "recent orders" table. */
export interface Order {
  id: string;
  product: string;
  buyer: string;
  orderId: string;
  amount: string;
  status: OrderStatus;
  productImage?: string;
  createdAt: string;
}

/** An order as normalizeOrder returns it: amounts in naira. */
export interface AdminOrder {
  _id: string;
  user: string;
  orderItems: Array<{
    _id: string;
    product: string;
    seller?: string;
    name: string;
    partNumber?: string;
    image?: string;
    quantity: number;
    price: number;
    fulfilmentStatus?: OrderStatus;
  }>;
  deliveryAddress?: string;
  deliveryAddressSnapshot?: {
    firstName?: string;
    lastName?: string;
    street?: string;
    city?: string;
    state?: string;
  };
  shippingFee?: number;
  itemsPrice?: number;
  discount?: number;
  totalAmount: number;
  coupon?: string;
  paymentStatus?: "pending" | "paid" | "failed" | "flagged" | "refunded";
  invoiceNumber?: string;
  expiresAt?: string;
  status: OrderStatus;
  createdAt: string;
}

export const getOrderBuyerName = (order: AdminOrder): string => {
  const snap = order.deliveryAddressSnapshot;
  const name = `${snap?.firstName ?? ""} ${snap?.lastName ?? ""}`.trim();
  return name || (order.user ? order.user.slice(-8).toUpperCase() : "—");
};

export const getOrderRef = (order: AdminOrder): string =>
  order.invoiceNumber || (order._id ? order._id.slice(-8).toUpperCase() : "—");

export interface LowStockProduct {
  id: string;
  name: string;
  currentStock: number;
  minStockLevel: number;
  stockPercentage: number;
}

/** Admin product rows: GET /products/manage, normalized. */
export type Product = CatalogProduct;

/**
 * The product form's values, prices in naira: addProduct and updateProduct
 * convert them to kobo and send multipart.
 */
export interface ProductFormValues {
  name?: string;
  briefDescription?: string;
  fullDescription?: string;
  partNumber?: string;
  category?: string;
  department?: string;
  brand?: string;
  vehicleType?: string;
  fitments?: {
    maker: string;
    model: string;
    engine?: string;
    yearFrom: number;
    yearTo: number;
  }[];
  weight?: number;
  packageSize?: { length?: number; width?: number; height?: number };
  material?: string;
  quantityInStock?: number;
  units?: string;
  sku?: string;
  minStock?: number;
  regularPrice?: number;
  salesPrice?: number;
  discount?: number;
  minOrderQuantity?: number;
  tieredPricingType?: "Fixed" | "Dynamic";
  tieredPricing?: { quantity: number; price: number }[];
  isFeatured?: boolean;
  isNewArrival?: boolean;
  isDealOfTheDay?: boolean;
  draft?: boolean;
}

export interface ProductSubmission {
  values: ProductFormValues;
  /** New images (up to 5 in all). */
  images?: File[];
  /** On update: the current image URLs to keep, in order. */
  keepImages?: string[];
}

const PRICE_FIELDS = ["regularPrice", "salesPrice"] as const;

/** Naira form values → the API's multipart body (kobo, JSON for arrays). */
export const buildProductFormData = ({ values, images, keepImages }: ProductSubmission) => {
  const body: Record<string, unknown> = { ...values };
  PRICE_FIELDS.forEach((key) => {
    if (body[key] !== undefined && body[key] !== null && body[key] !== "") {
      body[key] = toKobo(Number(body[key]));
    }
  });
  if (values.tieredPricing) {
    body.tieredPricing = values.tieredPricing.map((tier) => ({
      quantity: Number(tier.quantity),
      price: toKobo(Number(tier.price)),
    }));
  }

  const form = new FormData();
  Object.entries(body).forEach(([key, value]) => {
    if (value === undefined || value === null || value === "") return;
    if (typeof value === "object") {
      form.append(key, JSON.stringify(value));
    } else {
      form.append(key, String(value));
    }
  });
  if (keepImages) form.append("keepImages", JSON.stringify(keepImages));
  (images || []).forEach((file) => form.append("images", file));
  return form;
};

export interface CreateProductCategory {
  name: string;
}

export interface ProductCategory {
  _id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateProductBrand {
  name: string;
}

export interface ProductBrand {
  _id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateProductVehicleType {
  name: string;
}

export interface ProductVehicleType {
  _id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateProductDepartment {
  name: string;
}

export interface ProductDepartment {
  _id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminDashboardState {
  metrics: DashboardMetrics | null;
  users: User[];
  userDetails: User | null;
  recentOrders: Order[];
  adminOrders: AdminOrder[];
  adminOrdersPagination: PaginationMeta | null;
  lowStockProducts: LowStockProduct[];
  products: Product[];
  productsPagination: PaginationMeta | null;
  selectedProduct: Product | null;
  categories: ProductCategory[];
  brands: ProductBrand[];
  vehicles: ProductVehicleType[];
  departments: ProductDepartment[];
  loading: {
    metrics: boolean;
    users: boolean;
    user: boolean;
    updateUserAccount: boolean;
    orders: boolean;
    adminOrders: boolean;
    updateOrderStatus: boolean;
    lowStock: boolean;
    products: boolean;
    fetchProductById: boolean;
    updateProduct: boolean;
    deleteProduct: boolean;
    addProduct: boolean;
    addProductCategory: boolean;
    updateProductCategory: boolean;
    categories: boolean;
    addProductBrand: boolean;
    updateProductBrand: boolean;
    brands: boolean;
    addProductVehicleType: boolean;
    updateProductVehicleType: boolean;
    vehicles: boolean;
    addProductDepartment: boolean;
    updateProductDepartment: boolean;
    departments: boolean;
    selectedProduct: boolean;
  };
  error: {
    metrics: string | null;
    users: string | null;
    user: string | null;
    updateUserAccount: string | null;
    orders: string | null;
    adminOrders: string | null;
    updateOrderStatus: string | null;
    lowStock: string | null;
    products: string | null;
    fetchProductById: string | null;
    updateProduct: string | null;
    deleteProduct: string | null;
    addProduct: string | null;
    addProductCategory: string | null;
    updateProductCategory: string | null;
    categories: string | null;
    addProductBrand: string | null;
    updateProductBrand: string | null;
    brands: string | null;
    addProductVehicleType: string | null;
    updateProductVehicleType: string | null;
    vehicles: string | null;
    addProductDepartment: string | null;
    updateProductDepartment: string | null;
    departments: string | null;
    error: string | null;
    selectedProduct: any | null;
  };
}

const initialState: AdminDashboardState = {
  metrics: null,
  recentOrders: [],
  adminOrders: [],
  adminOrdersPagination: null,
  lowStockProducts: [],
  products: [],
  productsPagination: null,
  selectedProduct: null,
  categories: [],
  brands: [],
  vehicles: [],
  departments: [],
  users: [],
  userDetails: null,
  loading: {
    metrics: false,
    orders: false,
    adminOrders: false,
    updateOrderStatus: false,
    lowStock: false,
    products: false,
    deleteProduct: false,
    addProduct: false,
    addProductCategory: false,
    updateProductCategory: false,
    categories: false,
    addProductBrand: false,
    updateProductBrand: false,
    brands: false,
    addProductVehicleType: false,
    updateProductVehicleType: false,
    vehicles: false,
    addProductDepartment: false,
    updateProductDepartment: false,
    departments: false,
    users: false,
    user: false,
    updateUserAccount: false,
    fetchProductById: false,
    updateProduct: false,
    selectedProduct: false,
  },
  error: {
    error: null,
    metrics: null,
    orders: null,
    adminOrders: null,
    updateOrderStatus: null,
    lowStock: null,
    products: null,
    deleteProduct: null,
    addProduct: null,
    addProductCategory: null,
    categories: null,
    addProductBrand: null,
    updateProductBrand: null,
    brands: null,
    addProductVehicleType: null,
    updateProductCategory: null,
    updateProductVehicleType: null,
    vehicles: null,
    addProductDepartment: null,
    updateProductDepartment: null,
    departments: null,
    users: null,
    user: null,
    updateUserAccount: null,
    fetchProductById: null,
    updateProduct: null,
    selectedProduct: null,
  },
};

const fail = (fallback: string) => (error: unknown) =>
  getApiErrorMessage(error, fallback);

// Async Thunks

/** GET /admin/dashboard/summary: revenue comes in kobo. */
export const fetchDashboardMetrics = createAsyncThunk<
  DashboardMetrics,
  void,
  { rejectValue: string }
>("adminDashboard/fetchMetrics", async (_, { rejectWithValue }) => {
  try {
    const { data } = await axiosInstance.get("/admin/dashboard/summary");
    return {
      totalRevenue: toNaira(data.totalRevenue || 0),
      totalCustomers: data.totalUsers || 0,
      totalProducts: data.totalProducts || 0,
      totalOrders: data.totalOrders || 0,
      paidOrders: data.paidOrders || 0,
      awaitingReview: {
        kycs: data.awaitingReview?.kycs || 0,
        reviews: data.awaitingReview?.reviews || 0,
        listings: data.awaitingReview?.listings || 0,
        refunds: data.awaitingReview?.refunds || 0,
      },
      revenueChange: 0,
      customersChange: 0,
      productsChange: 0,
      ordersChange: 0,
    };
  } catch (error) {
    return rejectWithValue(fail("Failed to fetch dashboard metrics.")(error));
  }
});

/** The five newest orders, for the dashboard. */
export const fetchRecentOrders = createAsyncThunk<Order[], void, { rejectValue: string }>(
  "adminDashboard/fetchRecentOrders",
  async (_, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.get("/orders", { params: { limit: 5 } });
      const orders = normalizeOrders(response.data) as AdminOrder[];
      return orders.map((order) => {
        const first = order.orderItems?.[0];
        const more = (order.orderItems?.length ?? 1) - 1;
        return {
          id: order._id,
          product: first ? `${first.name}${more > 0 ? ` +${more} more` : ""}` : "—",
          productImage: first?.image,
          buyer: getOrderBuyerName(order),
          orderId: getOrderRef(order),
          amount: formatNaira(order.totalAmount),
          status: order.status,
          createdAt: order.createdAt,
        };
      });
    } catch (error) {
      return rejectWithValue(fail("Failed to fetch recent orders.")(error));
    }
  }
);

export interface AdminOrdersQuery {
  page?: number;
  limit?: number;
  status?: OrderStatus;
  paymentStatus?: AdminOrder["paymentStatus"];
  from?: string;
  to?: string;
}

/** GET /orders (admin): newest first, paginated. */
export const fetchAdminOrders = createAsyncThunk<
  { orders: AdminOrder[]; pagination: PaginationMeta | null },
  AdminOrdersQuery | void,
  { rejectValue: string }
>("adminDashboard/fetchAdminOrders", async (query, { rejectWithValue }) => {
  try {
    const response = await axiosInstance.get("/orders", {
      params: { limit: 100, ...(query || {}) },
    });
    return {
      orders: normalizeOrders(response.data) as AdminOrder[],
      pagination: response.meta?.pagination ?? null,
    };
  } catch (error) {
    return rejectWithValue(fail("Failed to fetch orders.")(error));
  }
});

/**
 * Move a paid order on: PATCH /orders/:id/fulfilment for Processing, Shipped
 * and Delivered; POST /orders/:id/cancel for Cancelled. An order can't go
 * back to Pending.
 */
export const updateOrderStatus = createAsyncThunk<
  AdminOrder,
  { id: string; status: OrderStatus; note?: string },
  { rejectValue: string }
>("adminDashboard/updateOrderStatus", async ({ id, status, note }, { rejectWithValue }) => {
  try {
    if (status === "Pending") {
      return rejectWithValue("An order can't be moved back to Pending.");
    }
    const response =
      status === "Cancelled"
        ? await axiosInstance.post(`/orders/${id}/cancel`, note ? { reason: note } : {})
        : await axiosInstance.patch(`/orders/${id}/fulfilment`, {
            fulfilmentStatus: status,
            ...(note ? { note } : {}),
          });
    return normalizeOrder(response.data) as AdminOrder;
  } catch (error) {
    return rejectWithValue(fail("Failed to update order status.")(error));
  }
});

/**
 * GET /products/manage lists stock status, not quantities: this shows the
 * products that are out of stock.
 */
export const fetchLowStockProducts = createAsyncThunk<
  LowStockProduct[],
  void,
  { rejectValue: string }
>("adminDashboard/fetchLowStockProducts", async (_, { rejectWithValue }) => {
  try {
    const response = await axiosInstance.get("/products/manage", {
      params: { limit: 100, listingStatus: "published" },
    });
    return normalizeProducts(response.data)
      .filter((product) => product.stockStatus === "Out of Stock")
      .slice(0, 5)
      .map((product) => ({
        id: product._id,
        name: product.name,
        currentStock: 0,
        minStockLevel: 0,
        stockPercentage: 0,
      }));
  } catch (error) {
    return rejectWithValue(fail("Failed to fetch low stock products.")(error));
  }
});

/** GET /products/manage: every product, whatever its status (admin). */
export const fetchManagedProducts = createAsyncThunk<
  { products: Product[]; pagination: PaginationMeta | null },
  { page?: number; limit?: number; q?: string; listingStatus?: string; archived?: boolean } | void,
  { rejectValue: string }
>("adminDashboard/fetchManagedProducts", async (query, { rejectWithValue }) => {
  try {
    const params: Record<string, unknown> = { limit: 100, ...(query || {}) };
    if (typeof params.q === "string" && params.q.trim().length < 2) delete params.q;
    const response = await axiosInstance.get("/products/manage", { params });
    return {
      products: normalizeProducts(response.data),
      pagination: response.meta?.pagination ?? null,
    };
  } catch (error) {
    return rejectWithValue(fail("Failed to fetch products.")(error));
  }
});

/** POST /products/:id/publish (admin): the seller is emailed. */
export const publishProduct = createAsyncThunk<Product, string, { rejectValue: string }>(
  "adminDashboard/publishProduct",
  async (id, { rejectWithValue }) => {
    try {
      const res = await axiosInstance.post(`/products/${id}/publish`);
      return normalizeProduct(res.data);
    } catch (error) {
      return rejectWithValue(fail("Failed to publish the product.")(error));
    }
  }
);

/** POST /products/:id/reject (admin), with the reason the seller is emailed. */
export const rejectProduct = createAsyncThunk<
  Product,
  { id: string; reason: string },
  { rejectValue: string }
>("adminDashboard/rejectProduct", async ({ id, reason }, { rejectWithValue }) => {
  try {
    const res = await axiosInstance.post(`/products/${id}/reject`, { reason });
    return normalizeProduct(res.data);
  } catch (error) {
    return rejectWithValue(fail("Failed to reject the product.")(error));
  }
});

/** POST /products/:id/submit: a draft or rejected product goes to review. */
export const submitProduct = createAsyncThunk<Product, string, { rejectValue: string }>(
  "adminDashboard/submitProduct",
  async (id, { rejectWithValue }) => {
    try {
      const res = await axiosInstance.post(`/products/${id}/submit`);
      return normalizeProduct(res.data);
    } catch (error) {
      return rejectWithValue(fail("Failed to submit the product.")(error));
    }
  }
);

/** POST /products/:id/restore: un-archive. */
export const restoreProduct = createAsyncThunk<Product, string, { rejectValue: string }>(
  "adminDashboard/restoreProduct",
  async (id, { rejectWithValue }) => {
    try {
      const res = await axiosInstance.post(`/products/${id}/restore`);
      return normalizeProduct(res.data);
    } catch (error) {
      return rejectWithValue(fail("Failed to restore the product.")(error));
    }
  }
);

/** GET /users (admin). */
export const fetchAllUsers = createAsyncThunk<
  User[],
  { role?: string } | void,
  { rejectValue: string }
>(
  "adminDashboard/fetchAllUsers",
  async (params, { rejectWithValue }) => {
    try {
      const res = await axiosInstance.get<User[]>("/users", {
        params: { limit: 100, ...(params || {}) },
      });
      return Array.isArray(res.data) ? res.data : [];
    } catch (error) {
      return rejectWithValue(fail("Failed to fetch users.")(error));
    }
  }
);

export const fetchUserById = createAsyncThunk<User, string, { rejectValue: string }>(
  "adminDashboard/fetchUserById",
  async (id, { rejectWithValue }) => {
    try {
      const res = await axiosInstance.get<User>(`/users/${id}`);
      return res.data;
    } catch (error) {
      return rejectWithValue(fail("Failed to fetch user.")(error));
    }
  }
);

/** PATCH /users/:id (admin): role and/or active state. */
export const updateUserAccount = createAsyncThunk<
  User,
  {
    id: string;
    role?: string;
    isActive?: boolean;
    // A role change needs the new role's fields (name for Wholesaler, ...).
    firstName?: string;
    lastName?: string;
    name?: string;
    businessName?: string;
  },
  { rejectValue: string }
>("adminDashboard/updateUserAccount", async ({ id, ...data }, { rejectWithValue }) => {
  try {
    const res = await axiosInstance.patch<User>(`/users/${id}`, data);
    return res.data;
  } catch (error) {
    return rejectWithValue(fail("Failed to update user.")(error));
  }
});

const listThunk = <T>(type: string, path: string, label: string) =>
  createAsyncThunk<T[], void, { rejectValue: string }>(type, async (_, { rejectWithValue }) => {
    try {
      const res = await axiosInstance.get<T[]>(path);
      return Array.isArray(res.data) ? res.data : [];
    } catch (error) {
      return rejectWithValue(fail(`Failed to fetch ${label}.`)(error));
    }
  });

const createThunk = <T, A>(type: string, path: string, label: string) =>
  createAsyncThunk<T, A, { rejectValue: string }>(type, async (body, { rejectWithValue }) => {
    try {
      const res = await axiosInstance.post<T>(path, body);
      return res.data;
    } catch (error) {
      return rejectWithValue(fail(`Failed to add ${label}.`)(error));
    }
  });

const updateThunk = <T>(type: string, path: string, label: string) =>
  createAsyncThunk<T, { id: string; data: { name?: string } }, { rejectValue: string }>(
    type,
    async ({ id, data }, { rejectWithValue }) => {
      try {
        const res = await axiosInstance.put<T>(`${path}/${id}`, data);
        return res.data;
      } catch (error) {
        return rejectWithValue(fail(`Failed to update ${label}.`)(error));
      }
    }
  );

const deleteThunk = (type: string, path: string, label: string) =>
  createAsyncThunk<string, string, { rejectValue: string }>(type, async (id, { rejectWithValue }) => {
    try {
      await axiosInstance.delete(`${path}/${id}`);
      return id;
    } catch (error) {
      return rejectWithValue(fail(`Failed to delete ${label}.`)(error));
    }
  });

export const fetchAllCategories = listThunk<ProductCategory>("adminDashboard/categories", "/categories", "categories");
export const fetchAllBrands = listThunk<ProductBrand>("adminDashboard/brands", "/brands", "brands");
export const fetchAllVehiclesType = listThunk<ProductVehicleType>("adminDashboard/vehicle-types", "/vehicle-types", "vehicle types");
export const fetchAllDepartments = listThunk<ProductDepartment>("adminDashboard/departments", "/departments", "departments");

export const addProductCategory = createThunk<ProductCategory, CreateProductCategory>("adminDashboard/addProductCategory", "/categories", "category");
export const addProductBrand = createThunk<ProductBrand, CreateProductBrand>("adminDashboard/addProductBrand", "/brands", "brand");
export const addProductVehicleType = createThunk<ProductVehicleType, CreateProductVehicleType>("adminDashboard/addProductVehicleType", "/vehicle-types", "vehicle type");
export const addProductDepartment = createThunk<ProductDepartment, CreateProductDepartment>("adminDashboard/addProductDepartment", "/departments", "department");

export interface UpdateProductCategory {
  name?: string;
}
export interface UpdateProductBrand {
  name?: string;
}
export interface UpdateProductVehicleType {
  name?: string;
}
export interface UpdateProductDepartment {
  name?: string;
}

export const updateProductCategory = updateThunk<ProductCategory>("adminDashboard/updateProductCategory", "/categories", "category");
export const updateProductBrand = updateThunk<ProductBrand>("adminDashboard/updateProductBrand", "/brands", "brand");
export const updateProductVehicleType = updateThunk<ProductVehicleType>("adminDashboard/updateProductVehicleType", "/vehicle-types", "vehicle type");
export const updateProductDepartment = updateThunk<ProductDepartment>("adminDashboard/updateProductDepartment", "/departments", "department");

export const deleteProductCategory = deleteThunk("adminDashboard/deleteProductCategory", "/categories", "category");
export const deleteProductBrand = deleteThunk("adminDashboard/deleteProductBrand", "/brands", "brand");
export const deleteProductVehicleType = deleteThunk("adminDashboard/deleteProductVehicleType", "/vehicle-types", "vehicle type");
export const deleteProductDepartment = deleteThunk("adminDashboard/deleteProductDepartment", "/departments", "department");

/** DELETE /products/:id archives the product (kept for orders). */
export const deleteProduct = deleteThunk("adminDashboard/deleteProduct", "/products", "product");

/** POST /products: an admin's is published straight away. */
export const addProduct = createAsyncThunk<Product, ProductSubmission, { rejectValue: string }>(
  "adminDashboard/addProduct",
  async (submission, { rejectWithValue }) => {
    try {
      const res = await axiosInstance.post("/products", buildProductFormData(submission));
      return normalizeProduct(res.data);
    } catch (error) {
      return rejectWithValue(fail("Failed to add product.")(error));
    }
  }
);

/** GET /products/:id, prices in naira for the edit form. */
export const fetchProductById = createAsyncThunk<Product, string, { rejectValue: string }>(
  "adminDashboard/fetchProductById",
  async (id, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.get(`/products/${id}`);
      return normalizeProduct(response.data);
    } catch (error) {
      return rejectWithValue(fail("Failed to fetch product.")(error));
    }
  }
);

/** PATCH /products/:id: only the fields sent change. */
export const updateProduct = createAsyncThunk<
  Product,
  { id: string } & ProductSubmission,
  { rejectValue: string }
>("adminDashboard/updateProduct", async ({ id, ...submission }, { rejectWithValue }) => {
  try {
    const response = await axiosInstance.patch(`/products/${id}`, buildProductFormData(submission));
    return normalizeProduct(response.data);
  } catch (error) {
    return rejectWithValue(fail("Failed to update product.")(error));
  }
});

const adminDashboardSlice = createSlice({
  name: "adminDashboard",
  initialState,
  reducers: {
    clearDashboardErrors: (state) => {
      state.error = {
        metrics: null,
        users: null,
        user: null,
        updateUserAccount: null,
        orders: null,
        adminOrders: null,
        updateOrderStatus: null,
        lowStock: null,
        products: null,
        fetchProductById: null,
        updateProduct: null,
        deleteProduct: null,
        addProduct: null,
        addProductCategory: null,
        updateProductCategory: null,
        categories: null,
        addProductBrand: null,
        updateProductBrand: null,
        brands: null,
        addProductVehicleType: null,
        updateProductVehicleType: null,
        vehicles: null,
        addProductDepartment: null,
        updateProductDepartment: null,
        departments: null,
        selectedProduct: null,
        error: null,
      };
    },
    refreshDashboard: (state) => {
      // This can be used to trigger a full dashboard refresh
      state.loading = {
        metrics: true,
        users: true,
        user: true,
        updateUserAccount: true,
        orders: true,
        adminOrders: true,
        updateOrderStatus: true,
        lowStock: true,
        products: true,
        fetchProductById: true,
        updateProduct: true,
        deleteProduct: true,
        addProduct: true,
        addProductCategory: true,
        updateProductCategory: true,
        categories: true,
        addProductBrand: true,
        updateProductBrand: true,
        brands: true,
        addProductVehicleType: true,
        updateProductVehicleType: true,
        vehicles: true,
        addProductDepartment: true,
        updateProductDepartment: true,
        departments: true,
        selectedProduct: true,
      };
    },
    // Add a reducer to update individual metrics if needed
    updateMetric: (
      state,
      action: PayloadAction<{
        key: Exclude<keyof DashboardMetrics, "awaitingReview">;
        value: number;
      }>
    ) => {
      if (state.metrics) {
        state.metrics[action.payload.key] = action.payload.value;
      }
    },
  },
  extraReducers: (builder) => {
    // Fetch dashboard metrics
    builder.addCase(fetchDashboardMetrics.pending, (state) => {
      state.loading.metrics = true;
      state.error.metrics = null;
    });
    builder.addCase(fetchDashboardMetrics.fulfilled, (state, action) => {
      state.loading.metrics = false;
      state.metrics = action.payload;
    });
    builder.addCase(fetchDashboardMetrics.rejected, (state, action) => {
      state.loading.metrics = false;
      state.error.metrics = action.payload as string;
    });

    // Fetch recent orders
    builder.addCase(fetchRecentOrders.pending, (state) => {
      state.loading.orders = true;
      state.error.orders = null;
    });
    builder.addCase(fetchRecentOrders.fulfilled, (state, action) => {
      state.loading.orders = false;
      state.recentOrders = action.payload;
    });
    builder.addCase(fetchRecentOrders.rejected, (state, action) => {
      state.loading.orders = false;
      state.error.orders = action.payload as string;
    });

    // Fetch admin orders (real list)
    builder.addCase(fetchAdminOrders.pending, (state) => {
      state.loading.adminOrders = true;
      state.error.adminOrders = null;
    });
    builder.addCase(fetchAdminOrders.fulfilled, (state, action) => {
      state.loading.adminOrders = false;
      state.adminOrders = action.payload.orders;
      state.adminOrdersPagination = action.payload.pagination;
    });
    builder.addCase(fetchAdminOrders.rejected, (state, action) => {
      state.loading.adminOrders = false;
      state.error.adminOrders = action.payload || "Something went wrong";
    });

    // Update order status
    builder.addCase(updateOrderStatus.pending, (state) => {
      state.loading.updateOrderStatus = true;
      state.error.updateOrderStatus = null;
    });
    builder.addCase(updateOrderStatus.fulfilled, (state, action) => {
      state.loading.updateOrderStatus = false;
      const index = state.adminOrders.findIndex(
        (o) => o._id === action.payload._id
      );
      if (index !== -1) state.adminOrders[index] = action.payload;
    });
    builder.addCase(updateOrderStatus.rejected, (state, action) => {
      state.loading.updateOrderStatus = false;
      state.error.updateOrderStatus = action.payload || "Something went wrong";
    });

    // Fetch low stock products
    builder.addCase(fetchLowStockProducts.pending, (state) => {
      state.loading.lowStock = true;
      state.error.lowStock = null;
    });
    builder.addCase(fetchLowStockProducts.fulfilled, (state, action) => {
      state.loading.lowStock = false;
      state.lowStockProducts = action.payload;
    });
    builder.addCase(fetchLowStockProducts.rejected, (state, action) => {
      state.loading.lowStock = false;
      state.error.lowStock = action.payload as string;
    });

    // ---- fetchAllUsers ----
    builder.addCase(fetchAllUsers.pending, (state) => {
      state.loading.users = true;
      state.error.users = null;
    });
    builder.addCase(fetchAllUsers.fulfilled, (state, action) => {
      state.loading.users = false;
      state.users = action.payload;
    });
    builder.addCase(fetchAllUsers.rejected, (state, action) => {
      state.loading.users = false;
      state.error.users =
        (action.payload as string) ?? "Failed to fetch users.";
    });

    // ---- fetchUserById ----
    builder.addCase(fetchUserById.pending, (state) => {
      state.loading.user = true;
      state.error.user = null;
    });
    builder.addCase(fetchUserById.fulfilled, (state, action) => {
      state.loading.user = false;
      state.userDetails = action.payload;
      const idx = state.users.findIndex((u) => u._id === action.payload._id);
      if (idx !== -1) state.users[idx] = action.payload;
    });
    builder.addCase(fetchUserById.rejected, (state, action) => {
      state.loading.user = false;
      state.error.user = (action.payload as string) ?? "Failed to fetch user.";
    });

    // Admin update user (role / active status)
    builder.addCase(updateUserAccount.pending, (state) => {
      state.loading.updateUserAccount = true;
      state.error.updateUserAccount = null;
    });
    builder.addCase(updateUserAccount.fulfilled, (state, action) => {
      state.loading.updateUserAccount = false;
      const idx = state.users.findIndex((u) => u._id === action.payload._id);
      if (idx !== -1) state.users[idx] = { ...state.users[idx], ...action.payload };
    });
    builder.addCase(updateUserAccount.rejected, (state, action) => {
      state.loading.updateUserAccount = false;
      state.error.updateUserAccount =
        (action.payload as string) ?? "Failed to update user.";
    });

    // Fetch all categories
    builder.addCase(fetchAllCategories.pending, (state) => {
      state.loading.categories = true;
      state.error.categories = null;
    });
    builder.addCase(fetchAllCategories.fulfilled, (state, action) => {
      state.loading.categories = false;
      state.categories = action.payload;
    });
    builder.addCase(fetchAllCategories.rejected, (state, action) => {
      state.loading.categories = false;
      state.error.categories = action.payload as string;
    });

    // Managed products (admin list)
    builder.addCase(fetchManagedProducts.pending, (state) => {
      state.loading.products = true;
      state.error.products = null;
    });
    builder.addCase(fetchManagedProducts.fulfilled, (state, action) => {
      state.loading.products = false;
      state.products = action.payload.products;
      state.productsPagination = action.payload.pagination;
    });
    builder.addCase(fetchManagedProducts.rejected, (state, action) => {
      state.loading.products = false;
      state.error.products = action.payload ?? "Failed to fetch products.";
    });

    // Listing changes: replace the row, keeping list-only fields.
    [publishProduct, rejectProduct, submitProduct, restoreProduct].forEach((thunk) => {
      builder.addCase(thunk.fulfilled, (state, action) => {
        const index = state.products.findIndex((p) => p._id === action.payload._id);
        if (index !== -1) {
          state.products[index] = { ...state.products[index], ...action.payload };
        }
      });
    });

    // Delete Product
    builder.addCase(deleteProduct.pending, (state) => {
      state.loading.deleteProduct = true;
      state.error.deleteProduct = null;
    });
    builder.addCase(deleteProduct.fulfilled, (state, action) => {
      state.loading.deleteProduct = false;
      // Remove the deleted product from the products array
      state.products = state.products.filter(
        (product) => product._id !== action.payload
      );
      state.error.deleteProduct = null;
    });
    builder.addCase(deleteProduct.rejected, (state, action) => {
      state.loading.deleteProduct = false;
      state.error.deleteProduct = action.payload as string;
    });
    // Add product
    builder.addCase(addProduct.pending, (state) => {
      state.loading.addProduct = true;
      state.error.addProduct = null;
    });

    builder.addCase(addProduct.fulfilled, (state, action) => {
      state.loading.addProduct = false;
      if (!Array.isArray(state.products)) state.products = [];
      state.products.unshift(action.payload);
    });

    builder.addCase(addProduct.rejected, (state, action) => {
      state.loading.addProduct = false;
      state.error.addProduct = action.payload as string;
    });

    // --- Fetch single product ---
    builder.addCase(fetchProductById.pending, (state) => {
      state.loading.fetchProductById = true;
      state.error.fetchProductById = null;
    });
    builder.addCase(fetchProductById.fulfilled, (state, action) => {
      state.loading.fetchProductById = false;
      state.selectedProduct = action.payload;
    });
    builder.addCase(fetchProductById.rejected, (state, action) => {
      state.loading.fetchProductById = false;
      state.error.fetchProductById = action.payload as string;
    });

    // --- Update product ---
    builder.addCase(updateProduct.pending, (state) => {
      state.loading.updateProduct = true;
      state.error.fetchProductById = null;
    });
    builder.addCase(updateProduct.fulfilled, (state, action) => {
      state.loading.updateProduct = false;
      state.selectedProduct = action.payload;
      // Optionally update products list if you store them
      if (state.products && Array.isArray(state.products)) {
        const updated = action.payload;
        const index = state.products.findIndex(
          (p: any) => p._id === updated._id
        );
        if (index !== -1) state.products[index] = updated;
      }
    });
    builder.addCase(updateProduct.rejected, (state, action) => {
      state.loading.updateProduct = false;
      state.error.fetchProductById = action.payload as string;
    });

    // Add product Category
    builder.addCase(addProductCategory.pending, (state) => {
      state.loading.addProductCategory = true;
      state.error.addProductCategory = null;
    });
    builder.addCase(addProductCategory.fulfilled, (state, action) => {
      state.loading.addProductCategory = false;
      state.categories.push(action.payload);
    });
    builder.addCase(addProductCategory.rejected, (state, action) => {
      state.loading.addProductCategory = false;
      state.error.addProductCategory = action.payload as string;
    });
    // Add product Brand
    builder.addCase(addProductBrand.pending, (state) => {
      state.loading.addProductBrand = true;
      state.error.addProductBrand = null;
    });
    builder.addCase(addProductBrand.fulfilled, (state, action) => {
      state.loading.addProductBrand = false;
      state.brands.push(action.payload);
    });
    builder.addCase(addProductBrand.rejected, (state, action) => {
      state.loading.addProductBrand = false;
      state.error.addProductBrand = action.payload as string;
    });

    // Add product Vehicle Type
    builder.addCase(addProductVehicleType.pending, (state) => {
      state.loading.addProductVehicleType = true;
      state.error.addProductVehicleType = null;
    });
    builder.addCase(addProductVehicleType.fulfilled, (state, action) => {
      state.loading.addProductVehicleType = false;
      state.vehicles.push(action.payload);
    });
    builder.addCase(addProductVehicleType.rejected, (state, action) => {
      state.loading.addProductVehicleType = false;
      state.error.addProductVehicleType = action.payload as string;
    });

    // Add product Department
    builder.addCase(addProductDepartment.pending, (state) => {
      state.loading.addProductDepartment = true;
      state.error.addProductDepartment = null;
    });
    builder.addCase(addProductDepartment.fulfilled, (state, action) => {
      state.loading.addProductDepartment = false;
      state.departments.push(action.payload);
    });
    builder.addCase(addProductDepartment.rejected, (state, action) => {
      state.loading.addProductDepartment = false;
      state.error.addProductDepartment = action.payload as string;
    });

    // fetch all brands
    builder.addCase(fetchAllBrands.pending, (state) => {
      state.loading.brands = true;
      state.error.brands = null;
    });
    builder.addCase(fetchAllBrands.fulfilled, (state, action) => {
      state.loading.brands = false;
      state.brands = action.payload;
    });
    builder.addCase(fetchAllBrands.rejected, (state, action) => {
      state.loading.brands = false;
      state.error.brands = action.payload as string;
    });

    // fetch all vehicle type
    builder.addCase(fetchAllVehiclesType.pending, (state) => {
      state.loading.vehicles = true;
      state.error.vehicles = null;
    });
    builder.addCase(fetchAllVehiclesType.fulfilled, (state, action) => {
      state.loading.vehicles = false;
      state.vehicles = action.payload;
    });
    builder.addCase(fetchAllVehiclesType.rejected, (state, action) => {
      state.loading.vehicles = false;
      state.error.vehicles = action.payload as string;
    });

    // fetch all department
    builder.addCase(fetchAllDepartments.pending, (state) => {
      state.loading.departments = true;
      state.error.departments = null;
    });
    builder.addCase(fetchAllDepartments.fulfilled, (state, action) => {
      state.loading.departments = false;
      state.departments = action.payload;
    });
    builder.addCase(fetchAllDepartments.rejected, (state, action) => {
      state.loading.departments = false;
      state.error.departments = action.payload as string;
    });

    // UPDATE DEPARTMENT
    builder
      .addCase(updateProductDepartment.pending, (state) => {
        state.loading.updateProductDepartment = true; // Use specific key
        state.error.updateProductDepartment = null;
      })
      .addCase(updateProductDepartment.fulfilled, (state, action) => {
        state.loading.updateProductDepartment = false;
        const updated = action.payload;
        const idx = state.departments.findIndex((d) => d._id === updated._id);
        if (idx !== -1) state.departments[idx] = updated;
      })
      .addCase(updateProductDepartment.rejected, (state, action) => {
        state.loading.updateProductDepartment = false;
        state.error.updateProductDepartment =
          (action.payload as string) ?? "Failed to update department.";
      });

    // DELETE DEPARTMENT
    builder
      .addCase(deleteProductDepartment.pending, (state) => {
        state.loading.departments = true;
        state.error.departments = null;
      })
      .addCase(deleteProductDepartment.fulfilled, (state, action) => {
        state.loading.departments = false;
        const id = action.payload;
        state.departments = state.departments.filter((d) => d._id !== id);
      })
      .addCase(deleteProductDepartment.rejected, (state, action) => {
        state.loading.departments = false;
        state.error.departments =
          (action.payload as string) ?? "Failed to delete department.";
      });

    // UPDATE CATEGORY
    builder
      .addCase(updateProductCategory.pending, (state) => {
        state.loading.updateProductCategory = true; // Use specific key
        state.error.updateProductCategory = null;
      })
      .addCase(updateProductCategory.fulfilled, (state, action) => {
        state.loading.updateProductCategory = false;
        const updated = action.payload;
        const idx = state.categories.findIndex((c) => c._id === updated._id);
        if (idx !== -1) state.categories[idx] = updated;
      })
      .addCase(updateProductCategory.rejected, (state, action) => {
        state.loading.updateProductCategory = false;
        state.error.updateProductCategory =
          (action.payload as string) ?? "Failed to update category.";
      });

    // DELETE CATEGORY
    builder
      .addCase(deleteProductCategory.pending, (state) => {
        state.loading.categories = true; // brief spinner on the list
        state.error.categories = null;
      })
      .addCase(deleteProductCategory.fulfilled, (state, action) => {
        state.loading.categories = false;
        const id = action.payload;
        state.categories = state.categories.filter((c) => c._id !== id);
      })
      .addCase(deleteProductCategory.rejected, (state, action) => {
        state.loading.categories = false;
        state.error.categories =
          (action.payload as string) ?? "Failed to delete category.";
      });

    // UPDATE BRAND
    builder
      .addCase(updateProductBrand.pending, (state) => {
        state.loading.updateProductBrand = true;
        state.error.updateProductBrand = null;
      })
      .addCase(updateProductBrand.fulfilled, (state, action) => {
        state.loading.updateProductBrand = false;
        const updated = action.payload;
        const idx = state.brands.findIndex((b) => b._id === updated._id);
        if (idx !== -1) state.brands[idx] = updated;
      })
      .addCase(updateProductBrand.rejected, (state, action) => {
        state.loading.updateProductBrand = false;
        state.error.updateProductBrand =
          (action.payload as string) ?? "Failed to update brand.";
      });

    // DELETE BRAND
    builder
      .addCase(deleteProductBrand.pending, (state) => {
        state.loading.brands = true;
        state.error.brands = null;
      })
      .addCase(deleteProductBrand.fulfilled, (state, action) => {
        state.loading.brands = false;
        const id = action.payload;
        state.brands = state.brands.filter((b) => b._id !== id);
      })
      .addCase(deleteProductBrand.rejected, (state, action) => {
        state.loading.brands = false;
        state.error.brands =
          (action.payload as string) ?? "Failed to delete brand.";
      });

    // UPDATE VEHICLE-TYPE
    builder
      .addCase(updateProductVehicleType.pending, (state) => {
        state.loading.updateProductVehicleType = true;
        state.error.updateProductVehicleType = null;
      })
      .addCase(updateProductVehicleType.fulfilled, (state, action) => {
        state.loading.updateProductVehicleType = false;
        const updated = action.payload;
        const idx = state.vehicles.findIndex((v) => v._id === updated._id);
        if (idx !== -1) state.vehicles[idx] = updated;
      })
      .addCase(updateProductVehicleType.rejected, (state, action) => {
        state.loading.updateProductVehicleType = false;
        state.error.updateProductVehicleType =
          (action.payload as string) ?? "Failed to update vehicle-type.";
      });

    // DELETE VEHICLE-TYPE
    builder
      .addCase(deleteProductVehicleType.pending, (state) => {
        state.loading.vehicles = true;
        state.error.vehicles = null;
      })
      .addCase(deleteProductVehicleType.fulfilled, (state, action) => {
        state.loading.vehicles = false;
        const id = action.payload;
        state.vehicles = state.vehicles.filter((v) => v._id !== id);
      })
      .addCase(deleteProductVehicleType.rejected, (state, action) => {
        state.loading.vehicles = false;
        state.error.vehicles =
          (action.payload as string) ?? "Failed to delete vehicle-type.";
      });
  },
});

export const { clearDashboardErrors, refreshDashboard, updateMetric } =
  adminDashboardSlice.actions;

// export const selectSelectedProduct = (state: RootState) =>
//   state.adminDashboard.selectedProduct;

export default adminDashboardSlice.reducer;
