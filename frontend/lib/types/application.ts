import type {
  CandidateCertificate,
  CandidateEducation,
  CandidateExperience,
  CandidateProject,
  CandidateSkill,
} from '@/lib/types/candidate';

export type ApplicationStatus =
  | 'SUBMITTED'
  | 'REVIEWING'
  | 'SHORTLISTED'
  | 'INTERVIEW'
  | 'OFFERED'
  | 'HIRED'
  | 'REJECTED'
  | 'WITHDRAWN';

export interface ApplicationStatusHistory {
  id: string;
  applicationId: string;
  oldStatus: ApplicationStatus | null;
  newStatus: ApplicationStatus;
  changedBy: string;
  changedAt: string;
}

export interface ApplicationInterview {
  id: string;
  applicationId: string;
  scheduledAt: string;
  location: string | null;
  note: string | null;
  createdAt: string;
}

export interface ApplicationInternalNote {
  id: string;
  applicationId: string;
  recruiterId: string;
  content: string;
  createdAt: string;
  recruiter?: {
    id: string;
    email: string;
  };
}

export interface ApplicationCandidateInfo {
  id: string;
  email: string;
  candidateProfile?: {
    fullName: string | null;
    phone: string | null;
    title: string | null;
    summary?: string | null;
  } | null;
  candidateSkills?: CandidateSkill[];
  candidateExperiences?: CandidateExperience[];
  candidateEducations?: CandidateEducation[];
  candidateCertificates?: CandidateCertificate[];
  candidateProjects?: CandidateProject[];
}

export interface Application {
  id: string;
  jobId: string;
  candidateId: string;
  cvId: string;
  coverLetter: string | null;
  status: ApplicationStatus;
  createdAt: string;
  updatedAt: string;
  job?: {
    id: string;
    title: string;
    location: string;
    status?: string;
    company?: {
      id: string;
      name: string;
      logoUrl: string | null;
    };
  };
  cvFile?: {
    id: string;
    fileName: string;
  };
  candidate?: ApplicationCandidateInfo;
  statusHistories?: ApplicationStatusHistory[];
  interviews?: ApplicationInterview[];
  internalNotes?: ApplicationInternalNote[];
}
