/**
 * Encabezados de seguridad para todo el sitio:
 * - Nadie puede meter Cifra dentro de otro sitio (X-Frame-Options + frame-ancestors).
 * - El navegador no adivina el tipo de archivo (nosniff).
 * - Al salir hacia otro sitio solo se manda el dominio, nunca la dirección completa.
 * - Solo HTTPS durante dos años (HSTS).
 * - Sin cámara, micrófono ni ubicación: Cifra no los usa.
 * - Content-Security-Policy: el navegador solo carga código y datos de Cifra. Si alguien lograra
 *   inyectar un script, no podría mandar la sesión a otro servidor (connect-src 'self').
 * La vista previa del correo de bienvenida usa un iframe con srcDoc y sandbox; no se ve afectada.
 */
const isDev = process.env.NODE_ENV !== "production";
// Las vistas previas de Vercel inyectan su barra de comentarios desde vercel.live.
const vercelPreview = process.env.VERCEL_ENV === "preview" ? " https://vercel.live" : "";

const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  // Next.js mete scripts en línea para hidratar la página; en desarrollo además usa eval.
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}${vercelPreview}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  `connect-src 'self'${isDev ? " ws: wss:" : ""}${vercelPreview}`,
  "media-src 'self' blob:",
  "worker-src 'self' blob:",
  `frame-src 'self'${vercelPreview}`,
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

const SECURITY_HEADERS = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: CONTENT_SECURITY_POLICY },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // No anunciar «X-Powered-By: Next.js»: no le regala a nadie la versión del framework.
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS }];
  },
};

export default nextConfig;
