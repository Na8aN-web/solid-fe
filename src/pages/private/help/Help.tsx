import React, { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import InteractiveFAQPage from "../../public/home/components/Faq";

// Define TypeScript types
type SidebarItem = {
  id: string;
  title: string;
  icon: string;
};

type StepContent = {
  title: string;
  description: string[];
};

// Every topic can be opened directly: /help?topic=return-request
export const HELP_TOPICS = {
  placeOrder: "place-order",
  payOrder: "pay-order",
  delivery: "delivery",
  trackOrder: "track-order",
  cancelOrder: "cancel-order",
  returnRequest: "return-request",
  rateProduct: "rate-product",
  faqs: "faqs",
} as const;

const linkClass = "text-primary underline font-medium";

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="space-y-3 text-sm text-gray-700 leading-6">
    <h2 className="text-xl font-medium text-gray-900 mb-2">{title}</h2>
    {children}
  </div>
);

// Main Help Center component
const HelpCenter = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  // Sidebar items data
  const sidebarItems: SidebarItem[] = [
    { id: HELP_TOPICS.placeOrder, title: "Place an order", icon: "clipboard-list" },
    { id: HELP_TOPICS.payOrder, title: "Pay for your order", icon: "credit-card" },
    { id: HELP_TOPICS.delivery, title: "Delivery", icon: "truck" },
    { id: HELP_TOPICS.trackOrder, title: "Track your order", icon: "truck" },
    { id: HELP_TOPICS.cancelOrder, title: "Cancel an order", icon: "x-circle" },
    { id: HELP_TOPICS.returnRequest, title: "Returns & refunds", icon: "refresh-cw" },
    { id: HELP_TOPICS.rateProduct, title: "Rate product", icon: "star" },
    { id: HELP_TOPICS.faqs, title: "FAQs", icon: "help-circle" },
  ];

  const requestedTopic = searchParams.get("topic");
  const topicFromUrl = sidebarItems.some((item) => item.id === requestedTopic)
    ? (requestedTopic as string)
    : null;

  // State to track active sidebar item
  const [activeItem, setActiveItem] = useState(topicFromUrl || HELP_TOPICS.placeOrder);
  // State to track if content is showing on mobile (false means sidebar is showing)
  const [showContentOnMobile, setShowContentOnMobile] = useState(!!topicFromUrl);

  // Follow links to another topic while the page is open.
  useEffect(() => {
    if (topicFromUrl) {
      setActiveItem(topicFromUrl);
      setShowContentOnMobile(true);
    }
  }, [topicFromUrl]);

  // Steps data for place order section
  const orderSteps: StepContent[] = [
    {
      title: "Step 1: Find the part",
      description: [
        "Search by name or part number, or open Products and filter by category, brand, vehicle maker, model, engine and year.",
        "Open a product to see its price, stock, specifications and the vehicles it fits.",
      ],
    },
    {
      title: "Step 2: Add it to your cart",
      description: [
        "Choose the quantity and select Add to Cart, or Buy Now to go straight to your cart.",
        "Wholesale accounts see bulk prices and may have a minimum order quantity.",
      ],
    },
    {
      title: "Step 3: Check out",
      description: [
        "From your cart select Proceed to Checkout. You'll be asked to sign in if you haven't.",
        "Choose or add a delivery address and add any delivery instructions.",
      ],
    },
    {
      title: "Step 4: Pay",
      description: [
        "Place the order and you'll be taken to our secure payment page to pay.",
        "Once payment is confirmed your order shows as paid under Account › Orders.",
      ],
    },
  ];

  // Handle sidebar item click on mobile
  const handleSidebarItemClick = (itemId: string) => {
    setActiveItem(itemId);
    setSearchParams({ topic: itemId }, { replace: true });
    // On mobile, show the content when an item is clicked
    setShowContentOnMobile(true);
  };

  // Handle back button click
  const handleBackClick = () => {
    setShowContentOnMobile(false);
  };

  const getContent = () => {
    switch (activeItem) {
      case HELP_TOPICS.placeOrder:
        return (
          <div>
            <h2 className="text-xl font-medium mb-4">Steps to place an order</h2>
            <div className="space-y-8">
              {orderSteps.map((step, index) => (
                <div key={index} className="flex">
                  <div className="mr-4">
                    <div className="flex items-center justify-center w-6 h-6 bg-[#2D2828] rounded-full">
                      <div className="w-3 h-3 bg-[#D9D9D9] rounded-full"></div>
                    </div>
                  </div>
                  <div className="flex-1">
                    <h3 className="font-medium">{step.title}</h3>
                    <ul className="mt-2 ml-5 list-disc text-sm text-gray-700">
                      {step.description.map((desc, i) => (
                        <li key={i}>{desc}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              ))}
            </div>
            <Link to="/products" className={`inline-block mt-6 ${linkClass}`}>
              Browse products
            </Link>
          </div>
        );
      case HELP_TOPICS.payOrder:
        return (
          <Section title="Paying for your order">
            <p>
              When you place an order you're taken to our payment partner's secure checkout page,
              where you can pay by card, bank transfer or the other options it offers. We never see
              or store your card details.
            </p>
            <p>
              After paying you're brought back to your order, which updates once the payment is
              confirmed. This can take a few moments.
            </p>
            <p>
              An unpaid order is held for a limited time and then cancelled automatically. If you
              left the payment page, open the order under{" "}
              <Link to="/account-information/orders" className={linkClass}>
                Account › Orders
              </Link>{" "}
              and select <strong>Pay now</strong> before it expires.
            </p>
          </Section>
        );
      case HELP_TOPICS.delivery:
        return (
          <Section title="Delivery">
            <p>
              We deliver to the address you choose at checkout. The delivery fee is worked out from
              that address and shown before you pay.
            </p>
            <p>
              You can add instructions for the rider at checkout, and manage your saved addresses
              under{" "}
              <Link to="/account-information/address" className={linkClass}>
                Account › Address Book
              </Link>
              .
            </p>
            <p>
              Delivery times depend on where you are and on the seller. Follow your order's progress
              under{" "}
              <Link to="/help?topic=track-order" className={linkClass}>
                Track your order
              </Link>
              .
            </p>
          </Section>
        );
      case HELP_TOPICS.trackOrder:
        return (
          <Section title="Track your order">
            <p>
              Open{" "}
              <Link to="/account-information/orders" className={linkClass}>
                Account › Orders
              </Link>{" "}
              and select an order to see where it is. Each order moves through these stages:
            </p>
            <ul className="ml-5 list-disc space-y-1">
              <li><strong>Pending</strong>: placed, waiting for payment or for the seller.</li>
              <li><strong>Processing</strong>: paid, and the seller is preparing it.</li>
              <li><strong>Shipped</strong>: on its way to you.</li>
              <li><strong>Delivered</strong>: it has arrived.</li>
              <li><strong>Cancelled</strong>: the order was cancelled.</li>
            </ul>
            <p>An order with items from several sellers can have items at different stages.</p>
          </Section>
        );
      case HELP_TOPICS.cancelOrder:
        return (
          <Section title="Cancel an order">
            <p>
              You can cancel an order that hasn't been paid, or one that's paid but hasn't shipped
              yet. Open it under{" "}
              <Link to="/account-information/orders" className={linkClass}>
                Account › Orders
              </Link>{" "}
              and select <strong>Cancel order</strong>.
            </p>
            <p>
              If you'd already paid, a refund is recorded straight away and paid back to you by our
              team. Once anything in the order has shipped it can't be cancelled; see{" "}
              <Link to="/help?topic=return-request" className={linkClass}>
                Returns &amp; refunds
              </Link>{" "}
              instead.
            </p>
          </Section>
        );
      case HELP_TOPICS.returnRequest:
        return (
          <Section title="Returns & refunds">
            <p>
              If a part is wrong, faulty or doesn't fit, contact us with your order number and a
              description of the problem (photos help). We'll tell you whether it can be returned
              and how.
            </p>
            <p>
              <Link to="/contact" className={linkClass}>
                Contact us about a return
              </Link>
            </p>
            <p>
              Refunds for cancelled paid orders are paid back to you by our team, and you're
              notified when it's done.
            </p>
          </Section>
        );
      case HELP_TOPICS.rateProduct:
        return (
          <Section title="Rate a product">
            <p>
              Once an order is delivered you can review each product in it, once per product. Go
              to{" "}
              <Link to="/account-information/ratings" className={linkClass}>
                Account › Pending Ratings
              </Link>{" "}
              to see the products waiting for your review.
            </p>
            <p>Reviews are checked by our team before they appear on the product page.</p>
          </Section>
        );
      case HELP_TOPICS.faqs:
        return <InteractiveFAQPage />;
      default:
        return <div>Select an option from the sidebar</div>;
    }
  };

  const getIcon = (iconName: string) => {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width="14"
        height="18"
        fill="none"
        stroke="currentColor"
      >
        <path
          d="M4.5 2.125H1.375V17.125H12.625V2.125H9.5M3.25 13.375H10.75M4.5 3.375H9.5L10.125 0.875H3.875L4.5 3.375ZM4.5 11.5L6.375 10.875L10.125 7.125L8.875 5.875L5.125 9.625L4.5 11.5Z"
          stroke-linejoin="round"
        />
      </svg>
    );
  };


  return (
    <>
      <nav className="bg-[#F5F5F5] p-4 border-b hidden md:block">
        <div className="mx-auto flex items-center">
          <div className="flex space-x-6 ml-[50px]">
            <Link to="/" className="text-gray-500 hover:text-gray-700">
              Home
            </Link>
            <img src="/arrow-right.svg" alt="arrow facing right" />
            <button className="text-gray-900 font-semibold">
              Help
            </button>
          </div>
        </div>
      </nav>
      <div className="min-h-screen bg-gray-100">
        {/* Header */}
        <header className="relative bg-primary text-white py-16 px-16">
          {/* Background Image */}
          <div className="absolute inset-0 overflow-hidden">
            <div
              className="absolute inset-0"
              style={{
                backgroundImage: "url('help.png')",
                backgroundSize: "cover",
                backgroundPosition: "center",
                backgroundRepeat: "no-repeat",
              }}
            ></div>
            {/* Blue Overlay */}
            <div className="absolute inset-0 bg-primary opacity-90"></div>
          </div>

          {/* Content */}
          <div className="mx-auto relative">
            <h1 className="text-[20px] font-medium">Help Center</h1>
            <h2 className="text-[32px] font-bold mt-1">
              We are here to help you!
            </h2>

            {/* Search Bar */}
            <div className="mt-8 max-w-md">
              <div className="relative rounded-md shadow-sm">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <svg
                    className="h-5 w-5 text-gray-400"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                    />
                  </svg>
                </div>
                <input
                  type="text"
                  className="py-3 bg-[#D9D9D9] block w-full pl-10 text-gray-700 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Search"
                />
              </div>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <div className="mx-auto py-6 px-4 md:px-32 md:py-16">
          <div className="flex flex-col md:flex-row gap-6">
            {/* Mobile Back Button - Only shown when content is active on mobile */}
            {showContentOnMobile && (
              <button
                className="flex items-center mb-4 text-primary font-medium md:hidden"
                onClick={handleBackClick}
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="mr-2"
                >
                  <path d="M19 12H5M12 19l-7-7 7-7" />
                </svg>
                Back to Help Topics
              </button>
            )}

            {/* Sidebar - Hidden on mobile when content is showing */}
            <div
              className={`w-full md:w-64 flex-shrink-0 ${showContentOnMobile ? "hidden md:block" : "block"}`}
            >
              <div className="space-y-1">
                {sidebarItems.map((item) => (
                  <button
                    key={item.id}
                    className={`flex items-center px-[30px] py-[30px] text-[16px] font-semibold w-full text-left rounded-[8px] ${
                      activeItem === item.id
                        ? "bg-primary text-white font-medium border-r-[3px] border-l-[3px] border-[#FFC300]"
                        : "bg-[#E3E6EA] text-[#3D3D3D] hover:bg-gray-300 border-r-[3px] border-l-[3px] border-primary"
                    }`}
                    onClick={() => handleSidebarItemClick(item.id)}
                  >
                    <span className="mr-3">{getIcon(item.icon)}</span>
                    {item.title}
                  </button>
                ))}
              </div>
            </div>

            {/* Content Area - Hidden on mobile when sidebar is showing */}
            <div
              className={`flex-1 ${showContentOnMobile ? "block" : "hidden md:block"}`}
            >
              <h1 className="text-xl font-bold mb-6">
                {sidebarItems.find((item) => item.id === activeItem)?.title}
              </h1>
              <div className="bg-white p-6 border border-gray-200 rounded-md">
                {getContent()}
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default HelpCenter;
