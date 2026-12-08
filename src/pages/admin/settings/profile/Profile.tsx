import React, { useEffect, useState } from "react";
import { useAppDispatch, useAppSelector } from "../../../../store/hooks";
import { setUser } from "../../../../store/slices/authSlice";
import {
  confirmEmailChange,
  requestEmailChange,
  updateOwnProfile,
} from "../../../../store/slices/userSlice";
import { getUserDisplayName } from "../../../../utils/roleUtils";
import { useToast } from "../../../../components/Toast";

const PHONE_PATTERN = /^\+?\d{7,15}$/;

const inputClass =
  "w-full h-[48px] rounded-[4px] border border-gray-300 px-3 text-base text-customBrown focus:outline-none focus:ring-2 focus:ring-primary disabled:bg-gray-50 disabled:text-gray-500";

/**
 * The signed-in admin's own profile. Names and phone save through
 * PATCH /users/me; the email changes through a code sent to the new address
 * (POST /users/me/email, then /users/me/email/verify).
 */
const Profile = () => {
  const dispatch = useAppDispatch();
  const { toast } = useToast();
  const authUser = useAppSelector((s) => s.auth.user);
  const saving = useAppSelector((s) => s.user.loading);

  const [form, setForm] = useState({ firstName: "", lastName: "", phoneNumber: "" });
  const [editing, setEditing] = useState(false);

  const [newEmail, setNewEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [otpToken, setOtpToken] = useState<string | null>(null);
  const [emailBusy, setEmailBusy] = useState(false);
  const [emailOpen, setEmailOpen] = useState(false);

  useEffect(() => {
    setForm({
      firstName: authUser?.firstName || "",
      lastName: authUser?.lastName || "",
      phoneNumber: authUser?.phoneNumber || "",
    });
  }, [authUser]);

  if (!authUser) {
    return <p className="text-gray-500">Sign in again to see your profile.</p>;
  }

  const displayName = getUserDisplayName(authUser);

  const save = async () => {
    if (!form.firstName.trim() || !form.lastName.trim()) {
      toast("First and last name are required.", "error");
      return;
    }
    if (form.phoneNumber && !PHONE_PATTERN.test(form.phoneNumber.replace(/[\s-]/g, ""))) {
      toast("Enter the phone number as digits, e.g. +2348012345678.", "error");
      return;
    }
    try {
      const updated = await dispatch(
        updateOwnProfile({
          firstName: form.firstName.trim(),
          lastName: form.lastName.trim(),
          phoneNumber: form.phoneNumber.replace(/[\s-]/g, ""),
        })
      ).unwrap();
      dispatch(setUser({ ...authUser, ...updated }));
      setEditing(false);
      toast("Profile updated.", "success");
    } catch (error) {
      toast(typeof error === "string" ? error : "Failed to update your profile.", "error");
    }
  };

  const cancelEdit = () => {
    setForm({
      firstName: authUser.firstName || "",
      lastName: authUser.lastName || "",
      phoneNumber: authUser.phoneNumber || "",
    });
    setEditing(false);
  };

  const sendEmailCode = async () => {
    if (!newEmail.trim()) return;
    setEmailBusy(true);
    try {
      const result = await dispatch(
        requestEmailChange({ email: newEmail.trim(), password: password || undefined })
      ).unwrap();
      setOtpToken(result.otpToken);
      toast(`We sent a code to ${newEmail.trim()}.`, "success");
    } catch (error) {
      toast(typeof error === "string" ? error : "Failed to send the code.", "error");
    } finally {
      setEmailBusy(false);
    }
  };

  const confirmEmail = async () => {
    if (!otpToken || !otp.trim()) return;
    setEmailBusy(true);
    try {
      const updated = await dispatch(confirmEmailChange({ otp: otp.trim(), otpToken })).unwrap();
      dispatch(setUser({ ...authUser, ...updated }));
      toast("Your email address was changed.", "success");
      setEmailOpen(false);
      setNewEmail("");
      setPassword("");
      setOtp("");
      setOtpToken(null);
    } catch (error) {
      toast(typeof error === "string" ? error : "That code isn't valid.", "error");
    } finally {
      setEmailBusy(false);
    }
  };

  return (
    <div>
      <section className="w-full border-2 rounded-[8px]">
        <div className="w-full bg-primary flex flex-col sm:flex-row gap-4 justify-between sm:items-center py-4 px-8 rounded-t-lg">
          <div className="flex gap-4 items-center">
            <div className="w-[60px] h-[60px] rounded-full bg-[#E3E6EA] flex justify-center items-center overflow-hidden text-xl font-semibold text-primary">
              {authUser.avatar ? (
                <img src={authUser.avatar} alt="" className="w-full h-full object-cover" />
              ) : (
                displayName.charAt(0).toUpperCase()
              )}
            </div>
            <div>
              <p className="text-base font-semibold text-customLight">{displayName}</p>
              <span className="text-xs font-normal text-customLight">{authUser.role}</span>
              {authUser.createdAt && (
                <p className="text-xs text-customLight opacity-80">
                  Member since {new Date(authUser.createdAt).toLocaleDateString("en-NG")}
                </p>
              )}
            </div>
          </div>
          {!editing && (
            <button
              onClick={() => setEditing(true)}
              className="bg-[#FFC300] px-6 h-[48px] rounded-[4px] text-base font-normal text-customDark"
            >
              Edit Profile
            </button>
          )}
        </div>

        <div className="px-8 pt-8 pb-6 space-y-6">
          <div className="grid gap-6 sm:grid-cols-2">
            <label className="space-y-2 block">
              <span className="text-sm font-normal text-[#827E7E]">First Name</span>
              <input
                className={inputClass}
                value={form.firstName}
                disabled={!editing}
                onChange={(e) => setForm({ ...form, firstName: e.target.value })}
              />
            </label>
            <label className="space-y-2 block">
              <span className="text-sm font-normal text-[#827E7E]">Last Name</span>
              <input
                className={inputClass}
                value={form.lastName}
                disabled={!editing}
                onChange={(e) => setForm({ ...form, lastName: e.target.value })}
              />
            </label>
            <label className="space-y-2 block">
              <span className="text-sm font-normal text-[#827E7E]">Phone Number</span>
              <input
                className={inputClass}
                value={form.phoneNumber}
                disabled={!editing}
                placeholder="+2348012345678"
                onChange={(e) => setForm({ ...form, phoneNumber: e.target.value })}
              />
            </label>
            <div className="space-y-2">
              <span className="text-sm font-normal text-[#827E7E]">Email Address</span>
              <div className="flex gap-2">
                <input className={inputClass} value={authUser.email} disabled />
                <button
                  type="button"
                  onClick={() => setEmailOpen((o) => !o)}
                  className="px-4 h-[48px] bg-[#D9D9D9] rounded-[4px] whitespace-nowrap"
                >
                  Change
                </button>
              </div>
              {authUser.pendingEmail && (
                <p className="text-xs text-gray-500">Pending change to {authUser.pendingEmail}</p>
              )}
            </div>
          </div>

          {emailOpen && (
            <div className="rounded-lg border border-gray-200 p-4 space-y-3">
              <p className="text-sm text-gray-600">
                We'll send a code to the new address. The change takes effect once you enter it.
              </p>
              {!otpToken ? (
                <>
                  <input
                    className={inputClass}
                    type="email"
                    placeholder="New email address"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                  />
                  <input
                    className={inputClass}
                    type="password"
                    placeholder="Current password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button
                    onClick={sendEmailCode}
                    disabled={emailBusy || !newEmail.trim()}
                    className="px-4 h-[44px] bg-primary text-white rounded-[4px] disabled:opacity-50"
                  >
                    {emailBusy ? "Sending..." : "Send code"}
                  </button>
                </>
              ) : (
                <>
                  <input
                    className={inputClass}
                    inputMode="numeric"
                    placeholder="Code from the email"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                  />
                  <button
                    onClick={confirmEmail}
                    disabled={emailBusy || !otp.trim()}
                    className="px-4 h-[44px] bg-primary text-white rounded-[4px] disabled:opacity-50"
                  >
                    {emailBusy ? "Checking..." : "Confirm new email"}
                  </button>
                </>
              )}
            </div>
          )}

          {editing && (
            <div className="flex gap-3">
              <button
                onClick={cancelEdit}
                disabled={saving}
                className="flex-1 h-[56px] border border-gray-300 rounded-lg text-base font-semibold disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={save}
                disabled={saving}
                className="flex-1 h-[56px] bg-primary rounded-lg text-customLight text-base font-semibold disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save"}
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};

export default Profile;
