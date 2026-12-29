export type SkillLevel = 'Beginner' | 'Intermediate' | 'Advanced' | 'Expert';

export interface CandidateProfile {
  id: string;
  userId: string;
  fullName: string | null;
  phone: string | null;
  title: string | null;
  summary: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CandidateSkill {
  id: string;
  candidateId: string;
  name: string;
  level: string | null;
}

export interface CandidateExperience {
  id: string;
  candidateId: string;
  companyName: string;
  position: string;
  startDate: string;
  endDate: string | null;
  description: string | null;
}

export interface CandidateEducation {
  id: string;
  candidateId: string;
  school: string;
  degree: string;
  major: string | null;
  startDate: string;
  endDate: string | null;
}

export interface CandidateCertificate {
  id: string;
  candidateId: string;
  name: string;
  issuer: string | null;
  issuedAt: string | null;
}

export interface CandidateProject {
  id: string;
  candidateId: string;
  name: string;
  role: string | null;
  description: string | null;
  technologies: string | null;
  link: string | null;
  startDate: string | null;
  endDate: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface CvFile {
  id: string;
  candidateId: string;
  fileName: string;
  filePath: string;
  isDefault: boolean;
  uploadedAt: string;
}

export interface ProfileMismatch {
  missingInProfile: string[];
  extraInProfile: string[];
}

export interface AiAnalysisResult {
  summary?: string | null;
  skills: string[];
  experiences: Array<{
    company: string;
    position: string;
    startDate?: string;
    endDate?: string;
    description?: string;
  }>;
  educations: Array<{
    school: string;
    degree: string;
    major?: string;
    startDate?: string;
    endDate?: string;
  }>;
  certificates: string[];
  missingInfo: string[];
  needManualCheck?: string[];
  explanation?: string;
  profileMismatch?: ProfileMismatch;
}

export interface AiEvaluateResult {
  score: number;
  strengths: string[];
  improvements: string[];
  suggestions: string[];
  needManualCheck?: string[];
  explanation?: string;
}

export interface AiAnalysisHistoryItem {
  id: string;
  targetType: 'CV' | 'JOB' | 'MATCH';
  targetId: string;
  resultJson: Record<string, unknown>;
  createdBy: string;
  createdAt: string;
}
