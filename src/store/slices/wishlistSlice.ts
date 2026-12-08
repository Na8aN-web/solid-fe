import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import axiosInstance, { getApiErrorMessage } from "../../services/api/axios";
import { normalizeProducts } from "../../services/api/normalize";
import {
  Wishlist,
  WishlistState,
  WishlistProduct,
} from "../../services/wishlist/types";

/**
 * The signed-in user's wishlist (up to 200 products). The API keeps one per
 * user, created on first add; every route answers the whole list as product
 * cards priced for the caller, newest first.
 */

const initialState: WishlistState = {
  wishlist: null,
  loading: false,
  error: null,
};

const toWishlist = (data: any): Wishlist => ({
  products: normalizeProducts<WishlistProduct>(data?.products),
});

export const fetchWishlist = createAsyncThunk<Wishlist, void, { rejectValue: string }>(
  "wishlist/fetchWishlist",
  async (_, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.get("/wishlists");
      return toWishlist(response.data);
    } catch (error: any) {
      return rejectWithValue(getApiErrorMessage(error, "Failed to fetch wishlist"));
    }
  }
);

/** Empties the wishlist. */
export const deleteWishlist = createAsyncThunk<Wishlist, void, { rejectValue: string }>(
  "wishlist/deleteWishlist",
  async (_, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.delete("/wishlists");
      return toWishlist(response.data);
    } catch (error: any) {
      return rejectWithValue(getApiErrorMessage(error, "Failed to clear wishlist"));
    }
  }
);

/** Adding a product already there changes nothing (no error). */
export const addProductToWishlist = createAsyncThunk<Wishlist, string, { rejectValue: string }>(
  "wishlist/addProduct",
  async (productId, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.put(`/wishlists/products/${productId}`);
      return toWishlist(response.data);
    } catch (error: any) {
      return rejectWithValue(getApiErrorMessage(error, "Failed to add product to wishlist"));
    }
  }
);

export const removeProductFromWishlist = createAsyncThunk<Wishlist, string, { rejectValue: string }>(
  "wishlist/removeProduct",
  async (productId, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.delete(`/wishlists/products/${productId}`);
      return toWishlist(response.data);
    } catch (error: any) {
      return rejectWithValue(getApiErrorMessage(error, "Failed to remove product from wishlist"));
    }
  }
);

/** Adds the product, or removes it if it's already in the wishlist. */
export const toggleProductInWishlist = createAsyncThunk<
  { wishlist: Wishlist; action: "added" | "removed" },
  string,
  { rejectValue: string }
>("wishlist/toggleProduct", async (productId, { rejectWithValue, getState }) => {
  const state = getState() as { wishlist: WishlistState };
  const isInWishlist = !!state.wishlist.wishlist?.products?.some(
    (product) => product._id === productId
  );
  try {
    const response = isInWishlist
      ? await axiosInstance.delete(`/wishlists/products/${productId}`)
      : await axiosInstance.put(`/wishlists/products/${productId}`);
    return {
      wishlist: toWishlist(response.data),
      action: isInWishlist ? "removed" : "added",
    };
  } catch (error: any) {
    return rejectWithValue(getApiErrorMessage(error, "Failed to update wishlist"));
  }
});

const wishlistSlice = createSlice({
  name: "wishlist",
  initialState,
  reducers: {
    clearWishlistError: (state) => {
      state.error = null;
    },
    clearWishlist: (state) => {
      state.wishlist = null;
    },
    resetWishlist: (state) => {
      state.wishlist = null;
      state.loading = false;
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    for (const thunk of [fetchWishlist, deleteWishlist, addProductToWishlist, removeProductFromWishlist]) {
      builder
        .addCase(thunk.pending, (state) => {
          state.loading = true;
          state.error = null;
        })
        .addCase(thunk.fulfilled, (state, action) => {
          state.loading = false;
          state.wishlist = action.payload;
        })
        .addCase(thunk.rejected, (state, action) => {
          state.loading = false;
          state.error = action.payload || "Wishlist request failed";
        });
    }
    builder
      .addCase(toggleProductInWishlist.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(toggleProductInWishlist.fulfilled, (state, action) => {
        state.loading = false;
        state.wishlist = action.payload.wishlist;
      })
      .addCase(toggleProductInWishlist.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || "Wishlist request failed";
      });
  },
});

export const { clearWishlistError, clearWishlist, resetWishlist } = wishlistSlice.actions;

export default wishlistSlice.reducer;
