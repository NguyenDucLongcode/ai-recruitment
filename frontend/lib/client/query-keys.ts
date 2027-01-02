/**
 * Tập trung toàn bộ query key phân cấp cho React Query để dễ invalidate và tránh trùng key.
 */
export const queryKeys = {
  auth: {
    me: ['auth', 'me'] as const,
  },
  candidate: {
    all: ['candidate'] as const,
    profile: () => ['candidate', 'profile'] as const,
    skills: () => ['candidate', 'skills'] as const,
    experiences: () => ['candidate', 'experiences'] as const,
    educations: () => ['candidate', 'educations'] as const,
    certificates: () => ['candidate', 'certificates'] as const,
    projects: () => ['candidate', 'projects'] as const,
    cvs: () => ['candidate', 'cvs'] as const,
    aiHistory: () => ['candidate', 'ai-history'] as const,
  },
  company: {
    all: ['companies'] as const,
    list: (params?: Record<string, unknown>) =>
      ['companies', 'list', params ?? {}] as const,
    detail: (id: string) => ['companies', 'detail', id] as const,
    me: () => ['companies', 'me'] as const,
    recruiters: (id: string) => ['companies', 'recruiters', id] as const,
    admin: (params?: Record<string, unknown>) =>
      ['companies', 'admin', params ?? {}] as const,
  },
  job: {
    all: ['jobs'] as const,
    list: (params?: Record<string, unknown>) =>
      ['jobs', 'list', params ?? {}] as const,
    detail: (id: string) => ['jobs', 'detail', id] as const,
    me: (params?: Record<string, unknown>) =>
      ['jobs', 'me', params ?? {}] as const,
    myDetail: (id: string) => ['jobs', 'me', id] as const,
    admin: (params?: Record<string, unknown>) =>
      ['jobs', 'admin', params ?? {}] as const,
  },
  application: {
    all: ['applications'] as const,
    myMap: () => ['applications', 'my-map'] as const,
    my: (params?: Record<string, unknown>) =>
      ['applications', 'my', params ?? {}] as const,
    myDetail: (id: string) => ['applications', 'my', id] as const,
    byJob: (jobId: string, params?: Record<string, unknown>) =>
      ['applications', 'job', jobId, params ?? {}] as const,
    detail: (id: string) => ['applications', 'detail', id] as const,
    notes: (id: string) => ['applications', 'notes', id] as const,
    interviews: (id: string) => ['applications', 'interviews', id] as const,
    history: (id: string) => ['applications', 'history', id] as const,
  },
  ai: {
    all: ['ai'] as const,
    cvAnalysis: (cvId?: string) =>
      ['ai', 'cv', 'analysis', cvId ?? ''] as const,
    suggestJobs: (cvId?: string) =>
      ['ai', 'jobs', 'suggest', cvId ?? 'profile'] as const,
    ranking: (params?: Record<string, unknown>) =>
      ['ai', 'match', 'ranking', params ?? {}] as const,
  },
  notification: {
    all: ['notifications'] as const,
    list: (params?: Record<string, unknown>) =>
      ['notifications', 'list', params ?? {}] as const,
  },
  admin: {
    all: ['admin'] as const,
    users: (params?: Record<string, unknown>) =>
      ['admin', 'users', params ?? {}] as const,
    userDetail: (id: string) => ['admin', 'users', id] as const,
    companies: (params?: Record<string, unknown>) =>
      ['admin', 'companies', params ?? {}] as const,
    jobs: (params?: Record<string, unknown>) =>
      ['admin', 'jobs', params ?? {}] as const,
    applications: (params?: Record<string, unknown>) =>
      ['admin', 'applications', params ?? {}] as const,
    applicationDetail: (id: string) => ['admin', 'applications', id] as const,
    dashboard: () => ['admin', 'dashboard'] as const,
  },
} as const;
