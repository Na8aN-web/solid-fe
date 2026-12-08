import React, { useState } from "react";
import FormInput from "./FormInput";
import axiosInstance, { getApiErrorMessage } from "../../../services/api/axios";
import { User } from "../../../services/user/types";
import { useToast } from "../../../components/Toast";

interface AddNewUserProps {
  onClose: () => void;
  /** Called with the user once they're an admin. */
  onAdded: (user: User) => void;
}

/** Finds an account by email: GET /users has no search, so this pages through it. */
const findUserByEmail = async (email: string): Promise<User | null> => {
  const wanted = email.trim().toLowerCase();
  for (let page = 1; ; page += 1) {
    const res = await axiosInstance.get<User[]>("/users", { params: { page, limit: 100 } });
    const match = (res.data || []).find((u) => u.email?.toLowerCase() === wanted);
    if (match) return match;
    const pagination = res.meta?.pagination;
    if (!pagination || page >= pagination.totalPages) return null;
  }
};

/**
 * The API can't create accounts for other people: a new admin signs up first,
 * then an admin promotes that account here (PATCH /users/:id with role Admin).
 */
const AddNewUser: React.FC<AddNewUserProps> = ({ onClose, onAdded }) => {
  const { toast } = useToast();
  const [form, setForm] = useState({ firstName: "", lastName: "", email: "" });
  const [busy, setBusy] = useState(false);

  const update = (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const user = await findUserByEmail(form.email);
      if (!user) {
        toast("No account uses that email. Ask them to sign up first.", "error");
        return;
      }
      if (user.role === "Admin") {
        toast(`${form.email} is already an admin.`, "info");
        return;
      }
      if (
        !window.confirm(
          `Make ${form.email} an admin? They'll be signed out and get full access to the admin dashboard.`
        )
      ) {
        return;
      }
      const res = await axiosInstance.patch<User>(`/users/${user._id}`, {
        role: "Admin",
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
      });
      toast(`${form.email} is now an admin.`, "success");
      onAdded(res.data);
      onClose();
    } catch (error) {
      toast(getApiErrorMessage(error, "Failed to add the admin."), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="absolute right-5 z-20 w-[500px] max-w-[calc(100vw-2.5rem)] bg-customLight border pt-10 px-7 pb-8 rounded-[16px] shadow-lg">
      <div className="flex justify-between items-start pb-2">
        <h2 className="text-[24px] font-semibold text-customBrown">Add an admin</h2>
        <button onClick={onClose} aria-label="Close" className="text-2xl leading-none text-gray-500">
          ×
        </button>
      </div>
      <p className="text-sm text-gray-600 pb-4">
        The person needs an account first: ask them to sign up, then enter their email here to give
        them admin access.
      </p>
      <form onSubmit={submit} className="space-y-2">
        <div className="flex justify-between w-full gap-4">
          <FormInput
            id="first-name"
            label="First Name"
            name="firstName"
            placeholder="Enter first name"
            value={form.firstName}
            onChange={update}
            required
          />
          <FormInput
            id="last-name"
            label="Last Name"
            name="lastName"
            placeholder="Enter last name"
            value={form.lastName}
            onChange={update}
            required
          />
        </div>

        <FormInput
          id="email"
          label="Their account's email"
          name="email"
          type="email"
          placeholder="Enter email"
          value={form.email}
          onChange={update}
          required
        />

        <div className="flex justify-end pt-6">
          <button
            type="submit"
            disabled={busy}
            className="bg-primary px-6 h-[58px] rounded-[16px] font-bold text-base text-customLight disabled:opacity-50"
          >
            {busy ? "Adding..." : "Make admin"}
          </button>
        </div>
      </form>
    </section>
  );
};

export default AddNewUser;
