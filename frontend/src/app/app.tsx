import type { ReactElement } from "react";
import { HealthBadge } from "../features/health/components/health-badge";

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
