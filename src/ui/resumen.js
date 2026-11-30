// Pestaña «Resumen»: nota de cada estudiante en el evento, con el motivo de cada 0, pendiente o exclusión.
import { useState } from '../vendor/preact-htm.js';
import { html, useApp, Chip, Hoja, Aviso, Persona } from './base.js';
import { borrarAjuste, guardarAjuste } from '../datos/acciones.js';
import { resumenEvento, unidadTrabajo } from '../nucleo/motor.js';
import { sobreDiez, textoNotaGrupo, textoPuntos } from '../nucleo/motor-vista.js';
import { esVisitante, eventoBase } from '../nucleo/grupos.js';
import { RecuperacionDelEstudiante, RecuperacionesDelEvento } from './recuperacion.js';
import { TarjetaVisitantes } from './visitantes.js';
import { DecimasDeEstudiante, DecimasDelEvento } from './decimas.js';
import { compararGrupos } from '../nucleo/util.js';
import { controlCalifica, preparatorioCalifica } from '../nucleo/config.js';

// R = recuperó con otro profesor (aunque no vino, hizo la actividad); se retiró antes es «RA».
const TEXTO_ASISTENCIA = { presente: 'P', no_vino: 'F', salio: 'F', se_retiro_antes: 'RA' };
const recupero = (ctx, evento, id) => ctx.recuperaciones.get(`${evento.id}|${id}`)?.estado === 'realizada';
const recuperoSinVenir = (ctx, evento, f) => recupero(ctx, evento, f.estudiante.id) && !['presente', 'se_retiro_antes'].includes(f.asistencia.estado);
const marcaAsistencia = (ctx, evento, f) => (recuperoSinVenir(ctx, evento, f) ? 'R' : (TEXTO_ASISTENCIA[f.asistencia.estado] ?? '·'));

export function Resumen({ ctx, evento }) {
  const { cfg } = useApp();
  const { filas, avisos } = resumenEvento(ctx, evento);
  const [detalle, setDetalle] = useState(null);
  const conNota = evento.con_nota;
  const conPrep = preparatorioCalifica(cfg, ctx.curso.metodologia) && cfg.preparatorio.aplica_a.includes(evento.tipo);
  const conControl = cfg.controlOral.sesiones.includes(evento.tipo);
  const ctrlNota = controlCalifica(cfg, ctx.curso.metodologia);
  const orden = [...filas].sort((a, b) => compararGrupos(a.grupo ?? '999', b.grupo ?? '999') || a.estudiante.nombre.localeCompare(b.estudiante.nombre, 'es'));
  const presentes = filas.filter((f) => ['presente', 'se_retiro_antes'].includes(f.asistencia.estado)).length;
  const faltas = filas.filter((f) => f.asistencia.falta).length;
  const recuperaron = filas.filter((f) => recuperoSinVenir(ctx, evento, f)).length;
  const sinColoquio = filas.filter((f) => f.asistencia.sinColoquio && !f.asistencia.falta).length;
  const pendientes = filas.filter((f) => f.nota.estado === 'pendiente').length;
  // Un TC usa la asistencia de su práctica.
  const enPractica = evento.tipo === 'trabajo_casa' ? ` en ${eventoBase(evento, ctx.eventos).codigo}` : '';

  return html`
    ${avisos.map((a) => html`<${Aviso} tono="aviso">${a}<//>`)}
    <div class="resumen-numeros">
      <div><b>${presentes}</b><span>presentes${enPractica}</span></div>
      <div><b>${faltas}</b><span>faltas${enPractica}</span></div>
      ${sinColoquio > 0 && html`<div><b>${sinColoquio}</b><span>sin coloquio (sin nota)</span></div>`}
      ${recuperaron > 0 && html`<div><b>${recuperaron}</b><span>recuperaron (R)</span></div>`}
      ${conNota && html`<div><b>${pendientes}</b><span>notas pendientes</span></div>`}
    </div>
    <div class="lista desplazable">
      <table class="tabla tabla-notas">
        <thead><tr>
          <th>Estudiante</th><th class="num">G</th><th class="num">As.</th>
          ${conNota && html`<th class="num">Nota</th>`}${conPrep && html`<th class="num">Prep.</th>`}${conControl && html`<th class="num">Ctrl.</th>`}
        </tr></thead>
        <tbody>
          ${orden.map((f) => html`
            <tr onClick=${() => setDetalle(f)} style="cursor:pointer">
              <td class="nombre-celda">${apellidos(f.estudiante.nombre)}${f.otroParalelo ? ` ·${f.otroParalelo}` : f.estudiante.estado === 'pendiente' ? ' ·p' : esVisitante(f.estudiante) ? ' ·v' : ''}
                <span class="nombres">${nombres(f.estudiante.nombre)}</span>
                ${motivoFila(f) && html`<span class="motivo">${motivoFila(f)}</span>`}</td>
              <td class="num">${f.grupo ?? '–'}</td>
              <td class=${`num ${marcaAsistencia(ctx, evento, f) === 'R' ? 'recupero' : ''}`} title=${marcaAsistencia(ctx, evento, f) === 'R' ? 'Recuperó con otro profesor' : ''}>${marcaAsistencia(ctx, evento, f)}</td>
              ${conNota && html`<td class="num negrita">${f.nota.estado === 'calculada' ? sobreDiez(f.nota.valor) : f.nota.estado === 'excluido' ? '—' : '…'}</td>`}
              ${conPrep && html`<td class="num">${f.preparatorio.estado === 'calculada' ? f.preparatorio.nivel : '…'}</td>`}
              ${conControl && html`<td class="num">${f.control.estado === 'calculada' ? (ctrlNota ? sobreDiez(f.control.valor) : (f.control.aprobado ? '✓' : '✗')) : f.control.estado === 'no_esta' ? 'n/e' : ''}</td>`}
            </tr>`)}
        </tbody>
      </table>
    </div>
    <p class="tenue pequeno">As.: P presente · F falta · R recuperó con otro profesor · RA se retiró antes. Nota sobre 10 · «…» pendiente · p = pendiente de nómina · v = de otro curso (recupera aquí o asiste aquí por un cambio interno) · GR… = lo hace en ese paralelo (cambio interno: su nota viene de allá). Toca una fila para ver el detalle, registrar una recuperación o un ajuste.</p>
    <${TarjetaVisitantes} ctx=${ctx} evento=${evento} />
    <${DecimasDelEvento} ctx=${ctx} evento=${evento} />
    ${evento.estado === 'normal' && evento.con_nota && !['trabajo_casa', 'plic'].includes(evento.tipo) && html`<${RecuperacionesDelEvento} ctx=${ctx} evento=${evento} directa=${true} />`}
    ${detalle && html`<${HojaDetalle} fila=${filas.find((f) => f.estudiante.id === detalle.estudiante.id) ?? detalle} evento=${evento} ctx=${ctx} cerrar=${() => setDetalle(null)} />`}`;
}

// «APELLIDO APELLIDO NOMBRE NOMBRE»: solo para mostrar (los datos no separan apellidos y nombres).
const palabras = (n) => String(n).split(' ').filter(Boolean);
const apellidos = (n) => palabras(n).slice(0, 2).join(' ');
const nombres = (n) => palabras(n).slice(2).join(' ');

function motivoFila(f) {
  if (f.nota.estado === 'calculada' && f.nota.valor === 0) return f.nota.motivo;
  if (f.nota.ajuste) return f.nota.motivo;
  if (f.nota.estado === 'pendiente') return f.nota.motivo;
  if (f.nota.estado === 'excluido') return f.nota.motivo;
  if (f.asistencia.falta) return f.asistencia.motivo ? `falta: ${f.asistencia.motivo}` : 'falta';
  if (f.asistencia.observacion) return f.asistencia.observacion;
  return null;
}

function HojaDetalle({ fila, evento, ctx, cerrar }) {
  const { db, avisar } = useApp();
  const { nota, preparatorio, control, asistencia } = fila;
  const [valor, setValor] = useState(nota.ajuste ? String(Math.round(nota.ajuste.valor * 1000) / 100) : '');
  const [motivo, setMotivo] = useState(nota.ajuste?.motivo ?? '');
  const guardar = async () => {
    const v = Number(String(valor).replace(',', '.'));
    try {
      await guardarAjuste(db, evento.id, fila.estudiante.id, v / 10, motivo);
      avisar('Ajuste guardado.', 'ok');
      cerrar();
    } catch (e) { avisar(e.message, 'mal'); }
  };
  const partes = nota.partes?.grupo?.partes ?? [];
  const trabajo = nota.partes?.trabajo ?? null;
  return html`
    <${Hoja} titulo="Detalle" alCerrar=${cerrar}>
      <${Persona} estudiante=${fila.estudiante} />
      ${fila.otroParalelo && html`<p class="pequeno">Hace esta actividad en <b>${fila.otroParalelo}</b> (cambio interno): su asistencia y su nota vienen de allá y
        cuentan aquí. Se registran y se corrigen en ${fila.otroParalelo}.</p>`}
      ${fila.estudiante.asiste_aqui && html`<p class="pequeno">Es de <b>${fila.estudiante.asiste_aqui.de}</b> y asiste aquí (cambio interno): lo que se le registre
        aquí cuenta en ${fila.estudiante.asiste_aqui.de}.</p>`}
      <table class="tabla"><tbody>
        <tr><td>Grupo</td><td>${fila.otroParalelo ? `${nota.grupo ?? 'sin grupo'} (en ${fila.otroParalelo})` : (fila.grupo ?? 'sin grupo')}</td></tr>
        <tr><td>Asistencia</td><td>${asistencia.estado ? (ctx.cfg.asistencia.estados[asistencia.estado]?.texto ?? asistencia.estado) : 'sin registro'}${asistencia.motivo ? ` (${asistencia.motivo})` : ''}</td></tr>
        ${asistencia.observacion && html`<tr><td>Observación</td><td>${asistencia.observacion}</td></tr>`}
        ${evento.con_nota && html`<tr><td>Nota del evento</td><td><b>${nota.estado === 'calculada' ? `${sobreDiez(nota.valor)}/10` : nota.estado}</b>${nota.motivo ? ` · ${nota.motivo}` : ''}</td></tr>`}
        ${nota.valor_sin_ajuste !== undefined && html`<tr><td>Sin el ajuste</td><td>${sobreDiez(nota.valor_sin_ajuste)}/10</td></tr>`}
        ${nota.partes?.asistencia_permanencia !== undefined && html`<tr><td>Asistencia y permanencia</td><td>${nota.partes.asistencia_permanencia}${nota.partes.asistencia_permanencia < 1 ? ' (se retiró antes)' : ''}</td></tr>`}
        ${partes.length > 0 && html`<tr><td>${evento.tipo === 'taller' ? 'Evaluación del grupo' : 'Rúbrica del grupo'}</td><td>${partes.map((p) => `${p.nombre}: ${p.valor ?? '—'}/${p.max}`).join(' · ')}</td></tr>`}
        ${nota.partes?.grupo?.fijada && html`<tr><td>Nota fijada del grupo</td><td><b>${textoNotaGrupo(nota.partes.grupo)}</b> (reemplaza a la de la rúbrica)</td></tr>`}
        ${trabajo?.registrado && html`<tr><td>${unidadTrabajo(ctx.cfg.actividades[evento.config]) === 'grupo' ? `TC del grupo ${fila.grupo}` : 'Su TC'}</td>
          <td>${trabajo.entregado === false ? 'no entregó' : html`<b>${textoPuntos(trabajo.puntos)}/${trabajo.total}</b>${trabajo.fijada ? ` · nota directa (reemplaza a la de las preguntas${trabajo.puntos_rubrica !== null ? `: ${textoPuntos(trabajo.puntos_rubrica)}` : ''})` : trabajo.faltan.length ? ` (faltan ${trabajo.faltan.length})` : ''} · ${trabajo.partes.map((p) => `${p.id}: ${p.valor ?? '—'}`).join(' · ')}${trabajo.descuento > 0 ? ` · descuento −${textoPuntos(trabajo.descuento)}${trabajo.descuento_motivo ? ` (${trabajo.descuento_motivo})` : ''}` : ''}`}</td></tr>`}
        ${preparatorio.estado !== 'sin_nota' && html`<tr><td>Preparatorio</td><td>${preparatorio.estado === 'calculada' ? `${preparatorio.nivel}/2` : preparatorio.estado}${preparatorio.motivo ? ` · ${preparatorio.motivo}` : ''}</td></tr>`}
        ${control.estado !== 'sin_control' && html`<tr><td>Control oral</td><td>${control.estado === 'calculada' ? (control.valor !== null ? `${sobreDiez(control.valor)}/10 (${(control.puntajes ?? []).join(', ') || control.motivo})` : (control.aprobado ? 'aprobado' : 'no aprobado')) : control.estado}</td></tr>`}
      </tbody></table>
      ${!fila.otroParalelo && (!esVisitante(fila.estudiante) || fila.estudiante.asiste_aqui) && html`<${DecimasDeEstudiante} ctx=${ctx} evento=${evento} estudiante=${fila.estudiante} />`}
      ${evento.con_nota && !fila.otroParalelo && (!esVisitante(fila.estudiante) || fila.estudiante.asiste_aqui) && html`<${RecuperacionDelEstudiante} ctx=${ctx} evento=${evento} estudiante=${fila.estudiante} falta=${asistencia.falta} />`}
      ${evento.con_nota && !fila.otroParalelo && html`
        <div class="tarjeta">
          <h3>Ajuste individual</h3>
          <p class="tenue pequeno">Reemplaza la nota de este evento para este estudiante. Siempre con motivo.</p>
          <div class="fila-flex">
            <input class="entrada" style="max-width:110px" inputmode="decimal" placeholder="0–10" value=${valor} onInput=${(e) => setValor(e.currentTarget.value)} />
            <input class="entrada crece" placeholder="Motivo" value=${motivo} onInput=${(e) => setMotivo(e.currentTarget.value)} />
          </div>
          <div class="botones">
            ${nota.ajuste && html`<button class="boton" onClick=${async () => { await borrarAjuste(db, evento.id, fila.estudiante.id); cerrar(); }}>Quitar ajuste</button>`}
            <button class="boton primario" disabled=${valor === '' || !motivo.trim()} onClick=${guardar}>Guardar ajuste</button>
          </div>
        </div>`}
      <button class="boton ancho" onClick=${cerrar}>Cerrar</button>
    <//>`;
}
