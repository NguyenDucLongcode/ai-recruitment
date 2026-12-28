import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { CurrentUserPayload } from '../../../common/decorators/current-user.decorator';
import { CaslAbilityFactory } from './casl-ability.factory';
import { CHECK_POLICIES_KEY, PolicyHandler } from './check-policies.decorator';

/**
 * Guard thực thi phân quyền chi tiết CASL theo metadata @CheckPolicies (chạy sau JwtAuthGuard).
 */
@Injectable()
export class PoliciesGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly caslAbilityFactory: CaslAbilityFactory,
  ) {}

  /** Đọc policy handlers từ Reflector, tạo Ability theo user hiện tại và ném 403 nếu có bất kỳ policy nào trả false. */
  canActivate(context: ExecutionContext): boolean {
    const policyHandlers =
      this.reflector.getAllAndOverride<PolicyHandler[]>(CHECK_POLICIES_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? [];

    if (policyHandlers.length === 0) {
      return true;
    }

    const request = context
      .switchToHttp()
      .getRequest<{ user?: CurrentUserPayload }>();
    const user = request.user;

    // Chặn nếu request chưa qua JwtAuthGuard gắn user
    if (!user) {
      throw new ForbiddenException('Missing authenticated user');
    }

    const ability = this.caslAbilityFactory.createForUser({
      id: user.userId,
      role: user.role,
    });

    const allowed = policyHandlers.every((handler) => handler(ability));
    if (!allowed) {
      throw new ForbiddenException('Insufficient permissions');
    }

    return true;
  }
}
