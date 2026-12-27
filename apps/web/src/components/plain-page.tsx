import type { ReactNode } from "react";

/** A page of text: the name on top, the content, and a footer at the bottom. */
export function PlainPage({
  title,
  footer,
  children,
}: {
  title: string;
  footer?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-5xl flex-col px-6 sm:px-10">
      <title>{title}</title>
      <header className="pt-6 text-lg font-semibold text-primary sm:pt-10">
        Palimpsa
      </header>
      <main className="flex-1 py-20 sm:py-32">{children}</main>
      <footer className="min-h-16 text-sm wrap-anywhere text-muted-foreground">
        {footer}
      </footer>
    </div>
  );
}
