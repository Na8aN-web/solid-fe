// src/pages/admin/products/addProduct/AddProduct.tsx
import React, { useEffect, useMemo, useState } from "react";
import FileUploader from "../components/FileUploader";
import { Plus, ArrowLeft, Ban } from "lucide-react";
import circleX from "../../../../assets/circleX.svg";
import AdminLayout from "../../components/AdminLayout";
import { useNavigate, useParams } from "react-router-dom";
import {
  addProduct,
  fetchAllBrands,
  fetchAllCategories,
  fetchAllVehiclesType,
  updateProduct,
  fetchProductById,
  fetchAllDepartments,
  ProductFormValues,
} from "../../../../store/slices/adminDashboardSlice";
import { useAppDispatch, useAppSelector } from "../../../../store/hooks";
import { fetchMakers } from "../../../../store/slices/makerSlice";
import { fetchModels } from "../../../../store/slices/modelSlice";
import { fetchEngines } from "../../../../store/slices/engineSlice";
import { isFullAdmin } from "../../../../utils/roleUtils";

// ---- Types ----
interface ProductFormData {
  // Basic product info
  name: string;
  briefDescription?: string;
  fullDescription?: string;

  // Images (Files)
  imageFiles: (File | null)[]; // 4 fixed slots
  existingImages?: string[]; // URLs of existing images

  // IDs selected in UI
  selectedCategoryId: string;
  selectedBrandId: string;
  selectedVehicleTypeId?: string;
  selectedDepartmentId?: string;

  // Additional product details
  partNumber?: string;

  // Physical properties)
  weight?: string;
  length?: string;
  width?: string;
  height?: string;
  material?: string;

  // Inventory (the API derives stock status from the quantity)
  stock?: number | string;
  units?: string;
  sku?: string;
  minStock?: number | string;

  // Pricing
  regularPrice: number | string;
  displayPrice: number | string; // -> salesPrice
  discount?: number | string;

  // Wholesale / bulk
  minOrderQuantity?: number | string;
  tieredPricingType?: "Fixed" | "Dynamic";

  // Flags in schema
  isFeatured?: boolean;
  isNewArrival?: boolean;
  isDealOfTheDay?: boolean;
}

/** A vehicle the part fits: maker and model required, engine optional. */
interface FitmentRow {
  id: string;
  maker: string;
  model: string;
  engine: string;
  yearFrom: string;
  yearTo: string;
}

const MAX_IMAGES = 5;
const emptyFitment = (): FitmentRow => ({
  id: crypto.randomUUID(),
  maker: "",
  model: "",
  engine: "",
  yearFrom: "",
  yearTo: "",
});

interface TieredPrice {
  id: string;
  quantity: number | string;
  price: number | string;
}

// ---- Helpers ----
const getId = (x: any) => (typeof x === "string" ? x : (x?._id ?? x?.id ?? ""));
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_SIZE = 5 * 1024 * 1024;
const validateFile = (f: File) => {
  if (!ALLOWED_TYPES.includes(f.type)) return "Only JPG, PNG, WEBP allowed.";
  if (f.size > MAX_SIZE) return "Max 5MB per image.";
  return null;
};
const num = (v: unknown) => {
  const n = typeof v === "string" ? v.trim() : v;
  const x = Number(n);
  return Number.isFinite(x) ? x : undefined;
};

// safer preview hook
function useObjectURL(file: File | null) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!file) {
      setUrl(null);
      return;
    }
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  return url;
}

// function debugFormData(fd: FormData) {
//   const out: Record<string, any> = {};
//   fd.forEach((v, k) => {
//     const val =
//       v instanceof File
//         ? `{File name=${v.name} type=${v.type} size=${v.size}}`
//         : String(v);
//     if (k in out) {
//       if (Array.isArray(out[k])) out[k].push(val);
//       else out[k] = [out[k], val];
//     } else out[k] = val;
//   });
//   console.groupCollapsed("%cADD PRODUCT → FormData", "color:#0af");
//   Object.entries(out).forEach(([k, v]) => console.log(k, "→", v));
//   console.groupEnd();
// }

// ---- Component ----
const AddProduct: React.FC = () => {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { id: productId } = useParams<{ id: string }>(); // Get product ID from URL
  const isEditMode = !!productId;
  const [isLoadingProduct, setIsLoadingProduct] = useState(false);

  const { categories, brands, vehicles, departments, loading } = useAppSelector(
    (state) => state.adminDashboard
  );

  const isAdmin = isFullAdmin(useAppSelector((s) => s.auth.user));
  const { makers } = useAppSelector((s) => s.maker);
  const { models } = useAppSelector((s) => s.model);
  const { engines } = useAppSelector((s) => s.engine);
  const [fitments, setFitments] = useState<FitmentRow[]>([]);

  // load lists if empty
  useEffect(() => {
    if (!categories.length) dispatch(fetchAllCategories());
    if (!brands.length) dispatch(fetchAllBrands());
    if (!vehicles.length) dispatch(fetchAllVehiclesType());
    if (!departments.length) dispatch(fetchAllDepartments());
    dispatch(fetchMakers());
    dispatch(fetchModels());
    dispatch(fetchEngines());
  }, [
    dispatch,
    categories.length,
    brands.length,
    vehicles.length,
    departments.length,
  ]);

  // form state
  const [formData, setFormData] = useState<ProductFormData>({
    name: "",
    briefDescription: "",
    fullDescription: "",

    imageFiles: [null, null, null, null],

    selectedCategoryId: "",
    selectedBrandId: "",
    selectedVehicleTypeId: "",
    selectedDepartmentId: "",

    partNumber: "",

    weight: "",
    length: "",
    width: "",
    height: "",
    material: "",

    stock: "",
    units: "",
    sku: "",
    minStock: "",

    regularPrice: "",
    displayPrice: "",
    discount: "",

    minOrderQuantity: "",
    tieredPricingType: "Fixed",

    isFeatured: false,
    isNewArrival: false,
    isDealOfTheDay: false,
  });

  useEffect(() => {
    if (isEditMode && productId) {
      const loadProduct = async () => {
        setIsLoadingProduct(true);
        try {
          // Prices come back in naira (normalizeProduct).
          const product = await dispatch(fetchProductById(productId)).unwrap();
          // Populate form with existing product data
          setFormData({
            name: product.name || "",
            briefDescription: product.briefDescription || "",
            fullDescription: product.fullDescription || "",
            imageFiles: [null, null, null, null],
            existingImages: product.images || [],
            selectedCategoryId: getId(product.category) || "",
            selectedBrandId: getId(product.brand) || "",
            selectedVehicleTypeId: getId(product.vehicleType) || "",
            selectedDepartmentId: getId(product.department) || "",
            partNumber: product.partNumber || "",
            weight: product.weight?.toString() || "",
            length: product.packageSize?.length?.toString() || "",
            width: product.packageSize?.width?.toString() || "",
            height: product.packageSize?.height?.toString() || "",
            material: product.material || "",
            stock: product.quantityInStock?.toString() || "",
            units: product.units || "",
            sku: product.sku || "",
            minStock: product.minStock?.toString() || "",
            regularPrice: product.regularPrice?.toString() || "",
            displayPrice: product.salesPrice?.toString() || "",
            discount: product.discount?.toString() || "",
            minOrderQuantity: product.minOrderQuantity?.toString() || "",
            tieredPricingType: product.tieredPricingType || "Fixed",
            isFeatured: product.isFeatured || false,
            isNewArrival: product.isNewArrival || false,
            isDealOfTheDay: product.isDealOfTheDay || false,
          });

          setFitments(
            (product.fitments || []).map((f) => ({
              id: crypto.randomUUID(),
              maker: getId(f.maker),
              model: getId(f.model),
              engine: getId(f.engine),
              yearFrom: f.yearFrom?.toString() || "",
              yearTo: f.yearTo?.toString() || "",
            }))
          );

          // Populate tiered pricing if exists
          if (product.tieredPricing && product.tieredPricing.length > 0) {
            setTieredPrices(
              product.tieredPricing.map((tier: any) => ({
                id: crypto.randomUUID(),
                quantity: tier.quantity?.toString() || "",
                price: tier.price?.toString() || "",
              }))
            );
          }
        } catch (error) {
          console.error("Failed to load product:", error);
          setErrors({ submit: "Failed to load product data" });
        } finally {
          setIsLoadingProduct(false);
        }
      };
      loadProduct();
    }
  }, [isEditMode, productId, dispatch]);

  const [tieredPrices, setTieredPrices] = useState<TieredPrice[]>([
    { id: crypto.randomUUID(), quantity: "", price: "" },
  ]);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [imageUploading, setImageUploading] = useState<Record<number, boolean>>(
    {}
  );
  const uploadingAny = useMemo(
    () => Object.values(imageUploading).some(Boolean),
    [imageUploading]
  );

  const removeExistingImage = (index: number) =>
    setFormData((prev) => {
      const next = [...(prev.existingImages ?? [])];
      next.splice(index, 1);
      return { ...prev, existingImages: next };
    });

  // generic input handler
  const handleInputChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >
  ) => {
    const { name, value, type, checked } = e.target as any;
    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: "" }));
  };

  // tiered pricing helpers
  const addTieredPrice = () =>
    setTieredPrices((p) => [
      ...p,
      { id: crypto.randomUUID(), quantity: "", price: "" },
    ]);

  const removeTieredPrice = (id: string) =>
    setTieredPrices((p) => p.filter((t) => t.id !== id));

  const updateTieredPrice = (
    id: string,
    key: "quantity" | "price",
    value: number | string
  ) =>
    setTieredPrices((p) =>
      p.map((t) => (t.id === id ? { ...t, [key]: value } : t))
    );

  // slot-aware file handlers
  const uploadImageAt = async (slot: number, file: File) => {
    const bad = validateFile(file);
    if (bad) {
      setErrors((e) => ({ ...e, imageFiles: bad }));
      return;
    }
    setErrors((e) => ({ ...e, imageFiles: "" }));
    setImageUploading((u) => ({ ...u, [slot]: true }));
    try {
      setFormData((prev) => {
        const next = [...prev.imageFiles];
        next[slot] = file;
        return { ...prev, imageFiles: next };
      });
    } finally {
      setImageUploading((u) => ({ ...u, [slot]: false }));
    }
  };
  const removeImageAt = (slot: number) =>
    setFormData((prev) => {
      const next = [...prev.imageFiles];
      next[slot] = null;
      return { ...prev, imageFiles: next };
    });

  const updateFitment = (id: string, key: keyof FitmentRow, value: string) =>
    setFitments((rows) => rows.map((r) => (r.id === id ? { ...r, [key]: value } : r)));

  // validation: the fields POST /products requires, and what PATCH accepts
  const validateForm = (): boolean => {
    const next: Record<string, string> = {};
    const text = (v?: string) => (v || "").trim();
    if (text(formData.name).length < 2) next.name = "Product name is required";
    if (!formData.selectedCategoryId) next.categoryId = "Select a category";
    if (!formData.selectedBrandId) next.brandId = "Select a brand";
    if (text(formData.briefDescription).length < 2)
      next.briefDescription = "Add a brief description";
    if (text(formData.fullDescription).length < 2)
      next.fullDescription = "Add a full description";
    if (num(formData.weight) == null) next.weight = "Enter the weight";
    if (!text(formData.material)) next.material = "Enter the material";
    if (!text(formData.units)) next.units = "Enter the units (e.g. piece, set)";
    if (num(formData.stock) == null || Number(formData.stock) < 0)
      next.stock = "Enter the quantity in stock";
    if (formData.regularPrice === "" || Number(formData.regularPrice) <= 0)
      next.regularPrice = "Enter regular price";
    if (formData.displayPrice === "" || Number(formData.displayPrice) <= 0)
      next.displayPrice = "Enter the selling price";
    const discount = num(formData.discount);
    if (formData.discount !== "" && (discount == null || discount < 0 || discount > 100))
      next.discount = "Discount is a percentage from 0 to 100";

    const imageCount =
      (formData.existingImages?.length ?? 0) + formData.imageFiles.filter(Boolean).length;
    if (imageCount === 0) next.imageFiles = "At least one image is required";
    if (imageCount > MAX_IMAGES) next.imageFiles = `At most ${MAX_IMAGES} images`;

    const badFitment = fitments.find((f) => {
      if (!f.maker || !f.model) return true;
      const from = Number(f.yearFrom);
      const to = Number(f.yearTo);
      return !(from >= 1950 && to >= from);
    });
    if (badFitment)
      next.fitments = "Each vehicle needs a maker, a model and years (from 1950, from ≤ to).";

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async () => {
    if (uploadingAny) {
      setErrors((e) => ({
        ...e,
        imageFiles: "Please wait for image slots to finish.",
      }));
      return;
    }
    if (!validateForm()) return;

    const optionalNumber = (v: unknown) => (v === "" || v == null ? undefined : num(v));

    // Naira here: the slice converts prices (and tiers) to kobo.
    const values: ProductFormValues = {
      name: formData.name.trim(),
      briefDescription: formData.briefDescription?.trim(),
      fullDescription: formData.fullDescription?.trim(),
      partNumber: formData.partNumber?.trim() || undefined,
      category: formData.selectedCategoryId || undefined,
      brand: formData.selectedBrandId || undefined,
      vehicleType: formData.selectedVehicleTypeId || undefined,
      department: formData.selectedDepartmentId || undefined,
      fitments: fitments.map((f) => ({
        maker: f.maker,
        model: f.model,
        ...(f.engine ? { engine: f.engine } : {}),
        yearFrom: Number(f.yearFrom),
        yearTo: Number(f.yearTo),
      })),
      weight: num(formData.weight),
      packageSize: {
        length: optionalNumber(formData.length),
        width: optionalNumber(formData.width),
        height: optionalNumber(formData.height),
      },
      material: formData.material?.trim(),
      quantityInStock: num(formData.stock),
      units: formData.units?.trim(),
      sku: formData.sku?.trim() || undefined,
      minStock: optionalNumber(formData.minStock),
      regularPrice: num(formData.regularPrice),
      salesPrice: num(formData.displayPrice),
      discount: optionalNumber(formData.discount),
      minOrderQuantity: optionalNumber(formData.minOrderQuantity),
      tieredPricingType: formData.tieredPricingType || "Fixed",
      tieredPricing: tieredPrices
        .map((t) => ({ quantity: num(t.quantity) ?? 0, price: num(t.price) ?? 0 }))
        .filter((t) => t.quantity > 0 && t.price > 0),
      // Only admins may set the home-page flags.
      ...(isAdmin && {
        isFeatured: !!formData.isFeatured,
        isNewArrival: !!formData.isNewArrival,
        isDealOfTheDay: !!formData.isDealOfTheDay,
      }),
    };
    const images = formData.imageFiles.filter((f): f is File => f instanceof File);

    try {
      if (isEditMode) {
        await dispatch(
          updateProduct({
            id: productId!,
            values,
            images,
            keepImages: formData.existingImages ?? [],
          })
        ).unwrap();
      } else {
        await dispatch(addProduct({ values, images })).unwrap();
      }
      navigate("/admin/products");
    } catch (error) {
      setErrors((e) => ({
        ...e,
        submit:
          typeof error === "string"
            ? error
            : `Failed to ${isEditMode ? "update" : "add"} product.`,
      }));
    }
  };

  // ---- UI helpers: image slot component ----
  const ImageSlot: React.FC<{
    slot: number;
    file: File | null;
    big?: boolean;
  }> = ({ slot, file, big }) => {
    const existingUrl = formData.existingImages?.[slot] ?? null;
    const preview = useObjectURL(file);
    const displayUrl = preview || existingUrl;
    const base = big ? "w-full h-[198px]" : "w-[161px] h-[87px]";
    const border = file
      ? "border border-primary"
      : "border border-primary border-dashed";
    return (
      <div
        className={`relative ${base} flex items-center justify-center rounded-[12px] ${border}`}
      >
        {displayUrl ? (
          <div className="w-full h-full relative">
            <img
              src={displayUrl}
              alt={`Preview ${slot + 1}`}
              className="w-full h-full object-cover rounded"
            />
            <button
              type="button"
              onClick={() => {
                if (file) {
                  removeImageAt(slot);
                } else if (existingUrl) {
                  const index =
                    formData.existingImages?.indexOf(existingUrl) ?? -1;
                  if (index !== -1) removeExistingImage(index);
                }
              }}
              className="absolute top-2 right-2 bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center text-sm"
            >
              ×
            </button>
          </div>
        ) : (
          <FileUploader
            onUpload={(f: File) => uploadImageAt(slot, f)}
            onRemove={() => removeImageAt(slot)}
          />
        )}
        {!!imageUploading[slot] && (
          <span className="absolute bottom-2 right-2 text-xs">Uploading…</span>
        )}
      </div>
    );
  };

  if (isLoadingProduct) {
    return (
      <AdminLayout pageTitle="">
        <div className="p-6 flex items-center justify-center min-h-[400px]">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
            <p className="text-gray-600">Loading product data...</p>
          </div>
        </div>
      </AdminLayout>
    );
  }

  // ---- Render ----
  return (
    <AdminLayout pageTitle="">
      <div className="p-6">
        <div className="flex gap-2 items-center text-xl font-semibold text-customBrown mb-8">
          <button onClick={() => navigate("/admin/products")}>
            <ArrowLeft />
          </button>
          <h1>{isEditMode ? "Edit Product" : "Add Product"}</h1>
        </div>

        <section className="flex w-full justify-between gap-4">
          {/* Left: images + descriptions + specs */}
          <div className="w-[55%]">
            {/* Product Images */}
            <section className="mb-6">
              <h2 className="text-base font-semibold text-customBrown mb-[8px]">
                Product Images
              </h2>
              <div className="flex items-center gap-4 border border-[#D9D9D9] rounded-[12px] w-full p-4">
                <ImageSlot slot={0} file={formData.imageFiles[0]} big />
                <ImageSlot slot={1} file={formData.imageFiles[1]} big />
                <div className="flex justify-between items-center flex-col gap-4">
                  <ImageSlot slot={2} file={formData.imageFiles[2]} />
                  <ImageSlot slot={3} file={formData.imageFiles[3]} />
                </div>
              </div>
              {errors.imageFiles && (
                <p className="text-red-500 text-sm mt-2">{errors.imageFiles}</p>
              )}
            </section>

            {/* Description */}
            <section className="mb-8">
              <h2 className="text-base font-semibold text-customBrown mb-[8px]">
                Description
              </h2>
              <div className="border border-[#D9D9D9] w-full p-4 rounded-[12px]">
                <div className="flex flex-col mb-6">
                  <label
                    htmlFor="productName"
                    className="text-sm font-normal text-customBrown pb-2"
                  >
                    Product Name *
                  </label>
                  <input
                    type="text"
                    id="productName"
                    name="name"
                    value={formData.name}
                    onChange={handleInputChange}
                    className="border border-[#D9D9D9] focus:border-gray-600 focus:outline-none w-full p-4 rounded-[8px]"
                  />
                  {errors.name && (
                    <p className="text-red-500 text-sm mt-1">{errors.name}</p>
                  )}
                </div>

                <div className="flex flex-col mb-4">
                  <label
                    htmlFor="partNumber"
                    className="text-sm font-normal text-customBrown pb-2"
                  >
                    Part Number
                  </label>
                  <input
                    type="text"
                    id="partNumber"
                    name="partNumber"
                    value={formData.partNumber}
                    onChange={handleInputChange}
                    className="border border-[#D9D9D9] focus:border-gray-600 focus:outline-none w-full p-3 rounded-[8px]"
                  />
                </div>

                <div className="flex flex-col mb-6">
                  <label
                    htmlFor="briefDescription"
                    className="text-sm font-normal text-customBrown pb-2"
                  >
                    Brief Description *
                  </label>
                  <textarea
                    name="briefDescription"
                    id="briefDescription"
                    value={formData.briefDescription}
                    onChange={handleInputChange}
                    className="border w-full p-3 rounded-[8px] border-[#D9D9D9] focus:border-gray-600 focus:outline-none"
                    rows={3}
                  />
                  {errors.briefDescription && (
                    <p className="text-red-500 text-sm mt-1">{errors.briefDescription}</p>
                  )}
                </div>
                <div className="flex flex-col mb-6">
                  <label
                    htmlFor="fullDescription"
                    className="text-sm font-normal text-customBrown pb-2"
                  >
                    Full Description *
                  </label>
                  <textarea
                    name="fullDescription"
                    id="fullDescription"
                    value={formData.fullDescription}
                    onChange={handleInputChange}
                    className="border w-full p-3 rounded-[8px] border-[#D9D9D9] focus:border-gray-600 focus:outline-none"
                    rows={6}
                  />
                  {errors.fullDescription && (
                    <p className="text-red-500 text-sm mt-1">{errors.fullDescription}</p>
                  )}
                </div>
              </div>
            </section>

            {/* Specifications */}
            <section className="mb-8">
              <h2 className="text-base font-semibold text-customBrown mb-[8px]">
                Specifications
              </h2>
              <div className="border border-[#D9D9D9] w-full p-4 rounded-[12px]">
                <div className="flex flex-col mb-6">
                  <label
                    htmlFor="productWeight"
                    className="text-sm font-normal text-customBrown pb-2"
                  >
                    Product Weight (kg) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    id="productWeight"
                    name="weight"
                    value={formData.weight}
                    onChange={handleInputChange}
                    className="border border-[#D9D9D9] focus:border-gray-600 focus:outline-none w-full p-4 rounded-[8px]"
                  />
                  {errors.weight && (
                    <p className="text-red-500 text-sm mt-1">{errors.weight}</p>
                  )}
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-customBrown pb-4">
                    Package size
                  </h3>
                  <div className="flex gap-6 items-center mb-6">
                    <div className="flex flex-col w-full">
                      <label
                        htmlFor="length"
                        className="text-sm font-normal text-customBrown pb-2"
                      >
                        Length
                      </label>
                      <input
                        type="number"
                        min="0"
                        id="length"
                        name="length"
                        value={formData.length}
                        onChange={handleInputChange}
                        className="border border-[#D9D9D9] focus:border-gray-600 focus:outline-none w-full p-4 rounded-[8px]"
                      />
                    </div>
                    <div className="flex flex-col w-full">
                      <label
                        htmlFor="width"
                        className="text-sm font-normal text-customBrown pb-2"
                      >
                        Width
                      </label>
                      <input
                        type="number"
                        min="0"
                        id="width"
                        name="width"
                        value={formData.width}
                        onChange={handleInputChange}
                        className="border border-[#D9D9D9] focus:border-gray-600 focus:outline-none w-full p-4 rounded-[8px]"
                      />
                    </div>
                    <div className="flex flex-col w-full">
                      <label
                        htmlFor="height"
                        className="text-sm font-normal text-customBrown pb-2"
                      >
                        Height
                      </label>
                      <input
                        type="number"
                        min="0"
                        id="height"
                        name="height"
                        value={formData.height}
                        onChange={handleInputChange}
                        className="border border-[#D9D9D9] focus:border-gray-600 focus:outline-none w-full p-4 rounded-[8px]"
                      />
                    </div>
                  </div>
                </div>
                <div className="flex flex-col">
                  <label
                    htmlFor="productMaterial"
                    className="text-sm font-normal text-customBrown pb-2"
                  >
                    Product Material *
                  </label>
                  <input
                    type="text"
                    id="productMaterial"
                    name="material"
                    value={formData.material}
                    onChange={handleInputChange}
                    className="border border-[#D9D9D9] focus:border-gray-600 focus:outline-none w-full p-4 rounded-[8px]"
                  />
                  {errors.material && (
                    <p className="text-red-500 text-sm mt-1">{errors.material}</p>
                  )}
                </div>
              </div>
            </section>

            {/* Category / Brand / Vehicle Type */}
            <section>
              <h2 className="text-base font-semibold text-customBrown mb-[8px]">
                Category
              </h2>
              <div className="border border-[#D9D9D9] w-full p-4 rounded-[12px]">
                <div className="flex gap-6 items-center mb-6">
                  {/* Category */}
                  <div className="flex flex-col w-full">
                    <label
                      htmlFor="productCategory"
                      className="text-sm font-normal text-customBrown pb-2"
                    >
                      Product Category *
                    </label>
                    <select
                      id="productCategory"
                      name="selectedCategoryId"
                      value={formData.selectedCategoryId}
                      onChange={handleInputChange}
                      className="border border-[#D9D9D9] focus:border-gray-600 focus:outline-none w-full p-4 rounded-[8px]"
                    >
                      <option value="">Select category</option>
                      {categories.map((c) => {
                        const id = getId(c as any);
                        return (
                          <option key={id} value={id}>
                            {c.name}
                          </option>
                        );
                      })}
                    </select>
                    {errors.categoryId && (
                      <p className="text-red-500 text-sm mt-1">
                        {errors.categoryId}
                      </p>
                    )}
                  </div>

                  {/* Brand */}
                  <div className="flex flex-col w-full">
                    <label
                      htmlFor="brand"
                      className="text-sm font-normal text-customBrown pb-2"
                    >
                      Brand *
                    </label>
                    <select
                      id="brand"
                      name="selectedBrandId"
                      value={formData.selectedBrandId}
                      onChange={handleInputChange}
                      className="border border-[#D9D9D9] focus:border-gray-600 focus:outline-none w-full p-4 rounded-[8px]"
                    >
                      <option value="">Select brand</option>
                      {brands.map((b) => {
                        const id = getId(b as any);
                        return (
                          <option key={id} value={id}>
                            {b.name}
                          </option>
                        );
                      })}
                    </select>
                    {errors.brandId && (
                      <p className="text-red-500 text-sm mt-1">
                        {errors.brandId}
                      </p>
                    )}
                  </div>
                </div>

                {/* Vehicle Type */}
                <div className="flex flex-col">
                  <label
                    htmlFor="vehicleType"
                    className="text-sm font-normal text-customBrown pb-2"
                  >
                    Vehicle Type
                  </label>
                  <select
                    id="vehicleType"
                    name="selectedVehicleTypeId"
                    value={formData.selectedVehicleTypeId}
                    onChange={handleInputChange}
                    className="border border-[#D9D9D9] focus:border-gray-600 focus:outline-none w-full p-4 rounded-[8px]"
                  >
                    <option value="">Select vehicle type</option>
                    {vehicles.map((v) => {
                      const id = getId(v as any);
                      return (
                        <option key={id} value={id}>
                          {v.name}
                        </option>
                      );
                    })}
                  </select>
                  {errors.vehicleTypeId && (
                    <p className="text-red-500 text-sm mt-1">
                      {errors.vehicleTypeId}
                    </p>
                  )}
                </div>
              </div>
            </section>

            {/* Fitments: the vehicles this part fits (drives maker/model/year search) */}
            <section className="mt-8">
              <h2 className="text-base font-semibold text-customBrown mb-[8px]">
                Fits these vehicles
              </h2>
              <div className="border border-[#D9D9D9] w-full p-4 rounded-[12px] space-y-4">
                {fitments.length === 0 && (
                  <p className="text-sm text-customGray3">
                    No vehicles yet. Add the makers and models this part fits so buyers can find it.
                  </p>
                )}
                {fitments.map((f) => (
                  <div key={f.id} className="grid grid-cols-6 gap-3 items-end">
                    {([
                      ["maker", "Maker *", makers],
                      ["model", "Model *", models],
                      ["engine", "Engine", engines],
                    ] as const).map(([key, label, options]) => (
                      <div key={key} className="flex flex-col col-span-2 md:col-span-1">
                        <label className="text-xs text-customBrown pb-1">{label}</label>
                        <select
                          value={f[key]}
                          onChange={(e) => updateFitment(f.id, key, e.target.value)}
                          className="border border-[#D9D9D9] focus:border-gray-600 focus:outline-none w-full p-3 rounded-[8px] text-sm"
                        >
                          <option value="">Select</option>
                          {(options || []).map((o: any) => (
                            <option key={o._id} value={o._id}>
                              {o.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}
                    {(["yearFrom", "yearTo"] as const).map((key) => (
                      <div key={key} className="flex flex-col col-span-2 md:col-span-1">
                        <label className="text-xs text-customBrown pb-1">
                          {key === "yearFrom" ? "From year *" : "To year *"}
                        </label>
                        <input
                          type="number"
                          min={1950}
                          value={f[key]}
                          onChange={(e) => updateFitment(f.id, key, e.target.value)}
                          className="border border-[#D9D9D9] focus:border-gray-600 focus:outline-none w-full p-3 rounded-[8px] text-sm"
                        />
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() => setFitments((rows) => rows.filter((r) => r.id !== f.id))}
                      className="mb-2"
                    >
                      <img src={circleX} alt="Remove vehicle" />
                    </button>
                  </div>
                ))}
                {errors.fitments && <p className="text-red-500 text-sm">{errors.fitments}</p>}
                <button
                  type="button"
                  onClick={() => setFitments((rows) => [...rows, emptyFitment()])}
                  disabled={fitments.length >= 50}
                  className="border border-primary flex gap-1 items-center py-2 px-3 rounded-[6px] hover:bg-primary text-sm font-semibold text-primary hover:text-white disabled:opacity-50"
                >
                  <Plus className="w-4" />
                  <span>Add vehicle</span>
                </button>
              </div>
            </section>
          </div>

          {/* Right: inventory + pricing + tiers + flags + actions */}
          <div className="w-[45%]">
            {/* Inventory */}
            <section className="mb-8">
              <h2 className="text-base font-semibold text-customBrown mb-[8px]">
                Inventory
              </h2>
              <div className="border border-[#D9D9D9] w-full p-4 rounded-[12px]">
                <div className="flex gap-6 items-center mb-6">
                  <div className="flex flex-col w-full">
                    <label
                      htmlFor="quantityInStock"
                      className="text-sm font-normal text-customBrown pb-2"
                    >
                      Quantity in Stock *
                    </label>
                    <input
                      type="number"
                      id="quantityInStock"
                      name="stock"
                      value={formData.stock}
                      onChange={handleInputChange}
                      min="0"
                      className="border border-[#D9D9D9] focus:border-gray-600 focus:outline-none w-full p-4 rounded-[8px]"
                    />
                    <p className="text-xs text-customGray3 mt-1">
                      The store shows "Out of Stock" when this is 0.
                    </p>
                    {errors.stock && (
                      <p className="text-red-500 text-sm mt-1">{errors.stock}</p>
                    )}
                  </div>
                </div>
                <div className="flex gap-6 items-center mb-6">
                  <div className="flex flex-col w-full">
                    <label
                      htmlFor="units"
                      className="text-sm font-normal text-customBrown pb-2"
                    >
                      Units *
                    </label>
                    <input
                      type="text"
                      id="units"
                      name="units"
                      value={formData.units}
                      onChange={handleInputChange}
                      placeholder="e.g. piece, set, litre"
                      className="border border-[#D9D9D9] focus:border-gray-600 focus:outline-none w-full p-4 rounded-[8px]"
                    />
                    {errors.units && (
                      <p className="text-red-500 text-sm mt-1">{errors.units}</p>
                    )}
                  </div>
                  <div className="flex flex-col w-full">
                    <label
                      htmlFor="sku"
                      className="text-sm font-normal text-customBrown pb-2"
                    >
                      SKU (Optional)
                    </label>
                    <input
                      type="text"
                      id="sku"
                      name="sku"
                      value={formData.sku}
                      onChange={handleInputChange}
                      className="border border-[#D9D9D9] focus:border-gray-600 focus:outline-none w-full p-4 rounded-[8px]"
                    />
                  </div>
                </div>
                <div className="flex flex-col">
                  <label
                    htmlFor="minStock"
                    className="text-sm font-normal text-customBrown pb-2"
                  >
                    Minimum Stock
                  </label>
                  <input
                    type="number"
                    id="minStock"
                    name="minStock"
                    value={formData.minStock as any}
                    onChange={handleInputChange}
                    className="border border-[#D9D9D9] focus:border-gray-600 focus:outline-none w-full p-4 rounded-[8px]"
                  />
                </div>
              </div>
            </section>

            {/* Pricing */}
            <section className="mb-8">
              <h2 className="text-base font-semibold text-customBrown mb-[8px]">
                Pricing
              </h2>
              <div className="border border-[#D9D9D9] w-full p-4 rounded-[12px]">
                <div className="flex gap-6 items-center mb-6">
                  <div className="flex flex-col w-full">
                    <label
                      htmlFor="regularPrice"
                      className="text-sm font-normal text-customBrown pb-2"
                    >
                      Regular Price (₦) *
                    </label>
                    <input
                      type="number"
                      id="regularPrice"
                      name="regularPrice"
                      value={formData.regularPrice as any}
                      onChange={handleInputChange}
                      className="border border-[#D9D9D9] focus:border-gray-600 focus:outline-none w-full p-4 rounded-[8px]"
                    />
                    {errors.regularPrice && (
                      <p className="text-red-500 text-sm mt-1">
                        {errors.regularPrice}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-col w-full">
                    <label
                      htmlFor="salesPrice"
                      className="text-sm font-normal text-customBrown pb-2"
                    >
                      Selling Price (₦) *
                    </label>
                    <input
                      type="number"
                      id="salesPrice"
                      name="displayPrice"
                      value={formData.displayPrice as any}
                      onChange={handleInputChange}
                      className="border border-[#D9D9D9] focus:border-gray-600 focus:outline-none w-full p-4 rounded-[8px]"
                    />
                    {errors.displayPrice && (
                      <p className="text-red-500 text-sm mt-1">
                        {errors.displayPrice}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex gap-6 items-center">
                  <div className="flex flex-col w-full">
                    <label
                      htmlFor="discount"
                      className="text-sm font-normal text-customBrown pb-2"
                    >
                      Discount % (Optional)
                    </label>
                    <input
                      type="number"
                      id="discount"
                      name="discount"
                      value={formData.discount as any}
                      onChange={handleInputChange}
                      className="border border-[#D9D9D9] focus:border-gray-600 focus:outline-none w-full p-4 rounded-[8px]"
                    />
                  </div>
                  <div className="flex flex-col w-full">
                    <span className="text-sm font-normal text-customBrown pb-2">
                      Price after discount
                    </span>
                    <span className="p-4 rounded-[8px] bg-gray-50 text-customGray3">
                      {num(formData.displayPrice) && num(formData.discount)
                        ? `₦${Math.round(
                            Number(formData.displayPrice) * (1 - Number(formData.discount) / 100)
                          ).toLocaleString()}`
                        : "—"}
                    </span>
                  </div>
                </div>
                {errors.discount && (
                  <p className="text-red-500 text-sm mt-1">{errors.discount}</p>
                )}
              </div>
            </section>

            {/* Wholesale Pricing / Department / Tiers */}
            <section className="mb-8">
              <h2 className="text-base font-semibold text-customBrown mb-[8px]">
                Wholesale Pricing
              </h2>
              <div className="border border-[#D9D9D9] w-full p-4 rounded-[12px]">
                <div className="flex flex-col">
                  <label
                    htmlFor="vehicleType"
                    className="text-sm font-normal text-customBrown pb-2"
                  >
                    Department
                  </label>
                  <select
                    id="department"
                    name="selectedDepartmentId"
                    value={formData.selectedDepartmentId}
                    onChange={handleInputChange}
                    className="border border-[#D9D9D9] focus:border-gray-600 focus:outline-none w-full p-4 rounded-[8px]"
                  >
                    <option value="">Select Department</option>
                    {departments.map((d) => {
                      const id = getId(d as any);
                      return (
                        <option key={id} value={id}>
                          {d.name}
                        </option>
                      );
                    })}
                  </select>
                  {errors.departmentId && (
                    <p className="text-red-500 text-sm mt-1">
                      {errors.departmentId}
                    </p>
                  )}
                </div>
                <div className="flex gap-6 items-center mb-6 mt-6">
                  <div className="flex flex-col w-full">
                    <label
                      htmlFor="minOrderQuantity"
                      className="text-sm font-normal text-customBrown pb-2"
                    >
                      Minimum Order Quantity
                    </label>
                    <input
                      type="number"
                      id="minOrderQuantity"
                      name="minOrderQuantity"
                      value={formData.minOrderQuantity as any}
                      onChange={handleInputChange}
                      className="border border-[#D9D9D9] focus:border-gray-600 focus:outline-none w-full p-4 rounded-[8px]"
                    />
                  </div>
                  <div className="flex flex-col w-full">
                    <label
                      htmlFor="pricingType"
                      className="text-sm font-normal text-customBrown pb-2"
                    >
                      Tiered Pricing Type
                    </label>
                    <select
                      id="pricingType"
                      name="tieredPricingType"
                      value={formData.tieredPricingType}
                      onChange={handleInputChange}
                      className="border border-[#D9D9D9] focus:border-gray-600 focus:outline-none w-full p-4 rounded-[8px]"
                    >
                      <option value="Fixed">Fixed</option>
                      <option value="Dynamic">Dynamic</option>
                    </select>
                  </div>
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-customBrown mb-[8px] pb-4">
                    Tiered Price
                  </h3>
                  {tieredPrices.map((tier) => (
                    <div key={tier.id} className="flex gap-6 items-center mb-6">
                      <div className="flex flex-col w-full">
                        <label className="text-sm font-normal text-customBrown pb-2">
                          Quantity
                        </label>
                        <input
                          type="number"
                          value={tier.quantity as any}
                          onChange={(e) =>
                            updateTieredPrice(
                              tier.id,
                              "quantity",
                              e.target.value
                            )
                          }
                          className="border border-[#D9D9D9] focus:border-gray-600 focus:outline-none w-full p-4 rounded-[8px]"
                        />
                      </div>
                      <div className="flex flex-col w-full">
                        <label className="text-sm font-normal text-customBrown pb-2">
                          Price (₦)
                        </label>
                        <input
                          type="number"
                          value={tier.price as any}
                          onChange={(e) =>
                            updateTieredPrice(tier.id, "price", e.target.value)
                          }
                          className="border border-[#D9D9D9] focus:border-gray-600 focus:outline-none w-full p-4 rounded-[8px]"
                        />
                      </div>
                      {tieredPrices.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeTieredPrice(tier.id)}
                          className="mt-6"
                        >
                          <img src={circleX} alt="Remove tier" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={addTieredPrice}
                  className="w-[107px] border border-primary flex gap-1 items-center py-3 px-2 rounded-[6px] hover:bg-primary text-sm font-semibold text-primary hover:text-white"
                >
                  <Plus className="w-4" />
                  <span>New tier</span>
                </button>
              </div>
            </section>

            {/* Flags (admins only: the API ignores them from sellers) */}
            {isAdmin && (
            <section className="mb-6">
              <h2 className="text-base font-semibold text-customBrown mb-[8px]">
                Flags
              </h2>
              <div className="flex gap-6">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    name="isFeatured"
                    checked={!!formData.isFeatured}
                    onChange={handleInputChange}
                  />
                  Featured
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    name="isNewArrival"
                    checked={!!formData.isNewArrival}
                    onChange={handleInputChange}
                  />
                  New Arrival
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    name="isDealOfTheDay"
                    checked={!!formData.isDealOfTheDay}
                    onChange={handleInputChange}
                  />
                  Deal of the Day
                </label>
              </div>
            </section>
            )}

            {/* Actions */}
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  const ok = window.confirm("Discard all changes?");
                  if (ok) navigate("/admin/products");
                }}
                className="w-[100px] border border-[#D9D9D9] flex gap-2 items-center py-3 px-2 rounded-[6px] hover:bg-red-50 text-sm font-semibold text-gray-600 hover:text-red-600"
              >
                <Ban className="w-4" />
                <span>Discard</span>
              </button>
              <div>
                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={loading.addProduct || loading.updateProduct || uploadingAny}
                  className="min-w-[130px] border border-primary bg-primary flex gap-2 items-center py-3 px-2 rounded-[6px] hover:bg-blue-700 text-sm font-semibold text-white disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Plus className="w-4" />
                  <span>
                    {loading.addProduct || loading.updateProduct || uploadingAny
                      ? "Saving…"
                      : isEditMode
                        ? "Save changes"
                        : isAdmin
                          ? "Add Product"
                          : "Submit for review"}
                  </span>
                </button>
              </div>
            </div>

            {errors.submit && (
              <p className="text-red-600 text-sm mt-4">{errors.submit}</p>
            )}
          </div>
        </section>
      </div>
    </AdminLayout>
  );
};

export default AddProduct;
