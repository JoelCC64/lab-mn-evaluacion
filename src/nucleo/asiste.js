// Cambio interno de paralelo: un estudiante de uno de mis cursos asiste a las clases de otro de mis paralelos (misma
// metodología) sin cambiar la nómina, y sus notas se siguen registrando en su paralelo. Se guarda en su ficha como
// `asiste: { paralelo, desde, hasta, fecha }` (fechas «AAAA-MM-DD»; `hasta` es el día en que vuelve, o null).
// Funciones puras: qué actividades hace allá y cuál de aquí corresponde a cada una.
//
// Regla: conserva las actividades de su paralelo, ni más ni menos que su grupo (si no, habría que reajustar los pesos
// de sus notas). Allá solo hace las que su paralelo también tiene ese día; lo demás sigue como en su paralelo.
import { eventoBase } from './grupos.js';

/** ¿La fecha («AAAA-MM-DD») cae en el periodo del cambio (desde incluido, hasta excluido)? */
export const enPeriodo = (asiste, fecha) => fecha >= asiste.desde && (!asiste.hasta || fecha < asiste.hasta);

/** ¿Tiene un cambio interno vigente o pasado hacia otro paralelo? */
export const asisteEnOtro = (e) => Boolean(e?.asiste?.paralelo && e.asiste.paralelo !== e.curso);

/**
 * Plan del cambio: { enOtro: Set de ids de eventos de allá donde aparece, delegados: Map(id de aquí → id de allá),
 * enSuParalelo: Set de ids de sesiones con nota de aquí, en el periodo, que aún debe hacer aquí }.
 * Hace allá una actividad (mismo código) cuando las dos sesiones, la de allá y la de su paralelo, caen en el periodo y se
 * dictan, y aquí aún no se le registró asistencia (lo ya registrado se queda). Si su paralelo no la tiene (feriado, o no
 * está en su cronograma), tampoco la hace allá: así no suma actividades. Si allá no se puede (ya pasó antes del cambio
 * o es feriado allá), la hace en su paralelo: va en `enSuParalelo`. Un TC sigue a su práctica.
 * `registrados`: ids de los eventos de aquí donde ya tiene asistencia.
 */
export function planDelCambio(asiste, eventosPropios, eventosOtro, registrados = new Set()) {
  const propios = new Map(eventosPropios.map((e) => [e.codigo, e]));
  const enOtro = new Set();
  const delegados = new Map();
  const esSesion = (e, eventos) => eventoBase(e, eventos) === e;
  const vaAlla = (h) => {
    const o = propios.get(h.codigo);
    if (!o) return false;
    const base = eventoBase(h, eventosOtro);
    if (base !== h) return enOtro.has(base.id);
    if (h.estado !== 'normal' || !enPeriodo(asiste, h.fecha)) return false;
    const ob = eventoBase(o, eventosPropios);
    return ob.estado === 'normal' && enPeriodo(asiste, ob.fecha) && !registrados.has(ob.id);
  };
  // Primero las sesiones; después los TC, que siguen a su práctica.
  for (const h of [...eventosOtro.filter((e) => esSesion(e, eventosOtro)), ...eventosOtro.filter((e) => !esSesion(e, eventosOtro))]) {
    if (!vaAlla(h)) continue;
    enOtro.add(h.id);
    delegados.set(propios.get(h.codigo).id, h.id);
  }
  const enSuParalelo = new Set(eventosPropios
    .filter((o) => esSesion(o, eventosPropios) && o.con_nota && o.estado === 'normal' && enPeriodo(asiste, o.fecha)
      && !delegados.has(o.id) && !registrados.has(o.id))
    .map((o) => o.id));
  return { enOtro, delegados, enSuParalelo };
}
