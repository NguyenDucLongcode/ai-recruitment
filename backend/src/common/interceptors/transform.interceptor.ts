import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
  StreamableFile,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

export interface TransformResponse<T> {
  success: boolean;
  data: T;
  timestamp: string;
}

/**
 * Interceptor toàn cục chuẩn hóa dữ liệu trả về thành { success: true, data, timestamp }.
 */
@Injectable()
export class TransformInterceptor<T>
  implements NestInterceptor<T, TransformResponse<T> | StreamableFile>
{
  /** Bọc response JSON; giữ nguyên StreamableFile để không làm hỏng luồng tải file nhị phân. */
  intercept(
    _context: ExecutionContext,
    next: CallHandler<T>,
  ): Observable<TransformResponse<T> | StreamableFile> {
    return next.handle().pipe(
      map((data) => {
        if (data instanceof StreamableFile) {
          return data;
        }
        return {
          success: true,
          data,
          timestamp: new Date().toISOString(),
        };
      }),
    );
  }
}
