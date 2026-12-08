// src/store/slices/kycSlice.ts
import { createSlice, createAsyncThunk, PayloadAction } from "@reduxjs/toolkit";
import axiosInstance, {
  PaginationMeta,
  getApiErrorMessage,
} from "../../services/api/axios";
import {
  KYCCounters,
  KYCFormData,
  KYCResubmitData,
  KYCReviewData,
  KYCState,
  KYCSubmission,
} from "../../services/kyc/types";

export type {
  KYCCounters,
  KYCFormData,
  KYCReviewData,
  KYCSubmission,
} from "../../services/kyc/types";

const initialState: KYCState = {
  submissions: [],
  selected: null,
  userKYC: null,
  counters: null,
  loading: false,
  submitting: false,
  error: null,
  currentPage: 1,
  itemsPerPage: 20,
  totalSubmissions: 0,
  totalPages: 0,
  pagination: null,
  filters: { status: "All", searchTerm: "" },
};

const toFormData = (fields: KYCResubmitData) => {
  const data = new FormData();
  Object.entries(fields).forEach(([key, value]) => {
    if (value === undefined || value === null || value === "") return;
    data.append(key, value as string | Blob);
  });
  return data;
};

/** POST /kyc (sellers): the fields and three documents. */
export const submitKYC = createAsyncThunk<KYCSubmission, KYCFormData, { rejectValue: string }>(
  "kyc/submit",
  async (formData, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.post<KYCSubmission>("/kyc", toFormData(formData));
      return response.data;
    } catch (error) {
      return rejectWithValue(getApiErrorMessage(error, "Failed to submit KYC"));
    }
  }
);

/** PUT /kyc/my: resubmit a Rejected or Resubmit KYC. */
export const resubmitKYC = createAsyncThunk<KYCSubmission, KYCResubmitData, { rejectValue: string }>(
  "kyc/resubmit",
  async (fields, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.put<KYCSubmission>("/kyc/my", toFormData(fields));
      return response.data;
    } catch (error) {
      return rejectWithValue(getApiErrorMessage(error, "Failed to resubmit KYC"));
    }
  }
);

/** GET /kyc (admin): newest first, paginated. */
export const fetchAllKYCSubmissions = createAsyncThunk<
  { submissions: KYCSubmission[]; pagination: PaginationMeta | null },
  { page?: number; limit?: number; status?: string } | undefined,
  { rejectValue: string }
>("kyc/fetchAll", async (params = {}, { rejectWithValue }) => {
  try {
    const { page = 1, limit = 20, status } = params;
    const response = await axiosInstance.get<KYCSubmission[]>("/kyc", {
      params: {
        page,
        limit,
        ...(status && status !== "All" ? { status } : {}),
      },
    });
    return {
      submissions: response.data || [],
      pagination: response.meta?.pagination ?? null,
    };
  } catch (error) {
    return rejectWithValue(getApiErrorMessage(error, "Failed to fetch KYC submissions"));
  }
});

/** GET /kyc/:id (admin): with links to its documents. */
export const fetchKYCById = createAsyncThunk<KYCSubmission, string, { rejectValue: string }>(
  "kyc/fetchById",
  async (id, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.get<KYCSubmission>(`/kyc/${id}`);
      return response.data;
    } catch (error) {
      return rejectWithValue(getApiErrorMessage(error, "Failed to fetch KYC"));
    }
  }
);

/** GET /kyc/my: null before one is submitted. */
export const fetchUserKYC = createAsyncThunk<KYCSubmission | null, void, { rejectValue: string }>(
  "kyc/fetchUserKYC",
  async (_, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.get<KYCSubmission | null>("/kyc/my");
      return response.data ?? null;
    } catch (error) {
      return rejectWithValue(getApiErrorMessage(error, "Failed to fetch your KYC"));
    }
  }
);

/** PUT /kyc/:id/review (admin). */
export const reviewKYC = createAsyncThunk<
  KYCSubmission,
  { id: string; reviewData: KYCReviewData },
  { rejectValue: string }
>("kyc/review", async ({ id, reviewData }, { rejectWithValue }) => {
  try {
    const response = await axiosInstance.put<KYCSubmission>(`/kyc/${id}/review`, reviewData);
    return response.data;
  } catch (error) {
    return rejectWithValue(getApiErrorMessage(error, "Failed to review KYC"));
  }
});

/** GET /kyc/counters (admin). */
export const fetchKYCCounters = createAsyncThunk<KYCCounters, void, { rejectValue: string }>(
  "kyc/fetchCounters",
  async (_, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.get<KYCCounters>("/kyc/counters");
      return response.data;
    } catch (error) {
      return rejectWithValue(getApiErrorMessage(error, "Failed to fetch KYC counters"));
    }
  }
);

// The list returns the owner populated; keep it when a single KYC comes back
// with only the owner's id.
const mergeIntoList = (state: KYCState, kyc: KYCSubmission) => {
  const index = state.submissions.findIndex((s) => s._id === kyc._id);
  if (index !== -1) {
    const previous = state.submissions[index];
    state.submissions[index] = {
      ...previous,
      ...kyc,
      owner: typeof kyc.owner === "object" ? kyc.owner : previous.owner,
    };
  }
};

const kycSlice = createSlice({
  name: "kyc",
  initialState,
  reducers: {
    setCurrentPage: (state, action: PayloadAction<number>) => {
      state.currentPage = action.payload;
    },
    setItemsPerPage: (state, action: PayloadAction<number>) => {
      state.itemsPerPage = action.payload;
      state.currentPage = 1;
    },
    setFilters: (state, action: PayloadAction<{ status: string; searchTerm: string }>) => {
      state.filters = action.payload;
    },
    clearError: (state) => {
      state.error = null;
    },
    clearUserKYC: (state) => {
      state.userKYC = null;
    },
    clearSelectedKYC: (state) => {
      state.selected = null;
    },
    resetSubmissions: (state) => {
      state.submissions = [];
      state.totalSubmissions = 0;
      state.currentPage = 1;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(submitKYC.pending, (state) => {
        state.submitting = true;
        state.error = null;
      })
      .addCase(submitKYC.fulfilled, (state, action) => {
        state.submitting = false;
        state.userKYC = action.payload;
      })
      .addCase(submitKYC.rejected, (state, action) => {
        state.submitting = false;
        state.error = action.payload ?? "Failed to submit KYC";
      })

      .addCase(resubmitKYC.pending, (state) => {
        state.submitting = true;
        state.error = null;
      })
      .addCase(resubmitKYC.fulfilled, (state, action) => {
        state.submitting = false;
        state.userKYC = action.payload;
      })
      .addCase(resubmitKYC.rejected, (state, action) => {
        state.submitting = false;
        state.error = action.payload ?? "Failed to resubmit KYC";
      })

      .addCase(fetchAllKYCSubmissions.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchAllKYCSubmissions.fulfilled, (state, action) => {
        state.loading = false;
        const { submissions, pagination } = action.payload;
        state.submissions = submissions;
        state.pagination = pagination;
        state.totalSubmissions = pagination?.total ?? submissions.length;
        state.currentPage = pagination?.page ?? 1;
        state.totalPages = pagination?.totalPages ?? 1;
      })
      .addCase(fetchAllKYCSubmissions.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload ?? "Failed to fetch KYC submissions";
      })

      .addCase(fetchKYCById.fulfilled, (state, action) => {
        state.selected = action.payload;
        mergeIntoList(state, action.payload);
      })
      .addCase(fetchKYCById.rejected, (state, action) => {
        state.error = action.payload ?? "Failed to fetch KYC";
      })

      .addCase(fetchUserKYC.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchUserKYC.fulfilled, (state, action) => {
        state.loading = false;
        state.userKYC = action.payload;
      })
      .addCase(fetchUserKYC.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload ?? "Failed to fetch your KYC";
      })

      .addCase(reviewKYC.pending, (state) => {
        state.submitting = true;
        state.error = null;
      })
      .addCase(reviewKYC.fulfilled, (state, action) => {
        state.submitting = false;
        mergeIntoList(state, action.payload);
        if (state.selected?._id === action.payload._id) {
          state.selected = { ...state.selected, ...action.payload, owner: state.selected.owner };
        }
      })
      .addCase(reviewKYC.rejected, (state, action) => {
        state.submitting = false;
        state.error = action.payload ?? "Failed to review KYC";
      })

      .addCase(fetchKYCCounters.fulfilled, (state, action) => {
        state.counters = action.payload;
      })
      .addCase(fetchKYCCounters.rejected, (state, action) => {
        state.error = action.payload ?? "Failed to fetch KYC counters";
      });
  },
});

export const {
  setCurrentPage,
  setItemsPerPage,
  setFilters,
  clearError,
  clearUserKYC,
  clearSelectedKYC,
  resetSubmissions,
} = kycSlice.actions;

export default kycSlice.reducer;
