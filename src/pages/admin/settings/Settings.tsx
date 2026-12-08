import React, { useEffect, useState } from "react";
import { getUserDisplayName } from "../../../utils/roleUtils";
import carTyre from "../../../assets/tyres.svg";
import AdminLayout from "../components/AdminLayout";
import remove from "../../../assets/cancel-rounded.svg";
import modify from "../../../assets/modify.svg";
import { Plus } from "lucide-react";
import Profile from "./profile/Profile";
import Password from "./password/Password";
import AddNewUser from "../components/AddNewUser";
import { useAppDispatch, useAppSelector } from "../../../store/hooks";
import {
  fetchAllUsers,
  updateUserAccount,
} from "../../../store/slices/adminDashboardSlice";
import { deleteUser } from "../../../store/slices/userSlice";
import { useToast } from "../../../components/Toast";
import LoaderSpinner from "../../../components/LoaderSpinner";
import ErrorButton from "../../../components/ErrorButton";

const capitalize = (value: string) =>
  value ? value.charAt(0).toUpperCase() + value.slice(1) : value;

const USER_ROLES = ["Admin", "Individual", "Wholesaler"];

const AdminAccounts: React.FC<{ refreshKey: number }> = ({ refreshKey }) => {
  const { toast } = useToast();
  const dispatch = useAppDispatch();

  const userList = useAppSelector((s) => s.adminDashboard.users);
  const usersLoading = useAppSelector((s) => s.adminDashboard.loading.users);
  const usersError = useAppSelector((s) => s.adminDashboard.error.users);

  const [userToDelete, setUserToDelete] = useState<{ id: string; name: string } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [userToModify, setUserToModify] = useState<{ id: string; name: string; role: string } | null>(null);
  const [newRole, setNewRole] = useState<string>(USER_ROLES[0]);
  const updatingRole = useAppSelector((s) => s.adminDashboard.loading.updateUserAccount);

  const loadAdmins = () => dispatch(fetchAllUsers({ role: "Admin" }));

  useEffect(() => {
    dispatch(fetchAllUsers({ role: "Admin" }));
  }, [dispatch, refreshKey]);

  // The store's user list is shared with the Users page: keep only admins.
  const users = (Array.isArray(userList) ? userList : [])
    .filter((user) => user.role === "Admin")
    .map((user) => {
    const name = getUserDisplayName(user);
    return {
      id: user._id,
      name,
      email: String(user.email ?? "—"),
      image: user.avatar || carTyre,
      role: String(user.role ?? ""),
      roleDisplay: capitalize(String(user.role ?? "")) || "—",
    };
  });

  const handleEdit = (id: string, name: string, role: string) => {
    setUserToModify({ id, name, role });
    setNewRole(USER_ROLES.includes(role) ? role : USER_ROLES[0]);
  };

  const confirmModifyRole = async () => {
    if (!userToModify) return;
    try {
      // The new role's required fields, from the name we show.
      const [first, ...rest] = userToModify.name.split(" ");
      const roleFields =
        newRole === "Wholesaler"
          ? { name: userToModify.name }
          : { firstName: first || userToModify.name, lastName: rest.join(" ") || first };
      await dispatch(
        updateUserAccount({ id: userToModify.id, role: newRole, ...roleFields })
      ).unwrap();
      toast(`${userToModify.name}'s role was changed to ${newRole}.`, "success");
      setUserToModify(null);
      loadAdmins();
    } catch (error: any) {
      toast(typeof error === "string" ? error : "Failed to update the role.", "error");
    }
  };

  const handleDelete = (id: string, name: string) => {
    setUserToDelete({ id, name });
  };

  const confirmDelete = async () => {
    if (!userToDelete) return;
    setDeleting(true);
    try {
      await dispatch(deleteUser(userToDelete.id)).unwrap();
      toast(`${userToDelete.name} was removed.`, "success");
      loadAdmins();
    } catch (error: any) {
      toast(typeof error === "string" ? error : "Failed to remove the user.", "error");
    } finally {
      setDeleting(false);
      setUserToDelete(null);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "Admin":
        return "bg-[#FFC30026] text-[#FFC300]";
      case "Wholesaler":
        return "bg-[#00336626] text-[#003366]";
      case "Individual":
        return "bg-[#E1F1E0] text-[#15B70D]";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead>
          <tr className="text-left text-sm bg-[#F8F8F8] text-gray-600 border-b">
            <th className="p-4">
              <div className="w-5 h-5 border border-[#D9D9D9] bg-white rounded-[4px]"></div>
            </th>
            <th className="p-4">Name</th>
            <th className="p-4">User Role</th>
            <th className="p-4">Action</th>
          </tr>
        </thead>
        <tbody>
          {usersLoading && (
            <tr>
              <td colSpan={4} className="p-4">
                <LoaderSpinner txt="Users" />
              </td>
            </tr>
          )}
          {usersError && !usersLoading && (
            <tr>
              <td colSpan={4} className="p-4">
                <ErrorButton error={usersError} fetch={loadAdmins} />
              </td>
            </tr>
          )}
          {!usersLoading && !usersError && users.length === 0 && (
            <tr>
              <td colSpan={4} className="p-4 text-gray-500">
                No admin accounts found.
              </td>
            </tr>
          )}
          {!usersLoading &&
            !usersError &&
            users.map((user) => (
              <tr
                key={user.id}
                className="border-b text-[#5E5E5E] last:border-b-0"
              >
                <td className="p-4">
                  <div className="w-5 h-5 border border-[#D9D9D9] bg-white rounded-[4px]"></div>
                </td>
                <td className="p-4 text-sm flex items-center gap-12">
                  <div className="flex items-center justify-start gap-1">
                    <div className="w-12 h-12 bg-[#FAF9F9] rounded-lg flex items-center justify-center">
                      <img
                        src={user.image}
                        alt={user.name}
                        className="w-[35px]"
                      />
                    </div>
                    <div className="flex flex-col gap-0">
                      <p> {user.name}</p>
                      <p> {user.email}</p>
                    </div>
                  </div>
                </td>
                <td className="p-4">
                  <div className="flex gap-4 flex-wrap">
                    <span
                      className={`px-2 py-[6px] rounded-[4px] text-xs font-normal ${getStatusColor(user.roleDisplay)}`}
                    >
                      {user.roleDisplay}
                    </span>
                  </div>
                </td>
                <td className="p-4">
                  <div className="flex items-center gap-6">
                    <button
                      onClick={() => handleEdit(user.id, user.name, user.role)}
                      className="flex items-center gap-2"
                    >
                      <img src={modify} alt="" />
                      <span>Modify Roles</span>
                    </button>
                    <button
                      onClick={() => handleDelete(user.id, user.name)}
                      className="flex items-center gap-2"
                    >
                      <img src={remove} alt="" />
                      <span>Remove User</span>
                    </button>
                  </div>
                </td>
              </tr>
            ))}
        </tbody>
      </table>

      {userToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
          <div className="bg-white rounded-lg w-[400px] p-6 shadow-lg">
            <h2 className="text-lg font-semibold mb-4">Remove User</h2>
            <p className="text-sm text-gray-600 mb-6">
              Are you sure you want to remove {userToDelete.name}? This cannot be undone.
            </p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setUserToDelete(null)}
                disabled={deleting}
                className="px-4 py-2 border rounded-md text-sm disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={confirmDelete}
                disabled={deleting}
                className="px-4 py-2 bg-red-600 text-white rounded-md text-sm hover:bg-red-700 disabled:opacity-50"
              >
                {deleting ? "Removing..." : "Remove"}
              </button>
            </div>
          </div>
        </div>
      )}

      {userToModify && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
          <div className="bg-white rounded-lg w-[400px] p-6 shadow-lg">
            <h2 className="text-lg font-semibold mb-4">Modify Role</h2>
            <p className="text-sm text-gray-600 mb-4">
              {userToModify.name}
            </p>
            <select
              value={newRole}
              onChange={(e) => setNewRole(e.target.value)}
              className="w-full p-3 border rounded-md text-sm mb-6"
            >
              {USER_ROLES.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </select>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setUserToModify(null)}
                disabled={updatingRole}
                className="px-4 py-2 border rounded-md text-sm disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={confirmModifyRole}
                disabled={updatingRole}
                className="px-4 py-2 bg-[#003366] text-white rounded-md text-sm hover:bg-[#002244] disabled:opacity-50"
              >
                {updatingRole ? "Saving..." : "Save"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const Settings: React.FC = () => {
  const [openMenu, setOpenMenu] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const filters: Array<{
    label: string;
    value: "admin" | "profile" | "password";
  }> = [
    { label: "Admin Accounts", value: "admin" },
    { label: "Profile", value: "profile" },
    { label: "Password", value: "password" },
  ];
  const [activeTab, setActiveTab] = useState<"admin" | "profile" | "password">(
    "admin"
  );

  function handleMenu() {
    setOpenMenu(!openMenu);
  }

  return (
    <AdminLayout pageTitle="">
      <section className="relative">
        <section className="mb-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            {/* Left: Title + Search */}
            <div className="w-full">
              <h1 className="text-xl font-bold text-gray-900">Settings</h1>
            </div>

            {/* Right: Buttons */}
            <div className="flex flex-col sm:flex-row gap-2 sm:gap-4 w-full md:w-auto">
              <button
                className="flex gap-2 justify-center items-center px-4 py-3 min-w-[160px] bg-[#003366] rounded-[6px] text-white text-sm font-medium"
                onClick={handleMenu}
              >
                <Plus />
                Add Admin
              </button>
            </div>
          </div>
        </section>

        {openMenu && (
          <AddNewUser
            onClose={() => setOpenMenu(false)}
            onAdded={() => {
              setActiveTab("admin");
              setRefreshKey((k) => k + 1);
            }}
          />
        )}
        <section className="mb-6">
          {/* Scrollable Filters */}
          <div className="overflow-x-auto scrollbar-hide whitespace-nowrap w-full">
            <div className="flex gap-4 shrink-0 w-max">
              {filters.map(({ label, value }) => (
                <button
                  key={value}
                  onClick={() => setActiveTab(value)}
                  className={`px-4 py-2 text-sm font-medium rounded-[6px] transition-colors ${
                    activeTab === value
                      ? "bg-[#003366] text-white"
                      : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </section>
        {activeTab === "admin" && <AdminAccounts refreshKey={refreshKey} />}
        {activeTab === "profile" && <Profile />}
        {activeTab === "password" && <Password />}
      </section>
    </AdminLayout>
  );
};

export default Settings;
