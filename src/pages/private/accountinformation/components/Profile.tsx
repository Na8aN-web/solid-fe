import React, { useState, useEffect, useMemo } from "react";
import { useAppSelector, useAppDispatch } from "../../../../store/hooks";
import { setUser } from "../../../../store/slices/authSlice";
import { useToast } from "../../../../components/Toast";
import ionwarning from "../../../../assets/ion_warning.svg";
import annoucement from "../../../../assets/announcement.svg";
import { Link } from "react-router-dom";
import { fetchUserKYC } from "../../../../store/slices/kycSlice";
import LoaderSpinner from "../../../../components/LoaderSpinner";
import {
  clearUser,
  getUserById,
  updateOwnProfile,
} from "../../../../store/slices/userSlice";
import { isSeller } from "../../../../utils/roleUtils";

type UserProfile = {
  firstName: string;
  lastName: string;
  /** Wholesaler's name. */
  name: string;
  businessName: string;
  businessAddress: string;
  phoneNumber: string;
  emailAddress: string;
};

const Profile = () => {
  const dispatch = useAppDispatch();
  const { toast } = useToast();

  const { user: authUser } = useAppSelector((state) => state.auth);
  const { user: profileUser, userLoading } = useAppSelector(
    (state) => state.user,
  );

  const { userKYC } = useAppSelector((state) => state.kyc);

  const [userProfile, setUserProfile] = useState<UserProfile>({
    firstName: "",
    lastName: "",
    name: "",
    businessName: "",
    businessAddress: "",
    phoneNumber: "",
    emailAddress: "",
  });

  const [isSaving, setIsSaving] = useState(false);

  const isWholesaler = authUser?.role === "Wholesaler";
  const isSellerAccount = isSeller(authUser);
  // A seller's business details are locked once KYC approves them.
  const businessLocked = isSellerAccount && !!profileUser?.businessVerified;

  useEffect(() => {
    if (authUser?._id) {
      dispatch(clearUser());
      dispatch(getUserById(authUser._id));
    }
  }, [authUser?._id, dispatch]);

  // Sync form with backend user
  useEffect(() => {
    if (profileUser) {
      setUserProfile({
        firstName: profileUser.firstName || "",
        lastName: profileUser.lastName || "",
        name: profileUser.name || "",
        businessName: profileUser.businessName || "",
        businessAddress: profileUser.businessAddress || "",
        phoneNumber: profileUser.phoneNumber || "",
        emailAddress: profileUser.email || "",
      });
    }
  }, [profileUser]);

  useEffect(() => {
    dispatch(fetchUserKYC());
  }, [dispatch]);

  const latestKYC = useMemo(() => {
    if (!Array.isArray(userKYC)) return userKYC;

    return [...userKYC].sort(
      (a, b) =>
        new Date(b.createdAt ?? 0).getTime() -
        new Date(a.createdAt ?? 0).getTime(),
    )[0];
  }, [userKYC]);

  const isKYCCompleted = latestKYC?.status === "Approved";
  const isKYCPending =
    latestKYC?.status === "Pending";
  const isKYCRejected =
    latestKYC?.status === "Rejected" || latestKYC?.status === "Resubmit";

  const getKYCStatusMessage = () => {
    if (isKYCCompleted) {
      return "Your business verification has been approved! You can now start selling.";
    }
    if (isKYCPending) {
      return "Your business verification documents are under review. Please check back later.";
    }
    if (isKYCRejected) {
      return latestKYC?.status === "Resubmit"
        ? "We need more information to verify your business. Please resubmit your documents."
        : "Your business verification was rejected. Please resubmit your documents.";
    }
    return "To complete your profile and begin selling, please upload and verify your business verification documents";
  };

  const getKYCStatusInfo = () => {
    if (isKYCCompleted) {
      return {
        color: "bg-green-100 border-green-300 text-green-800",
        icon: "✅",
        showVerifyButton: false,
      };
    }
    if (isKYCPending) {
      return {
        color: "bg-blue-100 border-blue-300 text-blue-800",
        icon: "⏳",
        showVerifyButton: false,
      };
    }
    if (isKYCRejected) {
      return {
        color: "bg-red-100 border-red-300 text-red-800",
        icon: "❌",
        showVerifyButton: true,
        buttonText: "Resubmit Documents",
        buttonLink: "/kyc-form",
      };
    }
    return {
      color: "bg-[#F6EED7] border-[#FFC300] text-customBrown",
      icon: annoucement,
      showVerifyButton: true,
      buttonText: "Verify Documents",
      buttonLink: "/kyc-form",
    };
  };

  const statusInfo = getKYCStatusInfo();

  const handleEdit = (field: keyof UserProfile, value: string) => {
    setUserProfile((prev) => ({ ...prev, [field]: value }));
  };

  const handleSave = async () => {
    if (!authUser?._id || isSaving) return;

    try {
      setIsSaving(true);

      // PATCH /users/me takes the phone number and the caller's own role
      // fields; the email changes through its own verified flow.
      const payload = isWholesaler
        ? { name: userProfile.name }
        : isSellerAccount
          ? businessLocked
            ? {}
            : {
                businessName: userProfile.businessName,
                businessAddress: userProfile.businessAddress,
              }
          : { firstName: userProfile.firstName, lastName: userProfile.lastName };

      const updatedUser = await dispatch(
        updateOwnProfile({ ...payload, phoneNumber: userProfile.phoneNumber }),
      ).unwrap();

      // Sync auth slice so navbar etc update
      dispatch(setUser({ ...authUser, ...updatedUser }));

      toast("Profile updated successfully.", "success");
    } catch (error) {
      toast(
        typeof error === "string" ? error : "Failed to update profile. Please try again.",
        "error",
      );
    } finally {
      setIsSaving(false);
    }
  };

  const getDisplayName = () => {
    if (isWholesaler) return userProfile.name || "Wholesaler";
    if (isSellerAccount) return userProfile.businessName || "Seller";
    return userProfile.firstName || "User";
  };

  const getInitials = () => getDisplayName().charAt(0).toUpperCase();

  const renderEditableField = (
    field: keyof UserProfile,
    label: string,
    type = "text",
    readOnly = false,
  ) => (
    <div className="flex justify-between items-center">
      <div className="flex-1">
        <label className="text-[#827E7E] text-sm pb-2">{label}</label>
        <input
          type={type}
          value={userProfile[field] || ""}
          readOnly={readOnly}
          onChange={(e) => handleEdit(field, e.target.value)}
          className={`font-medium bg-transparent border-b border-transparent focus:outline-none w-full pb-1 transition-colors ${
            readOnly ? "text-[#827E7E] cursor-not-allowed" : "focus:border-primary"
          }`}
        />
      </div>
    </div>
  );

  if (!authUser || userLoading || !profileUser) {
    return <LoaderSpinner txt="profile" />;
  }

  return (
    <div className="w-full">
      <h2 className="text-xl font-semibold text-[#2D2828] mb-4">
        Profile Details
      </h2>

      {/* KYC Status Banner */}
      {!isKYCCompleted && (
        <div
          className={`w-full border ${statusInfo.color} rounded-[8px] flex items-center p-4 gap-3 mb-6`}
        >
          <span className="text-xs">{getKYCStatusMessage()}</span>
        </div>
      )}

      <div className="bg-primary text-white p-8 rounded-t-lg flex items-center space-x-4 justify-between">
        <div className="flex gap-3 items-center">
          <div className="bg-[#E3E6EA] text-primary rounded-full w-12 h-12 flex items-center justify-center text-xl font-semibold">
            {getInitials()}
          </div>
          <div>
            <span className="text-lg">{getDisplayName()}</span>
            <div className="flex gap-1 items-center">
              <img src={ionwarning} alt="Warning" className="w-4 h-4" />
              <p className="text-sm">{latestKYC?.status || "Unverified"}</p>
            </div>
          </div>
        </div>

        {/* Show Verify/Resubmit button only when needed */}
        {statusInfo.showVerifyButton && (
          <div>
            <Link
              to={statusInfo.buttonLink || "/kyc-form"}
              className="bg-[#FFC300] px-4 py-2 rounded-[4px] text-customBrown text-base font-semibold hover:bg-[#FFD54F] transition-colors"
            >
              {statusInfo.buttonText}
            </Link>
          </div>
        )}
      </div>

      <div className="bg-white p-6 rounded-b-lg border border-gray-200 space-y-6">
        {isWholesaler ? (
          renderEditableField("name", "Business Name")
        ) : isSellerAccount ? (
          <>
            {renderEditableField("businessName", "Business Name", "text", businessLocked)}
            {renderEditableField("businessAddress", "Business Address", "text", businessLocked)}
            {businessLocked && (
              <p className="text-xs text-[#827E7E]">
                Your business details were verified and can no longer be changed here.
              </p>
            )}
          </>
        ) : (
          <>
            {renderEditableField("firstName", "First Name")}
            {renderEditableField("lastName", "Last Name")}
          </>
        )}

        {renderEditableField("phoneNumber", "Phone Number", "tel")}
        {renderEditableField("emailAddress", "Email Address", "email", true)}
        {profileUser.pendingEmail && (
          <p className="text-xs text-[#827E7E]">
            Waiting for {profileUser.pendingEmail} to be confirmed.
          </p>
        )}

        <button
          disabled={isSaving}
          className={`w-full py-4 rounded-lg text-base font-medium mt-4 transition-opacity
    ${isSaving ? "bg-gray-400 cursor-not-allowed" : "bg-primary text-white"}`}
          onClick={handleSave}
        >
          {isSaving ? "Saving..." : "Save"}
        </button>
      </div>

    </div>
  );
};

export default Profile;