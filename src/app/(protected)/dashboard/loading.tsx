import { PageContainer, PageHeader } from "@/components/ui/page-container";
import { Skeleton } from "@/components/ui/skeleton";

// Mirrors the dashboard layout: stat cards, chart + top doctors, today's table + specialties.
export default function DashboardLoading() {
  return (
    <PageContainer>
      <PageHeader>
        <div className="space-y-2">
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-4 w-56" />
        </div>
        <Skeleton className="h-9 w-64" />
      </PageHeader>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-28" />
        ))}
      </div>
      <div className="grid grid-cols-[2.25fr_1fr] gap-4">
        <Skeleton className="h-80" />
        <Skeleton className="h-80" />
      </div>
      <div className="grid grid-cols-[2.25fr_1fr] gap-4">
        <Skeleton className="h-64" />
        <Skeleton className="h-64" />
      </div>
    </PageContainer>
  );
}
