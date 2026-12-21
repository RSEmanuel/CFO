# ¿Mover todo a AWS o seguir con Neon? · diciembre 2026

## Hoy

| Pieza | Dónde vive |
|---|---|
| Portal (Next.js) | Vercel |
| Base de datos | Neon, Postgres serverless. Hay un proyecto o branch de dev y otro de producción. |
| Usuarios y contraseñas | AWS Cognito |

El código se conecta con el driver estándar de Postgres (`@prisma/adapter-pg`), no con uno propio de
Neon. Por eso cambiar de proveedor es técnicamente sencillo: un `pg_dump` y un `pg_restore`.

## Costo mensual estimado para el tamaño actual

Supuestos:
- Base de datos de unos 2 GB, con pocos clientes y uso en horario laboral (~220 horas activas al mes).
- Producción y dev.
- Precios de lista de diciembre de 2026, de fuentes públicas (al final). Son estimaciones, no
  cotizaciones.

| Opción | Cómo se cobra | Estimado al mes (USD) |
|---|---|---|
| **Neon Launch** (probable plan actual) | $0.106 por CU-hora y $0.35 por GB-mes. Se apaga sola sin uso y no tiene mínimo. | **$15 – $25** |
| **Neon Scale** | $0.222 por CU-hora y $0.35 por GB-mes. Incluye el reporte SOC 2 de Neon, HIPAA, lista de IPs permitidas y red privada. | **$30 – $50** |
| **AWS RDS Postgres** db.t4g.small, una zona | $0.032/h (~$23) más disco gp3 a $0.115/GB, más un micro para dev (~$12). | $40 – $45 |
| **AWS RDS Postgres** Multi-AZ (alta disponibilidad) | Instancia y disco al doble (~$47 más disco), más dev. | $65 – $75 |
| RDS + RDS Proxy | Vercel abre muchas conexiones cortas y RDS necesita un pooler (~$22 más). | +$22 |
| **AWS Aurora Serverless v2** | $0.12 por ACU-hora. Puede apagarse (0 ACU), pero tarda ~15 s en despertar. Con 0.5 ACU siempre encendido son ~$44. | $50 – $60 |
| Hosting: Vercel Pro | $20 por usuario que despliega. | $20 |
| Hosting: AWS Amplify | Por uso: build, GB servido y peticiones SSR. Sin costo por usuario. | $5 – $15 |

Para Cifra hoy, **mover todo a AWS no ahorra dinero.** La base cuesta igual o más ($40–100 contra
$15–50), y lo único que baja es el hosting (unos $10–15 al mes).

## Lo que no se ve en la tabla

- **Trabajo de operación.** Con RDS ustedes configuran respaldos, versiones, alarmas, red (VPC, grupos de
  seguridad) y el pooler. Neon trae respaldos con restauración a un punto en el tiempo, branches para
  probar y escala sola.
- **Seguridad de red.** Vercel no tiene IPs fijas (salvo en el plan Enterprise), así que un RDS tendría
  que quedar expuesto a internet con contraseña y TLS. Es la misma situación que con Neon hoy.
  Juntar todo en una red privada de AWS solo tiene sentido si el portal también se va a AWS.
- **Créditos.** Si Data Frontier califica para AWS Activate (créditos para startups), AWS puede salir
  gratis un tiempo. Vale la pena solicitarlo, sin depender de eso.

## Recomendación

**Seguir con Neon + Vercel**, y subir producción a **Neon Scale** antes de cargar la contabilidad real
de más clientes. Son unos $15–25 más al mes y dan:
1. El reporte SOC 2 Type 2 de Neon, para responder cuestionarios de seguridad de clientes grandes.
2. Lista de IPs permitidas y red privada, por si después el portal se mueve.
3. Más días de historial para restaurar la base a cualquier momento.

**Cuándo sí conviene AWS:**
- Un cliente o un contrato exige que los datos vivan en México. AWS tiene región en Querétaro
  (`mx-central-1`); revisar si Neon la ofrece.
- Un cliente exige todo dentro de una sola cuenta de AWS, con red privada.
- Obtienen créditos de AWS Activate que cubran el costo.

Llegado ese momento, el cambio es de días: crear el RDS, copiar con `pg_dump`/`pg_restore`, cambiar
`DATABASE_URL` en Vercel y probar en dev.

## Pendientes en Neon (requieren tu «sí» porque tocan producción)

- Que el portal use un usuario de base con permisos mínimos: leer y escribir datos, sin crear ni borrar
  tablas. Las migraciones van con otro usuario.
- Revisar cuántos días guarda el historial para restaurar, y activar branches protegidos en producción.
- Rotar la contraseña de producción y guardarla solo en Vercel.

## Fuentes

- [Neon: planes](https://neon.com/docs/introduction/plans) · [Neon: precios](https://neon.com/pricing) ·
  [Neon: cumplimiento](https://neon.com/docs/security/compliance) · [Neon: IP Allow](https://neon.com/docs/introduction/ip-allow)
- [AWS RDS for PostgreSQL: precios](https://aws.amazon.com/rds/postgresql/pricing/) ·
  [Bytebase: db.t4g.small](https://www.bytebase.com/dbcost/rds/instance/db.t4g.small/) ·
  [Ownkube: precios de RDS explicados](https://ownkube.io/compare/aws-rds-pricing-explained)
- [Aurora Serverless v2: $0.12 por ACU-hora](https://costanalyst.ai/blog/aurora-serverless-v2-pricing) ·
  [Bytebase: comparativo de Postgres administrado](https://www.bytebase.com/blog/postgres-hosting-options-pricing-comparison/)
- [AWS Amplify vs Vercel, precios 2026](https://www.qovery.com/blog/aws-amplify-vs-vercel-pricing-production-2026) ·
  [Vercel vs Amplify para Next.js](https://u11d.com/blog/vercel-vs-aws-amplify-pricing-nextjs/)
