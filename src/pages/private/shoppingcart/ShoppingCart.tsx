import React, { useEffect, useState } from "react";
import { Plus, Minus, X } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import {
  fetchUserCart,
  removeProductFromCart,
  updateCartItemQuantity,
  removeAllProductFromCart,
  clearCartError,
} from "../../../store/slices/cartSlice";
import { useAppDispatch, useAppSelector } from "../../../store/hooks";
import { CartItem } from "../../../services/cart/types";
import CheckoutAuthModal from "./CheckoutAuthModal";
import { useToast } from "../../../components/Toast";

const ShoppingCart = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { cart, loading, error } = useAppSelector((state) => state.cart);
  const { toast } = useToast();
  const [initialLoad, setInitialLoad] = useState(true);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  useEffect(() => {
    if (error) {
      toast(error, "error");
      dispatch(clearCartError());
    }
  }, [error, toast, dispatch]);

  // Check if user is authenticated
  const isAuthenticated = () => {
    const token =
      localStorage.getItem("authToken") || sessionStorage.getItem("authToken");
    return !!token;
  };

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    // The server keeps the cart for guests (session cookie) and users alike.
    dispatch(fetchUserCart())
      .unwrap()
      .then(() => {
        setInitialLoad(false);
      })
      .catch((error) => {
        console.error("Failed to fetch cart:", error);
        setInitialLoad(false);
      });
  }, [dispatch]);

  useEffect(() => {
    if (!cart?.products || loading) return;

    const outOfStockItems = cart.products.filter(
      (item) => item.product.stockStatus !== "In Stock",
    );

    if (outOfStockItems.length === 0) return;

    outOfStockItems.forEach((item) => {
      dispatch(removeProductFromCart({ productId: item.product._id }));
    });
  }, [cart?.products, loading, dispatch]);

  const hasOutOfStockItems = cart?.products.some(
    (item) => item.product.stockStatus !== "In Stock",
  );

  // Update loading logic to be more specific
  const isLoading = loading && initialLoad;

  // More robust empty cart check
  const hasProducts = React.useMemo(() => {
    return (
      cart?.products && Array.isArray(cart.products) && cart.products.length > 0
    );
  }, [cart?.products]);

  // The server prices the cart: line totals already use bulk tiers.
  // Shipping and coupons are settled when the order is placed at checkout.
  const subtotal = cart?.subtotal ?? 0;
  const totalItems = cart?.itemCount ?? 0;

  // Remove item from cart
  const handleRemoveItem = async (productId: string) => {
    try {
      await dispatch(removeProductFromCart({ productId })).unwrap();
    } catch (error) {
      console.error("Failed to remove item:", error);
    }
  };

  // Update item quantity
  const handleQuantityUpdate = async (
    productId: string,
    newQuantity: number,
  ) => {
    if (newQuantity < 1) return;

    try {
      await dispatch(
        updateCartItemQuantity({ productId, quantity: newQuantity }),
      ).unwrap();
    } catch (error) {
      console.error("Failed to update quantity:", error);
    }
  };

  // Clear entire cart
  const handleClearCart = () => {
    setShowClearConfirm(true);
  };

  const confirmClearCart = async () => {
    setShowClearConfirm(false);
    try {
      await dispatch(removeAllProductFromCart()).unwrap();
    } catch (error) {
      toast("Failed to clear cart. Please try again.", "error");
    }
  };

  // Handle checkout - check authentication first
  const handleCheckout = (e: React.MouseEvent) => {
    e.preventDefault();

    if (!isAuthenticated()) {
      // Show authentication modal for guest users
      setShowAuthModal(true);
    } else {
      // Proceed to checkout for authenticated users
      navigate("/checkout");
    }
  };

  // Loading state
  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#F5F5F5] flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-customGray3">Loading your cart...</p>
        </div>
      </div>
    );
  }

  // Empty cart state
  if (!hasProducts) {
    return (
      <div className="min-h-screen bg-[#F5F5F5]">
        <div className="px-5 py-6 bg-white lg:bg-[#F5F5F5] w-full">
          <h2 className="text-xl font-semibold">Shopping Cart</h2>
        </div>
        <div className="flex flex-col items-center justify-center py-16 px-5">
          <h3 className="text-xl font-semibold text-customBrown mb-2">
            Your cart is empty
          </h3>
          <p className="text-customGray3 mb-6 text-center">
            Looks like you haven't added any items to your cart yet.
          </p>
          <Link to="/products">
            <button className="bg-primary text-white py-3 px-8 rounded-lg hover:bg-primary/90 transition-colors">
              Start Shopping
            </button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F5F5]">
      {/* Guest User Notice */}
      {!isAuthenticated() && hasProducts && (
        <div className="bg-amber-50 border border-amber-200 px-4 py-3 mx-5 mt-4 rounded-lg">
          <div className="flex items-start">
            <svg
              className="w-5 h-5 text-amber-600 mt-0.5 mr-3"
              fill="currentColor"
              viewBox="0 0 20 20"
            >
              <path
                fillRule="evenodd"
                d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z"
                clipRule="evenodd"
              />
            </svg>
            <div>
              <p className="text-sm text-amber-800 font-medium">
                Shopping as guest
              </p>
              <p className="text-xs text-amber-700 mt-1">
                Your cart is saved locally. Create an account to proceed with
                checkout.
              </p>
            </div>
          </div>
        </div>
      )}

      <section className="bg-[#F5F5F5]">
        <div className="px-5 py-6 bg-white lg:bg-[#F5F5F5] w-full">
          <h2 className="text-xl font-semibold">Shopping Cart</h2>
        </div>

        <div className="lg:flex lg:gap-6 lg:px-5 lg:pb-12">
          {/* Products Section */}
          <div className="bg-white w-full lg:w-2/3 lg:p-6 self-start px-5 lg:rounded-xl lg:border lg:border-[#D9D9D9] lg:shadow-sm">
            {/* Mobile Summary */}
            <div className="lg:hidden bg-[#F5F5F5] px-4 py-3 rounded-lg mb-4">
              <div className="flex justify-between items-center">
                <span className="text-sm text-customGray1">
                  Subtotal:{" "}
                  <span className="font-bold">{totalItems} items</span>
                </span>
                <span className="text-sm font-medium">
                  ₦{subtotal.toLocaleString()}
                </span>
              </div>
            </div>

            {/* Products List */}
            <div className="space-y-4">
              {cart!.products.map((item: CartItem) => (
                <div
                  key={item.product._id}
                  className="border-b border-gray-100 pb-4 last:border-b-0"
                >
                  <div className="flex gap-4 items-start">
                    {/* Product Image */}
                    <div className="flex-shrink-0">
                      <img
                        src={item.product.image || "/tyres.svg"}
                        alt={item.product.name}
                        className="w-20 h-20 lg:w-24 lg:h-24 object-cover rounded-lg"
                      />
                    </div>

                    {/* Product Details */}
                    <div className="flex-1 min-w-0">
                      {/* Product Name and Price */}
                      <div className="flex justify-between items-start gap-2 mb-2">
                        <h3 className="text-sm lg:text-base font-medium text-customBrown line-clamp-2 flex-1">
                          {item.product.name}
                        </h3>
                        <p className="text-base lg:text-lg font-semibold text-customBrown whitespace-nowrap ml-2">
                          ₦{item.totalPrice.toLocaleString()}
                        </p>
                      </div>

                      {/* Unit Price */}
                      <p className="text-sm text-customGray3 mb-2">
                        ₦{item.unitPrice.toLocaleString()} each
                      </p>

                      {/* Stock Status */}
                      <div className="mb-3">
                        <span
                          className={`text-xs px-2 py-1 rounded ${item.product.stockStatus === "In Stock" ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}`}
                        >
                          {item.product.stockStatus}
                        </span>
                      </div>

                      {/* Quantity Controls and Remove Button */}
                      <div className="flex justify-between items-center">
                        {/* Quantity Controls */}
                        <div className="flex items-center border rounded-lg">
                          <button
                            className="p-2 hover:bg-gray-50 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                            onClick={() =>
                              handleQuantityUpdate(
                                item.product._id,
                                item.quantity - 1,
                              )
                            }
                            disabled={loading || item.quantity <= 1}
                          >
                            <Minus className="w-4 h-4" />
                          </button>
                          <span className="px-4 py-2 text-customBrown font-medium min-w-12 text-center">
                            {item.quantity}
                          </span>
                          <button
                            className="p-2 hover:bg-gray-50 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                            onClick={() =>
                              handleQuantityUpdate(
                                item.product._id,
                                item.quantity + 1,
                              )
                            }
                            disabled={loading}
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        </div>

                        {/* Remove Button */}
                        <button
                          onClick={() => handleRemoveItem(item.product._id)}
                          className="flex items-center gap-1 text-customGray3 hover:text-red-600 transition-colors p-2 disabled:opacity-50"
                          disabled={loading}
                        >
                          <X className="w-4 h-4" />
                          <span className="text-sm hidden sm:inline">
                            Remove
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row justify-between items-center gap-4 pt-6 mt-4 border-t">
              <Link
                to="/products"
                className="flex items-center gap-2 text-primary hover:text-primary/80 transition-colors w-full sm:w-auto justify-center sm:justify-start"
              >
                <img
                  src="/arrowleft.svg"
                  alt="Back to shopping"
                  className="w-5 h-5"
                />
                <span className="text-sm font-medium">Continue Shopping</span>
              </Link>

              <div className="flex gap-4 w-full sm:w-auto justify-between sm:justify-end">
                <button
                  onClick={handleClearCart}
                  className="text-sm text-red-500 hover:text-red-700 underline transition-colors px-4 py-2 disabled:opacity-50"
                  disabled={loading}
                >
                  Clear Cart
                </button>

                <button
                  onClick={handleCheckout}
                  className="sm:hidden bg-primary text-white py-3 px-6 rounded-lg hover:bg-primary/90 transition-colors w-full disabled:opacity-50"
                  disabled={loading || !hasProducts}
                >
                  {loading ? "Processing..." : "Checkout"}
                </button>
              </div>
            </div>
          </div>

          {/* Order Summary Section */}
          <div className="lg:w-1/3 bg-white p-6 lg:rounded-xl lg:border lg:border-[#D9D9D9] lg:shadow-sm lg:sticky lg:top-6 h-fit">
            {/* Order Summary */}
            <div className="space-y-4">
              <div className="flex justify-between items-center pb-3 border-b">
                <h3 className="text-lg font-semibold text-customBrown">
                  Order Summary
                </h3>
                <p className="text-sm text-customGray3">
                  {totalItems} {totalItems === 1 ? "Item" : "Items"}
                </p>
              </div>

              <div className="space-y-3">
                <div className="flex justify-between">
                  <span className="text-customGray3">Subtotal:</span>
                  <span className="font-semibold text-customBrown">
                    ₦{subtotal.toLocaleString()}
                  </span>
                </div>

                <div className="flex justify-between">
                  <span className="text-customGray3">Delivery:</span>
                  <span className="text-customGray3 text-sm">
                    Calculated at checkout
                  </span>
                </div>
              </div>

              {/* Total */}
              <div className="flex justify-between items-center pt-4 border-t border-gray-200">
                <span className="text-lg font-semibold text-customBrown">
                  Subtotal
                </span>
                <span className="text-lg font-bold text-customBrown">
                  ₦{subtotal.toLocaleString()}
                </span>
              </div>
            </div>

            {/* Checkout Button - Desktop */}
            <button
              onClick={handleCheckout}
              className="hidden lg:block mt-6 bg-primary text-white py-4 px-6 rounded-lg hover:bg-primary/90 transition-colors w-full disabled:opacity-50 font-medium"
              disabled={loading || !hasProducts || hasOutOfStockItems}
            >
              {loading ? "Processing..." : "Proceed to Checkout"}
            </button>
          </div>
        </div>
      </section>

      {/* Clear Cart Confirmation */}
      {showClearConfirm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-sm mx-4">
            <h3 className="text-lg font-semibold mb-3">Clear Cart</h3>
            <p className="text-customGray3 mb-6">Are you sure you want to remove all items from your cart?</p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setShowClearConfirm(false)}
                className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={confirmClearCart}
                className="px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors"
              >
                Clear Cart
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Authentication Modal */}
      <CheckoutAuthModal
        isOpen={showAuthModal}
        onClose={() => setShowAuthModal(false)}
      />
    </div>
  );
};

export default ShoppingCart;
