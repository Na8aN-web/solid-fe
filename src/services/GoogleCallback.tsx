import { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAppDispatch } from "../store/hooks";
import { completeGoogleLogin } from "../store/slices/authSlice";
import { fetchUserCart } from "../store/slices/cartSlice";
import { useToast } from "../components/Toast";

const GOOGLE_ERRORS: Record<string, string> = {
  google_auth_failed: "Google sign-in was cancelled or failed. Please try again.",
  account_deactivated: "This account has been deactivated. Please contact support.",
};

/**
 * Finishes Google sign-in. The API's callback sends the browser back to
 * `<frontend>/home/?token=<access token>` on success, or to
 * `<frontend>/login?error=google_auth_failed|account_deactivated`.
 * Mounted once in App; it renders nothing.
 */
const GoogleAuthRedirectHandler = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { toast } = useToast();
  const handledToken = useRef<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const token = params.get("token");
    const error = params.get("error");

    if (token && handledToken.current !== token) {
      handledToken.current = token;
      // Take the token out of the address bar straight away.
      params.delete("token");
      const rest = params.toString();
      navigate({ pathname: location.pathname, search: rest ? `?${rest}` : "" }, { replace: true });

      dispatch(completeGoogleLogin(token))
        .unwrap()
        .then(() => {
          // The guest cart was merged into the account at sign-in.
          dispatch(fetchUserCart());
          if (sessionStorage.getItem("checkout_redirect")) {
            sessionStorage.removeItem("checkout_redirect");
            navigate("/checkout", { replace: true });
          }
        })
        .catch((message: string) => {
          toast(message || GOOGLE_ERRORS.google_auth_failed, "error");
          navigate("/login", { replace: true });
        });
      return;
    }

    if (error && location.pathname.startsWith("/login")) {
      toast(GOOGLE_ERRORS[error] || "Sign-in failed. Please try again.", "error");
      params.delete("error");
      const rest = params.toString();
      navigate({ pathname: location.pathname, search: rest ? `?${rest}` : "" }, { replace: true });
    }
  }, [location.pathname, location.search, dispatch, navigate, toast]);

  return null;
};

export default GoogleAuthRedirectHandler;
