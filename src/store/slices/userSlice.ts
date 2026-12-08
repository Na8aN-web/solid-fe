import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import axiosInstance, {
  PaginationMeta,
  getApiErrorMessage,
} from "../../services/api/axios";
import { normalizeProducts } from "../../services/api/normalize";
import {
  AdminUserUpdate,
  OwnProfileUpdate,
  User,
  userState,
} from "../../services/user/types";
import { Product } from "../../services/products/types";

const initialState: userState = {
  users: [],
  pagination: null,
  user: null,
  loading: false,
  userLoading: false,
  error: null,
  totalUsers: 0,
  recentlyViewed: [],
};

/** GET /users (admin): newest first, paginated. */
export const getAllUsers = createAsyncThunk<
  { users: User[]; pagination: PaginationMeta | null },
  { page?: number; limit?: number; role?: string } | void,
  { rejectValue: string }
>("users/getAllUsers", async (params, { rejectWithValue }) => {
  try {
    const response = await axiosInstance.get<User[]>("/users", {
      params: { limit: 100, ...(params || {}) },
    });
    return {
      users: response.data,
      pagination: response.meta?.pagination ?? null,
    };
  } catch (error) {
    return rejectWithValue(getApiErrorMessage(error, "Failed to fetch users"));
  }
});

export const getTotalUserCount = createAsyncThunk<
  number,
  { role?: string } | void,
  { rejectValue: string }
>("users/getTotalUserCount", async (params, { rejectWithValue }) => {
  try {
    const response = await axiosInstance.get<{ count: number }>("/users/count", {
      params: params || undefined,
    });
    return response.data.count;
  } catch (error) {
    return rejectWithValue(getApiErrorMessage(error, "Failed to fetch user count"));
  }
});

export const getUserById = createAsyncThunk<User, string, { rejectValue: string }>(
  "users/getUserById",
  async (id, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.get<User>(`/users/${id}`);
      return response.data;
    } catch (error) {
      return rejectWithValue(getApiErrorMessage(error, "Failed to fetch user"));
    }
  }
);

/** PATCH /users/:id (admin): role, active state or profile fields. */
export const updateUser = createAsyncThunk<
  User,
  { id: string; data: AdminUserUpdate },
  { rejectValue: string }
>("users/updateUser", async ({ id, data }, { rejectWithValue }) => {
  try {
    const response = await axiosInstance.patch<User>(`/users/${id}`, data);
    return response.data;
  } catch (error) {
    return rejectWithValue(getApiErrorMessage(error, "Failed to update user"));
  }
});

/** PATCH /users/me: phone number and the caller's own role fields. */
export const updateOwnProfile = createAsyncThunk<
  User,
  OwnProfileUpdate,
  { rejectValue: string }
>("users/updateOwnProfile", async (data, { rejectWithValue }) => {
  try {
    const body = Object.fromEntries(
      Object.entries(data).filter(([, v]) => v !== undefined && v !== "")
    );
    const response = await axiosInstance.patch<User>("/users/me", body);
    return response.data;
  } catch (error) {
    return rejectWithValue(getApiErrorMessage(error, "Failed to update profile"));
  }
});

/** POST /users/me/email: emails a code to the new address. */
export const requestEmailChange = createAsyncThunk<
  { otpToken: string },
  { email: string; password?: string },
  { rejectValue: string }
>("users/requestEmailChange", async (data, { rejectWithValue }) => {
  try {
    const response = await axiosInstance.post("/users/me/email", data);
    return response.data;
  } catch (error) {
    return rejectWithValue(getApiErrorMessage(error, "Failed to start the email change"));
  }
});

/** POST /users/me/email/verify: confirms the new address. */
export const confirmEmailChange = createAsyncThunk<
  User,
  { otp: string; otpToken: string },
  { rejectValue: string }
>("users/confirmEmailChange", async (data, { rejectWithValue }) => {
  try {
    const response = await axiosInstance.post<User>("/users/me/email/verify", data);
    return response.data;
  } catch (error) {
    return rejectWithValue(getApiErrorMessage(error, "That code isn't valid"));
  }
});

/** DELETE /users/:id: the API returns null, so the payload is the id. */
export const deleteUser = createAsyncThunk<string, string, { rejectValue: string }>(
  "users/deleteUser",
  async (id, { rejectWithValue }) => {
    try {
      await axiosInstance.delete(`/users/${id}`);
      return id;
    } catch (error) {
      return rejectWithValue(getApiErrorMessage(error, "Failed to delete user"));
    }
  }
);

export const addRecentlyViewed = createAsyncThunk<void, string, { rejectValue: string }>(
  "users/addRecentlyViewed",
  async (productId, { rejectWithValue }) => {
    try {
      await axiosInstance.put("/users/recently-viewed", { productId });
    } catch (error) {
      return rejectWithValue(
        getApiErrorMessage(error, "Failed to add product to recently viewed")
      );
    }
  }
);

export const getRecentlyViewed = createAsyncThunk<Product[], void, { rejectValue: string }>(
  "users/getRecentlyViewed",
  async (_, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.get("/users/recently-viewed");
      return normalizeProducts(response.data);
    } catch (error) {
      return rejectWithValue(
        getApiErrorMessage(error, "Failed to get recently viewed products")
      );
    }
  }
);

const userSlice = createSlice({
  name: "User",
  initialState,
  reducers: {
    clearUserError: (state) => {
      state.error = null;
    },
    clearUser: (state) => {
      state.user = null;
    },
  },

  extraReducers: (builder) => {
    builder
      .addCase(getAllUsers.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(getAllUsers.fulfilled, (state, action) => {
        state.loading = false;
        state.users = action.payload.users;
        state.pagination = action.payload.pagination;
      })
      .addCase(getAllUsers.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || "Something went wrong";
      })

      .addCase(getTotalUserCount.fulfilled, (state, action) => {
        state.totalUsers = action.payload;
      })
      .addCase(getTotalUserCount.rejected, (state, action) => {
        state.error = action.payload || "Something went wrong";
      })

      .addCase(getUserById.pending, (state) => {
        state.userLoading = true;
        state.error = null;
      })
      .addCase(getUserById.fulfilled, (state, action) => {
        state.userLoading = false;
        state.user = action.payload;
      })
      .addCase(getUserById.rejected, (state, action) => {
        state.userLoading = false;
        state.error = action.payload || "Something went wrong";
      })

      .addCase(updateUser.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(updateUser.fulfilled, (state, action) => {
        state.loading = false;
        state.users = state.users.map((u) =>
          u._id === action.payload._id ? action.payload : u
        );
        if (state.user?._id === action.payload._id) state.user = action.payload;
      })
      .addCase(updateUser.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || "Something went wrong";
      })

      .addCase(updateOwnProfile.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(updateOwnProfile.fulfilled, (state, action) => {
        state.loading = false;
        state.user = action.payload;
      })
      .addCase(updateOwnProfile.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || "Something went wrong";
      })

      .addCase(confirmEmailChange.fulfilled, (state, action) => {
        state.user = action.payload;
      })

      .addCase(deleteUser.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(deleteUser.fulfilled, (state, action) => {
        state.loading = false;
        state.users = state.users.filter((u) => u._id !== action.payload);
      })
      .addCase(deleteUser.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || "Something went wrong";
      })

      // Recording a view happens in the background: no loading flag.
      .addCase(getRecentlyViewed.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(getRecentlyViewed.fulfilled, (state, action) => {
        state.loading = false;
        state.recentlyViewed = action.payload;
      })
      .addCase(getRecentlyViewed.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || "Something went wrong";
      });
  },
});

export const { clearUserError, clearUser } = userSlice.actions;

export default userSlice.reducer;
