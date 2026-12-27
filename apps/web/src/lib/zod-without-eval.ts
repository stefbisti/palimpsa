import { z } from "zod";

// Zod can turn schemas into code with `new Function`, which our security policy
// forbids. It decides while a schema is made, so main.tsx imports this first.
z.config({ jitless: true });
