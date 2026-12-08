import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import axiosInstance, { getApiErrorMessage } from "../../services/api/axios";

export interface CouponCheck {
  code: string;
  discountPercentage: number;
  expiresAt?: string;
}

export interface CheckoutState {
  couponLoading: boolean;
  couponError: string | null;
  couponDiscount: number | null;
  appliedCouponCode: string | null;
}

const initialState: CheckoutState = {
  couponLoading: false,
  couponError: null,
  couponDiscount: null,
  appliedCouponCode: null,
};

/**
 * Checks a coupon for the signed-in user without using it up; placing the
 * order (POST /orders with couponCode) is what claims it.
 */
export const applyCoupon = createAsyncThunk<
  CouponCheck,
  // userId is accepted for older callers and ignored: the API uses the token.
  { code: string; userId?: string },
  { rejectValue: string }
>("checkout/applyCoupon", async ({ code }, { rejectWithValue }) => {
  try {
    const response = await axiosInstance.post<CouponCheck>("/coupons/check", {
      code: code.trim(),
    });
    return response.data;
  } catch (error: any) {
    return rejectWithValue(getApiErrorMessage(error, "This coupon isn't valid"));
  }
});

const checkoutSlice = createSlice({
  name: "checkout",
  initialState,
  reducers: {
    clearCheckoutError: (state) => {
      state.couponError = null;
    },
    clearCoupon: (state) => {
      state.couponDiscount = null;
      state.appliedCouponCode = null;
      state.couponError = null;
    },
    resetCheckoutState: () => initialState,
  },
  extraReducers: (builder) => {
    builder
      .addCase(applyCoupon.pending, (state) => {
        state.couponLoading = true;
        state.couponError = null;
      })
      .addCase(applyCoupon.fulfilled, (state, action) => {
        state.couponLoading = false;
        state.couponDiscount = action.payload.discountPercentage;
        state.appliedCouponCode = action.payload.code;
      })
      .addCase(applyCoupon.rejected, (state, action) => {
        state.couponLoading = false;
        state.couponError = action.payload || "This coupon isn't valid";
        state.couponDiscount = null;
        state.appliedCouponCode = null;
      });
  },
});

export const { clearCheckoutError, clearCoupon, resetCheckoutState } =
  checkoutSlice.actions;

export default checkoutSlice.reducer;
