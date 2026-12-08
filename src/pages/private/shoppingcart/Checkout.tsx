import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAppDispatch, useAppSelector } from "../../../store/hooks";
import {
  fetchUserCart,
  removeProductFromCart,
} from "../../../store/slices/cartSlice";
import {
  fetchAllAddresses,
  setSelectedAddress,
} from "../../../store/slices/addressSlice";
import {
  applyCoupon,
  clearCoupon,
  clearCheckoutError,
} from "../../../store/slices/checkoutSlice";
import { getApiErrorMessage } from "../../../services/api/axios";
import { placeOrder, startCheckout } from "../../../services/orders/api";
import { CartItem } from "../../../services/cart/types";
import { useToast } from "../../../components/Toast";

const Checkout: React.FC = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { toast } = useToast();

  const { cart, loading: cartLoading } = useAppSelector((state) => state.cart);
  const {
    addresses,
    selectedAddress,
    loading: addressLoading,
  } = useAppSelector((state) => state.address);
  const {
    couponLoading,
    couponError,
    couponDiscount,
    appliedCouponCode,
  } = useAppSelector((state) => state.checkout);
  const [widgetLoading, setWidgetLoading] = useState(false);

  const [deliveryInstructions, setDeliveryInstructions] = useState("");
  const [showAddressModal, setShowAddressModal] = useState(false);
  const [couponCode, setCouponCode] = useState("");

  useEffect(() => {
    dispatch(fetchUserCart());
    dispatch(fetchAllAddresses());
  }, [dispatch]);

  useEffect(() => {
    // Check authentication
    // const token =
    //   localStorage.getItem("authToken") || sessionStorage.getItem("authToken");
    const token =
      localStorage.getItem("authToken") || sessionStorage.getItem("authToken");

    if (!token) {
      // Store redirect intent
      sessionStorage.setItem("checkout_redirect", "true");
      // Redirect to login
      navigate("/login");
    }
  }, [navigate]);

  useEffect(() => {
    if (!cart?.products) return;

    const outOfStockItems = cart.products.filter(
      (item) => item.product.stockStatus !== "In Stock",
    );

    if (outOfStockItems.length === 0) return;

    toast(
      "Some items in your cart are out of stock and have been removed.",
      "warning",
    );

    outOfStockItems.forEach((item) => {
      dispatch(removeProductFromCart({ productId: item.product._id }));
    });

    navigate("/cart");
  }, [cart?.products, dispatch, navigate, toast]);

  // Clear errors on component unmount
  useEffect(() => {
    return () => {
      dispatch(clearCheckoutError());
    };
  }, [dispatch]);

  useEffect(() => {
    if (addresses.length > 0 && !selectedAddress) {
      const defaultAddress = addresses.find((addr) => addr.isDefault) || addresses[0];
      dispatch(setSelectedAddress(defaultAddress));
    }
  }, [addresses, selectedAddress, dispatch]);

  // Surface Redux coupon errors as toasts instead of blocking modals
  useEffect(() => {
    if (couponError) {
      toast(couponError, "error");
      dispatch(clearCheckoutError());
    }
  }, [couponError, toast, dispatch]);

  // The server prices the order: the subtotal is the cart's (bulk tiers
  // included), the coupon is checked here and claimed with the order, and
  // shipping is added when the order is placed.
  const subtotal = cart?.subtotal ?? 0;
  const couponDiscountAmount = couponDiscount
    ? Math.round(subtotal * couponDiscount) / 100
    : 0;
  const total = subtotal - couponDiscountAmount;

  const handleAddressSelect = (addressId: string) => {
    const address = addresses.find((addr) => addr._id === addressId);
    if (address) {
      dispatch(setSelectedAddress(address));
      setShowAddressModal(false);
    }
  };
  const handleApplyCoupon = () => {
    if (!couponCode.trim()) {
      toast("Please enter a coupon code", "warning");
      return;
    }

    dispatch(applyCoupon({ code: couponCode.trim() }));
  };

  const handleRemoveCoupon = () => {
    setCouponCode("");
    dispatch(clearCoupon());
  };

  const handleCheckout = async () => {
    if (!selectedAddress) {
      toast("Please select a delivery address", "warning");
      return;
    }
    if (!cart?.products || cart.products.length === 0) {
      toast("Your cart is empty", "warning");
      return;
    }
    if (cart.products.some((item) => item.product.stockStatus !== "In Stock")) {
      toast("Remove out-of-stock items before checking out.", "warning");
      navigate("/cart");
      return;
    }

    setWidgetLoading(true);
    try {
      // 1. Place the order from the cart: the server works out every price,
      //    the shipping fee and the coupon. The cart is cleared once paid.
      const order = await placeOrder({
        deliveryAddress: selectedAddress._id,
        ...(appliedCouponCode && { couponCode: appliedCouponCode }),
        ...(deliveryInstructions.trim() && { instruction: deliveryInstructions.trim() }),
      });
      // 2. Open a hosted checkout and send the buyer there. Bachs brings them
      //    back to /orders/:id, which confirms the payment.
      const checkout = await startCheckout(order._id);
      dispatch(clearCoupon());
      window.location.assign(checkout.checkoutUrl);
    } catch (error: any) {
      setWidgetLoading(false);
      toast(getApiErrorMessage(error, "Something went wrong. Please try again."), "error");
    }
  };

  const ProductReview = () => (
    <div className="pt-8">
      <h3 className="text-sm font-semibold text-customGray1 pb-3">
        Product Details & Review
      </h3>
      {cart?.products && cart.products.length > 0 ? (
        <>
          {cart.products.map((item: CartItem) => (
            <div
              key={item.product._id}
              className="border-b lg:border lg:rounded-xl lg:p-5 border-[#D9D9D9] pb-4 mb-4 w-full"
            >
              <div className="flex gap-6 items-center">
                <div className="lg:border lg:rounded-2xl lg:px-5 py-4 lg:py-3">
                  <img
                    src={item.product.image || "/tyres.svg"}
                    alt={item.product.name}
                    className="w-[80px] h-[80px] object-cover"
                  />
                </div>
                <div className="lg:flex lg:justify-between w-full space-y-1">
                  <div className="space-y-1">
                    <p className="text-xs text-customBrown font-normal">
                      {item.product.name}
                    </p>
                    <p className="text-sm font-semibold text-customBrown">
                      ₦{item.unitPrice.toLocaleString()}{" "}
                      <span className="text-customGray3">per item</span>
                    </p>
                  </div>
                  <div className="flex gap-1 items-center lg:flex-col lg:gap-6">
                    <p className="text-xs lg:text-sm text-customGray3">
                      Quantity: {item.quantity}
                    </p>
                    <p className="text-xs lg:text-base lg:text-primary text-customGray3 font-bold">
                      (₦
                      {item.totalPrice.toLocaleString()}
                      )
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ))}
          <Link to="/cart">
            <p className="text-base text-primary font-semibold text-center cursor-pointer hover:underline">
              Modify Cart
            </p>
          </Link>
        </>
      ) : (
        <div className="text-center py-8">
          <p className="text-customGray3 mb-4">Your cart is empty</p>
          <Link to="/products">
            <button className="bg-primary text-white px-6 py-2 rounded-lg">
              Continue Shopping
            </button>
          </Link>
        </div>
      )}
    </div>
  );

  if (cartLoading || addressLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-customGray3">Loading checkout...</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <section className="p-5 sm:px-8 lg:px-10 lg:bg-[#F5F5F5]">
        <h2 className="text-xl text-customBrown font-semibold lg:hidden">
          Checkout
        </h2>
        <Link
          to="/cart"
          className="hidden lg:flex items-center gap-2 pb-6 pt-2"
        >
          <img src="/arrowleft.svg" alt="" />
          <p className="text-sm text-primary font-semibold">Back to cart</p>
        </Link>

        <section className="lg:flex lg:gap-5 lg:pb-12">
          {/* Payment details and review Desktop*/}
          <section className="bg-white w-full lg:w-2/3 lg:px-10 self-start lg:pb-8 lg:rounded-lg lg:border lg:border-[#D9D9D9]">
            <div className="hidden lg:block">
              <ProductReview />
            </div>

            {/* Delivery Address */}
            <div className="pt-6">
              <h3 className="text-sm font-semibold text-customGray1 pb-3">
                Delivery Address
              </h3>

              {selectedAddress ? (
                <div className="shadow-[0_4px_12px_#00000026] rounded-lg p-5 space-y-3">
                  <div className="flex justify-between items-start">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <img src="/home-outline.svg" alt="" className="w-4" />
                        <p className="text-sm font-semibold text-customBrown">
                          {selectedAddress.firstName} {selectedAddress.lastName}
                        </p>
                        {selectedAddress.isDefault && (
                          <span className="bg-[#BFCCD8] text-xs text-primary px-2 py-1 rounded">
                            Default
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-customGray3 mb-1">
                        {selectedAddress.street}
                      </p>
                      <p className="text-sm text-customGray3 mb-1">
                        {selectedAddress.city}, {selectedAddress.state}
                      </p>
                      <p className="text-sm text-customGray3">
                        {selectedAddress.phone} | {selectedAddress.email}
                      </p>
                    </div>
                    <button
                      onClick={() => setShowAddressModal(true)}
                      className="text-primary text-sm hover:underline"
                    >
                      Change
                    </button>
                  </div>
                </div>
              ) : (
                <div className="shadow-[0_4px_12px_#00000026] rounded-lg p-5 flex justify-center items-center flex-col text-center space-y-3">
                  <img src="/checkoutaddress.svg" alt="" />
                  <p className="text-base text-customBrown">No address saved</p>
                  <p className="text-xs text-customGray3">
                    Add an address to specify your delivery address
                  </p>
                  <Link to="/add-address" className="w-full">
                    <button className="bg-primary rounded p-4 w-full text-base text-white font-normal">
                      Add delivery address
                    </button>
                  </Link>
                </div>
              )}
            </div>

            {/* Address Selection Modal */}
            {showAddressModal && addresses.length > 0 && (
              <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                <div className="bg-white rounded-lg max-w-2xl w-full max-h-[80vh] overflow-y-auto p-6">
                  <div className="flex justify-between items-center mb-4">
                    <h3 className="text-lg font-semibold">Select Address</h3>
                    <button
                      onClick={() => setShowAddressModal(false)}
                      className="text-gray-500 hover:text-gray-700"
                    >
                      ✕
                    </button>
                  </div>
                  <div className="space-y-3">
                    {addresses.map((address) => (
                      <div
                        key={address._id}
                        className={`border rounded-lg p-4 cursor-pointer transition-colors ${selectedAddress?._id === address._id
                            ? "border-primary bg-blue-50"
                            : "border-gray-200 hover:border-primary"
                          }`}
                        onClick={() => handleAddressSelect(address._id)}
                      >
                        <div className="flex items-center gap-2 mb-2">
                          <p className="font-semibold">
                            {address.firstName} {address.lastName}
                          </p>
                          {address.isDefault && (
                            <span className="bg-[#BFCCD8] text-xs text-primary px-2 py-1 rounded">
                              Default
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-customGray3">
                          {address.street}
                        </p>
                        <p className="text-sm text-customGray3">
                          {address.city}, {address.state}
                        </p>
                        <p className="text-sm text-customGray3">
                          {address.phone} | {address.email}
                        </p>
                      </div>
                    ))}
                  </div>
                  <Link to="/add-address">
                    <button className="mt-4 w-full border border-primary text-primary py-3 rounded-lg hover:bg-blue-50">
                      Add New Address
                    </button>
                  </Link>
                </div>
              </div>
            )}

            {/* Delivery */}
            <div className="pt-8">
              <h3 className="text-sm text-customGray1 pb-3 font-semibold">
                Delivery
              </h3>
              <p className="text-sm text-customGray3">
                The delivery fee is worked out from your address and added
                when you place the order. You'll see the final amount before
                you pay.
              </p>
            </div>
          </section>

          {/* Right Side - Instructions and Payment */}
          <section className="lg:w-1/3 bg-white lg:px-8 lg:pb-8 self-start lg:rounded-lg">
            <div className="pt-6">
              <label
                htmlFor="InstructDelivery"
                className="leading-8 text-sm text-customGray1 pb-3 font-semibold"
              >
                Instruction on Delivery
              </label>
              <textarea
                name="InstructDelivery"
                placeholder="e.g. Please ensure the part is compatible with a 2016 Toyota Corolla, model LE"
                value={deliveryInstructions}
                onChange={(e) => setDeliveryInstructions(e.target.value)}
                className="w-full p-4 border border-[#D9D9D9] rounded-lg text-base shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 resize-none h-24"
              />
            </div>

            {/* Payment Methods */}
            <div className="pt-8">
              <h3 className="text-sm text-customGray1 pb-2 font-semibold">
                Payment Methods
              </h3>
              <p className="text-sm text-customGray3 pb-3">
                You'll pay on a secure checkout page by card or bank transfer.
              </p>
              <div className="flex justify-between gap-4">
                <div className="flex-1 border px-5 py-7 rounded-xl cursor-pointer hover:border-primary transition-colors">
                  <img src="/paymentcard.svg" alt="" />
                  <p className="text-sm text-customGray3 pt-2">
                    Pay with Debit card/ Credit card
                  </p>
                </div>
                <div className="flex-1 border px-5 py-7 rounded-xl cursor-pointer hover:border-primary transition-colors">
                  <img src="/bank.svg" alt="" />
                  <p className="text-sm text-customGray3 pt-2">
                    Pay with Bank transfer
                  </p>
                </div>
              </div>
            </div>

            {/* Product Review Mobile */}
            <div className="lg:hidden">
              <ProductReview />
            </div>

            {/* Payment Summary */}
            <div>
              <div className="space-y-2 pt-6">
                <div className="flex justify-between pt-2">
                  <p className="text-sm text-customGray3">Subtotal:</p>
                  <span className="text-sm font-semibold text-customBrown">
                    ₦{subtotal.toLocaleString()}
                  </span>
                </div>
                {/* Coupon Discount Display */}
                {couponDiscount && (
                  <div className="flex justify-between items-center">
                    <p className="text-sm text-customGray3 flex items-center gap-2">
                      Coupon Discount
                      {appliedCouponCode && (
                        <span className="text-xs text-primary bg-green-100 px-2 py-1 rounded">
                          {appliedCouponCode}
                        </span>
                      )}
                    </p>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-green-600 font-medium">
                        ({couponDiscount}%) -₦
                        {(couponDiscountAmount || 0).toLocaleString()}
                      </span>
                      <button
                        onClick={handleRemoveCoupon}
                        className="text-xs text-red-600 hover:underline"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex justify-between">
                  <p className="text-sm text-customGray3">Delivery</p>
                  <span className="text-xs text-customGray3">
                    Added when you place the order
                  </span>
                </div>
                <div className="flex justify-between text-sm font-semibold text-customBrown pb-2 border-b">
                  <h3>Total before delivery</h3>
                  <p>₦{total.toLocaleString()}</p>
                </div>
              </div>

              {/* Coupon Section */}
              <div className="relative pt-3 pb-5 border-b">
                <img
                  src="/address-marker-outline.svg"
                  alt=""
                  className="w-4 absolute left-4 top-7"
                />
                <input
                  type="text"
                  placeholder="Enter Coupon Code"
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value)}
                  disabled={couponLoading || !!couponDiscount}
                  className={`border h-12 px-10 w-full rounded-lg ${couponDiscount ? "bg-green-50" : "bg-[#FFF8EE]"
                    } text-base disabled:opacity-60 disabled:cursor-not-allowed`}
                />
                <button
                  onClick={handleApplyCoupon}
                  disabled={
                    couponLoading || !couponCode.trim() || !!couponDiscount
                  }
                  className="absolute right-4 bottom-9 text-xs text-customGold cursor-pointer hover:underline disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {couponLoading ? (
                    <span className="flex items-center gap-1">
                      <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-customGold"></div>
                      Applying...
                    </span>
                  ) : couponDiscount ? (
                    "Applied ✓"
                  ) : (
                    "APPLY COUPON"
                  )}
                </button>
              </div>

              {couponLoading && (
                <div className="text-center py-2">
                  <p className="text-sm text-blue-600">Applying coupon...</p>
                </div>
              )}

              <button
                onClick={handleCheckout}
                disabled={
                  !selectedAddress ||
                  cartLoading ||
                  widgetLoading ||
                  !cart?.products ||
                  cart.products.length === 0
                }
                className="bg-primary py-4 text-white text-sm rounded w-full hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed mt-4 flex items-center justify-center"
              >
                {widgetLoading ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                    Processing...
                  </>
                ) : (
                  "Place order and pay"
                )}
              </button>

            </div>
          </section>
        </section>
      </section>
    </div>
  );
};

export default Checkout;
