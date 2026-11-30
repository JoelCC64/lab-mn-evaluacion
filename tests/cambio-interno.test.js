// Cambio interno de paralelo (0.12.39): una estudiante de GR7SA asiste a las clases de GR1QA (las dos de Clásica) sin
// cambiar la nómina. Lo que hace allá cuenta en GR7SA, donde sigue su fila del Excel; en GR1QA aparece como visita.
import 'fake-indexeddb/auto';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

import { abrirBase } from '../src/db.js';
import { registrosDelCurso } from '../src/datos/consultas.js';
import {
  agregarAlControl, asistirEnOtroParalelo, cerrarPase, guardarPuntaje, marcarRevisionPreparatorio, moverEstudiante,
  otorgarDecimas, puntuarPregunta, quitarCambioInterno, terminarCambioInterno,
} from '../src/datos/acciones.js';
import { generarEventos } from '../src/nucleo/calendario.js';
import { planDelCambio } from '../src/nucleo/asiste.js';
import { activos } from '../src/nucleo/grupos.js';
import {
  asistenciaDe, bonoDecimas, crearContexto, gruposDe, notaBimestre, notaControl, notaEvento, notaPreparatorio, resumenEvento,
} from '../src/nucleo/motor.js';
import { columnasDeLaApp, valoresDelEstudiante } from '../src/nucleo/resultados.js';
import { configReal } from './ayudas.js';

const cfg = configReal();
const AHORA = '2026-11-30T14:00:00.000Z';
const eventosDe = (p) => generarEventos(cfg, cfg.cursoPorId[p]);
const ids = (m) => [...m].map(([a, b]) => `${a}>${b}`);

test('plan: hace allá lo que cae en el periodo en los dos paralelos; lo que allá ya pasó, aquí; un TC sigue a su práctica', () => {
  // GR7SA (miércoles) y GR1QA (jueves): P4 el 25 y 26 de noviembre, T4 el 2 y 3 de diciembre, P5 el 9 y 10…
  const p = planDelCambio({ desde: '2026-11-30', hasta: null }, eventosDe('GR7SA'), eventosDe('GR1QA'));
  assert.ok(p.delegados.get('GR7SA:T4') === 'GR1QA:T4' && p.delegados.get('GR7SA:P5') === 'GR1QA:P5');
  assert.ok(!p.delegados.has('GR7SA:P4') && !p.enOtro.has('GR1QA:P4'), 'P4 ya pasó en los dos: queda en su paralelo');
  // Desde el jueves 26: la P4 de GR7SA (miércoles) ya pasó, así que no hace la de GR1QA aunque caiga en el periodo.
  const jueves = planDelCambio({ desde: '2026-11-26', hasta: null }, eventosDe('GR7SA'), eventosDe('GR1QA'));
  assert.ok(!jueves.enOtro.has('GR1QA:P4') && !jueves.delegados.has('GR7SA:P4'));
  // Lo ya registrado en su paralelo se queda allí.
  const yaVino = planDelCambio({ desde: '2026-11-23', hasta: null }, eventosDe('GR7SA'), eventosDe('GR1QA'), new Set(['GR7SA:P4']));
  assert.ok(!yaVino.delegados.has('GR7SA:P4') && yaVino.delegados.has('GR7SA:T4'));
  // Con fecha de regreso: desde el 9 de diciembre vuelve a GR7SA.
  const vuelve = planDelCambio({ desde: '2026-11-30', hasta: '2026-12-09' }, eventosDe('GR7SA'), eventosDe('GR1QA'));
  assert.deepEqual(ids(vuelve.delegados), ['GR7SA:T4>GR1QA:T4']);
  // Feriado allá (T4 de GR3QA en la Semana Politécnica): esa la hace en su paralelo.
  const feriado = planDelCambio({ desde: '2026-11-23', hasta: null }, eventosDe('GR7SA'), eventosDe('GR3QA'));
  assert.ok(!feriado.enOtro.has('GR3QA:T4') && !feriado.delegados.has('GR7SA:T4'));
  // SQI: GR1AA → GR6CD. P4 y su TC4 allá; el T4 de GR6CD (25 de noviembre) ya pasó, así que el T4 lo hace en GR1AA.
  const sqi = planDelCambio({ desde: '2026-11-30', hasta: null }, eventosDe('GR1AA'), eventosDe('GR6CD'));
  assert.equal(sqi.delegados.get('GR1AA:P4'), 'GR6CD:P4');
  assert.equal(sqi.delegados.get('GR1AA:TC4'), 'GR6CD:TC4');
  assert.ok(!sqi.delegados.has('GR1AA:T4'));
  assert.ok(sqi.enSuParalelo.has('GR1AA:T4'), 'el T4 le queda en su paralelo');
  assert.ok(!sqi.enSuParalelo.has('GR1AA:P4'));
});

test('plan: no suma actividades: lo que su paralelo no tiene (feriado o fuera de su cronograma) tampoco lo hace allá', () => {
  // GR1QA tiene la P6 el 24 de diciembre (Navidad, feriado); GR7SA la tiene el 23. Quien es de GR1QA no hace la P6 en GR7SA.
  const navidad = planDelCambio({ desde: '2026-11-30', hasta: null }, eventosDe('GR1QA'), eventosDe('GR7SA'));
  assert.equal(eventosDe('GR1QA').find((e) => e.codigo === 'P6').estado, 'feriado');
  assert.ok(!navidad.delegados.has('GR1QA:P6') && !navidad.enOtro.has('GR7SA:P6'));
  assert.ok(!navidad.enSuParalelo.has('GR1QA:P6'), 'no cuenta, como para su grupo');
  // Al revés, quien es de GR7SA hace la P6 en su paralelo (en GR1QA no hay clase ese día).
  const alReves = planDelCambio({ desde: '2026-11-30', hasta: null }, eventosDe('GR7SA'), eventosDe('GR1QA'));
  assert.ok(alReves.enSuParalelo.has('GR7SA:P6') && !alReves.delegados.has('GR7SA:P6'));
  // Lo que solo tiene el otro paralelo (el taller complementario de GR1AA) no lo hace.
  const solo = planDelCambio({ desde: '2026-11-23', hasta: null }, eventosDe('GR6CD'), eventosDe('GR1AA'));
  assert.ok(!solo.enOtro.has('GR1AA:COMPLEMENTARIO'));
});

// x1 y x2 son de GR7SA (grupo 1); h1 es de GR1QA (grupo 1).
async function escenario() {
  const db = abrirBase(`cambio-${randomUUID()}`);
  await db.estudiantes.bulkPut([
    { id: 'x1', codigo: 'x1', nombre: 'PEREZ ANA', curso: 'GR7SA', estado: 'nomina', grupo_excel: '1', numero: 1 },
    { id: 'x2', codigo: 'x2', nombre: 'LOPEZ LUIS', curso: 'GR7SA', estado: 'nomina', grupo_excel: '1', numero: 2 },
    { id: 'h1', codigo: 'h1', nombre: 'ANFITRION UNO', curso: 'GR1QA', estado: 'nomina', grupo_excel: '1', numero: 1 },
    { id: 's1', codigo: 's1', nombre: 'SQI UNO', curso: 'GR1AA', estado: 'nomina', grupo_excel: '1', numero: 1 },
  ]);
  const cargar = async (paralelo) => {
    const reg = await registrosDelCurso(db, paralelo, cfg);
    const curso = cfg.cursoPorId[paralelo];
    const eventos = generarEventos(cfg, curso, reg.cambios_evento);
    const ctx = crearContexto(cfg, curso, eventos, reg);
    return { reg, ctx, ev: (codigo) => eventos.find((e) => e.codigo === codigo) };
  };
  return { db, cargar };
}

test('asiste en GR1QA: allá aparece en sus sesiones y lo que hace allá es su nota en GR7SA (asistencia, taller, control, preparatorio, décimas)', async () => {
  const { db, cargar } = await escenario();
  await asistirEnOtroParalelo(db, cfg, 'x1', 'GR1QA', '2026-11-30', AHORA);

  let alla = await cargar('GR1QA');
  const t4 = alla.ev('T4');
  assert.ok(gruposDe(alla.ctx, t4).has('x1'), 'aparece en el T4 de GR1QA');
  assert.equal(gruposDe(alla.ctx, t4).get('x1'), null, 'sin grupo al principio');
  assert.ok(!gruposDe(alla.ctx, alla.ev('P4')).has('x1'), 'no en la P4 de GR1QA (ya la hizo en GR7SA)');
  assert.ok(!activos(alla.reg.estudiantes).some((e) => e.id === 'x1'), 'no cuenta en la lista de GR1QA');

  let aqui = await cargar('GR7SA');
  assert.ok(!gruposDe(aqui.ctx, aqui.ev('T4')).has('x1'), 'no está en los grupos del T4 de GR7SA');
  assert.ok(gruposDe(aqui.ctx, aqui.ev('T4')).has('x2'));
  assert.equal(gruposDe(aqui.ctx, aqui.ev('P4')).get('x1'), '1', 'la P4 la hace en GR7SA');
  assert.equal(notaEvento(aqui.ctx, aqui.ev('T4'), 'x1').estado, 'pendiente');

  // En GR1QA: al grupo 1, pase cerrado, evaluación del grupo, control y revisión del preparatorio.
  await moverEstudiante(db, t4.id, gruposDe(alla.ctx, t4), 'x1', '1', AHORA);
  alla = await cargar('GR1QA');
  await cerrarPase(db, t4.id, gruposDe(alla.ctx, t4), 'sin grupo', AHORA);
  await guardarPuntaje(db, t4.id, gruposDe(alla.ctx, t4), '1', 'integral', 2, AHORA);
  await agregarAlControl(db, t4.id, ['x1'], {}, AHORA);
  await puntuarPregunta(db, t4.id, 'x1', 0, 1, AHORA);
  await marcarRevisionPreparatorio(db, t4.id, true, AHORA);
  await otorgarDecimas(db, t4.id, ['x1', 'h1'], { valor: 0.4, unidad: 'grupo', grupo: '1' }, AHORA);

  alla = await cargar('GR1QA');
  aqui = await cargar('GR7SA');
  const deAlla = notaEvento(alla.ctx, alla.ev('T4'), 'x1');
  const n = notaEvento(aqui.ctx, aqui.ev('T4'), 'x1');
  assert.equal(deAlla.estado, 'calculada');
  assert.deepEqual([n.estado, n.valor, n.evento, n.otroParalelo], ['calculada', deAlla.valor, 'GR7SA:T4', 'GR1QA']);
  assert.equal(n.valor, notaEvento(alla.ctx, alla.ev('T4'), 'h1').valor, 'la misma nota que su grupo de allá');
  assert.deepEqual([asistenciaDe(aqui.ctx, aqui.ev('T4'), 'x1').estado, asistenciaDe(aqui.ctx, aqui.ev('T4'), 'x1').otroParalelo], ['presente', 'GR1QA']);
  assert.equal(notaControl(aqui.ctx, aqui.ev('T4'), 'x1').valor, 0.5);
  assert.equal(notaPreparatorio(aqui.ctx, aqui.ev('T4'), 'x1').estado, 'calculada');
  assert.equal(bonoDecimas(aqui.ctx, 'x1', 2).premio, 0.4, 'las décimas de allá van a su bono');
  assert.equal(bonoDecimas(alla.ctx, 'x1', 2).puntos, 0, 'en GR1QA no tiene bono');
  assert.equal(bonoDecimas(aqui.ctx, 'x2', 2).puntos, 0, 'sus compañeros de GR7SA no cambian');
  const t4Item = notaBimestre(aqui.ctx, 'x1', 2).componentes.flatMap((c) => c.items ?? []).find((i) => i.codigo === 'T4');
  assert.deepEqual([t4Item.estado, t4Item.otroParalelo], ['calculada', 'GR1QA']);

  // El resumen del T4 de GR7SA la muestra (sin grupo de aquí) con la nota de allá.
  const fila = resumenEvento(aqui.ctx, aqui.ev('T4')).filas.find((f) => f.estudiante.id === 'x1');
  assert.deepEqual([fila.otroParalelo, fila.nota.valor], ['GR1QA', n.valor]);

  // Excel: su fila de GR7SA lleva la nota del T4 y la observación del cambio.
  const columnas = columnasDeLaApp(cfg, cfg.cursoPorId.GR7SA, aqui.ctx.eventos);
  const valores = valoresDelEstudiante(aqui.ctx, columnas, 'x1', { hoy: '2026-12-04', grupos: new Map() });
  assert.equal(valores.get('B2:T4'), Math.round(n.valor * 1000) / 100);
  assert.match(valores.get('observaciones'), /asiste en GR1QA desde el .* \(cambio interno\): T4.* de allá/);
});

test('con fecha de regreso vuelve a su paralelo; quitar el cambio borra lo de allá y deja lo de aquí', async () => {
  const { db, cargar } = await escenario();
  await asistirEnOtroParalelo(db, cfg, 'x1', 'GR1QA', '2026-11-30', AHORA);
  let alla = await cargar('GR1QA');
  const t4 = alla.ev('T4');
  await moverEstudiante(db, t4.id, gruposDe(alla.ctx, t4), 'x1', '1', AHORA);

  await terminarCambioInterno(db, 'x1', '2026-12-09', AHORA);
  alla = await cargar('GR1QA');
  let aqui = await cargar('GR7SA');
  assert.equal(gruposDe(alla.ctx, alla.ev('T4')).get('x1'), '1', 'el T4 sigue allá');
  assert.ok(!gruposDe(alla.ctx, alla.ev('P5')).has('x1'), 'la P5 ya no');
  assert.ok(gruposDe(aqui.ctx, aqui.ev('P5')).has('x1'), 'vuelve a los grupos de GR7SA');
  assert.ok(!gruposDe(aqui.ctx, aqui.ev('T4')).has('x1'));
  await assert.rejects(terminarCambioInterno(db, 'x1', '2026-11-30', AHORA), /después del inicio/);

  await quitarCambioInterno(db, 'x1');
  alla = await cargar('GR1QA');
  aqui = await cargar('GR7SA');
  assert.equal(await db.grupos_evento.where('evento').equals(t4.id).filter((f) => f.estudiante === 'x1').count(), 0, 'se borró lo de allá');
  assert.ok(!gruposDe(alla.ctx, alla.ev('T4')).has('x1'));
  assert.ok(gruposDe(aqui.ctx, aqui.ev('T4')).has('x1'), 'vuelve a su T4');
  assert.equal(notaEvento(aqui.ctx, aqui.ev('T4'), 'x1').otroParalelo, undefined);
  assert.equal((await db.estudiantes.get('x1')).curso, 'GR7SA');
});

test('solo entre mis cursos de la misma metodología, una vez, con fecha del semestre y sin cambiar el código', async () => {
  const { db } = await escenario();
  await assert.rejects(asistirEnOtroParalelo(db, cfg, 'x1', 'GR1AA', '2026-11-30', AHORA), /misma metodología/);
  await assert.rejects(asistirEnOtroParalelo(db, cfg, 'x1', 'GR7SA', '2026-11-30', AHORA), /ya es de GR7SA/);
  await assert.rejects(asistirEnOtroParalelo(db, cfg, 'x1', 'GR8XX', '2026-11-30', AHORA), /no es uno de tus cursos/);
  await assert.rejects(asistirEnOtroParalelo(db, cfg, 'x1', 'GR1QA', '2027-03-01', AHORA), /dentro del semestre/);
  await assert.rejects(asistirEnOtroParalelo(db, cfg, 'x1', 'GR1QA', '', AHORA), /Falta la fecha/);
  await assert.rejects(asistirEnOtroParalelo(db, cfg, 'zzz', 'GR1QA', '2026-11-30', AHORA), /no está en la lista/);
  await asistirEnOtroParalelo(db, cfg, 'x1', 'GR1QA', '2026-11-30', AHORA);
  await assert.rejects(asistirEnOtroParalelo(db, cfg, 'x1', 'GR3MB', '2026-12-07', AHORA), /ya tiene un cambio interno/);
  const e = await db.estudiantes.get('x1');
  assert.deepEqual([e.curso, e.estado, e.asiste.paralelo, e.asiste.desde, e.asiste.hasta], ['GR7SA', 'nomina', 'GR1QA', '2026-11-30', null]);
});

test('conserva las actividades de su grupo: las mismas que cuentan y las mismas que no, en los dos sentidos', async () => {
  const { db, cargar } = await escenario();
  await db.estudiantes.put({ id: 'h2', codigo: 'h2', nombre: 'ANFITRION DOS', curso: 'GR1QA', estado: 'nomina', grupo_excel: '1', numero: 2 });
  await asistirEnOtroParalelo(db, cfg, 'x1', 'GR1QA', '2026-11-30', AHORA);
  await asistirEnOtroParalelo(db, cfg, 'h1', 'GR7SA', '2026-11-30', AHORA);
  for (const [paralelo, quien, companero] of [['GR7SA', 'x1', 'x2'], ['GR1QA', 'h1', 'h2']]) {
    const { ctx } = await cargar(paralelo);
    const cuentan = (id) => ctx.eventos.filter((e) => e.con_nota && notaEvento(ctx, e, id).estado !== 'excluido').map((e) => e.codigo);
    assert.deepEqual(cuentan(quien), cuentan(companero), `${paralelo}: mismas actividades que su grupo`);
  }
  const deGR7SA = (await cargar('GR7SA')).reg.estudiantes.find((e) => e.id === 'x1').plan_cambio;
  assert.ok(deGR7SA.enSuParalelo.includes('GR7SA:P6'), 'la P6 la hace en GR7SA');
});
