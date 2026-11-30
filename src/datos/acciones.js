// Escrituras de la clase: cada toque guarda su fila de inmediato (no hay botón «guardar»).
// `grupos` es el Map estudiante → grupo resuelto para el evento (gruposDelEvento); con él se crea la
// instantánea de grupos la primera vez que se registra algo de grupo en el evento.
import { ahoraISO, TABLAS_DE_EVENTO } from '../db.js';
import { idVisitante } from '../nucleo/visitantes.js';

// ---------- Grupos ----------

/** Crea la instantánea de grupos del evento si aún no existe (dentro de una transacción). */
export async function asegurarInstantanea(db, evento, grupos, ahora = ahoraISO()) {
  await db.transaction('rw', db.grupos_evento, async () => {
    if (await db.grupos_evento.where('evento').equals(evento).count()) return;
    await db.grupos_evento.bulkPut([...grupos].map(([estudiante, grupo]) => ({ evento, estudiante, grupo: grupo ?? null, fecha: ahora })));
  });
}

/** Mueve a un estudiante a otro grupo (o a «sin grupo» con null). El cambio pasa a los eventos siguientes. */
export async function moverEstudiante(db, evento, grupos, estudiante, grupo, ahora = ahoraISO()) {
  await asegurarInstantanea(db, evento, grupos, ahora);
  await db.grupos_evento.put({ evento, estudiante, grupo: grupo ?? null, fecha: ahora });
}

/**
 * Elimina un grupo del evento (por ejemplo, llegaron menos estudiantes y se rehacen los grupos). Quien faltó («no vino» o
 * «salió») queda sin grupo; los demás integrantes pasan a `destino` (un número de grupo o null = sin grupo). Se borra
 * lo registrado del grupo: puntajes, etiquetas, pase y firma, notas y feedback; en los TC de esta práctica, las
 * entregas del grupo, y en el taller siguiente, la retroalimentación dada. Los cambios de grupo pasan a los eventos
 * siguientes como cualquier otro. No se puede con el pase cerrado (hay que reabrirlo). `tcs` y `talleres` salen de
 * resumenEliminarGrupo.
 */
export async function eliminarGrupo(db, evento, grupos, grupo, { destino = null, tcs = [], talleres = [] } = {}, ahora = ahoraISO()) {
  if ((await db.pases.get(evento))?.cerrado) throw new Error('El pase está cerrado: reábrelo antes de eliminar un grupo.');
  if (destino !== null && String(destino) === String(grupo)) throw new Error('El destino no puede ser el mismo grupo.');
  await asegurarInstantanea(db, evento, grupos, ahora);
  const tablas = [db.grupos_evento, db.asistencia, db.puntajes, db.etiquetas, db.revisiones_grupo, db.notas, db.feedback, db.trabajos_casa, db.retroalimentaciones];
  await db.transaction('rw', tablas, async () => {
    for (const [estudiante, g] of grupos) {
      if (g !== grupo) continue;
      const asis = await db.asistencia.get([evento, estudiante]);
      const falto = ['no_vino', 'salio'].includes(asis?.estado);
      await db.grupos_evento.put({ evento, estudiante, grupo: falto ? null : (destino ?? null), fecha: ahora });
    }
    await db.puntajes.where('evento').equals(evento).filter((f) => f.grupo === grupo).delete();
    await db.etiquetas.where('evento').equals(evento).filter((f) => f.grupo === grupo).delete();
    await db.revisiones_grupo.delete([evento, grupo]);
    for (const ev of [evento, ...tcs]) {
      await db.notas.where('evento').equals(ev).filter((f) => f.unidad === 'grupo' && String(f.unidad_id) === String(grupo)).delete();
      await db.feedback.where('evento').equals(ev).filter((f) => f.unidad === 'grupo' && String(f.unidad_id) === String(grupo)).delete();
    }
    for (const ev of tcs) await db.trabajos_casa.where('evento').equals(ev).filter((f) => f.unidad === 'grupo' && String(f.unidad_id) === String(grupo)).delete();
    for (const ev of talleres) await db.retroalimentaciones.delete([ev, grupo]);
  });
}

// ---------- Décimas de premio ----------

/**
 * Premia con `valor` décimas (múltiplo de 0.1) a cada uno de los `estudiantes` por responder una pregunta compleja en el
 * evento. Es una fila por estudiante; las de un mismo premio comparten `lote` (un premio de grupo se quita de una vez).
 * Cada premio da un bono a la nota del bimestre (ver `bonoDecimas`). `unidad`: 'grupo' o
 * 'estudiante'; `grupo`: el grupo donde se ganaron (solo informativo). Devuelve el lote.
 */
export async function otorgarDecimas(db, evento, estudiantes, { valor, motivo = null, unidad = 'estudiante', grupo = null }, ahora = ahoraISO()) {
  const v = Number(valor);
  if (!(v > 0 && v <= 10) || Math.abs(v * 10 - Math.round(v * 10)) > 1e-9) throw new Error('Las décimas van de 0.1 en 0.1 (por ejemplo, 0.1, 0.2, 0.5).');
  const ids = [...new Set(estudiantes)];
  if (!ids.length) throw new Error('No hay a quién darle las décimas (nadie presente en el grupo).');
  const lote = `${ahora}-${Math.random().toString(36).slice(2, 7)}`;
  await db.decimas.bulkPut(ids.map((estudiante) => ({
    evento, id: `${lote}|${estudiante}`, estudiante, valor: Math.round(v * 10) / 10, motivo: limpiar(motivo) || null, lote, unidad, grupo: grupo ?? null, fecha: ahora,
  })));
  return lote;
}

/** Quita un premio completo (todas sus filas) o, con `estudiante`, solo la fila de ese estudiante. */
export async function quitarDecimas(db, evento, lote, estudiante = null) {
  await db.decimas.where('evento').equals(evento).filter((f) => f.lote === lote && (estudiante === null || f.estudiante === estudiante)).delete();
}

// ---------- Evaluación del grupo ----------

export async function guardarPuntaje(db, evento, grupos, grupo, aspecto, valor, ahora = ahoraISO()) {
  await asegurarInstantanea(db, evento, grupos, ahora);
  if (valor === null || valor === undefined) await db.puntajes.delete([evento, grupo, aspecto]);
  else await db.puntajes.put({ evento, grupo, aspecto, valor, fecha: ahora });
}

export async function alternarEtiqueta(db, evento, grupos, grupo, etiqueta, ahora = ahoraISO()) {
  await asegurarInstantanea(db, evento, grupos, ahora);
  const clave = [evento, grupo, etiqueta];
  if (await db.etiquetas.get(clave)) await db.etiquetas.delete(clave);
  else await db.etiquetas.put({ evento, grupo, etiqueta, fecha: ahora });
}

/** Nota del profesor (escrita o dictada) de un grupo o de un estudiante. Vacía = se borra. */
export async function guardarNotaProfesor(db, evento, unidad, unidadId, texto, ahora = ahoraISO()) {
  const limpio = String(texto ?? '').trim();
  if (!limpio) await db.notas.delete([evento, unidad, String(unidadId)]);
  else await db.notas.put({ evento, unidad, unidad_id: String(unidadId), texto: limpio, fecha: ahora });
}

/** Verificado (pase del grupo), trabajo firmado y penalización total con motivo. */
export async function revisarGrupo(db, evento, grupos, grupo, cambios, ahora = ahoraISO()) {
  await asegurarInstantanea(db, evento, grupos, ahora);
  await db.transaction('rw', db.revisiones_grupo, async () => {
    const actual = (await db.revisiones_grupo.get([evento, grupo])) ?? {
      evento, grupo, verificado: false, trabajo_firmado: false, penalizacion_total: false, motivo_penalizacion: null,
    };
    await db.revisiones_grupo.put({ ...actual, ...cambios, fecha: ahora });
  });
}

/**
 * Nota fijada de un grupo, con decimales, en las unidades de la actividad (sobre 10 en una práctica; sobre el máximo de la
 * escala en un taller). Manda sobre la de la rúbrica, que se conserva. `valor` = null la quita. El valor se redondea a
 * centésimas y debe estar entre 0 y `tope`.
 */
export async function fijarNotaGrupo(db, evento, grupos, grupo, valor, tope, ahora = ahoraISO()) {
  if (valor !== null && valor !== undefined) {
    if (typeof valor !== 'number' || !Number.isFinite(valor) || valor < 0 || valor > tope) throw new Error(`La nota debe estar entre 0 y ${tope}`);
    valor = Math.round(valor * 100) / 100;
  }
  if (valor === null || valor === undefined) {
    const actual = await db.revisiones_grupo.get([evento, grupo]);
    if (actual && actual.nota_fijada !== undefined) {
      const { nota_fijada, ...resto } = actual;
      await db.revisiones_grupo.put({ ...resto, fecha: ahora });
    }
    return;
  }
  await revisarGrupo(db, evento, grupos, grupo, { nota_fijada: valor }, ahora);
}

// ---------- Asistencia (pase final) ----------

/** Estado de asistencia de un estudiante (presente, no_vino, salio, se_retiro_antes; null = sin registro). */
export async function marcarAsistencia(db, evento, grupos, estudiante, estado, motivo = null, ahora = ahoraISO()) {
  if (grupos) await asegurarInstantanea(db, evento, grupos, ahora);
  await db.transaction('rw', db.asistencia, async () => {
    const actual = (await db.asistencia.get([evento, estudiante])) ?? { evento, estudiante, observacion: null };
    await db.asistencia.put({ ...actual, estado, motivo: estado === 'presente' ? null : motivo, fecha: ahora });
  });
}

/**
 * Taller: el estudiante está en clase pero no hizo el coloquio (requisito de ingreso). Su asistencia no cambia, pero el
 * taller queda sin nota (0). `sin` falso lo quita. Es un dato aparte del estado de asistencia (asistencia y cumplimiento).
 */
export async function marcarSinColoquio(db, evento, grupos, estudiante, sin = true, ahora = ahoraISO()) {
  if (grupos) await asegurarInstantanea(db, evento, grupos, ahora);
  await db.transaction('rw', db.asistencia, async () => {
    // Quien no tenía fila en el pase y se marca «sin coloquio» estuvo en clase: queda presente.
    const actual = (await db.asistencia.get([evento, estudiante])) ?? { evento, estudiante, estado: sin ? 'presente' : null, motivo: null, observacion: null };
    const { sin_coloquio: _anterior, ...resto } = actual;
    await db.asistencia.put({ ...resto, ...(sin ? { sin_coloquio: true } : {}), fecha: ahora });
  });
}

/** Observación del estudiante en el evento (no cambia la nota por sí sola). */
export async function guardarObservacion(db, evento, estudiante, texto, ahora = ahoraISO()) {
  await db.transaction('rw', db.asistencia, async () => {
    const actual = (await db.asistencia.get([evento, estudiante])) ?? { evento, estudiante, estado: null, motivo: null };
    await db.asistencia.put({ ...actual, observacion: String(texto ?? '').trim() || null, fecha: ahora });
  });
}

/**
 * Cierra el pase: quien está en un grupo y no tiene registro queda presente; quien no quedó en
 * ningún grupo queda como «no vino» con el motivo indicado. Devuelve cuántos de cada uno.
 */
export async function cerrarPase(db, evento, grupos, motivoSinGrupo, ahora = ahoraISO()) {
  const conteo = { presentes: 0, sin_grupo: 0, ya_registrados: 0 };
  await db.transaction('rw', db.grupos_evento, db.asistencia, db.pases, async () => {
    await asegurarInstantanea(db, evento, grupos, ahora);
    const filas = new Map((await db.asistencia.where('evento').equals(evento).toArray()).map((f) => [f.estudiante, f]));
    const nuevas = [];
    for (const [estudiante, grupo] of grupos) {
      const f = filas.get(estudiante);
      if (f?.estado) { conteo.ya_registrados += 1; continue; }
      const sinGrupo = grupo === null || grupo === undefined;
      nuevas.push({
        ...(f ?? { evento, estudiante, observacion: null }),
        estado: sinGrupo ? 'no_vino' : 'presente',
        motivo: sinGrupo ? motivoSinGrupo : null,
        fecha: ahora,
      });
      conteo[sinGrupo ? 'sin_grupo' : 'presentes'] += 1;
    }
    if (nuevas.length) await db.asistencia.bulkPut(nuevas);
    await db.pases.put({ evento, cerrado: true, cerrado_en: ahora });
  });
  return conteo;
}

/** Reabre el pase para corregirlo (conserva lo registrado). */
export async function reabrirPase(db, evento, ahora = ahoraISO()) {
  const actual = (await db.pases.get(evento)) ?? { evento };
  await db.pases.put({ ...actual, cerrado: false, reabierto_en: ahora });
}

// ---------- Revisión del preparatorio en la puerta ----------

export async function marcarRevisionPreparatorio(db, evento, revisada, ahora = ahoraISO()) {
  await db.revision_preparatorio.put({ evento, revisada: Boolean(revisada), fecha: ahora });
}

/**
 * Novedad de la revisión en la puerta: nivel (1 incompleto, 0 no lo hizo; null en SQI), «no ingresa»
 * (queda como falta con el motivo del preparatorio) y observación.
 */
export async function guardarNovedad(db, evento, estudiante, { nivel = null, no_ingresa = false, observacion = null }, motivoNoIngresa, ahora = ahoraISO()) {
  await db.transaction('rw', db.novedades_preparatorio, db.asistencia, async () => {
    await db.novedades_preparatorio.put({ evento, estudiante, nivel, no_ingresa: Boolean(no_ingresa), observacion: observacion?.trim() || null, fecha: ahora });
    const a = await db.asistencia.get([evento, estudiante]);
    if (no_ingresa) {
      await db.asistencia.put({ ...(a ?? { evento, estudiante, observacion: null }), estado: 'no_vino', motivo: motivoNoIngresa, fecha: ahora });
    } else if (a?.estado === 'no_vino' && a.motivo === motivoNoIngresa) {
      await db.asistencia.put({ ...a, estado: null, motivo: null, fecha: ahora });
    }
  });
}

export async function borrarNovedad(db, evento, estudiante, motivoNoIngresa, ahora = ahoraISO()) {
  await db.transaction('rw', db.novedades_preparatorio, db.asistencia, async () => {
    await db.novedades_preparatorio.delete([evento, estudiante]);
    const a = await db.asistencia.get([evento, estudiante]);
    if (a?.estado === 'no_vino' && a.motivo === motivoNoIngresa) await db.asistencia.put({ ...a, estado: null, motivo: null, fecha: ahora });
  });
}

// ---------- Control oral ----------

/** Agrega estudiantes sorteados (o elegidos a mano) al control del evento. */
export async function agregarAlControl(db, evento, estudiantes, { manual = false } = {}, ahora = ahoraISO()) {
  await db.transaction('rw', db.controles, async () => {
    const actuales = await db.controles.where('evento').equals(evento).toArray();
    let orden = actuales.reduce((m, c) => Math.max(m, c.orden ?? 0), 0);
    for (const estudiante of estudiantes) {
      if (actuales.some((c) => c.estudiante === estudiante)) continue;
      await db.controles.put({ evento, estudiante, estado: 'sorteado', puntajes: [], aprobado: null, orden: ++orden, manual, fecha: ahora });
    }
  });
}

async function cambiarControl(db, evento, estudiante, f, ahora) {
  await db.transaction('rw', db.controles, async () => {
    const actual = await db.controles.get([evento, estudiante]);
    if (!actual) return;
    await db.controles.put({ ...actual, ...f(actual), fecha: ahora });
  });
}

/** Puntaje de la pregunta `indice` (Clásica, 0/1/2). Con null se quita esa pregunta (y su concepto). */
export async function puntuarPregunta(db, evento, estudiante, indice, puntaje, ahora = ahoraISO()) {
  await cambiarControl(db, evento, estudiante, (c) => {
    const p = [...(c.puntajes ?? [])];
    const k = [...(c.conceptos ?? [])];
    if (puntaje === null || puntaje === undefined) { p.splice(indice, 1); k.splice(indice, 1); } else p[indice] = puntaje;
    const limpios = p.filter((x) => x !== null && x !== undefined);
    return { puntajes: limpios, conceptos: sinNulosAlFinal(k), estado: limpios.length ? 'respondio' : 'sorteado' };
  }, ahora);
}

const sinNulosAlFinal = (xs) => { const k = [...xs]; while (k.length && (k.at(-1) ?? null) === null) k.pop(); return k; };

/**
 * Concepto de la pregunta `indice` del control (opcional; un id de `conceptos_control` de la actividad), para ver
 * los resultados por concepto en las métricas. En SQI hay una sola respuesta: `indice` 0. Con null se quita.
 */
export async function elegirConcepto(db, evento, estudiante, indice, concepto, ahora = ahoraISO()) {
  await cambiarControl(db, evento, estudiante, (c) => {
    const k = [...(c.conceptos ?? [])];
    while (k.length <= indice) k.push(null);
    k[indice] = concepto || null;
    return { conceptos: sinNulosAlFinal(k) };
  }, ahora);
}

/** SQI: aprobado (true), no aprobado (false) o sin responder (null). */
export async function aprobarControl(db, evento, estudiante, aprobado, ahora = ahoraISO()) {
  await cambiarControl(db, evento, estudiante, () => ({ aprobado, estado: aprobado === null ? 'sorteado' : 'respondio' }), ahora);
}

export async function marcarNoEsta(db, evento, estudiante, ahora = ahoraISO()) {
  await cambiarControl(db, evento, estudiante, () => ({ estado: 'no_esta' }), ahora);
}

/** «Salió»: el profesor le pidió salir. Queda como falta en el evento. */
export async function marcarSalio(db, evento, estudiante, motivo, ahora = ahoraISO()) {
  await db.transaction('rw', db.controles, db.asistencia, async () => {
    await cambiarControl(db, evento, estudiante, () => ({ estado: 'salio' }), ahora);
    const a = (await db.asistencia.get([evento, estudiante])) ?? { evento, estudiante, observacion: null };
    await db.asistencia.put({ ...a, estado: 'salio', motivo, fecha: ahora });
  });
}

/** Vuelve a «sorteado» (corrige un «no está» o un «salió» por error). */
export async function volverASorteado(db, evento, estudiante, motivoSalio, ahora = ahoraISO()) {
  await db.transaction('rw', db.controles, db.asistencia, async () => {
    await cambiarControl(db, evento, estudiante, (c) => ({ estado: (c.puntajes?.length || c.aprobado !== null) ? 'respondio' : 'sorteado' }), ahora);
    const a = await db.asistencia.get([evento, estudiante]);
    if (a?.estado === 'salio' && a.motivo === motivoSalio) await db.asistencia.put({ ...a, estado: null, motivo: null, fecha: ahora });
  });
}

/** Quita al estudiante del control de este evento (deshace el sorteo). */
export async function quitarDelControl(db, evento, estudiante, motivoSalio, ahora = ahoraISO()) {
  await db.transaction('rw', db.controles, db.asistencia, async () => {
    await db.controles.delete([evento, estudiante]);
    const a = await db.asistencia.get([evento, estudiante]);
    if (a?.estado === 'salio' && a.motivo === motivoSalio) await db.asistencia.put({ ...a, estado: null, motivo: null, fecha: ahora });
  });
}

// ---------- Retroalimentación de la práctica anterior (taller) ----------

/** Marca (o desmarca) que el grupo de la práctica ya recibió su retroalimentación en el taller `evento`. */
export async function marcarRetro(db, evento, grupo, dada, ahora = ahoraISO()) {
  if (dada) await db.retroalimentaciones.put({ evento, grupo: String(grupo), dada: true, fecha: ahora });
  else await db.retroalimentaciones.delete([evento, String(grupo)]);
}

// ---------- Feedback (Fase 7) ----------
// Una fila por evento y unidad (grupo, o estudiante en un TC individual) solo si el profesor editó el texto generado o
// lo copió. `base` es el texto generado al editar: si lo registrado cambia después, la app avisa.

async function cambiarFeedback(db, evento, unidad, unidadId, f, ahora) {
  const id = String(unidadId);
  await db.transaction('rw', db.feedback, async () => {
    const actual = (await db.feedback.get([evento, unidad, id])) ?? { evento, unidad, unidad_id: id, texto: null, base: null, copiado: null };
    await db.feedback.put({ ...actual, ...f(actual), fecha: ahora });
  });
}

/** Guarda el texto editado. Si queda igual al generado (o vacío), vuelve al generado. */
export async function guardarFeedback(db, evento, unidad, unidadId, texto, generado, ahora = ahoraISO()) {
  const limpio = String(texto ?? '').trim();
  const propio = limpio && limpio !== String(generado ?? '').trim();
  await cambiarFeedback(db, evento, unidad, unidadId, () => (propio ? { texto: limpio, base: generado } : { texto: null, base: null }), ahora);
}

/** Descarta lo editado: el texto vuelve a ser el generado con lo registrado. */
export async function restaurarFeedback(db, evento, unidad, unidadId, ahora = ahoraISO()) {
  await cambiarFeedback(db, evento, unidad, unidadId, () => ({ texto: null, base: null }), ahora);
}

/** Marca como copiados (o compartidos) los textos de una o varias unidades: [{ unidad, id }]. */
export async function marcarFeedbackCopiado(db, evento, unidades, ahora = ahoraISO()) {
  for (const u of unidades) await cambiarFeedback(db, evento, u.unidad, u.id, () => ({ copiado: ahora }), ahora);
}

// ---------- Trabajos en casa (TC) ----------
// Una fila por TC y unidad (`unidad` = 'grupo' con el número de grupo, o 'estudiante' con su id): si entregó,
// el puntaje de cada pregunta y las etiquetas marcadas. Los grupos son los de la práctica: no se crea instantánea.

async function cambiarTrabajo(db, evento, unidad, unidadId, f, ahora) {
  const id = String(unidadId);
  await db.transaction('rw', db.trabajos_casa, async () => {
    const actual = (await db.trabajos_casa.get([evento, unidad, id]))
      ?? { evento, unidad, unidad_id: id, entregado: true, puntajes: {}, etiquetas: [] };
    await db.trabajos_casa.put({ ...actual, ...f(actual), fecha: ahora });
  });
}

/** Puntaje de una pregunta (un toque por nivel). Calificar una pregunta deja el trabajo como entregado. */
export async function puntuarTrabajo(db, evento, unidad, unidadId, pregunta, valor, ahora = ahoraISO()) {
  await cambiarTrabajo(db, evento, unidad, unidadId, (t) => ({ entregado: true, puntajes: { ...t.puntajes, [pregunta]: valor } }), ahora);
}

/** Entregó (true) o no entregó (false, vale 0). Los puntajes se conservan por si fue un toque equivocado. */
export async function marcarEntrega(db, evento, unidad, unidadId, entregado, ahora = ahoraISO()) {
  await cambiarTrabajo(db, evento, unidad, unidadId, () => ({ entregado: Boolean(entregado) }), ahora);
}

/** Marca o desmarca una etiqueta rápida (error común de una pregunta). */
export async function alternarEtiquetaTrabajo(db, evento, unidad, unidadId, etiqueta, ahora = ahoraISO()) {
  await cambiarTrabajo(db, evento, unidad, unidadId, (t) => ({
    etiquetas: t.etiquetas.includes(etiqueta) ? t.etiquetas.filter((x) => x !== etiqueta) : [...t.etiquetas, etiqueta],
  }), ahora);
}

/**
 * Descuento (en puntos sobre la escala del TC, múltiplo de 0.1) por lo que la rúbrica no cubre: redacción, ortografía.
 * Lleva su motivo, que es obligatorio. `valor` 0 (o vacío) lo quita.
 */
export async function descontarTrabajo(db, evento, unidad, unidadId, valor, motivo, ahora = ahoraISO()) {
  const v = Number(valor) || 0;
  if (v < 0 || Math.abs(v * 10 - Math.round(v * 10)) > 1e-9) throw new Error('El descuento va de 0.1 en 0.1 puntos (por ejemplo, 0.5 o 1).');
  const m = limpiar(motivo);
  if (v > 0 && !m) throw new Error('Escribe el motivo del descuento (por ejemplo, «redacción deficiente»).');
  await cambiarTrabajo(db, evento, unidad, unidadId, () => (v > 0
    ? { descuento: Math.round(v * 10) / 10, descuento_motivo: m }
    : { descuento: 0, descuento_motivo: null }), ahora);
}

/**
 * Nota directa del TC de una unidad, con decimales (múltiplo de 0.01), en puntos sobre la escala total (`tope`): manda sobre
 * las preguntas y el descuento, que se conservan. Fijarla deja el trabajo como entregado. `valor` null la quita.
 */
export async function fijarNotaTrabajo(db, evento, unidad, unidadId, valor, tope, ahora = ahoraISO()) {
  if (valor === null || valor === undefined) {
    const id = String(unidadId);
    await db.transaction('rw', db.trabajos_casa, async () => {
      const actual = await db.trabajos_casa.get([evento, unidad, id]);
      if (actual && actual.nota_fijada !== undefined) {
        const { nota_fijada, ...resto } = actual;
        await db.trabajos_casa.put({ ...resto, fecha: ahora });
      }
    });
    return;
  }
  const v = Math.round(Number(valor) * 100) / 100;
  if (!Number.isFinite(v) || v < 0 || v > tope) throw new Error(`La nota va de 0 a ${tope}.`);
  await cambiarTrabajo(db, evento, unidad, unidadId, () => ({ entregado: true, nota_fijada: v }), ahora);
}

/** Borra lo registrado del TC de la unidad (la nota del profesor se conserva). */
export async function borrarTrabajo(db, evento, unidad, unidadId) {
  await db.trabajos_casa.delete([evento, unidad, String(unidadId)]);
}

// ---------- Calendario: sesiones sin clase (Fase 6) ----------
// Lo registrado en el evento no se borra: si se deshace el cambio, vuelve a contar.

/** Marca una sesión como «sin clase» (clase suspendida u otro motivo): sus actividades quedan excluidas en el curso. */
export async function marcarSinClase(db, evento, motivo, ahora = ahoraISO()) {
  const m = String(motivo ?? '').trim();
  if (!m) throw new Error('Escribe el motivo (por ejemplo, «Clase suspendida»).');
  await db.cambios_evento.put({ evento, estado: 'sin_clase', motivo: m, fecha: ahora });
}

/** Un feriado del calendario en el que sí hubo clase: la actividad vuelve a contar. */
export async function marcarHuboClase(db, evento, ahora = ahoraISO()) {
  await db.cambios_evento.put({ evento, estado: 'normal', motivo: 'hubo clase pese al calendario', fecha: ahora });
}

/** Deshace un cambio manual: el evento vuelve a lo que dice el calendario. */
export async function quitarCambioEvento(db, evento) {
  await db.cambios_evento.delete(evento);
}

// ---------- Recuperaciones (Fase 6) ----------

export const ESTADOS_RECUPERACION = ['solicitada', 'realizada', 'no_asistio'];

/**
 * Recuperación de un estudiante en otra sesión: `estado` solicitada · realizada (con `nota` 0–1) · no_asistio (0).
 * `motivo`: 'justificada' (falta con justificación) o 'feriado'. `detalle`: dónde y cuándo (texto libre).
 */
export async function guardarRecuperacion(db, evento, estudiante, { estado, nota = null, detalle = null, motivo = 'justificada' }, ahora = ahoraISO()) {
  if (!ESTADOS_RECUPERACION.includes(estado)) throw new Error(`Estado de recuperación desconocido: ${estado}`);
  if (estado === 'realizada' && !(nota >= 0 && nota <= 1)) throw new Error('La nota de la recuperación debe estar entre 0 y 10.');
  await db.recuperaciones.put({
    evento, estudiante, estado, nota: estado === 'realizada' ? nota : null, motivo,
    detalle: String(detalle ?? '').trim() || null, fecha: ahora,
  });
}

export async function borrarRecuperacion(db, evento, estudiante) {
  await db.recuperaciones.delete([evento, estudiante]);
}

// ---------- PLIC (Fase 6) ----------

/** PLIC de un estudiante: completó de forma válida (true), no válido (false) o sin registrar (null). */
export async function marcarPlic(db, evento, estudiante, valido, ahora = ahoraISO()) {
  if (valido === null || valido === undefined) await db.plic.delete([evento, estudiante]);
  else await db.plic.put({ evento, estudiante, completo_valido: Boolean(valido), fecha: ahora });
}

/** Marca a varios estudiantes de una vez (por ejemplo, a todos los que faltan como «completó»). */
export async function marcarPlicVarios(db, evento, estudiantes, valido, ahora = ahoraISO()) {
  await db.plic.bulkPut(estudiantes.map((estudiante) => ({ evento, estudiante, completo_valido: Boolean(valido), fecha: ahora })));
}

// ---------- Estudiantes de otros cursos que recuperan aquí (Fase 6) ----------

/**
 * Agrega a un estudiante de otro docente al grupo `grupo` del evento, para calificarlo con su grupo. Queda como
 * «visitante»: solo aparece en ese evento y no va al Excel. Devuelve su id.
 */
export async function agregarVisitante(db, evento, grupos, grupo, { codigo, nombre, paralelo = null, profesor = null }, ahora = ahoraISO()) {
  const datos = { codigo: String(codigo ?? '').trim(), nombre: limpiar(nombre).toUpperCase(), paralelo: limpiar(paralelo).toUpperCase() || null, profesor: limpiar(profesor) || null };
  if (!datos.codigo || !datos.nombre) throw new Error('Hacen falta el código y los apellidos y nombres.');
  if (Object.values(datos).some((v) => String(v ?? '').includes('@'))) throw new Error('La app no guarda correos.');
  const id = idVisitante(evento, datos.codigo);
  await db.estudiantes.put({
    id, codigo: datos.codigo, nombre: datos.nombre, curso: evento.split(':')[0], estado: 'visitante', grupo_excel: null, numero: null,
    observacion_excel: null, visita: { evento, paralelo: datos.paralelo, profesor: datos.profesor }, actualizado: ahora,
  });
  await moverEstudiante(db, evento, grupos, id, grupo, ahora);
  // Está en la sala para recuperar: queda presente (aunque el pase ya esté cerrado); se corrige como a cualquiera.
  await marcarAsistencia(db, evento, null, id, 'presente', null, ahora);
  return id;
}

/** Quita a un visitante del evento con todo lo que se le registró ahí. */
export async function quitarVisitante(db, evento, id) {
  const tablas = [db.estudiantes, db.grupos_evento, db.asistencia, db.controles, db.novedades_preparatorio, db.ajustes, db.notas, db.recuperaciones];
  await db.transaction('rw', tablas, async () => {
    await db.estudiantes.delete(id);
    for (const t of [db.grupos_evento, db.asistencia, db.controles, db.novedades_preparatorio, db.ajustes, db.recuperaciones]) await t.delete([evento, id]);
    await db.notas.delete([evento, 'estudiante', id]);
  });
}

const limpiar = (t) => String(t ?? '').replace(/\s+/g, ' ').trim();

// ---------- Estudiante nuevo del curso (matrícula extraordinaria) ----------

/**
 * Agrega al curso a un estudiante que no está en el Excel (por ejemplo, de matrícula extraordinaria) y lo pone en el
 * grupo `grupo` del evento, presente. Queda «pendiente» de nómina, con `agregado` (cuándo se agregó en la app): cuenta
 * en el curso y en las hojas de la app (en ámbar), pero leer el Excel no lo da de baja mientras no aparezca en él.
 * Cuando el Excel lo trae, pasa a ser uno más. Devuelve su id (el código).
 */
export async function agregarEstudianteNuevo(db, evento, grupos, grupo, { codigo, nombre }, ahora = ahoraISO()) {
  const datos = { codigo: String(codigo ?? '').replace(/\s+/g, ''), nombre: limpiar(nombre).toUpperCase() };
  if (!datos.codigo || !datos.nombre) throw new Error('Hacen falta el código y los apellidos y nombres.');
  if (datos.nombre.includes('@')) throw new Error('La app no guarda correos.');
  if (!/^\d{6,12}$/.test(datos.codigo)) throw new Error('El código único lleva solo números (por ejemplo, 202620123).');
  const curso = evento.split(':')[0];
  const antes = await db.estudiantes.get(datos.codigo);
  if (antes && antes.estado !== 'baja') {
    throw new Error(antes.curso === curso
      ? `${antes.nombre} ya está en este curso: búscalo en «Sin grupo» o en otro grupo.`
      : `El código ${datos.codigo} ya está en ${antes.curso} (${antes.nombre}).`);
  }
  await db.estudiantes.put({
    id: datos.codigo, codigo: datos.codigo, nombre: datos.nombre, curso, estado: 'pendiente', grupo_excel: null, numero: null,
    observacion_excel: null, agregado: ahora, actualizado: ahora,
  });
  await moverEstudiante(db, evento, grupos, datos.codigo, grupo, ahora);
  // Está en la sala: queda presente (aunque el pase ya esté cerrado); se corrige como a cualquiera.
  await marcarAsistencia(db, evento, null, datos.codigo, 'presente', null, ahora);
  return datos.codigo;
}

/**
 * Suma al curso, desde la pantalla del curso (sin evento), a un estudiante que no está en el Excel: por ejemplo, de
 * matrícula extraordinaria o de un curso de otro docente. Queda «pendiente» y sin grupo; el primer evento al que venga
 * lo pone en un grupo. Devuelve su id (el código).
 */
export async function sumarEstudianteAlCurso(db, curso, { codigo, nombre }, ahora = ahoraISO()) {
  const datos = { codigo: String(codigo ?? '').replace(/\s+/g, ''), nombre: limpiar(nombre).toUpperCase() };
  if (!datos.codigo || !datos.nombre) throw new Error('Hacen falta el código y los apellidos y nombres.');
  if (datos.nombre.includes('@')) throw new Error('La app no guarda correos.');
  if (!/^\d{6,12}$/.test(datos.codigo)) throw new Error('El código único lleva solo números (por ejemplo, 202620123).');
  const antes = await db.estudiantes.get(datos.codigo);
  if (antes && antes.estado !== 'baja') {
    throw new Error(antes.curso === curso
      ? `${antes.nombre} ya está en este curso.`
      : `El código ${datos.codigo} ya está en ${antes.curso} (${antes.nombre}): para traerlo usa «De mis otros cursos».`);
  }
  await db.estudiantes.put({
    id: datos.codigo, codigo: datos.codigo, nombre: datos.nombre, curso, estado: 'pendiente', grupo_excel: null, numero: null,
    observacion_excel: null, agregado: ahora, actualizado: ahora, viene_de: null,
  });
  return datos.codigo;
}

/**
 * Pasa a este curso a un estudiante de otro de mis cursos (por ejemplo, un cambio de paralelo). Cambia su curso y lo deja
 * «pendiente» y sin grupo; lo que se le registró en los eventos del curso anterior se conserva ahí (los eventos tienen el
 * curso en su id) y `viene_de` guarda cómo estaba para poder devolverlo. Devuelve el estudiante ya cambiado.
 */
export async function pasarEstudianteAlCurso(db, id, curso, ahora = ahoraISO()) {
  const e = await db.estudiantes.get(id);
  if (!e || e.estado === 'visitante') throw new Error('Ese estudiante no está en la lista de tus cursos.');
  if (e.curso === curso && e.estado !== 'baja') throw new Error(`${e.nombre} ya está en ${curso}.`);
  if (e.estado === 'baja') throw new Error(`${e.nombre} está de baja en ${e.curso}: agrégalo como estudiante nuevo.`);
  const nuevo = {
    ...e, curso, estado: 'pendiente', grupo_excel: null, numero: null, observacion_excel: null, agregado: ahora, actualizado: ahora, asiste: null,
    viene_de: { curso: e.curso, estado: e.estado, grupo_excel: e.grupo_excel ?? null, numero: e.numero ?? null, observacion_excel: e.observacion_excel ?? null, agregado: e.agregado ?? null },
  };
  await db.estudiantes.put(nuevo);
  return nuevo;
}

// ---------- Cambio interno de paralelo ----------

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Cambio interno de paralelo: el estudiante asiste desde `desde` («AAAA-MM-DD») a las clases de `paralelo`, otro de mis
 * cursos con la misma metodología, sin cambiar la nómina: sigue en su curso y en su hoja del Excel, y lo que hace allá
 * (grupo, asistencia, nota, preparatorio, control, décimas) cuenta en su paralelo (ver `src/nucleo/asiste.js`).
 * Un solo cambio por estudiante.
 */
export async function asistirEnOtroParalelo(db, cfg, id, paralelo, desde, ahora = ahoraISO()) {
  const e = await db.estudiantes.get(id);
  if (!e || e.estado === 'visitante' || e.estado === 'baja') throw new Error('Ese estudiante no está en la lista de tus cursos.');
  const propio = cfg.cursoPorId[e.curso];
  const otro = cfg.cursoPorId[paralelo];
  if (!otro) throw new Error(`${paralelo} no es uno de tus cursos.`);
  if (e.curso === paralelo) throw new Error(`${e.nombre} ya es de ${paralelo}.`);
  if (propio?.metodologia !== otro.metodologia) {
    throw new Error(`${e.curso} y ${paralelo} no tienen la misma metodología: lo que haga allá no se puede calificar en su paralelo.`);
  }
  if (e.asiste?.paralelo) throw new Error(`${e.nombre} ya tiene un cambio interno a ${e.asiste.paralelo}: quítalo antes de hacer otro.`);
  if (!FECHA.test(String(desde ?? ''))) throw new Error('Falta la fecha desde la que asiste allá.');
  const { inicio, ultimo_dia_clases: fin } = cfg.semestre;
  if (desde < inicio || desde > fin) throw new Error(`La fecha tiene que estar dentro del semestre (${inicio} a ${fin}).`);
  await db.estudiantes.put({ ...e, asiste: { paralelo, desde, hasta: null, fecha: ahora }, actualizado: ahora });
}

/** Termina el cambio interno: desde `hasta` («AAAA-MM-DD», día en que vuelve) asiste otra vez a su paralelo. */
export async function terminarCambioInterno(db, id, hasta, ahora = ahoraISO()) {
  const e = await db.estudiantes.get(id);
  if (!e?.asiste?.paralelo) throw new Error('No tiene un cambio interno de paralelo.');
  if (!FECHA.test(String(hasta ?? ''))) throw new Error('Falta la fecha desde la que vuelve a su paralelo.');
  if (hasta <= e.asiste.desde) throw new Error('Tiene que ser después del inicio del cambio; si fue un error, quita el cambio.');
  await db.estudiantes.put({ ...e, asiste: { ...e.asiste, hasta }, actualizado: ahora });
}

/**
 * Quita el cambio interno (fue un error): vuelve a su paralelo como si nada y se borra lo que se le registró en los eventos
 * del otro paralelo (grupos, asistencia, controles, notas, décimas…). Lo de su paralelo no se toca.
 */
export async function quitarCambioInterno(db, id) {
  const e = await db.estudiantes.get(id);
  if (!e?.asiste?.paralelo) throw new Error('No tiene un cambio interno de paralelo.');
  const prefijo = `${e.asiste.paralelo}:`;
  const tablas = TABLAS_DE_EVENTO.filter((t) => t !== 'cambios_evento');
  await db.transaction('rw', [db.estudiantes, ...tablas.map((t) => db.table(t))], async () => {
    await db.estudiantes.put({ ...e, asiste: null, actualizado: ahoraISO() });
    for (const t of tablas) {
      await db.table(t).filter((f) => f.evento?.startsWith(prefijo) && (f.estudiante === id || (f.unidad === 'estudiante' && f.unidad_id === id))).delete();
    }
  });
}

/**
 * Corrige el código o el nombre de un estudiante agregado en la app. Si cambia el código (que es su id), todo lo que
 * se le registró pasa al código nuevo. Devuelve el id (nuevo o el mismo).
 */
export async function corregirEstudianteNuevo(db, id, { codigo, nombre }, ahora = ahoraISO()) {
  const e = await db.estudiantes.get(id);
  if (!e?.agregado) throw new Error('Solo se corrigen aquí los estudiantes agregados en la app; los demás, en el Excel.');
  const datos = { codigo: String(codigo ?? '').replace(/\s+/g, ''), nombre: limpiar(nombre).toUpperCase() };
  if (!datos.codigo || !datos.nombre) throw new Error('Hacen falta el código y los apellidos y nombres.');
  if (datos.nombre.includes('@')) throw new Error('La app no guarda correos.');
  if (!/^\d{6,12}$/.test(datos.codigo)) throw new Error('El código único lleva solo números (por ejemplo, 202620123).');
  if (datos.codigo === id) {
    await db.estudiantes.update(id, { nombre: datos.nombre, actualizado: ahora });
    return id;
  }
  if (e.viene_de) throw new Error(`Viene de ${e.viene_de.curso}: su código no se cambia aquí (lo registrado allá quedaría con el código viejo).`);
  if (e.asiste?.paralelo) throw new Error(`Asiste en ${e.asiste.paralelo} (cambio interno): su código no se cambia mientras tenga ese cambio.`);
  const otro = await db.estudiantes.get(datos.codigo);
  if (otro) throw new Error(`El código ${datos.codigo} ya es de ${otro.nombre} (${otro.curso}).`);
  const tablas = TABLAS_DE_EVENTO.filter((t) => t !== 'cambios_evento');
  await db.transaction('rw', [db.estudiantes, ...tablas.map((t) => db.table(t))], async () => {
    await db.estudiantes.delete(id);
    await db.estudiantes.put({ ...e, id: datos.codigo, codigo: datos.codigo, nombre: datos.nombre, actualizado: ahora });
    for (const t of tablas) {
      const tabla = db.table(t);
      const filas = await tabla.filter((f) => f.evento?.startsWith(`${e.curso}:`) && (f.estudiante === id || (f.unidad === 'estudiante' && f.unidad_id === id))).toArray();
      if (!filas.length) continue;
      await tabla.bulkDelete(filas.map((f) => clavePrimaria(tabla, f)));
      await tabla.bulkPut(filas.map((f) => (f.estudiante === id ? { ...f, estudiante: datos.codigo } : { ...f, unidad_id: datos.codigo })));
    }
  });
  return datos.codigo;
}

/** Clave primaria de una fila (simple o compuesta), según el esquema de la tabla. */
function clavePrimaria(tabla, fila) {
  const pk = tabla.schema.primKey.keyPath;
  return Array.isArray(pk) ? pk.map((k) => fila[k]) : fila[pk];
}

/** Quita a un estudiante agregado en la app (por error) con todo lo que se le registró, en todos los eventos. */
export async function quitarEstudianteNuevo(db, id) {
  const e = await db.estudiantes.get(id);
  if (!e?.agregado) throw new Error('Solo se quitan así los estudiantes agregados en la app.');
  const tablas = TABLAS_DE_EVENTO.filter((t) => t !== 'cambios_evento');
  await db.transaction('rw', [db.estudiantes, ...tablas.map((t) => db.table(t))], async () => {
    // Si venía de otro de mis cursos, vuelve a él como estaba; si no, se borra.
    if (e.viene_de) {
      const { curso, ...resto } = e.viene_de;
      await db.estudiantes.put({ ...e, curso, ...resto, viene_de: null, actualizado: ahoraISO() });
    } else {
      await db.estudiantes.delete(id);
    }
    for (const t of tablas) {
      await db.table(t).filter((f) => f.evento?.startsWith(`${e.curso}:`) && (f.estudiante === id || (f.unidad === 'estudiante' && f.unidad_id === id))).delete();
    }
  });
}

// ---------- Ajuste individual ----------

/** Ajuste explícito de la nota del evento (0–1), siempre con motivo. */
export async function guardarAjuste(db, evento, estudiante, valor, motivo, ahora = ahoraISO()) {
  if (!String(motivo ?? '').trim()) throw new Error('El ajuste necesita un motivo.');
  if (!(valor >= 0 && valor <= 1)) throw new Error('La nota ajustada debe estar entre 0 y 10.');
  await db.ajustes.put({ evento, estudiante, valor, motivo: motivo.trim(), fecha: ahora });
}

export async function borrarAjuste(db, evento, estudiante) {
  await db.ajustes.delete([evento, estudiante]);
}

// ---------- Ajustes razonables (Bienestar Estudiantil) ----------

/**
 * Marca (o desmarca) a un estudiante que, según Bienestar Estudiantil, requiere ajustes razonables. Solo se guarda la marca,
 * nunca el motivo (salud o necesidades educativas específicas). No cambia ninguna nota ni aparece en el feedback ni en el Excel.
 */
export async function marcarAjustesRazonables(db, estudiante, marcado = true, ahora = ahoraISO()) {
  await db.transaction('rw', db.estudiantes, async () => {
    const actual = await db.estudiantes.get(estudiante);
    if (!actual) throw new Error('No existe ese estudiante.');
    const { ajustes_razonables: _antes, ...resto } = actual;
    await db.estudiantes.put({ ...resto, ...(marcado ? { ajustes_razonables: true } : {}), actualizado: ahora });
  });
}
