// utils/roleUtils.ts
import { SELLER_ROLES } from "../services/auth/types";

export interface User {
  firstName?: string;
  lastName?: string;
  name?: string;
  businessName?: string;
  role?: string;
  email?: string;
  businessVerified?: boolean;
}

/** Manufacturer, Importer or SubDistributor: can sell once their KYC is approved. */
export const isSeller = (user: User | null | undefined): boolean =>
  !!user?.role && SELLER_ROLES.includes(user.role);

export const isFullAdmin = (user: User | null | undefined): boolean =>
  user?.role === "Admin";

/** @deprecated use isSeller: every seller role shares the seller dashboard. */
export const isSubdistributor = isSeller;

/** Wholesalers, and verified Importers and SubDistributors, buy at tiered prices. */
export const buysAtTieredPrices = (user: User | null | undefined): boolean =>
  user?.role === "Wholesaler" ||
  ((user?.role === "Importer" || user?.role === "SubDistributor") && !!user?.businessVerified);

export const getUserDisplayName = (user: User | null | undefined): string => {
  if (!user) return "User";
  if (user.firstName || user.lastName) {
    return [user.firstName, user.lastName].filter(Boolean).join(" ");
  }
  return user.name || user.businessName || user.email || "User";
};

export const getBusinessInfo = (user: User | null | undefined) =>
  isSeller(user) ? { businessName: user?.businessName } : null;

export const getDashboardTitle = (
  user: User | null | undefined,
  defaultTitle: string = "Dashboard"
): string => {
  if (isSeller(user)) {
    return user?.businessName ? `${user.businessName} - Seller Dashboard` : "Seller Dashboard";
  }
  return defaultTitle;
};
