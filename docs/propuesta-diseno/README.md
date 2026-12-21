# Propuesta de diseño: gráficos y portal más limpios (inspirada en Monthly)

Estado: **maqueta para aprobación. No está programada.**

- `propuesta-graficos.png`: la maqueta renderizada.
- `propuesta-graficos-titillium.png`: la misma maqueta con Titillium Web en todo el portal (abrir `maqueta.html#titillium`).
  Sus dígitos miden lo mismo de ancho, así que las cifras se alinean igual que con Manrope.
- `maqueta-metricas.html` y `propuesta-metricas(-titillium).png`: la pantalla «Salud financiera» (antes Métricas financieras)
  con el estilo nuevo y pestañas Tus favoritas · Ganancia · Rendimiento · Aprovechamiento · Caja · Deuda · Crecimiento (tarjeta horizontal con ícono, sin fondos verde, ámbar ni rojo por categoría). Cifras de ejemplo.
- `maqueta.html`: su fuente, ECharts y Manrope, con rutas locales de la sesión que la creó.
- `referencia-monthly/`: capturas de Monthly que compartió el dueño como referencia, incluida la fuente.

## Qué propone (sin cambiar el tipo de ninguna gráfica ni los textos)

1. Sin eje Y ni cuadrícula. El valor va sobre cada barra o punto y las unidades se dicen una vez en el
   subtítulo. Solo queda la línea base.
2. Barras con esquinas redondeadas, más anchas. El año pasado va en cobalto claro, este año en cobalto
   sólido, y el mes seleccionado en cobalto pleno.
3. «Ingresos vs costos»: el ingreso pasa a cobalto y el costo a grafito, en lugar de verde y rojo.
   Verde, ámbar y rojo son solo para estado (AGENTS.md). Se conservan las etiquetas por punto: el dueño
   ya rechazó quitarlas.
4. Encabezado de tarjeta: ícono, título en negritas, «| subtítulo» y una línea con periodo y unidades.
5. Portal: menú lateral con fondo cobalto muy claro (no oscuro), un ícono en cada opción (los mismos
   que ya usa el portal) y la opción elegida en blanco con barra cobalto. Agrupado (Tableros · Centro de
   datos · Administración), pestañas tipo botón, KPIs con la cifra a la derecha y el cambio en una píldora.
6. Fuente: Monthly parece usar Titillium Web en títulos (sin confirmar). La maqueta compara Manrope
   (actual, decisión del 2026-12-21) con Titillium Web. Cambiarla exige actualizar AGENTS.md y
   CLAUDE.md.

## Reglas
- Colores siempre con las variables de `tokens/cifra.tokens.css`.
- Toda cifra con `tabular-nums`.
- Primero el visto bueno del dueño, luego programar.
