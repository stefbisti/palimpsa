---
name: new-screen
description: Use when adding or changing a screen, a route or a component of the web app
---

# Add a screen

Copy the pattern of the reference: [`routes/about.tsx`](../../../apps/web/src/routes/about.tsx), with its address in [`router.tsx`](../../../apps/web/src/router.tsx) and its test in [`tests/about.test.tsx`](../../../apps/web/tests/about.test.tsx).

## Steps

1. **Address.** Take it from §4.19 of the spec. If it isn't there, ask a founder.
2. **Shared package.** Run `pnpm --filter @palimpsa/shared build`, also after each change in `packages/shared`: the web app imports the built files.
3. **Failing test.** In `apps/web/tests/<screen>.test.tsx`, open the address with `openScreen` and set the server's answer with `serverAnswers` or `serverIsDown`, from [`tests/helpers/screen.tsx`](../../../apps/web/tests/helpers/screen.tsx). Find things as a visitor does, by role and text. Cover every state below. To test a failed request, first wait until the query has failed, or the test passes before anything happened. Watch it fail with `pnpm exec vitest run --project web <screen>`.
4. **Screen.** One file per screen in `apps/web/src/routes/`. It sets its own `<title>`, `Screen · Palimpsa`. Use `PlainPage` for a page of text. Use the `impeccable` skill for the layout.
5. **Route.** Add it to the `children` in `router.tsx`, above `*`. There it also gets the crash screen, and opens at the top.
6. **Reserved name.** Once `packages/shared` has the list of reserved names (§4.3), add a new top-level address to it, or someone could claim it as a note or username.
7. **Look at it** in a real browser, at 390 and 1440 pixels wide, with the server running and stopped (below). Nothing may scroll sideways, and everything must work with the keyboard.
8. **Check.** Run `pnpm check`.

## Data

Get it with `apiGet(path, schema)` inside `useQuery`, with the schema from `packages/shared`. Never call `fetch` in a screen. For a missing endpoint, use the `new-endpoint` skill first.

`apiGet` only ever throws an `ApiError`. Decide on its `code`, never on a message: it is the server's own, `unreachable` (the server or the connection is down) or `invalid_response`.

```tsx
const thing = useQuery({
  queryKey: ["thing"],
  queryFn: () => apiGet("/api/v1/thing", thingResponseSchema),
});

// Also when the thing was on screen and is then deleted or made private: the
// app's queries forget their data at `not_found`.
if (thing.error?.code === "not_found") return <NotFound />;

return (
  <PlainPage title={`${thing.data?.title ?? "Thing"} · Palimpsa`}>
    {/* Data before other errors: it stays on screen when the server is down. */}
    {thing.data ? (
      <h1>{thing.data.title}</h1>
    ) : thing.error ? (
      <p>…</p>
    ) : (
      <p>Loading…</p>
    )}
  </PlainPage>
);
```

- Don't use `initialData`: it comes back after `not_found`.
- If an endpoint can take access away with a code other than `not_found`, make `lib/query-client.ts` forget the data for that code too, with a test, and handle it before the data.

## States

Decide what each screen shows in all four, and test them:

- **Loading:** the page's frame is already there, and nothing jumps when the data arrives.
- **Error:** say what went wrong and what to do. Test that `not_found` replaces data that was already on screen. A screen without data goes back to loading whenever the query asks again, such as when the window regains focus. If the page works without the data, as About does without its version, leave it out quietly. A refusal from the server arrives at once. When the server can't be reached, `useQuery` tries again three times, for about 7 seconds, before it reports an error.
- **Empty:** say what will be here and how to start.
- **Data:** also with very long and very short text.

Words that the spec doesn't give are a founder's choice: ask.

## Components

- shadcn/ui components go in `components/ui/`. Copy one in by hand from ui.shadcn.com, only when a screen needs it, and remove its `dark:` classes: the app is always light. A new runtime dependency needs a reason in the pull request.
- Add variants to the existing `Button` instead of a second button. A link that looks like a button is a `Link` with `buttonVariants()`.
- Never use shadcn's `outline-none`: it hides keyboard focus in high-contrast mode. Use `focus-visible:outline-hidden`.
- Use the colours named in `styles.css`, never a colour of your own.

## The security policy

It blocks inline scripts, inline `<style>` and `style="…"` in HTML, `eval`, `data:` addresses and anything from another site, including fonts. `tests/build.test.ts` checks the built page. Imports from our own code start with `@/`.

## Run it

In two terminals, after building the shared package (step 2):

```bash
pnpm exec tsx apps/server/src/app.ts
pnpm --filter @palimpsa/web dev
```

Then open `http://localhost:5173`. Vite passes `/api` on to the server.
