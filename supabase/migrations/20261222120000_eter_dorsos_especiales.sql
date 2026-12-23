-- =============================================================================
-- Reversos «especiales» (imagen predefinida, pensados para vender): amplía el rango que admite eter.profiles.dorso.
--
-- Antes: 0-4 (los 5 patrones dibujados en código). Ahora: 0-4 y 100-999. Los patrones no cambian; los especiales usan ids 100+ (ver
-- src/online/dorsos/dorsos.ts, ID_MIN_ESPECIAL / ID_MAX_ESPECIAL; una prueba vigila que ambos coincidan).
--
-- ORDEN SEGURO: aplicar esta migración ANTES de desplegar un cliente que ofrezca un dorso especial. Es ampliar un CHECK: no toca filas
-- existentes y se puede revertir volviendo a `between 0 and 4` (mientras nadie haya elegido un especial).
--
-- NO está aplicada en producción: con el catálogo de especiales vacío no hace falta. Se aplica el día que llegue el primer dorso real.
--
-- Esto NO verifica que el jugador TENGA el dorso (eso es la fase de cobro: tabla de propiedad + webhook). Hoy un especial de tienda no
-- se ofrece en el selector, pero un cliente manipulado podría escribirse el id en su perfil; el único daño es cosmético.
-- =============================================================================

alter table eter.profiles drop constraint if exists profiles_dorso_rango;

alter table eter.profiles
  add constraint profiles_dorso_rango check (dorso between 0 and 4 or dorso between 100 and 999);
