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
 * Tạo schema kiểm tra lý do từ chối doanh nghiệp / tin tuyển dụng (tối thiểu 3 ký tự).
 */
export function createRejectReasonSchema(t: ValidationTranslator = defaultT) {
  return z.object({
    reason: z.string().trim().min(3, t('reasonMin3')),
  });
}

export const rejectReasonSchema = createRejectReasonSchema();
export type RejectReasonFormValues = z.infer<typeof rejectReasonSchema>;
