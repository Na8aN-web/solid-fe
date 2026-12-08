import { ApiOrder } from "../types/order";

const RANK: Record<string, number> = {
    Pending: 0,
    Processing: 1,
    Shipped: 2,
    Delivered: 3,
};

/** The fulfilment steps of a paid order, from its (computed) status. */
export const orderSteps = (order: ApiOrder) => {
    const rank = RANK[order.status] ?? 0;
    return [
        {
            label: "Order Placed",
            note: new Date(order.createdAt).toLocaleString(),
            completed: true,
        },
        { label: "Processing", note: "", completed: rank >= 1 },
        { label: "Shipped", note: "", completed: rank >= 2 },
        { label: "Delivered", note: "", completed: rank >= 3 },
    ];
};
