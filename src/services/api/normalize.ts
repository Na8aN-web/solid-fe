/**
 * Shapes coming from the SOLID API, normalized for the UI.
 *
 * Money: the API counts every amount in whole kobo (₦1 = 100 kobo). The UI
 * works in naira, so amounts are converted here, at the edge: `toNaira` on
 * everything read, `toKobo` on every amount sent (product prices, price
 * filters, refund amounts). Nothing else in the app should divide or
 * multiply by 100.
 *
 * Products: cards and full products also get the field names the UI was
 * written against (categoryName, brandName, rating, numReviews, images).
 */

export const toNaira = (kobo: any): number =>
  typeof kobo === "number" && Number.isFinite(kobo) ? kobo / 100 : 0;

export const toKobo = (naira: any): number => {
  const n = typeof naira === "string" ? parseFloat(naira) : naira;
  return typeof n === "number" && Number.isFinite(n) ? Math.round(n * 100) : 0;
};

/** ₦1,234.50 from an amount in naira. */
export const formatNaira = (naira: number | undefined | null): string =>
  `₦${(naira || 0).toLocaleString("en-NG", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;

const nameOf = (ref: any): string | undefined =>
  ref && typeof ref === "object" ? ref.name : undefined;

/** A product card or a full product, prices in naira, with legacy aliases. */
export const normalizeProduct = <T = any>(p: any): T => {
  if (!p || typeof p !== "object") return p;
  const images: string[] = Array.isArray(p.images)
    ? p.images
    : p.image
    ? [p.image]
    : [];
  const displayPrice = toNaira(p.displayPrice ?? p.salesPrice);
  return {
    ...p,
    regularPrice: toNaira(p.regularPrice),
    salesPrice: toNaira(p.salesPrice),
    discountPrice: toNaira(p.discountPrice),
    displayPrice,
    price: displayPrice,
    tieredPricing: Array.isArray(p.tieredPricing)
      ? p.tieredPricing.map((t: any) => ({ ...t, price: toNaira(t.price) }))
      : p.tieredPricing,
    image: p.image || images[0] || "",
    images,
    categoryName: nameOf(p.category) ?? p.categoryName,
    brandName: nameOf(p.brand) ?? p.brandName,
    rating: p.averageRating ?? p.rating ?? 0,
    numReviews: p.numOfReviews ?? p.numReviews ?? 0,
    stock: p.quantityInStock ?? p.stock,
  } as T;
};

export const normalizeProducts = <T = any>(list: any): T[] =>
  Array.isArray(list) ? list.map((p) => normalizeProduct<T>(p)) : [];

/** A cart from the API ({ items, itemCount, subtotal }), as the UI's Cart. */
export const normalizeCart = (cart: any) => {
  const items = Array.isArray(cart?.items) ? cart.items : [];
  const products = items.map((item: any) => {
    const product = normalizeProduct(item.product);
    return {
      product: { ...product, id: product._id },
      quantity: item.quantity,
      unitPrice: toNaira(item.unitPrice),
      totalPrice: toNaira(item.totalPrice),
    };
  });
  return {
    products,
    itemCount: cart?.itemCount ?? 0,
    total: toNaira(cart?.subtotal),
    subtotal: toNaira(cart?.subtotal),
  };
};

/** An order, every amount in naira. Seller views also carry sellerTotal. */
export const normalizeOrder = (order: any) => {
  if (!order || typeof order !== "object") return order;
  return {
    ...order,
    orderItems: Array.isArray(order.orderItems)
      ? order.orderItems.map((line: any) => ({
          ...line,
          price: toNaira(line.price),
        }))
      : [],
    itemsPrice: toNaira(order.itemsPrice),
    discount: toNaira(order.discount),
    shippingFee: toNaira(order.shippingFee),
    totalAmount: toNaira(order.totalAmount),
    ...(order.sellerTotal !== undefined && {
      sellerTotal: toNaira(order.sellerTotal),
    }),
  };
};

export const normalizeOrders = (list: any) =>
  Array.isArray(list) ? list.map(normalizeOrder) : [];
