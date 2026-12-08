// services/auth/types.ts

export enum UserRole {
  INDIVIDUAL = "Individual",
  WHOLESALER = "Wholesaler",
  MANUFACTURER = "Manufacturer",
  IMPORTER = "Importer",
  SUB_DISTRIBUTOR = "SubDistributor",
  ADMIN = "Admin",
}

/** The roles that can sell, once their KYC is approved. */
export const SELLER_ROLES: string[] = [
  UserRole.MANUFACTURER,
  UserRole.IMPORTER,
  UserRole.SUB_DISTRIBUTOR,
];

/** A user as the API returns it (never with a password). */
export interface ApiUser {
  _id: string;
  email: string;
  role: UserRole | string;
  verified: boolean;
  isActive: boolean;
  businessVerified: boolean;
  phoneNumber?: string;
  pendingEmail?: string;
  avatar?: string;
  firstName?: string;
  lastName?: string;
  name?: string;
  businessName?: string;
  businessAddress?: string;
  store?: {
    name?: string;
    slug?: string;
    logo?: string;
    description?: string;
  };
  recentlyViewed?: string[];
  createdAt?: string;
  updatedAt?: string;
}

/** POST /auth/register: each role sends only its own fields. */
export interface SignupData {
  email: string;
  password: string;
  role: UserRole;
  phoneNumber?: string;
  firstName?: string; // Individual
  lastName?: string; // Individual
  name?: string; // Wholesaler
  businessName?: string; // seller roles
  businessAddress?: string; // seller roles
}

export interface AuthResponse {
  otpToken: string;
  user: ApiUser;
}

export interface LoginResponse {
  token: string;
  user: ApiUser;
}

export const accountTypeToUserRole = {
  mechanics: UserRole.INDIVIDUAL,
  "sub-distributors": UserRole.WHOLESALER,
} as const;

export type AccountType = keyof typeof accountTypeToUserRole;
