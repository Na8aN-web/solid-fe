// The buyer's orders (GET /orders/my), as the account pages show them.
import type { OrderStatus, PaymentStatus } from "../../../../../../services/orders/api";

export interface OrderLine {
    _id: string;
    product: string;
    name: string;
    partNumber?: string;
    image?: string;
    quantity: number;
    /** Naira. */
    price: number;
    fulfilmentStatus?: OrderStatus;
}

/** An order as normalizeOrder returns it: amounts in naira. */
export interface ApiOrder {
    _id: string;
    orderItems: OrderLine[];
    deliveryAddressSnapshot?: {
        firstName?: string;
        lastName?: string;
        street?: string;
        city?: string;
        state?: string;
    };
    itemsPrice?: number;
    discount?: number;
    shippingFee?: number;
    totalAmount: number;
    status: OrderStatus;
    paymentStatus: PaymentStatus;
    invoiceNumber?: string;
    expiresAt?: string;
    createdAt: string;
}

export interface Order {
    id: string;
    /** The invoice number once paid, else the end of the id. */
    ref: string;
    name: string;
    price: string;
    date: string;
    status: OrderStatus;
    paymentStatus: PaymentStatus;
    image: string;
    raw: ApiOrder;
}

export interface OrderStatsCardProps {
    icon: React.ReactNode;
    title: string;
    value: string;
}

export interface StatusPillProps {
    status: Order["status"];
    paymentStatus?: PaymentStatus;
}

export interface OrderDetailProps {
    order: Order;
    onBack: () => void;
    onChanged: () => void;
}

export interface OrderTrackingProps {
    order: Order;
    onBack: () => void;
}

export interface OrderListProps {
    orders: Order[];
    onViewDetails: (order: Order) => void;
    onTrackOrder: (order: Order) => void;
    activeFilter: string;
}

export interface OrderListItemProps {
    order: Order;
    onViewDetails: (order: Order) => void;
    onTrackOrder?: (order: Order) => void;
    isTable?: boolean;
}

export interface SearchInputProps {
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
}
