import { statusResponseSchema } from "@palimpsa/shared";
import { useQuery } from "@tanstack/react-query";
import { PlainPage } from "@/components/plain-page";
import { apiGet } from "@/lib/api";

/** What Palimpsa is. The words are from §1 of the spec. */
export function About() {
  // Without an answer the page simply shows no version.
  const status = useQuery({
    queryKey: ["status"],
    queryFn: () => apiGet("/api/v1/status", statusResponseSchema),
  });

  return (
    <PlainPage
      title="Palimpsa"
      footer={status.data && <p>Version {status.data.version}</p>}
    >
      <h1 className="max-w-[14ch] text-5xl font-semibold tracking-tight text-balance sm:text-7xl">
        Notes anyone can open. Pages you own.
      </h1>
      <p className="mt-8 max-w-[52ch] text-lg text-pretty sm:mt-10 sm:text-xl">
        Open Palimpsa and start writing. Share the name, and anyone can join
        instantly. When you want more, claim your own space and make it public.
      </p>
    </PlainPage>
  );
}
