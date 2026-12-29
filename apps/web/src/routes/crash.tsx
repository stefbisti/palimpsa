import { PlainPage } from "@/components/plain-page";
import { Button } from "@/components/ui/button";

/** Shown when a screen crashes. It says nothing about the error (§9.3). */
export function Crash() {
  return (
    <PlainPage title="Something went wrong · Palimpsa">
      <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
        Something went wrong
      </h1>
      <p className="mt-4 text-lg">Reload the page to try again.</p>
      <Button
        className="mt-8"
        onClick={() => {
          location.reload();
        }}
      >
        Reload
      </Button>
    </PlainPage>
  );
}
