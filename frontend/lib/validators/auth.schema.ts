import { z } from 'zod';
import viMessages from '@/messages/vi.json';

type StringValidationKey = {
  [K in keyof typeof viMessages.validation]: (typeof viMessages.validation)[K] extends string
    ? K
    : never;
}[keyof typeof viMessages.validation];

type ValidationTranslator = (key: StringValidationKey) => string;

const defaultT: ValidationTranslator = (key) => viMessages.validation[key];

/**
 * Tạo schema kiểm tra dữ liệu form đăng nhập theo ngôn ngữ hiện tại.
 */
export function createLoginSchema(t: ValidationTranslator = defaultT) {
  return z.object({
    email: z.string().email(t('invalidEmail')),
    password: z.string().min(6, t('passwordMin6')),
  });
}

/**
 * Tạo schema kiểm tra form đăng ký: mật khẩu >= 8 ký tự, gồm cả chữ và số.
 */
export function createRegisterSchema(t: ValidationTranslator = defaultT) {
  return z
    .object({
      email: z.string().email(t('invalidEmail')),
      password: z
        .string()
        .min(8, t('passwordMin8'))
        .regex(/^(?=.*[A-Za-z])(?=.*\d).+$/, t('passwordPattern')),
      confirmPassword: z.string().min(1, t('confirmPasswordRequired')),
      role: z.enum(['CANDIDATE', 'RECRUITER']),
    })
    .refine((data) => data.password === data.confirmPassword, {
      message: t('passwordMismatch'),
      path: ['confirmPassword'],
    });
}

/**
 * Tạo schema xác thực email bằng mã 6 số.
 */
export function createVerifyEmailSchema(t: ValidationTranslator = defaultT) {
  return z.object({
    email: z.string().email(t('invalidEmail')),
    code: z.string().regex(/^\d{6}$/, t('code6Digits')),
  });
}

export const loginSchema = createLoginSchema();
export const registerSchema = createRegisterSchema();
export const verifyEmailSchema = createVerifyEmailSchema();

export const forgotPasswordSchema = z.object({
  email: z.string().email(defaultT('invalidEmail')),
});

export const resetPasswordSchema = z
  .object({
    token: z.string().min(1, defaultT('resetTokenRequired')),
    newPassword: z.string().min(8, defaultT('passwordMin8')),
    confirmPassword: z.string().min(1, defaultT('confirmPasswordRequired')),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: defaultT('passwordMismatch'),
    path: ['confirmPassword'],
  });

export const changePasswordSchema = z
  .object({
    oldPassword: z.string().min(1, defaultT('oldPasswordRequired')),
    newPassword: z.string().min(8, defaultT('passwordMin8')),
    confirmPassword: z.string().min(1, defaultT('confirmPasswordRequired')),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: defaultT('passwordMismatch'),
    path: ['confirmPassword'],
  });

export type LoginFormValues = z.infer<typeof loginSchema>;
export type RegisterFormValues = z.infer<typeof registerSchema>;
export type ForgotPasswordFormValues = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>;
export type VerifyEmailFormValues = z.infer<typeof verifyEmailSchema>;
export type ChangePasswordFormValues = z.infer<typeof changePasswordSchema>;
