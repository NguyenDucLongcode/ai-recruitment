export type JobStatus =
  | 'DRAFT'
  | 'PENDING'
  | 'APPROVED'
  | 'REJECTED'
  | 'ARCHIVED'
  | 'EXPIRED';

export interface JobSkill {
  id: string;
  jobId: string;
  name: string;
  isRequired: boolean;
}

export interface JobCompanySummary {
  id: string;
  name: string;
  logoUrl: string | null;
  address?: string | null;
  description?: string | null;
}

export interface Job {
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
  company?: JobCompanySummary;
  skills?: JobSkill[];
}
