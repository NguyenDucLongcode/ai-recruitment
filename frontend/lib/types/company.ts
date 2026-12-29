export type CompanyVerificationStatus = 'PENDING' | 'VERIFIED' | 'REJECTED';

export interface Company {
  id: string;
  name: string;
  description: string | null;
  logoUrl: string | null;
  address: string | null;
  contactEmail: string | null;
  verificationStatus: CompanyVerificationStatus;
  rejectedReason: string | null;
  isLocked: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CompanyRecruiterMember {
  id: string;
  userId: string;
  companyId: string;
  createdAt: string;
  user: {
    id: string;
    email: string;
    status: string;
    createdAt: string;
  };
}
