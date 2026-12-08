import { createSlice, createAsyncThunk, PayloadAction } from "@reduxjs/toolkit";
import axiosInstance, { getApiErrorMessage } from "../../services/api/axios";
import { normalizeCart } from "../../services/api/normalize";
import { cartState, Cart } from "../../services/cart/types";

/**
 * The cart lives on the server for guests and signed-in users alike: a
 * guest's is kept in the session cookie (hence `withCredentials` on the
 * client), a signed-in user's in their account. At sign-in the API merges the
 * guest's cart into the account's, so the client only has to reload it.
 * Prices come back worked out for the caller (tiered for bulk buyers).
 */

const initialState: cartState = {
  cart: null,
  loading: false,
  error: null,
};

export const fetchUserCart = createAsyncThunk<Cart, void, { rejectValue: string }>(
  "cart/fetchUserCart",
  async (_, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.get("/cart");
      return normalizeCart(response.data);
    } catch (error: any) {
      return rejectWithValue(getApiErrorMessage(error, "Failed to fetch cart"));
    }
  }
);

export const addProductToCart = createAsyncThunk<
  Cart,
  // productData is accepted for older callers and ignored: the server prices the cart.
  { productId: string; quantity?: number; productData?: any },
  { rejectValue: string }
>("cart/addProductToCart", async ({ productId, quantity = 1 }, { rejectWithValue }) => {
  try {
    const response = await axiosInstance.post("/cart/items", { productId, quantity });
    return normalizeCart(response.data);
  } catch (error: any) {
    return rejectWithValue(getApiErrorMessage(error, "Failed to add product to cart"));
  }
});

export const removeProductFromCart = createAsyncThunk<
  Cart,
  { productId: string },
  { rejectValue: string }
>("cart/removeProductFromCart", async ({ productId }, { rejectWithValue }) => {
  try {
    const response = await axiosInstance.delete(`/cart/items/${productId}`);
    return normalizeCart(response.data);
  } catch (error: any) {
    return rejectWithValue(getApiErrorMessage(error, "Failed to remove product from cart"));
  }
});

export const updateCartItemQuantity = createAsyncThunk<
  Cart,
  { productId: string; quantity: number },
  { rejectValue: string }
>("cart/updateCartItemQuantity", async ({ productId, quantity }, { rejectWithValue }) => {
  try {
    const response = await axiosInstance.patch(`/cart/items/${productId}`, { quantity });
    return normalizeCart(response.data);
  } catch (error: any) {
    return rejectWithValue(getApiErrorMessage(error, "Failed to update quantity"));
  }
});

export const removeAllProductFromCart = createAsyncThunk<
  Cart,
  void,
  { rejectValue: string }
>("cart/removeAllProductFromCart", async (_, { rejectWithValue }) => {
  try {
    const response = await axiosInstance.delete("/cart");
    return normalizeCart(response.data);
  } catch (error: any) {
    return rejectWithValue(getApiErrorMessage(error, "Failed to clear cart"));
  }
});

/**
 * After sign-in: the API has already merged the guest cart into the
 * account's, so this just reloads it. Kept under its old name for callers.
 */
export const syncGuestCartToBackend = fetchUserCart;

const pending = (state: cartState) => {
  state.loading = true;
  state.error = null;
};
const fulfilled = (state: cartState, action: PayloadAction<Cart>) => {
  state.loading = false;
  state.cart = action.payload;
};
const rejected = (state: cartState, action: any) => {
  state.loading = false;
  state.error = action.payload || "Cart request failed";
};

const cartSlice = createSlice({
  name: "Cart",
  initialState,
  reducers: {
    clearCartError: (state) => {
      state.error = null;
    },
    clearCart: (state) => {
      state.cart = null;
    },
    setCartLoading: (state, action: PayloadAction<boolean>) => {
      state.loading = action.payload;
    },
    resetCart: (state) => {
      state.cart = null;
      state.loading = false;
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    for (const thunk of [
      fetchUserCart,
      addProductToCart,
      removeProductFromCart,
      updateCartItemQuantity,
      removeAllProductFromCart,
    ]) {
      builder
        .addCase(thunk.pending, pending)
        .addCase(thunk.fulfilled, fulfilled)
        .addCase(thunk.rejected, rejected);
    }
  },
});

export const { clearCartError, clearCart, setCartLoading, resetCart } = cartSlice.actions;

export default cartSlice.reducer;
