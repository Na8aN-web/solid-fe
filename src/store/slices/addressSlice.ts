import { createSlice, createAsyncThunk, PayloadAction } from "@reduxjs/toolkit";
import axiosInstance, { getApiErrorMessage } from "../../services/api/axios";

// Types
export interface Address {
  _id: string;
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  street: string;
  directions?: string;
  city: string;
  state: string;
  isDefault: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface AddressState {
  addresses: Address[];
  selectedAddress: Address | null;
  loading: boolean;
  error: string | null;
}

const initialState: AddressState = {
  addresses: [],
  selectedAddress: null,
  loading: false,
  error: null,
};

// The fields the API accepts; anything else in a body is refused.
const ADDRESS_FIELDS = [
  "firstName",
  "lastName",
  "phone",
  "email",
  "street",
  "directions",
  "city",
  "state",
  "isDefault",
] as const;

const pickAddressFields = (data: Partial<Address>) => {
  const body: Record<string, any> = {};
  for (const key of ADDRESS_FIELDS) {
    const value = (data as any)[key];
    if (value === undefined) continue;
    body[key] = typeof value === "string" ? value.trim() : value;
  }
  if (body.directions === "") delete body.directions;
  return body;
};

// Async thunks
export const fetchAllAddresses = createAsyncThunk<Address[], void, { rejectValue: string }>(
  "address/fetchAll",
  async (_, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.get<Address[]>("/address");
      return response.data;
    } catch (error: any) {
      return rejectWithValue(getApiErrorMessage(error, "Failed to fetch addresses"));
    }
  }
);

export const fetchAddressById = createAsyncThunk<Address, string, { rejectValue: string }>(
  "address/fetchById",
  async (id, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.get<Address>(`/address/${id}`);
      return response.data;
    } catch (error: any) {
      return rejectWithValue(getApiErrorMessage(error, "Failed to fetch address"));
    }
  }
);

/** The first address is the default; isDefault: true moves the default to it. */
export const createAddress = createAsyncThunk<
  Address,
  Omit<Address, "_id">,
  { rejectValue: string }
>("address/create", async (addressData, { rejectWithValue, dispatch }) => {
  try {
    const response = await axiosInstance.post<Address>("/address", pickAddressFields(addressData));
    // The default may have moved from another address: reload the list.
    dispatch(fetchAllAddresses());
    return response.data;
  } catch (error: any) {
    return rejectWithValue(getApiErrorMessage(error, "Failed to create address"));
  }
});

export const updateAddress = createAsyncThunk<
  Address,
  { id: string; addressData: Partial<Address> },
  { rejectValue: string }
>("address/update", async ({ id, addressData }, { rejectWithValue, dispatch }) => {
  try {
    const response = await axiosInstance.patch<Address>(
      `/address/${id}`,
      pickAddressFields(addressData)
    );
    dispatch(fetchAllAddresses());
    return response.data;
  } catch (error: any) {
    return rejectWithValue(getApiErrorMessage(error, "Failed to update address"));
  }
});

/** Deleting the default passes it to the newest remaining address. */
export const deleteAddress = createAsyncThunk<string, string, { rejectValue: string }>(
  "address/delete",
  async (id, { rejectWithValue, dispatch }) => {
    try {
      await axiosInstance.delete(`/address/${id}`);
      dispatch(fetchAllAddresses());
      return id;
    } catch (error: any) {
      return rejectWithValue(getApiErrorMessage(error, "Failed to delete address"));
    }
  }
);

const addressSlice = createSlice({
  name: "address",
  initialState,
  reducers: {
    clearAddressError: (state) => {
      state.error = null;
    },
    setSelectedAddress: (state, action: PayloadAction<Address | null>) => {
      state.selectedAddress = action.payload;
    },
    resetAddressState: (state) => {
      state.addresses = [];
      state.selectedAddress = null;
      state.loading = false;
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    // Fetch all addresses
    builder
      .addCase(fetchAllAddresses.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchAllAddresses.fulfilled, (state, action) => {
        state.loading = false;
        state.addresses = action.payload;
        // Auto-select default address if available
        const selected = state.selectedAddress
          ? action.payload.find((addr) => addr._id === state.selectedAddress!._id)
          : undefined;
        state.selectedAddress =
          selected || action.payload.find((addr) => addr.isDefault) || action.payload[0] || null;
      })
      .addCase(fetchAllAddresses.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      });

    // Fetch address by ID
    builder
      .addCase(fetchAddressById.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchAddressById.fulfilled, (state, action) => {
        state.loading = false;
        state.selectedAddress = action.payload;
      })
      .addCase(fetchAddressById.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      });

    // Create address
    builder
      .addCase(createAddress.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(createAddress.fulfilled, (state, action) => {
        state.loading = false;
        state.addresses.push(action.payload);
        // If this is the first address or marked as default, select it
        if (action.payload.isDefault || state.addresses.length === 1) {
          state.selectedAddress = action.payload;
        }
      })
      .addCase(createAddress.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      });

    // Update address
    builder
      .addCase(updateAddress.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(updateAddress.fulfilled, (state, action) => {
        state.loading = false;
        const index = state.addresses.findIndex(
          (addr) => addr._id === action.payload._id
        );
        if (index !== -1) {
          state.addresses[index] = action.payload;
        }
        if (state.selectedAddress?._id === action.payload._id) {
          state.selectedAddress = action.payload;
        }
      })
      .addCase(updateAddress.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      });

    // Delete address
    builder
      .addCase(deleteAddress.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(deleteAddress.fulfilled, (state, action) => {
        state.loading = false;
        state.addresses = state.addresses.filter(
          (addr) => addr._id !== action.payload
        );
        if (state.selectedAddress?._id === action.payload) {
          state.selectedAddress = state.addresses[0] || null;
        }
      })
      .addCase(deleteAddress.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      });
  },
});

export const { clearAddressError, setSelectedAddress, resetAddressState } =
  addressSlice.actions;

export default addressSlice.reducer;