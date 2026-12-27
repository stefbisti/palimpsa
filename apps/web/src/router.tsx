import type { RouteObject } from "react-router";
import { About } from "@/routes/about";
import { NotFound } from "@/routes/not-found";

/** Every screen and its address (spec §4.19). */
export const routes: RouteObject[] = [
  // Until the editor exists.
  { path: "/", element: <About /> },
  { path: "/about", element: <About /> },
  { path: "*", element: <NotFound /> },
];
