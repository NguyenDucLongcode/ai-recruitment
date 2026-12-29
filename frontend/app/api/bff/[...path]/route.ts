import { NextRequest } from 'next/server';
import { handleBffRequest } from '@/lib/server/bff-handler';

type RouteContext = {
  params: Promise<{ path: string[] }>;
};

/**
 * Catch-all BFF route: cửa ngõ duy nhất từ trình duyệt tới NestJS Backend (/api/bff/*).
 * Toàn bộ request từ Client đi qua đây để được gắn Bearer token từ httpOnly cookie trên server.
 */
export async function GET(request: NextRequest, context: RouteContext) {
  return handleBffRequest(request, await context.params.then((p) => p.path));
}

export async function POST(request: NextRequest, context: RouteContext) {
  return handleBffRequest(request, await context.params.then((p) => p.path));
}

export async function PUT(request: NextRequest, context: RouteContext) {
  return handleBffRequest(request, await context.params.then((p) => p.path));
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  return handleBffRequest(request, await context.params.then((p) => p.path));
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  return handleBffRequest(request, await context.params.then((p) => p.path));
}
