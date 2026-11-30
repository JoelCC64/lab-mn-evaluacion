// Cambio interno de paralelo: un estudiante de uno de mis cursos asiste a las clases de otro (misma metodología) sin
// cambiar la nómina; sus notas se siguen registrando en su paralelo. Aquí se empieza, se termina o se quita.
import { useState } from '../vendor/preact-htm.js';
import { html, useApp, useVivo, Hoja, Persona } from './base.js';
import { asistirEnOtroParalelo, pasarEstudianteAlCurso, quitarCambioInterno, terminarCambioInterno } from '../datos/acciones.js';
import { generarEventos } from '../nucleo/calendario.js';
import { planDelCambio } from '../nucleo/asiste.js';
import { fechaCorta, hoyLocal } from '../nucleo/util.js';

/** «asiste en GR1QA desde el lun 30 nov» (o «… hasta el …»). */
export function textoCambio(asiste) {
  if (!asiste?.paralelo) return '';
  return `asiste en ${asiste.paralelo} desde el ${fechaCorta(asiste.desde)}${asiste.hasta ? ` hasta el ${fechaCorta(asiste.hasta)}` : ''}`;
}

/** «de GR7SA desde el lun 30 nov», para la lista del paralelo al que asiste. */
export function textoVieneDe(aqui) {
  return `de ${aqui.de} desde el ${fechaCorta(aqui.desde)}${aqui.hasta ? ` hasta el ${fechaCorta(aqui.hasta)}` : ''}`;
}

const codigo = (id) => String(id).split(':')[1];

/**
 * Qué hace allá y qué le queda en su paralelo, a partir del plan (`asiste_aqui` o `plan_cambio`): conserva las
 * actividades de su grupo, ni más ni menos.
 */
export function PlanDelCambio({ plan, propio, otro }) {
  if (!plan) return null;
  const alla = [...plan.delegados].map(([p]) => codigo(p));
  const aqui = [...(plan.enSuParalelo ?? [])].map(codigo);   // Set (vista previa) o lista (plan guardado)
  return html`
    <p class="pequeno">${`Conserva las actividades de ${propio}, ni más ni menos que su grupo. `}<b>${`Hace en ${otro}: `}</b>${alla.length ? alla.join(', ') : 'ninguna'}.</p>
    ${aqui.length > 0 && html`<p class="texto-aviso pequeno">${`Las hace en ${propio}, porque en ${otro} no coinciden (ya pasaron antes del cambio o allá no hay clase): `}<b>${aqui.join(', ')}</b>${`. Tiene que ir a esas sesiones de ${propio} o recuperarlas; si no, cuentan como falta.`}</p>`}`;
}

/** Plan del cambio con la fecha elegida, antes de guardarlo (con los cambios de calendario de los dos cursos). */
function usePlanPrevio(cfg, db, elegido, paralelo, desde) {
  const datos = useVivo(() => Promise.all([db.cambios_evento.toArray(), db.asistencia.where('estudiante').equals(elegido.id).toArray()]), [elegido.id]);
  if (!datos || !desde) return null;
  const [cambios, asistencia] = datos;
  const eventos = (p) => generarEventos(cfg, cfg.cursoPorId[p], cambios.filter((c) => c.evento.startsWith(`${p}:`)));
  const registrados = new Set(asistencia.filter((f) => f.estado && f.evento.startsWith(`${elegido.curso}:`)).map((f) => f.evento));
  return planDelCambio({ desde, hasta: null }, eventos(elegido.curso), eventos(paralelo), registrados);
}

/**
 * Lo que se puede hacer con un estudiante de otro de mis cursos elegido desde `paralelo`: que asista aquí sin cambiar la
 * nómina (cambio interno, sus notas siguen en su paralelo) o pasarlo a este curso (cambio oficial).
 */
export function OpcionesDeCambio({ elegido, paralelo, atras, alCerrar }) {
  const { cfg, db, avisar } = useApp();
  const [desde, setDesde] = useState(hoyLocal());
  const [oficial, setOficial] = useState(false);
  const mismaMetodologia = cfg.cursoPorId[elegido.curso]?.metodologia === cfg.cursoPorId[paralelo]?.metodologia;
  const previo = usePlanPrevio(cfg, db, elegido, paralelo, desde);
  const asistir = async () => {
    try {
      await asistirEnOtroParalelo(db, cfg, elegido.id, paralelo, desde);
      avisar(`${elegido.nombre.split(' ').slice(2).join(' ') || elegido.nombre} asiste en ${paralelo} desde el ${fechaCorta(desde)}; sus notas siguen en ${elegido.curso}.`, 'ok');
      alCerrar();
    } catch (e) { avisar(e.message, 'mal'); }
  };
  const pasar = async () => {
    try {
      await pasarEstudianteAlCurso(db, elegido.id, paralelo);
      avisar(`${elegido.nombre} pasó de ${elegido.curso} a ${paralelo}.`, 'ok');
      alCerrar();
    } catch (e) { avisar(e.message, 'mal'); }
  };
  if (oficial) {
    return html`
      <p><b>${elegido.nombre}</b> (${elegido.codigo}) pasa de <b>${elegido.curso}</b> a <b>${paralelo}</b>.</p>
      <p class="tenue pequeno">Solo si la nómina oficial cambia. Deja de contar en ${elegido.curso} y queda en ${paralelo} como <b>pendiente</b>, sin
        grupo. Lo que se le registró en los eventos de ${elegido.curso} se queda allá y <b>no se trae</b>: aquí, las sesiones que ya pasaron cuentan
        como faltas. Para que el cambio dure, quítalo también de la hoja de ${elegido.curso} del Excel y ponlo en la de ${paralelo}: si el Excel lo sigue
        trayendo en ${elegido.curso}, al leerlo volvería allá. Si fue un error, se devuelve desde su ficha («Corregir»).</p>
      <div class="botones">
        <button class="boton" onClick=${() => setOficial(false)}>Atrás</button>
        <button class="boton peligro" onClick=${pasar}>Pasar a ${paralelo}</button>
      </div>`;
  }
  return html`
    <${Persona} estudiante=${elegido} />
    <div class="tarjeta">
      <h3>Cambio interno: asiste aquí, sus notas siguen en ${elegido.curso}</h3>
      ${mismaMetodologia
        ? html`
          <p class="tenue pequeno">${`La nómina no cambia: sigue en ${elegido.curso} y en su hoja del Excel. Desde esa fecha aparece en las clases de ${paralelo} `
            + `(sin grupo la primera vez) y lo que haga aquí (grupo, asistencia, nota, preparatorio, control, décimas) cuenta en ${elegido.curso}. `
            + `Solo hace aquí las actividades que ${elegido.curso} también tiene: así no tiene más ni menos que su grupo.`}</p>
          <div class="campo"><label>Asiste aquí desde</label>
            <input class="entrada" type="date" value=${desde} min=${cfg.semestre.inicio} max=${cfg.semestre.ultimo_dia_clases}
              onInput=${(e) => setDesde(e.currentTarget.value)} /></div>
          <${PlanDelCambio} plan=${previo} propio=${elegido.curso} otro=${paralelo} />
          <div class="botones">
            <button class="boton" onClick=${atras}>Atrás</button>
            <button class="boton primario" disabled=${!desde} onClick=${asistir}>Asiste en ${paralelo}</button>
          </div>`
        : html`<p class="texto-aviso pequeno">${elegido.curso} y ${paralelo} no tienen la misma metodología: lo que haga aquí no se puede calificar
            en su paralelo.</p>
          <div class="botones"><button class="boton" onClick=${atras}>Atrás</button></div>`}
    </div>
    <button class="boton chico" style="align-self:flex-start" onClick=${() => setOficial(true)}>La nómina sí cambia: pasarlo a ${paralelo}…</button>`;
}

/** Ficha del cambio interno (desde cualquiera de los dos paralelos): terminarlo con una fecha o quitarlo si fue un error. */
export function HojaCambioInterno({ estudiante, alCerrar }) {
  const { db, avisar } = useApp();
  const asiste = estudiante.asiste;
  const propio = estudiante.asiste_aqui?.de ?? estudiante.curso;
  // Por defecto, hoy (si ya pasó el inicio del cambio); si no, se elige.
  const [hasta, setHasta] = useState(asiste?.hasta ?? (hoyLocal() > (asiste?.desde ?? '') ? hoyLocal() : ''));
  const [quitando, setQuitando] = useState(false);
  if (!asiste?.paralelo) return null;
  const terminar = async () => {
    try { await terminarCambioInterno(db, estudiante.id, hasta); avisar(`Vuelve a ${propio} desde el ${fechaCorta(hasta)}.`, 'ok'); alCerrar(); } catch (e) { avisar(e.message, 'mal'); }
  };
  const quitar = async () => {
    try { await quitarCambioInterno(db, estudiante.id); avisar(`Cambio quitado: sigue en ${propio} como antes.`); alCerrar(); } catch (e) { avisar(e.message, 'mal'); }
  };
  if (quitando) {
    return html`
      <${Hoja} titulo="¿Quitar el cambio interno?" alCerrar=${alCerrar}>
        <p>Si fue un error: <b>${estudiante.nombre}</b> vuelve a todas las clases de ${propio} y <b>se borra lo que se le registró en ${asiste.paralelo}</b> (grupos, asistencia, controles, notas, décimas). Lo de ${propio} no se toca.</p>
        <p class="tenue pequeno">Si ya asistió en ${asiste.paralelo} y solo vuelve a su paralelo, no lo quites: usa «Vuelve a ${propio} desde».</p>
        <div class="botones">
          <button class="boton" onClick=${() => setQuitando(false)}>Cancelar</button>
          <button class="boton peligro-fuerte" onClick=${quitar}>Quitar</button>
        </div>
      <//>`;
  }
  return html`
    <${Hoja} titulo="Cambio interno de paralelo" alCerrar=${alCerrar}>
      <${Persona} estudiante=${{ ...estudiante, estado: estudiante.asiste_aqui ? 'nomina' : estudiante.estado }} />
      <p>Es de <b>${propio}</b> y ${textoCambio(asiste)}. Sus notas se registran en ${propio}.</p>
      <${PlanDelCambio} plan=${estudiante.plan_cambio ?? estudiante.asiste_aqui} propio=${propio} otro=${asiste.paralelo} />
      <div class="campo"><label>Vuelve a ${propio} desde</label>
        <input class="entrada" type="date" value=${hasta} min=${asiste.desde} onInput=${(e) => setHasta(e.currentTarget.value)} /></div>
      <div class="botones">
        <button class="boton" onClick=${alCerrar}>Cerrar</button>
        <button class="boton primario" disabled=${!hasta} onClick=${terminar}>${asiste.hasta ? 'Cambiar la fecha' : `Vuelve a ${propio}`}</button>
      </div>
      <button class="boton chico" style="align-self:flex-start" onClick=${() => setQuitando(true)}>Quitar el cambio (fue un error)</button>
    <//>`;
}
