import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Search, Plus, ChevronLeft, ChevronRight } from "lucide-react";
import ProductIcon from "../../../assets/productIcon.svg";
import edit from "../../../assets/edit.svg";
import deLete from "../../../assets/delete.svg";
import AdminLayout from "../components/AdminLayout";
import { useNavigate } from "react-router-dom";
import FilterSection from "../components/FilterSection";
import { useAppDispatch, useAppSelector } from "../../../store/hooks";
import {
  deleteProduct,
  fetchAllBrands,
  fetchAllCategories,
  fetchManagedProducts,
  publishProduct,
  rejectProduct,
  submitProduct,
} from "../../../store/slices/adminDashboardSlice";
import { formatNaira } from "../../../services/api/normalize";
import { isFullAdmin } from "../../../utils/roleUtils";
import { useToast } from "../../../components/Toast";
import ErrorButton from "../../../components/ErrorButton";
import LoaderSpinner from "../../../components/LoaderSpinner";


const Products: React.FC = () => {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { toast } = useToast();
  const authUser = useAppSelector((state) => state.auth.user);
  const isAdmin = isFullAdmin(authUser);
  // GET /products/manage: everyone's products for an admin, a seller's own
  // otherwise, whatever their listing status.
  const {
    categories,
    brands,
    products,
    productsPagination,
    loading: { products: loading },
    error: { products: error },
  } = useAppSelector((state) => state.adminDashboard);
  const [currentPage, setCurrentPage] = useState(1);
  const totalProducts = productsPagination?.total ?? 0;
  const [rejecting, setRejecting] = useState<{ id: string; reason: string } | null>(null);

  // Local state
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All Category");
  const [selectedBrand, setSelectedBrand] = useState("All Brands");
  const [selectedStatus, setSelectedStatus] = useState("All Status");
  const [sortBy, setSortBy] = useState("-createdAt");
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [showAlertModal, setShowAlertModal] = useState(false);
  const [modalMessage, setModalMessage] = useState("");
  const [productToDelete, setProductToDelete] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);

  const productsList = useMemo(() => {
    return Array.isArray(products) ? products : [];
  }, [products]);
  const itemsPerPage = 10;

  // Sort options
  const sortOptions = [
    { label: "Last Changed", value: "-createdAt" },
    { label: "Name Ascending", value: "name-asc" },
    { label: "Price Low to High", value: "price-asc" },
    { label: "Price High to Low", value: "price-desc" },
    { label: "Rating Descending", value: "rating-desc" },
  ];

  // filter options
  const categoryOptions = useMemo(
    () => [
      "All Category",
      ...(Array.isArray(categories) ? categories.map((cat) => cat.name) : []),
    ],
    [categories]
  );

  const brandOptions = useMemo(
    () => [
      "All Brands",
      ...(Array.isArray(brands) ? brands.map((brand) => brand.name) : []),
    ],
    [brands]
  );
  const statusOptions = ["All Status", "In Stock", "Out of Stock"];
  const listingOptions = ["All Listings", "Published", "Pending", "Draft", "Rejected", "Archived"];
  const [selectedListing, setSelectedListing] = useState("All Listings");

  const filterOptions = [
    {
      label: "Category",
      options: categoryOptions,
      value: selectedCategory,
      onChange: setSelectedCategory,
    },
    {
      label: "Brand",
      options: brandOptions,
      value: selectedBrand,
      onChange: setSelectedBrand,
    },
    {
      label: "Status",
      options: statusOptions,
      value: selectedStatus,
      onChange: setSelectedStatus,
    },
    {
      label: "Listing",
      options: listingOptions,
      value: selectedListing,
      onChange: (value: string) => {
        setSelectedListing(value);
        setCurrentPage(1);
      },
    },
  ];

  const getStockStatus = (stockStatus?: string) =>
    stockStatus === "Out of Stock"
      ? { text: "Out of Stock", color: "bg-[#F3F3F3] text-[#919191]" }
      : { text: "In Stock", color: "bg-[#E1F1E0] text-[#15B70D]" };

  const listingBadge = (product: { listingStatus?: string; archivedAt?: string }) => {
    if (product.archivedAt) return { text: "Archived", color: "bg-gray-100 text-gray-600" };
    switch (product.listingStatus) {
      case "pending":
        return { text: "Pending review", color: "bg-yellow-100 text-yellow-800" };
      case "draft":
        return { text: "Draft", color: "bg-blue-100 text-blue-800" };
      case "rejected":
        return { text: "Rejected", color: "bg-red-100 text-red-800" };
      default:
        return { text: "Published", color: "bg-green-100 text-green-800" };
    }
  };

  const runListingAction = async (action: Promise<unknown>, success: string) => {
    try {
      await action;
      toast(success, "success");
    } catch (err) {
      toast(typeof err === "string" ? err : "That didn't work. Please try again.", "error");
    }
  };

  const handleEdit = (id: string) => {
    navigate(`/admin/edit-product/${id}`);
  };

  const handleDelete = (id: string) => {
    setProductToDelete(id);
    setShowConfirmModal(true);
  };

  const confirmDelete = async () => {
    if (!productToDelete) return;

    try {
      await dispatch(deleteProduct(productToDelete)).unwrap();

      setModalMessage("Product archived. It's hidden from the store and kept for past orders.");
      setIsError(false);
      setShowAlertModal(true);

      fetchProductsWithFilters();
    } catch (error: any) {
      setModalMessage(
        `Failed to delete product: ${error.message || error}`
      );
      setIsError(true);
      setShowAlertModal(true);
    } finally {
      setShowConfirmModal(false);
      setProductToDelete(null);
    }
  };

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handlePreviousPage = () => {
    if (currentPage > 1) {
      handlePageChange(currentPage - 1);
    }
  };

  const handleNextPage = () => {
    const totalPages = Math.ceil(totalProducts / itemsPerPage);
    if (currentPage < totalPages) {
      handlePageChange(currentPage + 1);
    }
  };

  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchTerm(e.target.value);
    setCurrentPage(1);
  };

  const handleSortChange = (newSort: string) => {
    setSortBy(newSort);
  };

  // Calculate pagination
  const totalPages = Math.ceil(totalProducts / itemsPerPage);
  const hasMore = currentPage < totalPages;

  // Generate page numbers with ellipsis
  const getPageNumbers = () => {
    const pages: (number | string)[] = [];
    const maxPagesToShow = 5;

    if (totalPages <= maxPagesToShow) {
      for (let i = 1; i <= totalPages; i++) {
        pages.push(i);
      }
    } else {
      if (currentPage <= 3) {
        for (let i = 1; i <= 4; i++) pages.push(i);
        pages.push("...");
        pages.push(totalPages);
      } else if (currentPage >= totalPages - 2) {
        pages.push(1);
        pages.push("...");
        for (let i = totalPages - 3; i <= totalPages; i++) pages.push(i);
      } else {
        pages.push(1);
        pages.push("...");
        for (let i = currentPage - 1; i <= currentPage + 1; i++) pages.push(i);
        pages.push("...");
        pages.push(totalPages);
      }
    }

    return pages;
  };

  // Search and listing status go to the API; category, brand, stock and
  // sort apply to the page loaded.
  const fetchProductsWithFilters = useCallback(() => {
    const listing = selectedListing.toLowerCase();
    dispatch(
      fetchManagedProducts({
        page: currentPage,
        limit: itemsPerPage,
        q: searchTerm.trim() || undefined,
        ...(listing === "archived"
          ? { archived: true }
          : listing !== "all listings"
            ? { listingStatus: listing }
            : {}),
      })
    );
  }, [dispatch, currentPage, searchTerm, selectedListing]);

  // Fetch categories and brands on mount
  useEffect(() => {
    dispatch(fetchAllCategories());
    dispatch(fetchAllBrands());
  }, [dispatch]);

  // Fetch products when filters, page, search, or sort changes
  useEffect(() => {
    const timeoutId = setTimeout(
      () => {
        fetchProductsWithFilters();
      },
      searchTerm ? 500 : 0
    );

    return () => clearTimeout(timeoutId);
  }, [searchTerm, fetchProductsWithFilters]);

  const filteredProducts = React.useMemo(() => {
    const list = productsList.filter((product) => {
      if (selectedCategory !== "All Category" && product.category?.name !== selectedCategory) return false;
      if (selectedBrand !== "All Brands" && product.brand?.name !== selectedBrand) return false;
      if (selectedStatus !== "All Status" && getStockStatus(product.stockStatus).text !== selectedStatus) return false;
      return true;
    });
    const price = (p: typeof list[number]) => p.displayPrice ?? p.salesPrice ?? 0;
    switch (sortBy) {
      case "name-asc":
        return [...list].sort((a, b) => a.name.localeCompare(b.name));
      case "price-asc":
        return [...list].sort((a, b) => price(a) - price(b));
      case "price-desc":
        return [...list].sort((a, b) => price(b) - price(a));
      case "rating-desc":
        return [...list].sort((a, b) => (b.averageRating ?? 0) - (a.averageRating ?? 0));
      default:
        return list;
    }
  }, [productsList, selectedCategory, selectedBrand, selectedStatus, sortBy]);

  // Calculate display range
  const startItem = (currentPage - 1) * itemsPerPage + 1;
  const endItem = Math.min(currentPage * itemsPerPage, totalProducts);

  return (
    <AdminLayout pageTitle="">
      <div className="">
        {/* Header Section */}
        <section className="mb-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            {/* Left: Title + Search */}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-8 w-full">
              <h1 className="text-xl font-bold text-gray-900">Products</h1>
              <div className="relative w-full sm:w-[290px]">
                <Search className="w-5 h-5 absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search for products..."
                  value={searchTerm}
                  onChange={handleSearch}
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-[10px] h-[50px] focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                />
              </div>
            </div>

            {/* Right: Buttons */}
            <div className="flex flex-col sm:flex-row gap-2 sm:gap-4 w-full md:w-auto">
              <button
                className="flex gap-2 justify-center items-center px-4 py-2 md:min-w-[175px] md:min-h-[50px] bg-[#003366] rounded-[6px] text-white text-sm font-medium hover:bg-[#002244] transition-colors"
                onClick={() => navigate("/admin/add-product")}
              >
                <Plus />
                Add new Product
              </button>
              <button
                className="flex gap-2 justify-center items-center px-4 py-3 md:min-w-[175px] md:min-h-[50px] text-[#003366] border border-[#003366] rounded-[6px] bg-white text-sm font-medium hover:bg-gray-50 transition-colors"
                onClick={() => navigate("/admin/product-category")}
              >
                <img src={ProductIcon} alt="" />
                Product Category
              </button>
            </div>
          </div>
        </section>

        {/* Filters and Sort */}
        <div className="mb-4">
          <FilterSection
            filters={filterOptions}
            sortOptions={sortOptions}
            currentSort={sortBy}
            onSortChange={handleSortChange}
            showFilterButton={false}
          />
        </div>

        {/* Active Filters Display */}
        {(selectedCategory !== "All Category" ||
          selectedBrand !== "All Brands" ||
          selectedStatus !== "All Status") && (
            <div className="mb-4 flex flex-wrap gap-2">
              {selectedCategory !== "All Category" && (
                <span className="inline-flex items-center gap-2 px-3 py-1 bg-blue-100 text-blue-800 rounded-full text-sm">
                  Category: {selectedCategory}
                  <button
                    onClick={() => setSelectedCategory("All Category")}
                    className="hover:text-blue-900"
                  >
                    ×
                  </button>
                </span>
              )}
              {selectedBrand !== "All Brands" && (
                <span className="inline-flex items-center gap-2 px-3 py-1 bg-green-100 text-green-800 rounded-full text-sm">
                  Brand: {selectedBrand}
                  <button
                    onClick={() => setSelectedBrand("All Brands")}
                    className="hover:text-green-900"
                  >
                    ×
                  </button>
                </span>
              )}
              {selectedStatus !== "All Status" && (
                <span className="inline-flex items-center gap-2 px-3 py-1 bg-purple-100 text-purple-800 rounded-full text-sm">
                  Status: {selectedStatus}
                  <button
                    onClick={() => setSelectedStatus("All Status")}
                    className="hover:text-purple-900"
                  >
                    ×
                  </button>
                </span>
              )}
              <button
                onClick={() => {
                  setSelectedCategory("All Category");
                  setSelectedBrand("All Brands");
                  setSelectedStatus("All Status");
                }}
                className="text-sm text-gray-600 hover:text-gray-900 underline"
              >
                Clear all
              </button>
            </div>
          )}

        {/* Table with Loading Overlay */}
        <div className="relative">
          {loading && filteredProducts.length > 0 && (
            <div className="absolute inset-0 bg-white bg-opacity-75 flex items-center justify-center z-10">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#003366]"></div>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="text-left text-sm bg-[#F8F8F8] text-gray-600 border-b">
                  <th className="p-4">
                    <div className="w-5 h-5 border border-[#D9D9D9] bg-white rounded-[4px]"></div>
                  </th>
                  <th className="p-4">Product Name</th>
                  <th className="p-4">Product Id</th>
                  <th className="p-4">Category</th>
                  <th className="p-4">Brand</th>
                  <th className="p-4">Price</th>
                  <th className="p-4">Stock</th>
                  <th className="p-4">Listing</th>
                  <th className="p-4">Action</th>
                </tr>
              </thead>
              <tbody>
                {loading && filteredProducts.length === 0 && (
                  <tr><td colSpan={8} className="p-4"><LoaderSpinner txt="Pruducts" /></td></tr>
                )}
                {error && filteredProducts.length === 0 && (
                  <tr><td colSpan={8} className="p-4"><ErrorButton error={error} fetch={fetchProductsWithFilters} /></td></tr>
                  // <ErrorButton />
                )}
                {filteredProducts.length > 0 ? (
                  filteredProducts.map((product) => {
                    const stockStatus = getStockStatus(product.stockStatus);
                    const listing = listingBadge(product);

                    return (
                      <tr
                        key={product._id}
                        className="border-b text-[#5E5E5E] last:border-b-0 hover:bg-gray-50 transition-colors"
                      >
                        <td className="p-4">
                          <div className="w-5 h-5 border border-[#D9D9D9] bg-white rounded-[4px]"></div>
                        </td>
                        <td className="p-4 text-sm">
                          <div className="flex items-center gap-4">
                            <div className="w-12 h-12 bg-[#FAF9F9] rounded-lg overflow-hidden flex-shrink-0">
                              <img
                                src={product.image || ProductIcon}
                                alt={product.name}
                                className="w-full h-full object-cover"
                                onError={(e) => {
                                  (e.target as HTMLImageElement).src =
                                    ProductIcon;
                                }}
                              />
                            </div>
                            <span className="line-clamp-2">{product.name}</span>
                          </div>
                        </td>
                        <td className="p-4 text-sm font-mono">
                          {product._id.slice(-8).toUpperCase()}
                        </td>
                        <td className="p-4 text-sm">
                          {product.category?.name || "N/A"}
                        </td>
                        <td className="p-4 text-sm font-medium">
                          {product.brand?.name || "N/A"}
                        </td>
                        <td className="p-4 text-sm">
                          {formatNaira(product.salesPrice ?? product.displayPrice ?? 0)}
                        </td>
                        <td className="p-4">
                          <span
                            className={`px-2 py-1 rounded-[4px] text-xs font-normal whitespace-nowrap ${stockStatus.color}`}
                          >
                            {stockStatus.text}
                          </span>
                        </td>
                        <td className="p-4">
                          <span
                            title={product.rejectionReason || undefined}
                            className={`px-2 py-1 rounded-[4px] text-xs font-normal whitespace-nowrap ${listing.color}`}
                          >
                            {listing.text}
                          </span>
                        </td>
                        <td className="p-4">
                          <div className="flex items-center gap-3">
                            <button
                              onClick={() => handleEdit(product._id)}
                              className="w-[55px] h-[30px] bg-[#003366] rounded-[6px] text-white flex items-center justify-center text-xs font-semibold gap-1 hover:bg-[#002244] transition-colors"
                            >
                              <img src={edit} alt="" className="w-3 h-3" />
                              Edit
                            </button>
                            {isAdmin && product.listingStatus === "pending" && !product.archivedAt && (
                              <>
                                <button
                                  onClick={() =>
                                    runListingAction(
                                      dispatch(publishProduct(product._id)).unwrap(),
                                      "Product published; the seller was emailed."
                                    )
                                  }
                                  className="px-2 h-[30px] rounded-[6px] bg-green-600 text-white text-xs font-semibold hover:bg-green-700"
                                >
                                  Publish
                                </button>
                                <button
                                  onClick={() => setRejecting({ id: product._id, reason: "" })}
                                  className="px-2 h-[30px] rounded-[6px] border border-red-300 text-red-600 text-xs font-semibold hover:bg-red-50"
                                >
                                  Reject
                                </button>
                              </>
                            )}
                            {(product.listingStatus === "draft" || product.listingStatus === "rejected") &&
                              !product.archivedAt && (
                                <button
                                  onClick={() =>
                                    runListingAction(
                                      dispatch(submitProduct(product._id)).unwrap(),
                                      isAdmin ? "Product published." : "Product sent for review."
                                    )
                                  }
                                  className="px-2 h-[30px] rounded-[6px] border border-[#003366] text-[#003366] text-xs font-semibold hover:bg-gray-50"
                                >
                                  {isAdmin ? "Publish" : "Submit"}
                                </button>
                              )}
                            <button
                              onClick={() => handleDelete(product._id)}
                              disabled={loading}
                              className="border border-[#E3E6EA] bg-white p-2 rounded-[8px] hover:bg-red-50 hover:border-red-300 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              <img src={deLete} alt="" className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={8} className="text-center py-12 text-gray-500">
                      <div className="flex flex-col items-center">
                        <img
                          src={ProductIcon}
                          alt=""
                          className="w-16 h-16 opacity-50 mb-4"
                        />
                        <p className="text-lg font-medium mb-1">
                          {searchTerm ||
                            selectedCategory !== "All Category" ||
                            selectedBrand !== "All Brands" ||
                            selectedStatus !== "All Status"
                            ? "No products found matching your filters"
                            : "No products found"}
                        </p>
                        <p className="text-sm text-gray-400">
                          {searchTerm ||
                            selectedCategory !== "All Category" ||
                            selectedBrand !== "All Brands" ||
                            selectedStatus !== "All Status"
                            ? "Try adjusting your filters"
                            : "Add your first product to get started"}
                        </p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Pagination */}
        {totalProducts > 0 && (
          <div className="mt-6">
            <div className="flex items-center justify-center gap-2">
              <button
                onClick={handlePreviousPage}
                disabled={currentPage === 1 || loading}
                className={`w-8 h-8 flex items-center justify-center border rounded text-sm transition-colors ${currentPage === 1 || loading
                  ? "border-gray-200 text-gray-400 cursor-not-allowed"
                  : "border-gray-300 text-gray-600 hover:bg-gray-50"
                  }`}
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              {getPageNumbers().map((page, index) => (
                <React.Fragment key={index}>
                  {page === "..." ? (
                    <span className="px-2 text-gray-400">...</span>
                  ) : (
                    <button
                      onClick={() => handlePageChange(page as number)}
                      disabled={loading}
                      className={`w-8 h-8 flex items-center justify-center rounded text-sm font-medium transition-colors ${currentPage === page
                        ? "bg-[#003366] text-white"
                        : "border border-gray-300 text-gray-600 hover:bg-gray-50"
                        } ${loading ? "cursor-not-allowed opacity-50" : ""}`}
                    >
                      {page}
                    </button>
                  )}
                </React.Fragment>
              ))}

              <button
                onClick={handleNextPage}
                disabled={!hasMore || loading}
                className={`w-8 h-8 flex items-center justify-center border rounded text-sm transition-colors ${!hasMore || loading
                  ? "border-gray-200 text-gray-400 cursor-not-allowed"
                  : "border-gray-300 text-gray-600 hover:bg-gray-50"
                  }`}
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="text-center mt-2 text-sm text-gray-600">
              Showing {startItem}-{endItem} of {totalProducts} products
              {(selectedCategory !== "All Category" ||
                selectedBrand !== "All Brands" ||
                selectedStatus !== "All Status") &&
                " (filtered)"}
            </div>
          </div>
        )}
      </div>

      {/* Confirm Delete Modal */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
          <div className="bg-white rounded-lg w-[400px] p-6 shadow-lg">
            <h2 className="text-lg font-semibold mb-4">Archive product</h2>
            <p className="text-sm text-gray-600 mb-6">
              Archive this product? It's hidden from the store and kept for past orders.
            </p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setShowConfirmModal(false)}
                className="px-4 py-2 border rounded-md text-sm"
              >
                Cancel
              </button>
              <button
                onClick={confirmDelete}
                className="px-4 py-2 bg-red-600 text-white rounded-md text-sm hover:bg-red-700"
              >
                Archive
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reject listing modal */}
      {rejecting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
          <div className="bg-white rounded-lg w-[420px] p-6 shadow-lg">
            <h2 className="text-lg font-semibold mb-2">Reject listing</h2>
            <p className="text-sm text-gray-600 mb-4">The seller is emailed this reason.</p>
            <textarea
              value={rejecting.reason}
              onChange={(e) => setRejecting({ ...rejecting, reason: e.target.value })}
              className="w-full h-28 p-3 border rounded-md text-sm mb-4"
              placeholder="What needs to change?"
            />
            <div className="flex justify-end gap-3">
              <button onClick={() => setRejecting(null)} className="px-4 py-2 border rounded-md text-sm">
                Cancel
              </button>
              <button
                disabled={rejecting.reason.trim().length < 3}
                onClick={async () => {
                  const { id, reason } = rejecting;
                  setRejecting(null);
                  await runListingAction(
                    dispatch(rejectProduct({ id, reason: reason.trim() })).unwrap(),
                    "Listing rejected; the seller was emailed."
                  );
                }}
                className="px-4 py-2 bg-red-600 text-white rounded-md text-sm hover:bg-red-700 disabled:opacity-50"
              >
                Reject
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Alert Modal */}
      {showAlertModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
          <div className="bg-white rounded-lg w-[400px] p-6 shadow-lg">
            <h2
              className={`text-lg font-semibold mb-4 ${isError ? "text-red-600" : "text-green-600"
                }`}
            >
              {isError ? "Error" : "Success"}
            </h2>
            <p className="text-sm text-gray-600 mb-6">{modalMessage}</p>
            <div className="flex justify-end">
              <button
                onClick={() => setShowAlertModal(false)}
                className="px-4 py-2 bg-[#003366] text-white rounded-md text-sm hover:bg-[#002244]"
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}

    </AdminLayout>
  );
};

export default Products;
