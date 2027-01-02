import type { Role, UserStatus } from '@/lib/types/api';
import type { ApplicationStatus } from '@/lib/types/application';
import type { CompanyVerificationStatus } from '@/lib/types/company';
import type { JobStatus } from '@/lib/types/job';

export interface AdminUserItem {
  id: string;
  email: string;
  googleId: string | null;
  role: Role;
  status: UserStatus;
  emailVerified: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AdminUserDetail extends AdminUserItem {
  candidateProfile?: {
    fullName: string | null;
    phone: string | null;
    title: string | null;
    summary: string | null;
  } | null;
  recruiter?: {
    companyId: string;
    company: {
      id: string;
      name: string;
      verificationStatus: CompanyVerificationStatus;
    };
  } | null;
}

export interface AdminJobItem {
  id: string;
  companyId: string;
  title: string;
  description: string;
  location: string;
  salaryMin: string | number | null;
  salaryMax: string | number | null;
  experienceRequired: number | null;
  employmentType: string | null;
  deadline: string | null;
  status: JobStatus;
  rejectReason: string | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  company?: {
    id: string;
    name: string;
    verificationStatus: CompanyVerificationStatus;
    isLocked: boolean;
  };
}

export interface AdminDashboardStats {
  totalCandidates: number;
  totalRecruiters: number;
  totalCompanies: number;
  totalJobs: number;
  totalApplications: number;
  activeJobs: number;
  pendingJobs: number;
  pendingCompanies: number;
  applicationsByStatus: Array<{ status: ApplicationStatus; count: number }>;
  jobsByStatus: Array<{ status: JobStatus; count: number }>;
  aiUsage: {
    totalCalls: number;
    byTargetType: Array<{ targetType: 'CV' | 'JOB' | 'MATCH'; count: number }>;
  };
  recentActivity: Array<{
    applicationId: string;
    status: ApplicationStatus;
    createdAt: string;
    jobId: string;
    jobTitle: string;
    candidateId: string;
    candidateEmail: string;
  }>;
  recruitmentByTime: Array<{ date: string; count: number }>;
}

/** Bản ghi đơn ứng tuyển trong danh sách quản trị (/api/admin/applications). */
export interface AdminApplicationItem {
  id: string;
  jobId: string;
  candidateId: string;
  cvId: string;
  coverLetter?: string | null;
  status: ApplicationStatus;
  createdAt: string;
  updatedAt: string;
  job: {
    id: string;
    title: string;
    location: string;
    status: JobStatus;
    company: {
      id: string;
      name: string;
    };
  };
  candidate: {
    id: string;
    email: string;
    candidateProfile?: {
      fullName?: string | null;
      phone?: string | null;
      title?: string | null;
    } | null;
  };
  cv?: {
    id: string;
    fileName: string;
  } | null;
}

/** Chi tiết đơn ứng tuyển dành cho Admin (/api/admin/applications/:id). */
export interface AdminApplicationDetail extends AdminApplicationItem {
  statusHistory: Array<{
    id: string;
    oldStatus: ApplicationStatus | null;
    newStatus: ApplicationStatus;
    changedBy: string;
    changedAt: string;
    note?: string | null;
  }>;
  interviews: Array<{
    id: string;
    scheduledAt: string;
    location?: string | null;
    note?: string | null;
  }>;
}
