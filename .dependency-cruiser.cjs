/** Which folders may import which. @type {import("dependency-cruiser").IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: "not-to-unresolvable",
      comment:
        "An import this check can't follow would slip past every rule below.",
      severity: "error",
      from: {},
      to: { couldNotResolve: true },
    },
    {
      name: "no-circular",
      comment:
        "Files that import each other in a circle can't be understood or changed one at a time.",
      severity: "error",
      from: {},
      to: { circular: true },
    },
    {
      name: "web-not-to-server",
      comment:
        "The web app reaches the server only through its API. Share code in packages/shared.",
      severity: "error",
      from: { path: "^apps/web/" },
      to: { path: "^apps/server/" },
    },
    {
      name: "server-not-to-web",
      comment:
        "The server never depends on the web app. Share code in packages/shared.",
      severity: "error",
      from: { path: "^apps/server/" },
      to: { path: "^apps/web/" },
    },
    {
      name: "shared-not-to-apps",
      comment:
        "packages/shared is used by every app, so it can't depend on one.",
      severity: "error",
      from: { path: "^packages/shared/" },
      to: { path: "^apps/" },
    },
    {
      name: "modules-only-through-index",
      comment:
        "Import another module through its index.ts, not its inner files.",
      severity: "error",
      from: { path: "^apps/server/src/modules/([^/]+)/" },
      to: {
        path: "^apps/server/src/modules/[^/]+/",
        pathNot: [
          "^apps/server/src/modules/$1/",
          "^apps/server/src/modules/[^/]+/index\\.ts$",
        ],
      },
    },
    {
      name: "entry-points-only-through-index",
      comment:
        "The entry points import a module through its index.ts, not its inner files.",
      severity: "error",
      from: {
        path: "^apps/server/src/",
        pathNot: "^apps/server/src/modules/",
      },
      to: {
        path: "^apps/server/src/modules/[^/]+/",
        pathNot: "^apps/server/src/modules/[^/]+/index\\.ts$",
      },
    },
    {
      name: "plumbing-not-to-modules",
      comment:
        "platform/ and db/ sit below the features, so they can't import from modules/.",
      severity: "error",
      from: { path: "^apps/server/src/(platform|db)/" },
      to: { path: "^apps/server/src/modules/" },
    },
  ],
  options: {
    doNotFollow: { path: ["node_modules", "(^|/)dist/"] },
    exclude: { path: ["^\\.superpowers/"] },
    // Type-only imports count too.
    tsPreCompilationDeps: true,
    // The web app's, because it defines the `@/` alias.
    tsConfig: { fileName: "apps/web/tsconfig.app.json" },
    enhancedResolveOptions: {
      exportsFields: ["exports"],
      conditionNames: ["import", "types", "default"],
    },
  },
};
