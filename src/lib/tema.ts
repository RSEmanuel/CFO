/**
 * El portal (shell autenticado, login) se pinta solo en claro: sus colores Tailwind no tienen
 * modo oscuro automático. Los tokens de Cifra sí siguen `prefers-color-scheme`, así que sin
 * este candado una computadora en modo oscuro mezclaba tarjetas blancas con halos y recuadros
 * oscuros en las gráficas. La landing de marketing sí acompaña el tema del sistema.
 */
export const RUTAS_CON_TEMA_DEL_SISTEMA = ["/landing"] as const;

export function usaTemaDelSistema(pathname: string): boolean {
  return RUTAS_CON_TEMA_DEL_SISTEMA.some((ruta) => pathname === ruta || pathname.startsWith(`${ruta}/`));
}

/** Script que corre antes de la primera pintura, para que no parpadee el tema oscuro. */
export const SCRIPT_TEMA_CLARO = `(function(){try{var p=location.pathname;if(!(${JSON.stringify(
  RUTAS_CON_TEMA_DEL_SISTEMA,
)}).some(function(r){return p===r||p.indexOf(r+"/")===0})){document.documentElement.setAttribute("data-theme","light")}}catch(e){}})();`;
