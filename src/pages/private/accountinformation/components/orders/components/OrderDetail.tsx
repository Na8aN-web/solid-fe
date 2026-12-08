import React, { useState } from "react";
import { ArrowLeft } from "lucide-react";
import { OrderDetailProps } from "../types/order";
import StatusPill from "./StatusPill";
import { formatNaira } from "../../../../../../services/api/normalize";
import { getApiErrorMessage } from "../../../../../../services/api/axios";
import { cancelOrder, startCheckout } from "../../../../../../services/orders/api";
import { useToast } from "../../../../../../components/Toast";
import { orderSteps } from "./orderSteps";

const OrderDetail: React.FC<OrderDetailProps> = ({ order, onBack, onChanged }) => {
    const { toast } = useToast();
    const [busy, setBusy] = useState<"pay" | "cancel" | null>(null);
    const raw = order.raw;
    const steps = orderSteps(raw);
    const address = raw.deliveryAddressSnapshot;

    const unpaid = raw.status === "Pending" && raw.paymentStatus !== "paid";
    // A paid order can be cancelled until something ships (the API decides).
    const nothingShipped = raw.orderItems.every(
        (line) => !line.fulfilmentStatus || ["Pending", "Processing"].includes(line.fulfilmentStatus)
    );
    const canCancel =
        raw.status !== "Cancelled" &&
        raw.paymentStatus !== "refunded" &&
        (unpaid || (raw.paymentStatus === "paid" && nothingShipped && raw.status !== "Delivered"));

    const pay = async () => {
        setBusy("pay");
        try {
            const checkout = await startCheckout(raw._id);
            window.location.assign(checkout.checkoutUrl);
        } catch (err) {
            toast(getApiErrorMessage(err, "We couldn't open the payment page."), "error");
            setBusy(null);
        }
    };

    const cancel = async () => {
        const paid = raw.paymentStatus === "paid";
        const ok = window.confirm(
            paid
                ? "Cancel this order? Your payment will be refunded."
                : "Cancel this order?"
        );
        if (!ok) return;
        setBusy("cancel");
        try {
            await cancelOrder(raw._id);
            toast(paid ? "Order cancelled. Your refund is on its way." : "Order cancelled.", "success");
            onChanged();
        } catch (err) {
            toast(getApiErrorMessage(err, "We couldn't cancel this order."), "error");
        } finally {
            setBusy(null);
        }
    };

    return (
        <div className="bg-white rounded-lg border border-gray-200">
            <div className="p-4 border-b border-gray-200 flex items-center">
                <button onClick={onBack} className="mr-3">
                    <ArrowLeft size={18} />
                </button>
                <h2 className="text-lg font-semibold">Order Details</h2>
            </div>

            <div className="p-4">
                <div className="flex justify-between items-start mb-6">
                    <div>
                        <h3 className="text-sm text-gray-500">Order Number</h3>
                        <p className="font-medium">{order.ref}</p>
                        <p className="text-xs text-gray-500">Placed {order.date}</p>
                    </div>
                    <StatusPill status={order.status} paymentStatus={order.paymentStatus} />
                </div>

                {unpaid && (
                    <div className="mb-6 p-3 rounded-lg bg-yellow-50 text-sm text-yellow-800">
                        This order hasn't been paid yet
                        {raw.expiresAt
                            ? ` and will be cancelled on ${new Date(raw.expiresAt).toLocaleString()}`
                            : ""}
                        .
                    </div>
                )}

                {raw.status !== "Cancelled" && !unpaid && (
                    <div className="border-t border-gray-100 pt-4 mb-6">
                        <h3 className="text-sm font-medium mb-3">Order Tracking</h3>
                        <div className="relative">
                            {steps.map((step, index) => (
                                <div key={step.label} className="flex mb-4 relative">
                                    <div className="mr-3">
                                        <div className={`w-6 h-6 rounded-full flex items-center justify-center ${
                                            step.completed ? "bg-green-500 text-white" : "bg-gray-200"
                                        }`}>
                                            {step.completed ? "✓" : ""}
                                        </div>
                                        {index < steps.length - 1 && (
                                            <div className={`absolute left-3 top-6 w-0.5 h-6 ${
                                                steps[index + 1].completed ? "bg-green-500" : "bg-gray-200"
                                            }`} />
                                        )}
                                    </div>
                                    <div>
                                        <p className="font-medium">{step.label}</p>
                                        {step.note && <p className="text-sm text-gray-500">{step.note}</p>}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                <div className="border-t border-gray-100 pt-4 mb-6">
                    <h3 className="text-sm font-medium mb-3">Order Items</h3>
                    <div className="space-y-3">
                        {raw.orderItems.map((line) => (
                            <div key={line._id} className="flex gap-4 p-3 border border-gray-100 rounded-lg">
                                {line.image && (
                                    <img src={line.image} alt={line.name} className="w-12 h-12 object-cover" />
                                )}
                                <div className="flex-grow">
                                    <h4 className="font-medium">{line.name}</h4>
                                    <p className="text-sm text-gray-500">
                                        {line.quantity} × {formatNaira(line.price)}
                                        {line.fulfilmentStatus && line.fulfilmentStatus !== raw.status
                                            ? ` · ${line.fulfilmentStatus}`
                                            : ""}
                                    </p>
                                </div>
                                <div className="font-medium">{formatNaira(line.price * line.quantity)}</div>
                            </div>
                        ))}
                    </div>
                </div>

                {address && (
                    <div className="border-t border-gray-100 pt-4 mb-6">
                        <h3 className="text-sm font-medium mb-3">Shipping Address</h3>
                        <p className="text-gray-700">
                            {[address.firstName, address.lastName].filter(Boolean).join(" ")}
                            <br />
                            {address.street}
                            <br />
                            {[address.city, address.state].filter(Boolean).join(", ")}
                        </p>
                    </div>
                )}

                <div className="border-t border-gray-100 pt-4">
                    <h3 className="text-sm font-medium mb-3">Payment Information</h3>
                    <div className="flex justify-between mb-2">
                        <span className="text-gray-500">Subtotal</span>
                        <span>{formatNaira(raw.itemsPrice ?? 0)}</span>
                    </div>
                    {(raw.discount ?? 0) > 0 && (
                        <div className="flex justify-between mb-2 text-green-700">
                            <span>Discount</span>
                            <span>-{formatNaira(raw.discount ?? 0)}</span>
                        </div>
                    )}
                    <div className="flex justify-between mb-2">
                        <span className="text-gray-500">Shipping</span>
                        <span>{formatNaira(raw.shippingFee ?? 0)}</span>
                    </div>
                    <div className="flex justify-between font-semibold">
                        <span>Total</span>
                        <span>{formatNaira(raw.totalAmount)}</span>
                    </div>
                </div>

                {(unpaid || canCancel) && (
                    <div className="border-t border-gray-100 pt-4 mt-6 flex flex-wrap gap-3">
                        {unpaid && (
                            <button
                                onClick={pay}
                                disabled={busy !== null}
                                className="px-5 py-3 rounded-lg bg-primary text-white text-sm font-semibold disabled:opacity-50"
                            >
                                {busy === "pay" ? "Opening payment page..." : "Pay now"}
                            </button>
                        )}
                        {canCancel && (
                            <button
                                onClick={cancel}
                                disabled={busy !== null}
                                className="px-5 py-3 rounded-lg border border-red-300 text-red-600 text-sm font-semibold disabled:opacity-50"
                            >
                                {busy === "cancel" ? "Cancelling..." : "Cancel order"}
                            </button>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};

export default OrderDetail;
