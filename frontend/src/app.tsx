import { useGetHealth } from "#/src/api/generated/client.ts";
import { GetHealthResponse } from "#/src/api/generated/schemas/schemas.ts";
import type { ReactElement } from "react";

function HealthBadge(): ReactElement {
  const { data: response, isPending } = useGetHealth();

  if (isPending) {
    return <span className="badge badge-neutral">checking</span>;
  }

  const health = GetHealthResponse.safeParse(response?.data);

  if (!health.success) {
    return <span className="badge badge-error">unreachable</span>;
  }

  const { status } = health.data;

  return (
    <span
      className={
        status === "healthy" ? "badge badge-success" : "badge badge-error"
      }
    >
      {status}
    </span>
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
