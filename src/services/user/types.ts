import { Product } from "../products/types";
import { ApiUser, UserRole } from "../auth/types";
import { PaginationMeta } from "../api/axios";

export type User = ApiUser;

/** PATCH /users/me: the email changes through POST /users/me/email instead. */
export interface OwnProfileUpdate {
  firstName?: string;
  lastName?: string;
  name?: string;
  businessName?: string;
  businessAddress?: string;
  phoneNumber?: string;
}

/** PATCH /users/:id (admin). */
export interface AdminUserUpdate {
  firstName?: string;
  lastName?: string;
  name?: string;
  businessName?: string;
  businessAddress?: string;
  role?: UserRole | string;
  isActive?: boolean;
}

export interface userState {
  users: User[];
  pagination: PaginationMeta | null;
  user: User | null;
  loading: boolean;
  userLoading: boolean;
  error: string | null;
  totalUsers: number;
  recentlyViewed: Product[];
}
