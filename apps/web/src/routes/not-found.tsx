import { Link } from "react-router";
import { PlainPage } from "@/components/plain-page";
import { buttonVariants } from "@/components/ui/button";

/** For every address that has no screen. */
export function NotFound() {
  return (
    <PlainPage title="Not found · Palimpsa">
      <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
        Not found
      </h1>
      <p className="mt-4 text-lg">There&apos;s nothing at this address.</p>
      <Link to="/" className={buttonVariants({ className: "mt-8" })}>
        Go to Palimpsa
      </Link>
    </PlainPage>
  );
}
