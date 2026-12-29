import { Loader2 } from 'lucide-react';
import { Suspense } from 'react';
import { LoginForm } from '@/components/auth/login-form';
import { Card } from '@/components/ui/card';

async function LoginContent({
  searchParams,
}: {
  searchParams: Promise<{ redirect?: string }>;
}) {
  const { redirect } = await searchParams;
  return <LoginForm redirectTo={redirect} />;
}

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ redirect?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <Card className="w-full max-w-md p-6 text-center">
          <Loader2 className="mx-auto h-6 w-6 animate-spin text-primary" />
        </Card>
      }
    >
      <LoginContent searchParams={searchParams} />
    </Suspense>
  );
}
