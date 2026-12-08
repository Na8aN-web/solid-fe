// src/services/kyc/types.ts
import { PaginationMeta } from "../api/axios";

export type KYCStatus = "Pending" | "Approved" | "Rejected" | "Resubmit";

export interface KYCChecklist {
  documentQuality: boolean;
  matchingDetails: boolean;
  validExpiryDates: boolean;
}

export interface KYCOwner {
  _id: string;
  email: string;
  role: string;
  name?: string;
  firstName?: string;
  lastName?: string;
  businessName?: string;
}

export interface KYCSubmission {
  _id: string;
  /** An id, or the owner itself on the admin list. */
  owner: string | KYCOwner;
  businessName: string;
  registrationNumber: string;
  typeOfBusiness?: string;
  dateOfIncorporation?: string;
  businessAddress?: string;
  taxId?: string;
  emailAddress?: string;
  website?: string;
  status: KYCStatus;
  /** Links valid for 15 minutes, on GET /kyc/my and GET /kyc/:id only. */
  documents?: {
    businessCert?: string;
    proofOfAddress?: string;
    proofOfSourcing?: string;
  };
  reviewComment?: string;
  checklist?: KYCChecklist;
  submissionDate?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface KYCFormData {
  businessName: string;
  registrationNumber: string;
  typeOfBusiness: string;
  dateOfIncorporation: string;
  businessAddress: string;
  taxId?: string;
  website?: string;
  emailAddress?: string;
  businessCert: File;
  proofOfAddress: File;
  proofOfSourcing: File;
}

/** PUT /kyc/my: what's sent replaces the old values and documents. */
export type KYCResubmitData = Partial<KYCFormData>;

export interface KYCReviewData {
  status: Exclude<KYCStatus, "Pending">;
  checklist: KYCChecklist;
  reviewComment: string;
}

export interface KYCCounters {
  total: number;
  approved: number;
  pending: number;
  rejected: number;
  resubmit: number;
}

export interface KYCState {
  submissions: KYCSubmission[];
  selected: KYCSubmission | null;
  userKYC: KYCSubmission | null;
  counters: KYCCounters | null;
  loading: boolean;
  submitting: boolean;
  error: string | null;
  currentPage: number;
  itemsPerPage: number;
  totalSubmissions: number;
  totalPages: number;
  pagination: PaginationMeta | null;
  /** The admin list's status tab and (client-side) search. */
  filters: { status: string; searchTerm: string };
}

export const getKYCOwner = (kyc: KYCSubmission): KYCOwner | null =>
  kyc.owner && typeof kyc.owner === "object" ? kyc.owner : null;
