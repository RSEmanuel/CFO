# Auditoría de seguridad del portal · diciembre 2026

Revisión del código de la rama `dev` (21-dic-2026): autenticación, separación entre empresas, rutas de
API, carga de archivos, exportaciones, encabezados HTTP, secretos y dependencias. No se tocó la base de
producción ni la configuración de Cognito.

## Corregido

| # | Hallazgo | Riesgo | Arreglo |
|---|---|---|---|
| 1 | Next.js 14.2 ya no recibe parches: 26 avisos, 3 críticos (ejecución remota en el optimizador de imágenes) y varias caídas por Server Components. | Crítico | Next.js 15.5.31. Único ajuste: el contexto de ruta en `withAuth`. |
| 2 | Sin Content-Security-Policy completa, HSTS ni Permissions-Policy; el servidor anunciaba `X-Powered-By: Next.js`. Los tokens viven en `localStorage`, así que un script inyectado podría mandarlos a otro servidor. | Alto | CSP con `connect-src 'self'` (la sesión no puede salir a otro dominio), HSTS de 2 años, Permissions-Policy y sin `X-Powered-By`. |
| 3 | Exportar a CSV no neutralizaba textos que empiezan con `= + - @`. Un nombre de cliente o de cuenta en un archivo subido podía ejecutarse como fórmula en Excel. | Medio | Esos textos llevan apóstrofo al inicio. Hay prueba en `src/services/tableExport.test.ts`. |
| 4 | Dependencias con parches disponibles sin cambio mayor (zod, prisma y otras internas). | Medio | `npm audit fix`. |
| 5 | Cualquier usuario podía registrar en la bitácora errores marcados «del servidor». | Bajo | El navegador solo reporta `source: "client"`. |
| 6 | `/api/auth/refresh` pedía un access token vigente, y se llama justo cuando ya venció: la sesión se cerraba en vez de renovarse. | Funcional | Ruta pública: la valida Cognito con el refresh token. |
| 7 | Los tokens de sesión vivían en `localStorage`, al alcance de cualquier script de la página. | Alto | Cookies `httpOnly`, `Secure` en producción y `SameSite=Strict`: `cifra_at` solo viaja a `/api` y `cifra_rt` solo a `/api/auth`. El navegador ya no ve ningún token. Cerrar sesión las borra (`/api/auth/logout`). |
| 8 | El `middleware.ts` estaba en la raíz y Next.js solo lo carga desde `src/`: nunca corría. No había exposición porque cada ruta valida con `withAuth`. | Medio | Movido a `src/middleware.ts`. Ahora rechaza antes de llegar a la ruta las llamadas sin sesión (401) y las que cambian datos desde otro dominio (403, protección CSRF). |
| 9 | Una sesión abierta en una computadora compartida seguía viva indefinidamente. | Medio | Cierre automático tras 30 minutos sin actividad. |

## Revisado sin hallazgos

- **Separación entre empresas.** Las 43 rutas de API pasan por `withAuth`, y las de datos usan
  `resolveScopedTenantId` o `assertTenantAccess`. Probado: un usuario de solo consulta que pide otra
  empresa recibe 403, y también recibe 403 en Ingesta y en Usuarios.
- **Roles.** Ingesta, administración de usuarios, bitácora y panel de errores están limitados a ADMIN y
  CFO_PARTNER. Nadie se cambia el rol a sí mismo, y un socio no administra a un admin.
- **Inyección SQL.** No hay SQL armado a mano: solo Prisma y un `SELECT 1` fijo.
- **XSS.** El único `dangerouslySetInnerHTML` es el script fijo del tema. La vista previa del correo usa
  un iframe con `sandbox`.
- **Modo desarrollo.** El acceso sin Cognito se apaga por diseño con `NODE_ENV=production`, que es como
  corre todo despliegue de Vercel.
- **Secretos.** No hay `.env` ni credenciales en el repositorio ni en su historial.

## Riesgo residual (sin arreglo en código hoy)

- **Sin segundo factor (MFA).** Una contraseña robada basta para entrar. Activarlo es un cambio en Cognito
  y requiere tu «sí».
- **Usuario de base con todos los permisos.** El portal se conecta con el mismo usuario que corre las
  migraciones. Ver `docs/infraestructura-neon-vs-aws.md`; toca producción y requiere tu «sí».
- **Sin revisión automática de dependencias.** Proponemos Dependabot y CodeQL en GitHub.
- **Avisos de `npm audit` que no aplican aquí:**
  - `exceljs` (unzipper, archiver, uuid): solo lee y escribe en memoria, nunca extrae a disco.
  - `prisma` CLI: solo corre al construir.
  - `postcss` dentro de Next: solo procesa nuestro CSS.
  - `next-intl`: no usamos su middleware ni su precompilado.
- **Usuarios de solo consulta.** Pueden guardar o borrar los supuestos de presupuesto de su propia
  empresa (`/api/metrics/budget-assumptions`). No afecta a otras empresas. Es decisión de producto si
  deben poder hacerlo.
