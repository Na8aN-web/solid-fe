import React from "react";
import { ArrowLeft, Truck } from "lucide-react";
import { OrderTrackingProps } from "../types/order";
import StatusPill from "./StatusPill";
import { orderSteps } from "./orderSteps";

const OrderTracking: React.FC<OrderTrackingProps> = ({ order, onBack }) => {
    const steps = orderSteps(order.raw);
    const unpaid = order.status === "Pending" && order.paymentStatus !== "paid";
    const itemCount = order.raw.orderItems.reduce((sum, line) => sum + line.quantity, 0);

    return (
        <div className="bg-white rounded-lg border border-gray-200">
            <div className="p-4 border-b border-gray-200 flex items-center">
                <button onClick={onBack} className="mr-3">
                    <ArrowLeft size={18} />
                </button>
                <h2 className="text-lg font-semibold">Track Order</h2>
            </div>

            <div className="p-4">
                <div className="flex justify-between items-start mb-6">
                    <div>
                        <h3 className="text-sm text-gray-500">Order Number</h3>
                        <p className="font-medium">{order.ref}</p>
                    </div>
                    <StatusPill status={order.status} paymentStatus={order.paymentStatus} />
                </div>

                <div className="flex gap-3 mb-6">
                    <img src={order.image} alt={order.name} className="w-12 h-12 object-cover" />
                    <div>
                        <h4 className="font-medium">{order.name}</h4>
                        <p className="text-sm text-gray-500">Items: {itemCount}</p>
                    </div>
                </div>

                <div className="bg-blue-50 p-4 rounded-lg mb-6">
                    <div className="flex items-center gap-2 mb-2">
                        <Truck size={18} className="text-blue-600" />
                        <h3 className="font-medium text-blue-600">Delivery Status</h3>
                    </div>
                    <p className="text-gray-700">
                        {order.status === "Cancelled"
                            ? "This order was cancelled."
                            : unpaid
                                ? "This order is waiting for payment."
                                : `Your order is currently ${order.status.toLowerCase()}.`}
                    </p>
                </div>

                {order.status !== "Cancelled" && !unpaid && (
                    <div className="border-t border-gray-100 pt-4">
                        <h3 className="text-sm font-medium mb-3">Tracking Timeline</h3>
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
                                        <p className="text-sm text-gray-500">
                                            {step.note || (step.completed ? "Done" : "Pending")}
                                        </p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default OrderTracking;
