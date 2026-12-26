import { useGetHealth } from "#/src/api/generated/client.ts";
import { GetHealthResponse } from "#/src/api/generated/schemas/schemas.ts";
import { Badge } from "#/src/components/ui/badge.tsx";
import type { ReactElement } from "react";

function HealthBadge(): ReactElement {
  const { data: response, isPending } = useGetHealth();

  if (isPending) {
    return <Badge variant="secondary">checking</Badge>;
  }

  const health = GetHealthResponse.safeParse(response?.data);

  if (!health.success) {
    return <Badge variant="destructive">unreachable</Badge>;
  }

  const { status } = health.data;

  return (
    <Badge variant={status === "healthy" ? "default" : "destructive"}>
      {status}
    </Badge>
  );
}

export function App(): ReactElement {
  return (
    <main className="mx-auto grid max-w-prose gap-4 p-8">
      <h1 className="text-2xl font-semibold">Application</h1>
      <p role="status">
        System status: <HealthBadge />
      </p>
    </main>
  );
}
