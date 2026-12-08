import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Search } from "lucide-react";
import AdminLayout from "./AdminLayout";
import FilterSection from "./FilterSection";
import Pagination from "./Pagination";
import axiosInstance, { getApiErrorMessage } from "../../../services/api/axios";
import { User } from "../../../services/user/types";
import { getUserDisplayName } from "../../../utils/roleUtils";
import { useToast } from "../../../components/Toast";

/**
 * Seller accounts (Manufacturers, Importers, SubDistributors) as the API keeps them.
 *
 * Their status comes from two flags on the user:
 * - businessVerified: set by the API when an admin approves the seller's KYC
 *   (KYC Verification page). Until then the seller can't list products.
 * - isActive: an admin can deactivate or reactivate the account here.
 */
export type SellerStatus = "Active" | "Awaiting KYC" | "Deactivated";

export const getSellerStatus = (user: User): SellerStatus => {
  if (!user.isActive) return "Deactivated";
  return user.businessVerified ? "Active" : "Awaiting KYC";
};

const STATUS_COLORS: Record<SellerStatus, string> = {
  Active: "bg-[#E8F5E8] text-[#4CAF50]",
  "Awaiting KYC": "bg-[#FFF3E0] text-[#F57C00]",
  Deactivated: "bg-[#FFEBEE] text-[#D32F2F]",
};

const ROLE_LABELS: Record<string, string> = {
  Manufacturer: "Manufacturer",
  Importer: "Importer",
  SubDistributor: "Sub-distributor",
};

interface SellerAccountsProps {
  title: string;
  /** The API roles to list. */
  roles: string[];
  itemLabel: string;
}

const ITEMS_PER_PAGE = 10;

const SellerAccounts: React.FC<SellerAccountsProps> = ({ title, roles, itemLabel }) => {
  const { toast } = useToast();
  const [sellers, setSellers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const [currentPage, setCurrentPage] = useState(1);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("All Status");
  const [selectedRole, setSelectedRole] = useState("All Types");
  const [selectedSort, setSelectedSort] = useState("-createdAt");

  const rolesKey = roles.join(",");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      // GET /users takes one role at a time, up to 100 a page.
      const fetchRole = async (role: string) => {
        const all: User[] = [];
        let page = 1;
        for (;;) {
          const response = await axiosInstance.get<User[]>("/users", {
            params: { role, page, limit: 100 },
          });
          all.push(...(response.data || []));
          const pagination = response.meta?.pagination;
          if (!pagination || page >= pagination.totalPages) break;
          page += 1;
        }
        return all;
      };
      const results = await Promise.all(rolesKey.split(",").map(fetchRole));
      setSellers(results.flat());
    } catch (err) {
      setError(getApiErrorMessage(err, `Failed to load ${itemLabel.toLowerCase()}`));
    } finally {
      setLoading(false);
    }
  }, [rolesKey, itemLabel]);

  useEffect(() => {
    load();
  }, [load]);

  const setActive = async (seller: User, isActive: boolean) => {
    if (seller.isActive === isActive) return;
    const name = seller.businessName || getUserDisplayName(seller);
    if (
      !isActive &&
      !window.confirm(`Deactivate ${name}? They will be signed out and can't sign in until reactivated.`)
    ) {
      return;
    }
    setUpdatingId(seller._id);
    try {
      const response = await axiosInstance.patch<User>(`/users/${seller._id}`, { isActive });
      setSellers((prev) => prev.map((s) => (s._id === seller._id ? { ...s, ...response.data } : s)));
      toast(`${name} ${isActive ? "reactivated" : "deactivated"}`, "success");
    } catch (err) {
      toast(getApiErrorMessage(err, "Failed to update the account"), "error");
    } finally {
      setUpdatingId(null);
    }
  };

  const filterOptions = [
    {
      label: "Status",
      options: ["All Status", "Active", "Awaiting KYC", "Deactivated"],
      value: selectedStatus,
      onChange: (v: string) => {
        setSelectedStatus(v);
        setCurrentPage(1);
      },
    },
    ...(roles.length > 1
      ? [
          {
            label: "Type",
            options: ["All Types", ...roles.map((r) => ROLE_LABELS[r] || r)],
            value: selectedRole,
            onChange: (v: string) => {
              setSelectedRole(v);
              setCurrentPage(1);
            },
          },
        ]
      : []),
  ];

  const sortOptions = [
    { label: "Newest First", value: "-createdAt" },
    { label: "Oldest First", value: "createdAt" },
    { label: "Name (A-Z)", value: "name" },
    { label: "Name (Z-A)", value: "-name" },
    { label: "Status", value: "status" },
  ];

  const filtered = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return sellers.filter((s) => {
      const matchesSearch =
        !term ||
        [s.businessName, s.email, s.phoneNumber, getUserDisplayName(s)]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(term));
      const matchesStatus = selectedStatus === "All Status" || getSellerStatus(s) === selectedStatus;
      const matchesRole =
        selectedRole === "All Types" || (ROLE_LABELS[s.role] || s.role) === selectedRole;
      return matchesSearch && matchesStatus && matchesRole;
    });
  }, [sellers, searchTerm, selectedStatus, selectedRole]);

  const sorted = useMemo(() => {
    const desc = selectedSort.startsWith("-");
    const key = desc ? selectedSort.slice(1) : selectedSort;
    const value = (s: User) => {
      if (key === "name") return (s.businessName || getUserDisplayName(s)).toLowerCase();
      if (key === "status") return getSellerStatus(s);
      return s.createdAt || "";
    };
    return [...filtered].sort((a, b) => {
      const va = value(a);
      const vb = value(b);
      if (va < vb) return desc ? 1 : -1;
      if (va > vb) return desc ? -1 : 1;
      return 0;
    });
  }, [filtered, selectedSort]);

  const totalPages = Math.ceil(sorted.length / ITEMS_PER_PAGE);
  const paginated = sorted.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE);

  const counts = useMemo(() => {
    const c = { Active: 0, "Awaiting KYC": 0, Deactivated: 0 } as Record<SellerStatus, number>;
    sellers.forEach((s) => {
      c[getSellerStatus(s)] += 1;
    });
    return c;
  }, [sellers]);

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <AdminLayout pageTitle="">
      <div>
        <section className="mb-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-8 w-full">
            <h1 className="text-xl font-bold text-gray-900">{title}</h1>
            <div className="relative w-full sm:w-[290px]">
              <Search className="w-5 h-5 absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder={`Search ${itemLabel.toLowerCase()}...`}
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-[10px] h-[50px] focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
              />
            </div>
          </div>
        </section>

        <div className="mb-4 rounded-lg border border-blue-100 bg-blue-50 p-4 text-sm text-blue-900">
          <p>
            <strong>How status works:</strong> a new account is <em>Awaiting KYC</em> until an admin
            approves its business documents on the{" "}
            <Link to="/admin/kyc-verification" className="underline font-medium">
              KYC Verification
            </Link>{" "}
            page. Approval makes it <em>Active</em>, and it can then list products. Use the status
            menu on a row to deactivate an account or reactivate it.
          </p>
          <p className="mt-2 text-blue-800">
            {counts.Active} active · {counts["Awaiting KYC"]} awaiting KYC · {counts.Deactivated}{" "}
            deactivated
          </p>
        </div>

        <div className="mb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <FilterSection filters={filterOptions} showFilterButton={false} />
          <select
            value={selectedSort}
            onChange={(e) => setSelectedSort(e.target.value)}
            className="min-w-[140px] h-[44px] bg-gray-100 px-3 pr-8 appearance-none rounded-[6px] text-sm font-semibold text-primary cursor-pointer"
          >
            {sortOptions.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto bg-white rounded-lg border border-gray-200">
          <table className="w-full">
            <thead>
              <tr className="text-left text-sm bg-gray-50 text-gray-600 border-b">
                <th className="p-4 font-medium">Company</th>
                {roles.length > 1 && <th className="p-4 font-medium">Type</th>}
                <th className="p-4 font-medium">Email</th>
                <th className="p-4 font-medium">Contact</th>
                <th className="p-4 font-medium">Joined</th>
                <th className="p-4 font-medium">Status</th>
                <th className="p-4 font-medium">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-gray-500">
                    Loading {itemLabel.toLowerCase()}...
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan={7} className="text-center py-12">
                    <p className="text-red-600 mb-3">{error}</p>
                    <button onClick={load} className="px-4 py-2 rounded bg-primary text-white text-sm">
                      Try again
                    </button>
                  </td>
                </tr>
              ) : paginated.length > 0 ? (
                paginated.map((seller) => {
                  const status = getSellerStatus(seller);
                  const logo = seller.store?.logo || seller.avatar;
                  return (
                    <tr key={seller._id} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="p-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-gray-800 text-white rounded-full flex items-center justify-center overflow-hidden text-sm font-semibold">
                            {logo ? (
                              <img src={logo} alt="" className="w-full h-full object-cover" />
                            ) : (
                              (seller.businessName || seller.email || "?").charAt(0).toUpperCase()
                            )}
                          </div>
                          <div>
                            <p className="text-sm font-medium text-gray-900">
                              {seller.businessName || getUserDisplayName(seller)}
                            </p>
                            {seller.businessAddress && (
                              <p className="text-xs text-gray-500">{seller.businessAddress}</p>
                            )}
                          </div>
                        </div>
                      </td>
                      {roles.length > 1 && (
                        <td className="p-4 text-sm text-gray-700">{ROLE_LABELS[seller.role] || seller.role}</td>
                      )}
                      <td className="p-4 text-sm text-gray-700">{seller.email}</td>
                      <td className="p-4 text-sm text-gray-700">{seller.phoneNumber || "—"}</td>
                      <td className="p-4 text-sm text-gray-700">
                        {seller.createdAt ? new Date(seller.createdAt).toLocaleDateString("en-NG") : "—"}
                      </td>
                      <td className="p-4">
                        <span className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap ${STATUS_COLORS[status]}`}>
                          {status}
                        </span>
                      </td>
                      <td className="p-4">
                        <div className="flex items-center gap-3">
                          <select
                            aria-label="Account status"
                            value={seller.isActive ? "active" : "deactivated"}
                            disabled={updatingId === seller._id}
                            onChange={(e) => setActive(seller, e.target.value === "active")}
                            className="h-9 rounded border border-gray-300 bg-white px-2 text-sm disabled:opacity-50"
                          >
                            <option value="active">Active</option>
                            <option value="deactivated">Deactivated</option>
                          </select>
                          {!seller.businessVerified && (
                            <Link
                              to="/admin/kyc-verification"
                              className="text-sm text-primary underline whitespace-nowrap"
                            >
                              Review KYC
                            </Link>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-gray-500">
                    <p className="text-lg font-medium mb-1">No {itemLabel.toLowerCase()} found</p>
                    <p className="text-sm text-gray-400">
                      {searchTerm || selectedStatus !== "All Status" || selectedRole !== "All Types"
                        ? "Try adjusting your filters"
                        : `No ${itemLabel.toLowerCase()} have signed up yet`}
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {!loading && !error && (
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            totalItems={sorted.length}
            itemsPerPage={ITEMS_PER_PAGE}
            onPageChange={handlePageChange}
            itemLabel={itemLabel}
          />
        )}
      </div>
    </AdminLayout>
  );
};

export default SellerAccounts;
