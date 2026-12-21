import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // `prisma generate` (parte de `npm run build`) no se conecta a la base, así que no exige DATABASE_URL:
    // las vistas previas de Vercel no la tienen y la compilación fallaba. migrate y db sí la siguen pidiendo.
    url: process.env.DATABASE_URL,
    // Solo `prisma migrate dev` usa la base sombra; el build y los despliegues no la necesitan.
    shadowDatabaseUrl: process.env.SHADOW_DATABASE_URL || undefined,
  },
});
