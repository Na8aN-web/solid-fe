import { createSlice, createAsyncThunk, PayloadAction } from "@reduxjs/toolkit";
import axiosInstance, {
  API_BASE_URL,
  getApiErrorCode,
  getApiErrorMessage,
} from "../../services/api/axios";
import {
  SignupData,
  AuthResponse,
  LoginResponse,
  ApiUser,
  accountTypeToUserRole,
  UserRole,
} from "../../services/auth/types";

interface AuthState {
  user: ApiUser | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
  selectedAccountType: string | null;
  emailVerification: {
    isRequired: boolean;
    isLoading: boolean;
    isVerified: boolean;
    error: string | null;
    redirectToLogin: boolean;
    otpToken: string | null;
    email: string | null;
  };
  passwordReset: {
    otpRequested: boolean;
    otpVerified: boolean;
    otpToken: string | null;
    resetToken: string | null;
    resetSuccess: boolean;
  };
}

const getUserFromStorage = (): ApiUser | null => {
  try {
    const userStr = localStorage.getItem("user");
    return userStr ? JSON.parse(userStr) : null;
  } catch {
    return null;
  }
};

const storeSession = (token: string, user: ApiUser) => {
  localStorage.setItem("authToken", token);
  localStorage.setItem("user", JSON.stringify(user));
  localStorage.removeItem("unverifiedUser");
  localStorage.removeItem("otpToken");
};

const initialState: AuthState = {
  user: getUserFromStorage(),
  token: localStorage.getItem("authToken"),
  isAuthenticated: !!(localStorage.getItem("authToken") && getUserFromStorage()),
  isLoading: false,
  error: null,
  selectedAccountType: sessionStorage.getItem("selectedAccountType"),
  emailVerification: {
    isRequired: false,
    isLoading: false,
    isVerified: false,
    error: null,
    redirectToLogin: false,
    otpToken: localStorage.getItem("otpToken"),
    email: localStorage.getItem("pendingVerificationEmail"),
  },
  passwordReset: {
    otpRequested: false,
    otpVerified: false,
    otpToken: localStorage.getItem("passwordResetOtpToken"),
    resetToken: null,
    resetSuccess: false,
  },
};

/** Phone numbers as the API takes them: an optional + and 7 to 15 digits. */
const cleanPhone = (phone?: string) => (phone || "").replace(/[\s()-]/g, "");
const looksLikePhone = (value: string) => /^\+?\d{7,15}$/.test(cleanPhone(value));

// ---------- Google sign-in ----------

/**
 * Google sign-in is a series of browser redirects: the API sends the browser
 * to Google, then back to `<frontend>/home/?token=...` (or `/login?error=...`).
 * `completeGoogleLogin` finishes it once the token is back.
 */
export const initiateGoogleLogin = createAsyncThunk(
  "auth/initiateGoogleLogin",
  async () => {
    window.location.href = `${API_BASE_URL}/auth/google`;
    return null;
  }
);

export const completeGoogleLogin = createAsyncThunk<
  { token: string; user: ApiUser },
  string,
  { rejectValue: string }
>("auth/completeGoogleLogin", async (token, { rejectWithValue }) => {
  try {
    const response = await axiosInstance.get<ApiUser>("/users/me", {
      headers: { Authorization: `Bearer ${token}` },
    });
    storeSession(token, response.data);
    return { token, user: response.data };
  } catch (error: any) {
    return rejectWithValue(getApiErrorMessage(error, "Google sign-in failed"));
  }
});

/** Refresh the signed-in user (role, verification, store) from the API. */
export const fetchCurrentUser = createAsyncThunk<
  ApiUser,
  void,
  { rejectValue: string }
>("auth/fetchCurrentUser", async (_, { rejectWithValue }) => {
  try {
    const response = await axiosInstance.get<ApiUser>("/users/me");
    localStorage.setItem("user", JSON.stringify(response.data));
    return response.data;
  } catch (error: any) {
    return rejectWithValue(getApiErrorMessage(error, "Failed to load your account"));
  }
});

// ---------- Registration and email verification ----------

export const registerUser = createAsyncThunk<
  AuthResponse,
  SignupData,
  { rejectValue: string }
>("auth/register", async (signupData, { rejectWithValue }) => {
  try {
    const response = await axiosInstance.post<AuthResponse>(
      "/auth/register",
      signupData
    );
    localStorage.setItem("unverifiedUser", JSON.stringify(response.data.user));
    localStorage.setItem("otpToken", response.data.otpToken);
    localStorage.setItem("pendingVerificationEmail", response.data.user.email);
    return response.data;
  } catch (error: any) {
    return rejectWithValue(getApiErrorMessage(error, "Registration failed"));
  }
});

export const resendVerificationEmail = createAsyncThunk<
  { otpToken: string; email: string },
  string,
  { rejectValue: string }
>("auth/resendVerification", async (email, { rejectWithValue }) => {
  try {
    const response = await axiosInstance.post<{ otpToken: string }>(
      "/auth/resend-verification",
      { email }
    );
    localStorage.setItem("otpToken", response.data.otpToken);
    localStorage.setItem("pendingVerificationEmail", email);
    return { otpToken: response.data.otpToken, email };
  } catch (error: any) {
    return rejectWithValue(getApiErrorMessage(error, "Failed to resend the code"));
  }
});

export const verifyEmailOTP = createAsyncThunk<
  null,
  { otp: string; otpToken: string },
  { rejectValue: string }
>("auth/verifyEmailOTP", async ({ otp, otpToken }, { rejectWithValue }) => {
  try {
    await axiosInstance.post("/auth/verify-email-otp", { otp, otpToken });
    localStorage.removeItem("unverifiedUser");
    localStorage.removeItem("otpToken");
    localStorage.removeItem("pendingVerificationEmail");
    return null;
  } catch (error: any) {
    return rejectWithValue(getApiErrorMessage(error, "Email verification failed"));
  }
});

// ---------- Sign-in ----------

export const loginUser = createAsyncThunk<
  LoginResponse,
  { email: string; password: string },
  {
    rejectValue: string | { code: "EMAIL_NOT_VERIFIED"; email: string; otpToken?: string; message: string };
  }
>("auth/login", async ({ email: identifier, password }, { rejectWithValue }) => {
  const credentials = looksLikePhone(identifier)
    ? { phoneNumber: cleanPhone(identifier), password }
    : { email: identifier.trim(), password };
  try {
    const response = await axiosInstance.post<LoginResponse>(
      "/auth/login",
      credentials
    );
    storeSession(response.data.token, response.data.user);
    return response.data;
  } catch (error: any) {
    if (getApiErrorCode(error) === "EMAIL_NOT_VERIFIED") {
      // Send a fresh code so the user can verify straight away.
      const email = looksLikePhone(identifier) ? "" : identifier.trim();
      let otpToken: string | undefined;
      if (email) {
        try {
          const res = await axiosInstance.post<{ otpToken: string }>(
            "/auth/resend-verification",
            { email }
          );
          otpToken = res.data.otpToken;
          localStorage.setItem("otpToken", otpToken);
          localStorage.setItem("pendingVerificationEmail", email);
        } catch {
          // The user can still ask for a new code from the verification page.
        }
      }
      return rejectWithValue({
        code: "EMAIL_NOT_VERIFIED",
        email,
        otpToken,
        message: "Please verify your email. We've sent you a new code.",
      });
    }
    return rejectWithValue(getApiErrorMessage(error, "Login failed"));
  }
});

// ---------- Forgotten password ----------

export const requestPasswordResetOTP = createAsyncThunk<
  { otpToken: string },
  string,
  { rejectValue: string }
>("auth/requestOTP", async (email, { rejectWithValue }) => {
  try {
    const response = await axiosInstance.post<{ otpToken: string }>(
      "/auth/request-otp",
      { email }
    );
    localStorage.setItem("passwordResetOtpToken", response.data.otpToken);
    return response.data;
  } catch (error: any) {
    return rejectWithValue(getApiErrorMessage(error, "Failed to send reset code"));
  }
});

export const verifyOTP = createAsyncThunk<
  { resetToken: string },
  { otp: string; otpToken: string },
  { rejectValue: string }
>("auth/verifyOTP", async ({ otp, otpToken }, { rejectWithValue }) => {
  try {
    const response = await axiosInstance.post<{ resetToken: string }>(
      "/auth/reset-password-otp",
      { otp, otpToken }
    );
    return response.data;
  } catch (error: any) {
    return rejectWithValue(getApiErrorMessage(error, "Failed to verify the code"));
  }
});

export const resetPassword = createAsyncThunk<
  null,
  { resetToken: string; new_password: string },
  { rejectValue: string }
>("auth/resetPassword", async (data, { rejectWithValue }) => {
  try {
    await axiosInstance.post("/auth/reset-password", data);
    return null;
  } catch (error: any) {
    return rejectWithValue(getApiErrorMessage(error, "Failed to reset password"));
  }
});

/**
 * The registration body for an account type. The API takes only each role's
 * own fields: Individual firstName/lastName, Wholesaler name, and the seller
 * roles businessName/businessAddress.
 */
export const prepareSignupData = (accountType: string, userData: any): SignupData => {
  const role = (accountTypeToUserRole[
    accountType as keyof typeof accountTypeToUserRole
  ] ?? UserRole.INDIVIDUAL) as UserRole;
  const isBusiness = accountType === "sub-distributors";
  const phoneNumber = cleanPhone(
    isBusiness ? userData.businessPhoneNumber : userData.phoneNumber
  );
  const base = {
    email: ((isBusiness ? userData.businessEmail : userData.email) || "").trim(),
    password: userData.password,
    role,
    ...(phoneNumber && { phoneNumber }),
  };

  switch (role) {
    case UserRole.WHOLESALER:
      return { ...base, name: (userData.businessOwnerName || userData.businessName || "").trim() };
    case UserRole.MANUFACTURER:
    case UserRole.IMPORTER:
    case UserRole.SUB_DISTRIBUTOR:
      return {
        ...base,
        businessName: (userData.businessName || "").trim(),
        ...(userData.businessAddress && { businessAddress: userData.businessAddress.trim() }),
      };
    default:
      return {
        ...base,
        firstName: (userData.firstName || "").trim(),
        lastName: (userData.lastName || "").trim(),
      };
  }
};

const clearedEmailVerification = {
  isRequired: false,
  isLoading: false,
  isVerified: false,
  error: null,
  redirectToLogin: false,
  otpToken: null,
  email: null,
};

const clearedPasswordReset = {
  otpRequested: false,
  otpVerified: false,
  otpToken: null,
  resetToken: null,
  resetSuccess: false,
};

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    setUser: (state, action: PayloadAction<any>) => {
      state.user = action.payload;
      if (action.payload) {
        localStorage.setItem("user", JSON.stringify(action.payload));
      }
    },
    resetRedirectToLogin: (state) => {
      state.emailVerification.redirectToLogin = false;
    },
    setAuthenticated: (state, action: PayloadAction<boolean>) => {
      state.isAuthenticated = action.payload;
    },
    setAccountType: (state, action: PayloadAction<string>) => {
      state.selectedAccountType = action.payload;
      sessionStorage.setItem("selectedAccountType", action.payload);
    },
    /** There is no logout route: signing out is forgetting the token. */
    logout: (state) => {
      state.user = null;
      state.token = null;
      state.isAuthenticated = false;
      state.error = null;
      state.selectedAccountType = null;
      state.emailVerification = { ...clearedEmailVerification };
      state.passwordReset = { ...clearedPasswordReset };
      localStorage.removeItem("authToken");
      localStorage.removeItem("user");
      localStorage.removeItem("unverifiedUser");
      localStorage.removeItem("otpToken");
      localStorage.removeItem("pendingVerificationEmail");
      localStorage.removeItem("passwordResetOtpToken");
      sessionStorage.removeItem("selectedAccountType");
    },
    clearError: (state) => {
      state.error = null;
      state.emailVerification.error = null;
    },
    clearEmailVerificationError: (state) => {
      state.emailVerification.error = null;
    },
    resetPasswordState: (state) => {
      state.passwordReset = { ...clearedPasswordReset };
      localStorage.removeItem("passwordResetOtpToken");
    },
    resetEmailVerificationState: (state) => {
      state.emailVerification = { ...clearedEmailVerification };
    },
    rehydrateAuth: (state) => {
      const token = localStorage.getItem("authToken");
      const user = getUserFromStorage();
      if (token && user) {
        state.token = token;
        state.user = user;
        state.isAuthenticated = true;
      }
      const selectedAccountType = sessionStorage.getItem("selectedAccountType");
      if (selectedAccountType) state.selectedAccountType = selectedAccountType;
      const passwordResetOtpToken = localStorage.getItem("passwordResetOtpToken");
      if (passwordResetOtpToken) state.passwordReset.otpToken = passwordResetOtpToken;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(initiateGoogleLogin.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(completeGoogleLogin.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(completeGoogleLogin.fulfilled, (state, action) => {
        state.isLoading = false;
        state.isAuthenticated = true;
        state.user = action.payload.user;
        state.token = action.payload.token;
      })
      .addCase(completeGoogleLogin.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload || "Google sign-in failed";
      })

      .addCase(fetchCurrentUser.fulfilled, (state, action) => {
        state.user = action.payload;
      })

      .addCase(registerUser.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(registerUser.fulfilled, (state, action) => {
        state.isLoading = false;
        state.user = action.payload.user;
        state.emailVerification.isRequired = true;
        state.emailVerification.otpToken = action.payload.otpToken;
        state.emailVerification.email = action.payload.user.email;
        state.selectedAccountType = null;
        sessionStorage.removeItem("selectedAccountType");
      })
      .addCase(registerUser.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload || "Registration failed";
      })

      .addCase(resendVerificationEmail.fulfilled, (state, action) => {
        state.emailVerification.isRequired = true;
        state.emailVerification.otpToken = action.payload.otpToken;
        state.emailVerification.email = action.payload.email;
        state.emailVerification.error = null;
      })
      .addCase(resendVerificationEmail.rejected, (state, action) => {
        state.emailVerification.error = action.payload || "Failed to resend the code";
      })

      .addCase(verifyEmailOTP.pending, (state) => {
        state.emailVerification.isLoading = true;
        state.emailVerification.error = null;
        state.emailVerification.redirectToLogin = false;
      })
      .addCase(verifyEmailOTP.fulfilled, (state) => {
        state.emailVerification.isLoading = false;
        state.emailVerification.isRequired = false;
        state.emailVerification.isVerified = true;
        state.emailVerification.redirectToLogin = true;
        state.emailVerification.otpToken = null;
        state.emailVerification.email = null;
        if (state.user) state.user = { ...state.user, verified: true };
      })
      .addCase(verifyEmailOTP.rejected, (state, action) => {
        state.emailVerification.isLoading = false;
        state.emailVerification.error = action.payload || "Email verification failed";
        state.emailVerification.redirectToLogin = false;
      })

      .addCase(loginUser.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(loginUser.fulfilled, (state, action) => {
        state.isLoading = false;
        state.isAuthenticated = true;
        state.user = action.payload.user;
        state.token = action.payload.token;
      })
      .addCase(loginUser.rejected, (state, action) => {
        state.isLoading = false;
        const payload = action.payload;
        if (payload && typeof payload === "object") {
          // Unverified email: the login page sends the user to verification.
          state.emailVerification.isRequired = true;
          state.emailVerification.email = payload.email;
          state.emailVerification.otpToken = payload.otpToken || null;
          state.error = null;
        } else {
          state.error = payload || "Login failed";
        }
      })

      .addCase(requestPasswordResetOTP.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(requestPasswordResetOTP.fulfilled, (state, action) => {
        state.isLoading = false;
        state.passwordReset.otpRequested = true;
        state.passwordReset.otpToken = action.payload.otpToken;
      })
      .addCase(requestPasswordResetOTP.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload || "Failed to send reset code";
      })

      .addCase(verifyOTP.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(verifyOTP.fulfilled, (state, action) => {
        state.isLoading = false;
        state.passwordReset.otpVerified = true;
        state.passwordReset.resetToken = action.payload.resetToken;
      })
      .addCase(verifyOTP.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload || "Failed to verify the code";
      })

      .addCase(resetPassword.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(resetPassword.fulfilled, (state) => {
        state.isLoading = false;
        state.passwordReset.resetSuccess = true;
        state.passwordReset.otpToken = null;
        state.passwordReset.resetToken = null;
        localStorage.removeItem("passwordResetOtpToken");
      })
      .addCase(resetPassword.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload || "Failed to reset password";
      });
  },
});

export const {
  setUser,
  setAuthenticated,
  setAccountType,
  logout,
  clearError,
  clearEmailVerificationError,
  resetPasswordState,
  resetEmailVerificationState,
  rehydrateAuth,
  resetRedirectToLogin,
} = authSlice.actions;

export default authSlice.reducer;
