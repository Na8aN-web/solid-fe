import React, { useState, useEffect, useMemo } from "react";
import { Plus } from "lucide-react";
import { Minus } from "lucide-react";
import RecommendedProduct from "../../../private/home/components/RecommendedProduct";
import { Link, useParams } from "react-router-dom";
import { useAppDispatch, useAppSelector } from "../../../../store/hooks";
import {
  fetchProductById,
  fetchRelatedProducts,
} from "../../../../store/slices/productSlice";
import SuccessModal from "../../../../components/SuccessModal";
import { Product } from "../../../../services/products/types";
import { useNavigate } from "react-router-dom";
import { addProductToCart } from "../../../../store/slices/cartSlice";
import { FaStar } from "react-icons/fa";
import LoaderSpinner from "../../../../components/LoaderSpinner";
import { useTrackProductView } from "../../../../hooks/useTrackProductView";

const ProductDetails = () => {
  const { id } = useParams<{ id: string }>();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  useTrackProductView(id);

  // UI State
  const [activeTab, setActiveTab] = useState<
    "description" | "specs" | "reviews"
  >("description");
  const [isDescriptionOpen, setIsDescriptionOpen] = useState(false);
  const [isSpecsOpen, setIsSpecsOpen] = useState(false);
  const [isReviewsOpen, setIsReviewsOpen] = useState(false);
  const [quantityCount, setQuantityCount] = useState<number>(1);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [modalProductName, setModalProductName] = useState<string>("");

  // Redux State
  useEffect(() => {
    // Reset all UI states when product changes
    setActiveTab("description");
    setIsDescriptionOpen(false);
    setIsSpecsOpen(false);
    setIsReviewsOpen(false);
    setQuantityCount(1);
  }, [id]);

  // Your existing useEffect for fetching data
  useEffect(() => {
    if (id) {
      dispatch(fetchProductById(id));
      dispatch(fetchRelatedProducts(id));
    }
  }, [dispatch, id]);

  const product = useAppSelector(
    (state) => state.products.product as Product | null,
  );
  const relatedProducts = useAppSelector(
    (state) => state.products.relatedProducts,
  );
  const loading = useAppSelector((state) => state.products.loading);
  const error = useAppSelector((state) => state.products.error);
  const { loading: cartLoading } = useAppSelector((state) => state.cart);

  // Fetch product data
  useEffect(() => {
    if (id) {
      dispatch(fetchProductById(id));
      dispatch(fetchRelatedProducts(id));
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [dispatch, id]);

  // Price Calculations
  const priceCalculations = useMemo(() => {
    if (!product) return null;
    const pricePerUnit = product.salesPrice || 0;
    const regularPricePerUnit = product.regularPrice || 0;
    const discountPerUnit = regularPricePerUnit - pricePerUnit;
    const discountPercentage =
      regularPricePerUnit > 0
        ? Math.round((discountPerUnit / regularPricePerUnit) * 100)
        : 0;

    const subtotal = pricePerUnit * quantityCount;
    const totalDiscount = discountPerUnit * quantityCount;
    const total = subtotal;

    return {
      discountPercentage,
      subtotal: Math.floor(subtotal),
      totalDiscount: Math.floor(totalDiscount),
      total: Math.floor(total),
      pricePerUnit: Math.floor(pricePerUnit),
      regularPricePerUnit: Math.floor(regularPricePerUnit),
    };
  }, [quantityCount, product]);

  // Star Rating Calculation
  const starCount = useMemo(() => {
    const reviews = product?.numReviews || 0;
    if (reviews >= 60) return 5;
    if (reviews >= 30) return 4;
    if (reviews >= 20) return 3;
    if (reviews >= 10) return 2;
    if (reviews >= 1) return 1;
    return 0;
  }, [product?.numReviews]);

  // Handlers

  const handleCloseModal = () => {
    setShowSuccessModal(false);
  };

  const handleViewCart = () => {
    setShowSuccessModal(false);
    navigate("/cart");
  };

  const handleAddToCart = () => {
    if (!product) return;

    dispatch(
      addProductToCart({
        productId: product._id,
        quantity: quantityCount,
        productData: {
          _id: product._id,
          name: product.name,
          images: product.images || [],
          salesPrice: product.salesPrice,
          displayPrice: product.salesPrice,
          regularPrice: product.regularPrice,
          stockStatus: product.stockStatus,
          brand: product.brand,
          category: product.category,
          maker: product.brand?.name || "Unknown",
        },
      }),
    ).then(() => {
      setModalProductName(product.name);
      setShowSuccessModal(true);
    });
  };

  const handleBuyNow = () => {
    if (!product) return;

    dispatch(
      addProductToCart({
        productId: product._id,
        quantity: quantityCount,
        productData: {
          _id: product._id,
          name: product.name,
          images: product.images || [],
          salesPrice: product.salesPrice,
          displayPrice: product.salesPrice,
          regularPrice: product.regularPrice,
          stockStatus: product.stockStatus,
          brand: product.brand,
          category: product.category,
          maker: product.brand?.name || "Unknown",
        },
      }),
    ).then(() => {
      navigate("/cart");
    });
  };

  // Loading and Error States
  if (loading) {
    return (
      <div className="flex justify-center items-center h-[60vh]">
        <LoaderSpinner txt="Product" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex justify-center items-center h-[60vh]">
        <div className="text-red-500">Error loading product: {error}</div>
      </div>
    );
  }

  if (!product || !priceCalculations) {
    return (
      <div className="flex justify-center items-center h-[60vh]">
        <LoaderSpinner />
      </div>
    );
  }

  const {
    name = "Unknown Product",
    brand,
    briefDescription = "No description available",
    images = [],
    quantityInStock = 0,
    numReviews = 0,
    store = "Unknown Store",
  } = product;

  return (
    <div className="bg-[#F5F5F5] pb-10">
      <section className="lg:px-5 lg:py-4">
        {/* Breadcrumb */}
        <h2 className="py-2 px-5">
          <Link to="/products">
            <img src="/white-left.png" alt="back" />
          </Link>
        </h2>

        <div className="lg:flex lg:gap-6">
          {/* Left Column - Product Details */}
          <div className="py-6 px-4 lg:px-8 flex flex-col lg:w-2/3 gap-6 lg:gap-10 lg:flex-row bg-white lg:rounded-lg">
            {/* Image Gallery */}
            <div className="flex-1">
              <ProductImageGallery images={images} name={name} />
              <ShareSection />
            </div>

            {/* Product Info */}
            <div className="space-y-3 flex-1">
              <h2 className="text-xl text-customBrown">{name}</h2>

              <StarRating rating={starCount} numReviews={numReviews} />
              {/* brand */}
              <p className="text-sm text-customGray3">
                Brand:
                <span className="text-customBrown">{brand?.name}</span>
              </p>

              <PriceDisplay prices={priceCalculations} />

              <StockIndicator quantity={quantityInStock} stockStatus={product.stockStatus} />
              {/* description */}
              <div>
                <h3 className="text-sm text-shadeGray font-medium pb-2">
                  Description
                </h3>
                <p className="text-sm text-customGray2">{briefDescription}</p>
              </div>

              <DeliveryWarrantyInfo />

              {/* <SellerInformation store={store} /> */}
            </div>
          </div>

          {/* Right Column - Order Details */}
          <div className="py-6 px-4 lg:px-8 bg-white lg:rounded-lg lg:w-1/3 self-start">
            <OrderDetails
              quantityCount={quantityCount}
              setQuantityCount={setQuantityCount}
              prices={priceCalculations}
            />

            <DeliveryReturnsSection />

            <OrderForm
              prices={priceCalculations}
              onBuyNow={handleBuyNow}
              onAddToCart={handleAddToCart}
              cartLoading={cartLoading}
              stockStatus={product.stockStatus}
            />
          </div>
        </div>
      </section>

      {/* Product Specifications Tabs */}
      <ProductTabs
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        isDescriptionOpen={isDescriptionOpen}
        setIsDescriptionOpen={setIsDescriptionOpen}
        isSpecsOpen={isSpecsOpen}
        setIsSpecsOpen={setIsSpecsOpen}
        isReviewsOpen={isReviewsOpen}
        setIsReviewsOpen={setIsReviewsOpen}
        product={product}
        starCount={starCount}
      />

      <RecommendedProduct relatedProducts={relatedProducts} />
      <SuccessModal
        isOpen={showSuccessModal}
        onClose={handleCloseModal}
        onViewCart={handleViewCart}
        productName={modalProductName}
        title="Success!"
        message={`${modalProductName} has been successfully added to your cart.`}
        viewCartText="View Cart"
        continueShoppingText="Continue Shopping"
      />
    </div>
  );
};

// Sub-Components
const ImageFallback = ({ size }: { size: string }) => (
  <div className={`${size} flex items-center justify-center bg-gray-100 text-xs text-gray-400`}>
    No image
  </div>
);

/** One large image and a thumbnail per product image; broken links show a placeholder. */
const ProductImageGallery = ({ images, name }: { images: string[]; name: string }) => {
  const [selected, setSelected] = useState(0);
  const [failed, setFailed] = useState<Record<string, boolean>>({});
  const list = images.filter(Boolean);

  useEffect(() => {
    setSelected(0);
    setFailed({});
  }, [images]);

  const markFailed = (src: string) => setFailed((prev) => ({ ...prev, [src]: true }));
  const current = list[selected];

  return (
    <div className="flex flex-col flex-1 items-center gap-8 w-full pt-8 lg:pt-16">
      <div className="w-full max-w-[320px] aspect-square border rounded flex items-center justify-center bg-white">
        {current && !failed[current] ? (
          <img
            src={current}
            alt={name}
            onError={() => markFailed(current)}
            className="w-full h-full object-contain"
          />
        ) : (
          <ImageFallback size="w-full h-full" />
        )}
      </div>
      {list.length > 1 && (
        <div className="flex items-center gap-3 flex-wrap justify-center w-full">
          {list.map((src, i) => (
            <button
              type="button"
              key={`${src}-${i}`}
              onClick={() => setSelected(i)}
              aria-label={`Show image ${i + 1} of ${name}`}
              className={`border p-2 rounded ${i === selected ? "border-primary ring-1 ring-primary" : "border-gray-200"}`}
            >
              {failed[src] ? (
                <ImageFallback size="w-[65px] h-[65px]" />
              ) : (
                <img
                  src={src}
                  alt=""
                  onError={() => markFailed(src)}
                  className="w-[65px] h-[65px] object-contain"
                />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

const ShareSection = () => (
  <div className="flex justify-between flex-1 items-center pt-8">
    <p className="text-sm text-customGray3">Share This Product</p>
    <div className="flex gap-2">
      <img src="/facebookshare.svg" alt="Share on Facebook" />
      <img src="/xshare.svg" alt="Share on X" />
      <img src="/whatsappshare.svg" alt="Share on WhatsApp" />
    </div>
  </div>
);

const StarRating = ({
  rating,
  numReviews,
}: {
  rating: number;
  numReviews: number;
}) => {
  const Star = FaStar as unknown as React.FC<React.SVGProps<SVGSVGElement>>;

  return (
    <div className="flex gap-2 items-center">
      <div className="flex gap-1">
        {[...Array(5)].map((_, index) => (
          <Star
            key={index}
            color={index < rating ? "gold" : "lightgrey"}
            className="w-4 h-4"
          />
        ))}
      </div>
      <span className="text-xs text-customGray3">({numReviews} reviews)</span>
    </div>
  );
};

const PriceDisplay = ({ prices }: { prices: any }) => (
  <>
    <p className="text-xl text-customBrown">
      ₦{prices.pricePerUnit.toLocaleString()}
      {prices.discountPercentage > 0 && (
        <span className="text-sm text-customGray3 line-through ml-2">
          ₦{prices.regularPricePerUnit.toLocaleString()}
        </span>
      )}
    </p>
    {prices.discountPercentage > 0 && (
      <p className="text-xs text-customGray3">
        You save ₦{(prices.regularPricePerUnit - prices.pricePerUnit).toLocaleString()} (
        {prices.discountPercentage}%)
      </p>
    )}
  </>
);

const StockIndicator = ({ quantity, stockStatus }: { quantity: number; stockStatus?: string }) => {
  if (stockStatus === "Out of Stock" || quantity <= 0) {
    return <p className="text-xs font-medium text-[#F24844]">Out of stock</p>;
  }
  const low = quantity <= 10;
  return (
    <div className="flex gap-2 items-center">
      <span className={`inline-block w-2 h-2 rounded-full ${low ? "bg-[#F24844]" : "bg-green-600"}`} />
      <span className={`text-xs ${low ? "text-[#F24844]" : "text-green-700"}`}>
        {low ? `Only ${quantity} units left` : `In stock (${quantity} units)`}
      </span>
    </div>
  );
};

const DeliveryWarrantyInfo = () => (
  <div className="space-y-2 px-2 border rounded-xl">
    <InfoRow
      icon="/delivery.svg"
      title="Delivery"
      description="The delivery fee is worked out from your address at checkout."
      to="/help?topic=delivery"
      linkText="How delivery works"
    />
    <InfoRow
      icon="/warranty.svg"
      title="Warranty"
      description="Questions about a part's warranty? Contact us before you order."
      to="/contact"
      linkText="Contact us"
      hasBorder
    />
    <InfoRow
      icon="/return-policy.svg"
      title="Return Policy"
      description="Wrong, faulty or doesn't fit? See how returns and refunds work."
      to="/help?topic=return-request"
      linkText="Returns & refunds"
    />
  </div>
);

const InfoRow = ({
  icon,
  title,
  description,
  to,
  linkText,
  hasBorder = false,
}: {
  icon: string;
  title: string;
  description: string;
  to: string;
  linkText: string;
  hasBorder?: boolean;
}) => (
  <div className={`flex gap-6 items-center py-4 ${hasBorder ? "border-t border-b" : ""}`}>
    <img src={icon} alt="" />
    <div className="space-y-1">
      <h4 className="text-customBrown text-sm font-bold">{title}</h4>
      <p className="text-xs text-shadeGray">{description}</p>
      <Link to={to} className="text-xs text-primary underline">
        {linkText}
      </Link>
    </div>
  </div>
);

// const SellerInformation = ({ store }: { store: string }) => (
//   <div className="space-y-3">
//     <h3 className="text-sm text-shadeGray">Seller Information</h3>
//     <div className="border rounded-xl flex justify-between items-center py-4 px-2">
//       <div className="flex gap-2">
//         <img src="/warehouse.svg" alt="Store" />
//         <div>
//           <p className="text-sm text-customBrown">{store}</p>
//           <p className="text-xs text-shadeGray">200 successful sales</p>
//         </div>
//       </div>
//       <div className="border border-primary py-2 px-4 rounded-lg">
//         <p className="text-primary text-xs">Visit Store</p>
//       </div>
//     </div>
//     <div className="space-y-3">
//       <ProgressBar label="Product Quality" percentage={80} />
//       <ProgressBar label="Delivery Rate" percentage={80} />
//     </div>
//   </div>
// );

const ProgressBar = ({
  label,
  percentage,
}: {
  label: string;
  percentage: number;
}) => (
  <div>
    <div className="flex justify-between pb-1">
      <p className="text-xs text-shadeGray">{label}</p>
      <span className="text-xs text-shadeGray">{percentage}%</span>
    </div>
    <img src="/progressbar.svg" alt={`${label} progress`} />
  </div>
);

const OrderDetails = ({ quantityCount, setQuantityCount, prices }: any) => (
  <div className="pb-6">
    <h3 className="text-sm text-customBrown border-b leading-8 mb-6">
      Order Details
    </h3>
    <div className="space-y-3">
      <div className="flex justify-between items-center">
        <p className="text-sm text-customGray3">Quantity:</p>
        <div className="flex items-center justify-around border border-gray-300 rounded-[2px] w-[106px] h-[28px]">
          <button
            className="flex-1 w-full text-center bg-[#F6F6F6] active:bg-[#b5b4b4]"
            onClick={() =>
              setQuantityCount((prev: number) => (prev > 1 ? prev - 1 : 1))
            }
            aria-label="Decrease quantity"
          >
            <Minus className="w-4 h-4 mx-auto" />
          </button>
          <span className="flex-1 w-full text-center border-l border-r text-customBrown text-base font-meduim">
            {quantityCount}
          </span>
          <button
            className="flex-1 w-full text-center bg-[#F6F6F6] active:bg-[#b5b4b4]"
            onClick={() => setQuantityCount((prev: number) => prev + 1)}
            aria-label="Increase quantity"
          >
            <Plus className="w-4 h-4 mx-auto" />
          </button>
        </div>
      </div>

      <div className="flex justify-between">
        <p className="text-sm text-customGray3">Subtotal:</p>
        <span className="text-sm text-customBrown font-meduim">
          ₦{prices.subtotal}
        </span>
      </div>

      <div className="flex justify-between">
        <p className="text-sm text-customGray3 flex gap-2 items-center">
          Discount
        </p>
        <span className="text-sm text-green-600 font-meduim">
          -{prices.discountPercentage}% (₦{prices.totalDiscount})
        </span>
      </div>

      <div className="flex justify-between border-t pt-3">
        <p className="text-base text-customBrown font-semibold">Total:</p>
        <span className="text-base text-customBrown font-semibold">
          ₦{prices.total}
        </span>
      </div>
    </div>
  </div>
);

const DeliveryReturnsSection = () => (
  <div className="border-b pb-4">
    <h3 className="text-sm text-customBrown border-b leading-8 mb-4">Delivery & Returns</h3>
    <p className="text-sm text-customGray3 pb-3">
      Choose your delivery address and apply coupon codes at checkout.
    </p>
    <ul className="space-y-2 text-sm">
      <li>
        <Link to="/help?topic=delivery" className="text-primary underline">
          Delivery options and fees
        </Link>
      </li>
      <li>
        <Link to="/help?topic=track-order" className="text-primary underline">
          Tracking your order
        </Link>
      </li>
      <li>
        <Link to="/help?topic=return-request" className="text-primary underline">
          Returns & refunds
        </Link>
      </li>
    </ul>
  </div>
);

const OrderForm = ({
  prices,
  onBuyNow,
  onAddToCart,
  cartLoading,
  stockStatus,
}: any) => {
  const isOutOfStock = stockStatus === "Out of Stock";
  return (
    <form className="py-6">
      <div className="pb-4 border-b space-y-2">
        <div className="flex justify-between">
          <p className="text-sm text-customGray3">Subtotal:</p>
          <span className="text-sm text-customBrown font-meduim">
            ₦{prices.subtotal}
          </span>
        </div>
        <div className="flex justify-between">
          <p className="text-sm text-customGray3">Discount:</p>
          <span className="text-sm text-green-600 font-meduim">
            -₦{prices.totalDiscount}
          </span>
        </div>
        <div className="flex justify-between">
          <p className="text-sm text-customBrown font-medium">Total</p>
          <span className="text-base text-customBrown font-meduim">
            ₦{prices.total}
          </span>
        </div>
      </div>

      <div className="space-y-6 pt-6">
        <button
          type="button"
          onClick={onBuyNow}
          disabled={cartLoading || isOutOfStock}
          className="bg-primary rounded-lg h-[60px] w-full text-base text-white disabled:bg-gray-400"
        >
          {isOutOfStock
            ? "Out of Stock"
            : cartLoading
              ? "Processing..."
              : "Buy Now"}
        </button>
        <button
          type="button"
          onClick={onAddToCart}
          disabled={cartLoading || isOutOfStock}
          className="bg-white border border-primary rounded-lg h-[60px] w-full text-base text-primary disabled:bg-gray-100 disabled:text-gray-400"
        >
          {isOutOfStock
            ? "Out of Stock"
            : cartLoading
              ? "Adding..."
              : "Add to Cart"}
        </button>
      </div>
    </form>
  );
};

const ProductTabs = ({
  activeTab,
  setActiveTab,
  isDescriptionOpen,
  setIsDescriptionOpen,
  isSpecsOpen,
  setIsSpecsOpen,
  isReviewsOpen,
  setIsReviewsOpen,
  product,
  starCount,
}: any) => (
  <section className="bg-white lg:rounded-lg px-4 lg:px-10 lg:m-5">
    {/* Desktop Tabs */}
    <div className="hidden md:block">
      <div className="flex gap-20 border-b md:mb-6">
        {["description", "specs", "reviews"].map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab as any)}
            className={`text-sm font-medium py-2 capitalize ${
              activeTab === tab
                ? "text-primary border-b-2 border-primary"
                : "text-shadeGray"
            }`}
          >
            {tab === "specs" ? "Specifications" : tab}
          </button>
        ))}
      </div>
      <div>
        {activeTab === "description" && (
          <DescriptionSection
            product={product}
            isOpen={isDescriptionOpen}
            setIsOpen={setIsDescriptionOpen}
          />
        )}
        {activeTab === "specs" && (
          <SpecsSection
            product={product}
            isOpen={isSpecsOpen}
            setIsOpen={setIsSpecsOpen}
          />
        )}
        {activeTab === "reviews" && (
          <ReviewsSection
            product={product}
            starCount={starCount}
            isOpen={isReviewsOpen}
            setIsOpen={setIsReviewsOpen}
          />
        )}
      </div>
    </div>

    {/* Mobile Accordion */}
    <div className="block md:hidden space-y-8">
      <DescriptionSection
        product={product}
        isOpen={isDescriptionOpen}
        setIsOpen={setIsDescriptionOpen}
      />
      <SpecsSection
        product={product}
        isOpen={isSpecsOpen}
        setIsOpen={setIsSpecsOpen}
      />
      <ReviewsSection
        product={product}
        starCount={starCount}
        isOpen={isReviewsOpen}
        setIsOpen={setIsReviewsOpen}
      />
    </div>
  </section>
);

const DescriptionSection = ({ product, isOpen, setIsOpen }: any) => (
  <section className="text-sm text-shadeGray pb-4 space-y-1 border-b">
    <div
      className="flex justify-between items-center pb-2 md:hidden"
      onClick={() => setIsOpen(!isOpen)}
    >
      <h2 className="text-sm text-primary font-meduim">Description</h2>
      <img
        src="/arrow-down.svg"
        alt="Toggle description"
        className={`w-4 transform transition-transform duration-300 ${isOpen ? "rotate-180" : ""}`}
      />
    </div>
    <div className={isOpen ? "hidden" : "block"}>
      <p>{product.fullDescription || "No description available"}</p>
      <ul className="list-disc pl-5 space-y-1 pt-3">
        <li>
          <strong>Brand:</strong> {product.brand?.name || "Unknown Brand"}
        </li>
        <li>
          <strong>Category:</strong>{" "}
          {product.category?.name || "Unknown Category"}
        </li>
        <li>
          <strong>Material:</strong> {product.material || "Unknown"}
        </li>
        <li>
          <strong>Part Number:</strong> {product.partNumber || "N/A"}
        </li>
        <li>
          <strong>Stock Status:</strong> {product.stockStatus || "Unknown"}
        </li>
        <li>
          <strong>In Stock:</strong> {product.quantityInStock || 0}{" "}
          {product.units || "units"}
        </li>
        <li>
          <strong>Minimum Order Quantity:</strong>{" "}
          {product.minOrderQuantity || 1}
        </li>
        <li>
          <strong>Weight:</strong> {product.weight || 0} kg
        </li>
        <li>
          <strong>Dimensions (L×W×H):</strong> {product.packageSize?.length || 0} ×{" "}
          {product.packageSize?.width || 0} × {product.packageSize?.height || 0} cm
        </li>
        <li>
          <strong>Rating:</strong> {product.rating?.toFixed(1) || "0.0"} / 5 (
          {product.numReviews || 0} reviews)
        </li>
        <li>
          <strong>SKU:</strong> {product.sku || "N/A"}
        </li>
        {Array.isArray(product.fitments) && product.fitments.length > 0 && (
          <li>
            <strong>Fits:</strong>{" "}
            {product.fitments
              .map(
                (f: any) =>
                  `${f.maker?.name ?? ""} ${f.model?.name ?? ""}${f.engine?.name ? ` ${f.engine.name}` : ""} (${f.yearFrom}–${f.yearTo})`
              )
              .join("; ")}
          </li>
        )}
      </ul>
    </div>
  </section>
);

const SpecsSection = ({ product, isOpen, setIsOpen }: any) => (
  <section className="text-sm text-shadeGray pb-4 space-y-1 border-b">
    <div
      className="flex justify-between items-center pb-2 md:hidden"
      onClick={() => setIsOpen(!isOpen)}
    >
      <h2 className="text-sm text-primary font-meduim">Specifications</h2>
      <img
        src="/arrow-down.svg"
        alt="Toggle specifications"
        className={`w-4 transform transition-transform duration-300 ${isOpen ? "rotate-180" : ""}`}
      />
    </div>
    <div className={isOpen ? "hidden" : "block"}>
      <div className="md:hidden">
        <table className="border w-full">
          <tbody>
            <tr>
              <th className="border py-3 px-2 text-left">Dimensions</th>
              <td className="border py-3 px-2 text-left">
                {`${product.packageSize?.length || 0} cm x ${product.packageSize?.width || 0} cm x ${product.packageSize?.height || 0} cm`}
              </td>
            </tr>
            <tr>
              <th className="border py-3 px-2 text-left">Weight</th>
              <td className="border py-3 px-2 text-left">
                {product.weight || 0} kg
              </td>
            </tr>
            <tr>
              <th className="border py-3 px-2 text-left">Main Material</th>
              <td className="border py-3 px-2 text-left">
                {product.material || "Unknown"}
              </td>
            </tr>
            <tr>
              <th className="border py-3 px-2 text-left">Product Type</th>
              <td className="border py-3 px-2 text-left">
                {product.category?.name || "Unknown Category"}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div className="hidden md:block">
        <table className="table-fixed w-full border">
          <thead>
            <tr className="divide-x">
              {["Dimensions", "Weight", "Main Material", "Product Type"].map(
                (header) => (
                  <th key={header} className="w-1/4 pt-5 px-2 text-center">
                    <div className="flex flex-col items-center gap-4">
                      <img
                        src="/specicon.svg"
                        alt={`${header} icon`}
                        className="w-12 h-12 mb-1"
                      />
                      <span>{header}</span>
                    </div>
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            <tr className="divide-x">
              <td className="w-1/4 py-3 px-2 text-center">
                {`${product.packageSize?.length || 0} cm x ${product.packageSize?.width || 0} cm x ${product.packageSize?.height || 0} cm`}
              </td>
              <td className="w-1/4 py-3 px-2 text-center">
                {product.weight || 0} kg
              </td>
              <td className="w-1/4 py-3 px-2 text-center">
                {product.material || "Unknown"}
              </td>
              <td className="w-1/4 py-3 px-2 text-center">
                {product.category?.name || "Unknown Category"}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </section>
);

const ReviewsSection = ({ product, starCount, isOpen, setIsOpen }: any) => {
  const Star = FaStar as unknown as React.FC<React.SVGProps<SVGSVGElement>>;

  const ratingBreakdown = [
    { stars: 5, count: 60, barImage: "/fivebar.svg" },
    { stars: 4, count: 30, barImage: "/fourbar.svg" },
    { stars: 3, count: 20, barImage: "/threebar.svg" },
    { stars: 2, count: 10, barImage: "/twobar.svg" },
    { stars: 1, count: 1, barImage: "/onebar.svg" },
  ];

  const mockReviews = [
    {
      id: 1,
      initial: "C",
      name: "Chibuzor",
      date: "20-11-2024",
      title: "Not too bad",
      comment:
        "Smaller than i imagined but what i selected. Prompt Delivery. Thank you",
    },
    {
      id: 2,
      initial: "C",
      name: "Chibuzor",
      date: "20-11-2024",
      title: "Not too bad",
      comment:
        "Smaller than i imagined but what i selected. Prompt Delivery. Thank you",
    },
    {
      id: 3,
      initial: "C",
      name: "Chibuzor",
      date: "20-11-2024",
      title: "Not too bad",
      comment:
        "Smaller than i imagined but what i selected. Prompt Delivery. Thank you",
    },
  ];

  return (
    <section className="pb-4 space-y-1">
      <div
        className="flex justify-between items-center pb-2 md:hidden"
        onClick={() => setIsOpen(!isOpen)}
      >
        <h2 className="text-sm text-primary font-meduim">Reviews</h2>
        <img src="/arrow-down.svg" alt="Toggle reviews" className="w-4" />
      </div>
      <div className={isOpen ? "hidden" : "block"}>
        <div className="space-y-4 md:space-y-0 md:flex md:items-start gap-20 border-b md:border-b-0">
          {/* Total Reviews */}
          <div className="space-y-2">
            <h3 className="text-xs text-customBrown">Total Review</h3>
            <p className="text-2xl text-customBrown">{product.numReviews}</p>
            <span className="text-xs text-customGray3">Verified reviews</span>
          </div>

          {/* Average Rating */}
          <div className="space-y-2">
            <h3 className="text-xs text-customBrown">Average Rating</h3>
            <div className="flex items-center gap-4">
              <p className="text-2xl text-customBrown">4.0</p>
              <div className="flex gap-1">
                {[...Array(5)].map((_, index) => (
                  <Star
                    key={index}
                    color={index < starCount ? "gold" : "lightgrey"}
                    className="w-4 h-4"
                  />
                ))}
              </div>
            </div>
            <span className="text-xs text-customGray3">
              Average rating on this product
            </span>
          </div>

          {/* Rating Breakdown */}
          <div className="space-y-1 pb-6">
            {ratingBreakdown.map(({ stars, count, barImage }) => (
              <div key={stars} className="flex gap-3 items-center">
                <img src="/onestar.svg" alt={`${stars} star`} />
                <span className="text-sm">{stars}</span>
                <img src={barImage} alt={`${stars} star rating bar`} />
                <span className="text-sm">{count}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Individual Reviews */}
        <div className="space-y-6 border-b md:border-b-0 py-6">
          {mockReviews.map((review) => (
            <ReviewItem key={review.id} review={review} />
          ))}
        </div>
      </div>
    </section>
  );
};

const ReviewItem = ({ review }: { review: any }) => (
  <div className="flex items-center gap-6 md:gap-12">
    <div className="flex flex-col gap-2 items-center md:flex-row">
      <div className="bg-[#D9E1E8] w-[50px] h-[50px] flex justify-center items-center rounded-full">
        <span className="text-primary text-xl">{review.initial}</span>
      </div>
      <p className="text-xs text-primary font-bold">{review.name}</p>
    </div>
    <div className="space-y-1">
      <div className="flex gap-8 pb-1">
        <img src="/stars.svg" alt="5 star rating" />
        <p className="text-xs text-customGray3">{review.date}</p>
      </div>
      <p className="text-xs text-primary font-semibold">{review.title}</p>
      <p className="text-xs text-customGray3">{review.comment}</p>
    </div>
  </div>
);

export default ProductDetails;
