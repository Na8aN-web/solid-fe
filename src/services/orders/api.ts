// Orders and payment (Bachs HQ hosted checkout).
import axiosInstance from "../api/axios";
import { normalizeOrder, normalizeOrders, toNaira } from "../api/normalize";

export type PaymentStatus = "pending" | "paid" | "failed" | "flagged" | "refunded";
export type OrderStatus = "Pending" | "Processing" | "Shipped" | "Delivered" | "Cancelled";

export interface PlaceOrderInput {
  deliveryAddress: string;
  /** Left out, the whole cart is ordered. */
  items?: { productId: string; quantity: number }[];
  couponCode?: string;
  instruction?: string;
}

export interface CheckoutSession {
  checkoutUrl: string;
  checkoutId: string;
  expiresAt: string;
  reference: string;
  /** Naira. */
  amount: number;
}

export interface PaymentState {
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  invoiceNumber?: string;
  transaction?: {
    reference: string;
    status: "pending" | "success" | "failed" | "expired" | "flagged";
    checkoutUrl?: string;
  };
}

/** POST /orders: the server prices everything; an unpaid order expires (24h). */
export const placeOrder = async (input: PlaceOrderInput) => {
  const response = await axiosInstance.post("/orders", input);
  return normalizeOrder(response.data);
};

/** POST /orders/:id/checkout: the hosted checkout to send the buyer to. */
export const startCheckout = async (orderId: string): Promise<CheckoutSession> => {
  const response = await axiosInstance.post(`/orders/${orderId}/checkout`);
  return { ...response.data, amount: toNaira(response.data.amount) };
};

/** GET /orders/:id/payment: asks Bachs for the status while it's pending. */
export const getPayment = async (orderId: string): Promise<PaymentState> => {
  const response = await axiosInstance.get(`/orders/${orderId}/payment`);
  return response.data;
};

export const getOrder = async (orderId: string) => {
  const response = await axiosInstance.get(`/orders/${orderId}`);
  return normalizeOrder(response.data);
};

export const cancelOrder = async (orderId: string, reason?: string) => {
  const response = await axiosInstance.post(
    `/orders/${orderId}/cancel`,
    reason ? { reason } : {}
  );
  return normalizeOrder(response.data);
};

/** GET /orders/my: the caller's orders, newest first. */
export const getMyOrders = async (params: {
  page?: number;
  limit?: number;
  status?: OrderStatus;
  paymentStatus?: PaymentStatus;
} = {}) => {
  const response = await axiosInstance.get("/orders/my", {
    params: { limit: 100, ...params },
  });
  return {
    orders: normalizeOrders(response.data),
    pagination: response.meta?.pagination ?? null,
  };
};
