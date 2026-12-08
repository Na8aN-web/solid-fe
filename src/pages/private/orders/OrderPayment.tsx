import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useAppDispatch } from "../../../store/hooks";
import { fetchUserCart } from "../../../store/slices/cartSlice";
import { getApiErrorMessage } from "../../../services/api/axios";
import { formatNaira } from "../../../services/api/normalize";
import {
  PaymentState,
  getOrder,
  getPayment,
  startCheckout,
} from "../../../services/orders/api";

const POLL_INTERVAL_MS = 3000;
const POLL_LIMIT_MS = 60000;

/**
 * Where Bachs HQ's hosted checkout returns the buyer: <frontend>/orders/:id.
 * While the payment is pending the API asks Bachs for the checkout's status,
 * so this polls GET /orders/:id/payment for about a minute.
 */
const OrderPayment: React.FC = () => {
  const { id = "" } = useParams<{ id: string }>();
  const dispatch = useAppDispatch();
  const [payment, setPayment] = useState<PaymentState | null>(null);
  const [order, setOrder] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [timedOut, setTimedOut] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const startedAt = useRef(Date.now());

  const check = useCallback(async () => {
    try {
      const result = await getPayment(id);
      setPayment(result);
      return result;
    } catch (err) {
      setError(getApiErrorMessage(err, "We couldn't check this payment."));
      return null;
    }
  }, [id]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let cancelled = false;

    getOrder(id).then(setOrder).catch(() => undefined);

    const poll = async () => {
      const result = await check();
      if (cancelled || !result) return;
      if (result.paymentStatus === "pending") {
        if (Date.now() - startedAt.current < POLL_LIMIT_MS) {
          timer = setTimeout(poll, POLL_INTERVAL_MS);
        } else {
          setTimedOut(true);
        }
      } else if (result.paymentStatus === "paid") {
        // The paid products have left the cart.
        dispatch(fetchUserCart());
        getOrder(id).then(setOrder).catch(() => undefined);
      }
    };
    poll();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [id, check, dispatch]);

  const retryPayment = async () => {
    setRetrying(true);
    try {
      const checkout = await startCheckout(id);
      window.location.assign(checkout.checkoutUrl);
    } catch (err) {
      setError(getApiErrorMessage(err, "We couldn't reopen the payment page."));
      setRetrying(false);
    }
  };

  const status = payment?.paymentStatus;
  const cancelled = payment?.status === "Cancelled";

  let title = "Confirming your payment...";
  let body = "This usually takes a few seconds. Please keep this page open.";
  let tone = "text-customBrown";
  if (error) {
    title = "Something went wrong";
    body = error;
    tone = "text-red-600";
  } else if (status === "paid") {
    title = "Payment successful";
    body = `Thank you! Your order${payment?.invoiceNumber ? ` ${payment.invoiceNumber}` : ""} is confirmed. We've emailed you a receipt.`;
    tone = "text-green-700";
  } else if (status === "failed") {
    title = "Payment failed";
    body = "Your payment didn't go through. You can try again.";
    tone = "text-red-600";
  } else if (status === "flagged") {
    title = "We couldn't complete your order";
    body = "Your payment was received but something was wrong with the order. Our team has been notified and will refund you.";
    tone = "text-amber-600";
  } else if (status === "refunded") {
    title = "Order refunded";
    body = "This order's payment has been returned to you.";
  } else if (cancelled) {
    title = "Order cancelled";
    body = "This order was cancelled before it was paid.";
    tone = "text-customGray3";
  } else if (timedOut) {
    title = "Still waiting for confirmation";
    body = "Your payment hasn't been confirmed yet. If you paid, it will show on your orders shortly; you'll also get an email receipt.";
    tone = "text-amber-600";
  }

  const canRetry =
    !cancelled && (status === "failed" || (status === "pending" && timedOut));
  const polling = !error && status === "pending" && !timedOut;

  return (
    <section className="min-h-[70vh] flex items-center justify-center p-5 bg-[#F5F5F5]">
      <div className="bg-white rounded-xl border border-[#D9D9D9] max-w-lg w-full p-8 text-center space-y-4">
        {(polling || !payment) && !error && (
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto" />
        )}
        <h1 className={`text-xl font-semibold ${tone}`}>{title}</h1>
        <p className="text-sm text-customGray3">{body}</p>

        {order && (
          <div className="text-left border-t pt-4 space-y-2 text-sm">
            {order.orderItems.map((line: any) => (
              <div key={line._id} className="flex justify-between gap-4">
                <span className="text-customBrown">
                  {line.name} × {line.quantity}
                </span>
                <span>{formatNaira(line.price * line.quantity)}</span>
              </div>
            ))}
            {order.discount > 0 && (
              <div className="flex justify-between text-green-700">
                <span>Discount</span>
                <span>-{formatNaira(order.discount)}</span>
              </div>
            )}
            <div className="flex justify-between text-customGray3">
              <span>Delivery</span>
              <span>{formatNaira(order.shippingFee)}</span>
            </div>
            <div className="flex justify-between font-semibold text-customBrown border-t pt-2">
              <span>Total</span>
              <span>{formatNaira(order.totalAmount)}</span>
            </div>
          </div>
        )}

        <div className="flex flex-col gap-3 pt-2">
          {canRetry && (
            <button
              onClick={retryPayment}
              disabled={retrying}
              className="bg-primary text-white py-3 rounded-lg disabled:opacity-50"
            >
              {retrying ? "Opening payment page..." : "Try paying again"}
            </button>
          )}
          {status === "pending" && timedOut && !error && (
            <button
              onClick={async () => {
                const result = await check();
                if (result?.paymentStatus === "paid") dispatch(fetchUserCart());
              }}
              className="border border-primary text-primary py-3 rounded-lg"
            >
              Check again
            </button>
          )}
          <Link
            to="/account-information/orders"
            className="text-primary text-sm font-semibold hover:underline"
          >
            View my orders
          </Link>
          <Link to="/products" className="text-sm text-customGray3 hover:underline">
            Continue shopping
          </Link>
        </div>
      </div>
    </section>
  );
};

export default OrderPayment;
