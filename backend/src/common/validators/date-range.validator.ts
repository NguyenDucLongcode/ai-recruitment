import {
  registerDecorator,
  type ValidationArguments,
  type ValidationOptions,
} from 'class-validator';

/** Biểu thức chính quy kiểm tra định dạng tháng năm chuẩn YYYY-MM (ví dụ 2024-05). */
export const YYYY_MM_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

/** Biểu thức chính quy kiểm tra ngày cấp chứng chỉ (YYYY-MM hoặc YYYY-MM-DD). */
export const CERT_DATE_REGEX = /^\d{4}-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?$/;

/**
 * Custom validator kiểm tra endDate phải lớn hơn startDate (so sánh chuỗi YYYY-MM).
 * Nếu thiếu một trong hai trường hoặc không đúng định dạng YYYY-MM thì nhường cho rule @Matches xử lý.
 */
export function IsAfterStartDate(
  startDateProperty: string,
  validationOptions?: ValidationOptions,
) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isAfterStartDate',
      target: object.constructor,
      propertyName,
      constraints: [startDateProperty],
      options: {
        message: 'Tháng kết thúc phải sau tháng bắt đầu',
        ...validationOptions,
      },
      validator: {
        validate(value: unknown, args: ValidationArguments) {
          if (!value || typeof value !== 'string') return true;
          const [relatedPropertyName] = args.constraints as [string];
          const relatedValue = (args.object as Record<string, unknown>)[
            relatedPropertyName
          ];
          if (!relatedValue || typeof relatedValue !== 'string') return true;

          // Chỉ so sánh khi cả 2 đều khớp YYYY-MM
          if (!YYYY_MM_REGEX.test(value) || !YYYY_MM_REGEX.test(relatedValue)) {
            return true;
          }
          return value > relatedValue;
        },
      },
    });
  };
}
