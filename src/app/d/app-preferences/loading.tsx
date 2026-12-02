import { Skeleton } from "@/components/ui";

export default function AppPreferencesLoading() {
  return (
    <div className="space-y-3" aria-busy>
      <Skeleton className="h-9 w-80" />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <Skeleton key={i} className="h-16 rounded-xl" />
      ))}
    </div>
  );
}
