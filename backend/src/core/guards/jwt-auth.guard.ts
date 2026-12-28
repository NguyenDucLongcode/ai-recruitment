import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

/**
 * Guard xác thực Access Token JWT qua Passport strategy 'jwt'; chạy trước RolesGuard và PoliciesGuard.
 */
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {}
