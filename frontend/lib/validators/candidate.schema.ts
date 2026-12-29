import { z } from 'zod';
import viMessages from '@/messages/vi.json';

type StringValidationKey = {
  [K in keyof typeof viMessages.validation]: (typeof viMessages.validation)[K] extends string
    ? K
    : never;
}[keyof typeof viMessages.validation];

type ValidationTranslator = (key: StringValidationKey) => string;

const defaultT: ValidationTranslator = (key) => viMessages.validation[key];
const YYYY_MM_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;
const CERT_DATE_REGEX = /^\d{4}-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?$/;

/** Schema cập nhật thông tin hồ sơ ứng viên. */
export const updateProfileSchema = z.object({
  fullName: z
    .string()
    .max(120, defaultT('fullNameMax'))
    .optional()
    .or(z.literal('')),
  phone: z
    .string()
    .regex(/^(0|\+84)[35789]\d{8}$/, defaultT('phoneInvalid'))
    .optional()
    .or(z.literal('')),
  title: z
    .string()
    .max(150, defaultT('titleMax'))
    .optional()
    .or(z.literal('')),
  summary: z
    .string()
    .max(1000, defaultT('summaryMax'))
    .optional()
    .or(z.literal('')),
});

/** Schema thêm/sửa kỹ năng. */
export const skillSchema = z.object({
  name: z.string().min(1, defaultT('skillRequired')),
  level: z.enum(['Beginner', 'Intermediate', 'Advanced', 'Expert']),
});

/**
 * Tạo schema thêm/sửa kinh nghiệm làm việc:
 * - Bắt buộc startDate đúng YYYY-MM.
 * - Nếu có endDate thì phải đúng YYYY-MM và sau startDate (endDate > startDate).
 */
export function createExperienceSchema(t: ValidationTranslator = defaultT) {
  return z
    .object({
      companyName: z.string().min(1, t('companyRequired')),
      position: z.string().min(1, t('positionRequired')),
      startDate: z.string().regex(YYYY_MM_REGEX, t('startDateFormat')),
      endDate: z
        .string()
        .regex(YYYY_MM_REGEX, t('endDateFormat'))
        .optional()
        .or(z.literal('')),
      description: z.string().max(1000).optional().or(z.literal('')),
    })
    .refine((data) => !data.endDate || data.endDate > data.startDate, {
      message: t('endDateAfterStartDate'),
      path: ['endDate'],
    });
}

/**
 * Tạo schema thêm/sửa học vấn kèm kiểm tra endDate > startDate.
 */
export function createEducationSchema(t: ValidationTranslator = defaultT) {
  return z
    .object({
      school: z.string().min(1, t('schoolRequired')),
      degree: z.string().min(1, t('degreeRequired')),
      major: z.string().optional().or(z.literal('')),
      startDate: z.string().regex(YYYY_MM_REGEX, t('startDateFormat')),
      endDate: z
        .string()
        .regex(YYYY_MM_REGEX, t('endDateFormat'))
        .optional()
        .or(z.literal('')),
    })
    .refine((data) => !data.endDate || data.endDate > data.startDate, {
      message: t('endDateAfterStartDate'),
      path: ['endDate'],
    });
}

/**
 * Tạo schema thêm/sửa chứng chỉ (issuedAt định dạng YYYY-MM hoặc YYYY-MM-DD).
 */
export function createCertificateSchema(t: ValidationTranslator = defaultT) {
  return z.object({
    name: z.string().min(1, t('certificateRequired')),
    issuer: z.string().optional().or(z.literal('')),
    issuedAt: z
      .string()
      .regex(CERT_DATE_REGEX, t('certDateFormat'))
      .optional()
      .or(z.literal('')),
  });
}

/**
 * Tạo schema thêm/sửa dự án cá nhân: kiểm tra URL hợp lệ và endDate > startDate.
 */
export function createProjectSchema(t: ValidationTranslator = defaultT) {
  return z
    .object({
      name: z.string().min(1, t('projectRequired')),
      role: z.string().optional().or(z.literal('')),
      description: z.string().max(1000).optional().or(z.literal('')),
      technologies: z.string().optional().or(z.literal('')),
      link: z
        .string()
        .url(t('invalidUrl'))
        .optional()
        .or(z.literal('')),
      startDate: z
        .string()
        .regex(YYYY_MM_REGEX, t('startDateFormat'))
        .optional()
        .or(z.literal('')),
      endDate: z
        .string()
        .regex(YYYY_MM_REGEX, t('endDateFormat'))
        .optional()
        .or(z.literal('')),
    })
    .refine(
      (data) => !data.startDate || !data.endDate || data.endDate > data.startDate,
      {
        message: t('endDateAfterStartDate'),
        path: ['endDate'],
      },
    );
}

export const experienceSchema = createExperienceSchema();
export const educationSchema = createEducationSchema();
export const certificateSchema = createCertificateSchema();
export const projectSchema = createProjectSchema();

export type UpdateProfileFormValues = z.infer<typeof updateProfileSchema>;
export type SkillFormValues = z.infer<typeof skillSchema>;
export type ExperienceFormValues = z.infer<typeof experienceSchema>;
export type EducationFormValues = z.infer<typeof educationSchema>;
export type CertificateFormValues = z.infer<typeof certificateSchema>;
export type ProjectFormValues = z.infer<typeof projectSchema>;
