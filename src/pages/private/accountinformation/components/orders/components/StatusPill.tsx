import React from "react";
import { StatusPillProps } from "../types/order";

// An unpaid Pending order shows as awaiting payment.
const StatusPill: React.FC<StatusPillProps> = ({ status, paymentStatus }) => {
    const label =
        status === "Pending" && paymentStatus !== "paid"
            ? paymentStatus === "failed"
                ? "Payment failed"
                : "Awaiting payment"
            : paymentStatus === "refunded"
                ? "Refunded"
                : status;

    const getStatusColor = () => {
        switch (label) {
            case "Delivered":
                return "bg-green-100 text-green-600";
            case "Processing":
            case "Pending":
            case "Awaiting payment":
                return "bg-yellow-100 text-yellow-600";
            case "Shipped":
                return "bg-blue-100 text-blue-600";
            case "Refunded":
                return "bg-orange-100 text-orange-600";
            case "Cancelled":
            case "Payment failed":
                return "bg-red-100 text-red-600";
            default:
                return "bg-gray-100 text-gray-600";
        }
    };

    return (
        <span className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap ${getStatusColor()}`}>
            {label}
        </span>
    );
};

export default StatusPill;
