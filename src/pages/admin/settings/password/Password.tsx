import React, { useState } from "react";
import axiosInstance, { getApiErrorMessage } from "../../../../services/api/axios";
import { useAppSelector } from "../../../../store/hooks";
import { useToast } from "../../../../components/Toast";

const inputClass =
  "w-full p-4 border rounded-lg text-base shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500";

/**
 * The API has no "change password with the current one" endpoint, so this uses
 * the reset flow: email a code to the signed-in admin, exchange it for a reset
 * token, then set the new password.
 */
const Password = () => {
  const { toast } = useToast();
  const email = useAppSelector((s) => s.auth.user?.email);

  const [otpToken, setOtpToken] = useState<string | null>(null);
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const sendCode = async () => {
    if (!email) return;
    setBusy(true);
    try {
      const res = await axiosInstance.post<{ otpToken: string }>("/auth/request-otp", { email });
      setOtpToken(res.data.otpToken);
      toast(`We sent a 6-digit code to ${email}.`, "success");
    } catch (error) {
      toast(getApiErrorMessage(error, "Failed to send the code."), "error");
    } finally {
      setBusy(false);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpToken) return;
    if (!/^\d{6}$/.test(otp.trim())) {
      toast("Enter the 6-digit code from the email.", "error");
      return;
    }
    if (newPassword.length < 8 || newPassword.length > 72) {
      toast("The password must be 8 to 72 characters.", "error");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast("The passwords don't match.", "error");
      return;
    }
    setBusy(true);
    try {
      const res = await axiosInstance.post<{ resetToken: string }>("/auth/reset-password-otp", {
        otp: otp.trim(),
        otpToken,
      });
      await axiosInstance.post("/auth/reset-password", {
        new_password: newPassword,
        resetToken: res.data.resetToken,
      });
      toast("Your password was changed.", "success");
      setOtpToken(null);
      setOtp("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (error) {
      toast(getApiErrorMessage(error, "Failed to change the password."), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <section className="border-2 px-8 py-6">
        <h2 className="text-base font-semibold text-customBrown pb-2">Change Password</h2>
        {!otpToken ? (
          <div className="space-y-4">
            <p className="text-sm text-gray-600">
              We'll email a code to <strong>{email || "your address"}</strong> to confirm it's you.
            </p>
            <button
              onClick={sendCode}
              disabled={busy || !email}
              className="w-full h-[60px] bg-primary rounded-lg text-customLight text-base font-semibold disabled:opacity-50"
            >
              {busy ? "Sending..." : "Email me a code"}
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-6">
            <div>
              <label htmlFor="otp" className="leading-8 text-sm text-customBrown font-normal">
                Code from the email
              </label>
              <input
                id="otp"
                inputMode="numeric"
                autoComplete="one-time-code"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="6-digit code"
                className={inputClass}
                required
              />
            </div>
            <div>
              <label htmlFor="new-password" className="leading-8 text-sm text-customBrown font-normal">
                New Password
              </label>
              <input
                id="new-password"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 8 characters"
                className={inputClass}
                required
              />
            </div>
            <div>
              <label htmlFor="confirm-password" className="leading-8 text-sm text-customBrown font-normal">
                Confirm Password
              </label>
              <input
                id="confirm-password"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm Password"
                className={inputClass}
                required
              />
            </div>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={sendCode}
                disabled={busy}
                className="flex-1 h-[60px] border border-gray-300 rounded-lg text-base disabled:opacity-50"
              >
                Resend code
              </button>
              <button
                type="submit"
                disabled={busy}
                className="flex-1 h-[60px] bg-primary rounded-lg text-customLight text-base font-semibold disabled:opacity-50"
              >
                {busy ? "Saving..." : "Change password"}
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
};

export default Password;
