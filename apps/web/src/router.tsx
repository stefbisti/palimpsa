import { Outlet, type RouteObject, ScrollRestoration } from "react-router";
import { About } from "@/routes/about";
import { Crash } from "@/routes/crash";
import { NotFound } from "@/routes/not-found";

/** Every screen and its address (spec §4.19). */
export const routes: RouteObject[] = [
  {
    element: (
      <>
        <Outlet />
        <ScrollRestoration />
      </>
    ),
    errorElement: <Crash />,
    children: [
      // Until the editor exists.
      { path: "/", element: <About /> },
      { path: "/about", element: <About /> },
      { path: "*", element: <NotFound /> },
    ],
  },
];
