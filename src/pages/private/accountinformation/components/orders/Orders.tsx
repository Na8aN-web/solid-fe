import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ApiOrder, Order } from "./types/order";
import { Package, Truck } from "lucide-react";
import ProductIcon from "../../../../../assets/productIcon.svg";
import { getMyOrders } from "../../../../../services/orders/api";
import { formatNaira } from "../../../../../services/api/normalize";
import { getApiErrorMessage } from "../../../../../services/api/axios";
import OrderStatsCard from "./components/OrderStatsCard";
import OrderList from "./components/OrderList";
import OrderDetail from "./components/OrderDetail";
import OrderTracking from "./components/OrderTracking";

const toViewOrder = (raw: ApiOrder): Order => {
    const first = raw.orderItems?.[0];
    const more = (raw.orderItems?.length ?? 1) - 1;
    return {
        id: raw._id,
        ref: raw.invoiceNumber || raw._id.slice(-8).toUpperCase(),
        name: first ? `${first.name}${more > 0 ? ` +${more} more` : ""}` : "Order",
        price: formatNaira(raw.totalAmount),
        date: new Date(raw.createdAt).toLocaleDateString(),
        status: raw.status,
        paymentStatus: raw.paymentStatus,
        image: first?.image || ProductIcon,
        raw,
    };
};

// Main Orders component: GET /orders/my
const Orders: React.FC = () => {
    const [activeView, setActiveView] = useState<"list" | "detail" | "tracking">("list");
    const [activeFilter, setActiveFilter] = useState<string>("All");
    const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
    const [orders, setOrders] = useState<Order[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const { orders: list } = await getMyOrders();
            const view = (list as ApiOrder[]).map(toViewOrder);
            setOrders(view);
            // Keep an open order in step with what the API now says.
            setSelectedOrder((current) =>
                current ? view.find((o) => o.id === current.id) ?? null : null
            );
        } catch (err) {
            setError(getApiErrorMessage(err, "We couldn't load your orders."));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    const countOf = useMemo(
        () => (status: string) => orders.filter((o) => o.status === status).length,
        [orders]
    );

    // Handle view details button click
    const handleViewDetails = (order: Order) => {
        setSelectedOrder(order);
        setActiveView("detail");
    };

    // Handle track order button click
    const handleTrackOrder = (order: Order) => {
        setSelectedOrder(order);
        setActiveView("tracking");
    };

    // Handle back button click
    const handleBackToList = () => {
        setActiveView("list");
        setSelectedOrder(null);
    };

    // Filters for the tabs
    const filters: Array<{ id: string; label: string }> = [
        { id: "All", label: `All (${orders.length})` },
        ...["Pending", "Processing", "Shipped", "Delivered", "Cancelled"].map((status) => ({
            id: status,
            label: `${status} (${countOf(status)})`,
        })),
    ];

    // Render the active view
    const renderActiveView = () => {
        switch (activeView) {
            case "detail":
                return selectedOrder ? (
                    <OrderDetail order={selectedOrder} onBack={handleBackToList} onChanged={load} />
                ) : (
                    <div className="p-6 bg-white rounded-lg border border-gray-200">
                        <p>Order not found. Please go back and try again.</p>
                        <button
                            onClick={handleBackToList}
                            className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                        >
                            Back to Orders
                        </button>
                    </div>
                );
            case "tracking":
                return selectedOrder ? (
                    <OrderTracking order={selectedOrder} onBack={handleBackToList} />
                ) : (
                    <div className="p-6 bg-white rounded-lg border border-gray-200">
                        <p>Order not found. Please go back and try again.</p>
                        <button
                            onClick={handleBackToList}
                            className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                        >
                            Back to Orders
                        </button>
                    </div>
                );
            case "list":
            default:
                return (
                    <div>
                        <div>
                            <div className="hidden md:flex justify-between border-b border-[#D9D9D9] p-6 flex-wrap ">
                                <OrderStatsCard
                                    icon={<Package size={20} />}
                                    title="Total orders"
                                    value={String(orders.length)}
                                />
                                <OrderStatsCard
                                    icon={<Truck size={20} />}
                                    title="Delivered"
                                    value={String(countOf("Delivered"))}
                                />
                                <OrderStatsCard
                                    icon={<Package size={20} />}
                                    title="In progress"
                                    value={String(countOf("Processing") + countOf("Shipped"))}
                                />
                                <OrderStatsCard
                                    icon={<Package size={20} />}
                                    title="Cancelled"
                                    value={String(countOf("Cancelled"))}
                                />
                            </div>
                        </div>
                        <div className="mb-4 border-b px-6 py-4 border-gray-200">
                            <div className="flex overflow-x-auto">
                                {filters.map((filter) => (
                                    <button
                                        key={filter.id}
                                        className={`px-4 py-2 whitespace-nowrap ${activeFilter === filter.id
                                                ? "border-b-2 border-primary text-primary font-medium"
                                                : "text-gray-500"
                                            }`}
                                        onClick={() => setActiveFilter(filter.id)}
                                    >
                                        {filter.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                        {loading && orders.length === 0 ? (
                            <p className="p-6 text-center text-gray-500">Loading your orders...</p>
                        ) : error ? (
                            <div className="p-6 text-center">
                                <p className="text-red-600 mb-3">{error}</p>
                                <button onClick={load} className="px-4 py-2 bg-primary text-white rounded-lg">
                                    Try again
                                </button>
                            </div>
                        ) : (
                        <OrderList
                            orders={orders}
                            onViewDetails={handleViewDetails}
                            onTrackOrder={handleTrackOrder}
                            activeFilter={activeFilter}
                        />
                        )}
                    </div>
                );
        }
    };

    return (
        <div className="p-6">
            <h2 className="text-xl font-semibold mb-6">Orders</h2>
            <div className="bg-white border border-[#D9D9D9]">
                {renderActiveView()}
            </div>
        </div>
    );
};

export default Orders;