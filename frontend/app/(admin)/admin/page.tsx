import { AdminDashboardView } from '@/components/admin/admin-dashboard-view';

// Tắt instant navigation check của Next.js 16 cho route /admin
export const instant = false;

export default function AdminDashboardPage() {
  return <AdminDashboardView />;
}
