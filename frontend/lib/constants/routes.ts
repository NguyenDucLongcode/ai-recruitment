/**
 * Tập trung hằng số đường dẫn cho từng vai trò để tránh hard-code rải rác.
 */
export const ROUTES = {
  HOME: '/',
  LOGIN: '/login',
  REGISTER: '/register',
  CANDIDATE: {
    DASHBOARD: '/candidate',
    PROFILE: '/candidate/profile',
    CVS: '/candidate/cvs',
    JOBS: '/candidate/jobs',
    APPLICATIONS: '/candidate/applications',
    AI_CV_ANALYZER: '/candidate/ai/cv-analyzer',
    NOTIFICATIONS: '/candidate/notifications',
  },
  RECRUITER: {
    DASHBOARD: '/recruiter',
    COMPANY: '/recruiter/company',
    JOBS: '/recruiter/jobs',
    APPLICATIONS: '/recruiter/applications',
    AI_MATCHING: '/recruiter/ai/matching',
    NOTIFICATIONS: '/recruiter/notifications',
  },
  ADMIN: {
    DASHBOARD: '/admin',
    USERS: '/admin/users',
    COMPANIES: '/admin/companies',
    JOBS: '/admin/jobs',
    APPLICATIONS: '/admin/applications',
    NOTIFICATIONS: '/admin/notifications',
  },
} as const;
