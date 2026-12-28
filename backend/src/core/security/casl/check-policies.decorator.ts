import { SetMetadata } from '@nestjs/common';
import { AppAbility } from './casl-ability.factory';

/** Metadata key lưu danh sách hàm kiểm tra quyền CASL trên route. */
export const CHECK_POLICIES_KEY = 'check_policies';

export type PolicyHandler = (ability: AppAbility) => boolean;

/** Decorator gắn metadata các policy CASL cần thỏa mãn thông qua SetMetadata. */
export const CheckPolicies = (...handlers: PolicyHandler[]) =>
  SetMetadata(CHECK_POLICIES_KEY, handlers);
