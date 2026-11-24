import { test } from 'node:test';
import assert from 'node:assert/strict';

import { generarEventos, eventoSugerido, motivoSinClase, semanaDeFecha } from '../src/nucleo/calendario.js';
import { diaDeFecha, lugarDeClase } from '../src/nucleo/util.js';
import { configReal } from './ayudas.js';

const cfg = configReal();
const eventosDe = (paralelo) => generarEventos(cfg, cfg.cursoPorId[paralelo]);

test('cada curso tiene una sesión por semana de clase, en su día, con la actividad de su cronograma', () => {
  for (const curso of cfg.cursos) {
    const eventos = generarEventos(cfg, curso);
    const sesiones = eventos.filter((e) => e.sesion);
    // Semanas 1–18 menos el receso (14): 17 sesiones.
    assert.deepEqual(sesiones.map((e) => e.semana), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 15, 16, 17, 18], curso.paralelo);
    for (const e of sesiones) {
      assert.equal(diaDeFecha(e.fecha), curso.dia, `${e.id} cae en ${diaDeFecha(e.fecha)}`);
      assert.equal(semanaDeFecha(cfg, e.fecha), e.semana, e.id);
    }
    const conNota = eventos.filter((e) => e.con_nota).map((e) => e.codigo);
    const esperadas = ['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'PLIC'];
    if (curso.metodologia === 'SQI') esperadas.push('TC1', 'TC2', 'TC3', 'TC4', 'TC5', 'TC7');
    assert.deepEqual([...conNota].sort(), [...esperadas].sort(), curso.paralelo);
  }
});

test('cronogramas A y B: P1 en la semana 2 (A) o 4 (B); T1 en la 4 (A) o 2 (B)', () => {
  const a = eventosDe('GR2QB'), b = eventosDe('GR3QA');
  const sem = (ev, cod) => ev.find((e) => e.codigo === cod).semana;
  assert.equal(sem(a, 'P1'), 2); assert.equal(sem(a, 'T1'), 4);
  assert.equal(sem(b, 'P1'), 4); assert.equal(sem(b, 'T1'), 2);
  assert.equal(eventosDe('GR2QB').find((e) => e.codigo === 'P1').fecha, '2026-10-05');
  assert.equal(eventosDe('GR1QA').find((e) => e.codigo === 'P1').fecha, '2026-10-08');
});

test('las sesiones perdidas coinciden con el Anexo H.3', () => {
  const esperado = {
    GR2QB: ['T2', 'P4', 'P5'], GR9EB: ['T2', 'P4', 'P5'], GR3MB: ['T2', 'P5'],
    GR1AA: ['T2'], GR4EB: ['T2'],
    GR6CD: [], GR7SA: [],
    GR7EB: ['P4'],
    GR3QA: ['T4', 'T6'],
    GR1QA: ['P6'],
  };
  for (const curso of cfg.cursos) {
    const perdidas = generarEventos(cfg, curso).filter((e) => e.estado === 'feriado' && e.sesion).map((e) => e.codigo);
    assert.deepEqual(perdidas, esperado[curso.paralelo], curso.paralelo);
  }
});

test('motivos de los feriados', () => {
  const t2 = eventosDe('GR2QB').find((e) => e.codigo === 'T2');
  assert.equal(t2.motivo, 'Día de los Difuntos');
  assert.equal(eventosDe('GR1AA').find((e) => e.codigo === 'T2').motivo, 'Independencia de Cuenca');
  // Integración Politécnica: suspendida hasta nuevo aviso (11-oct-2026); esa semana hay clases normales.
  assert.equal(motivoSinClase(cfg, '2026-10-14', cfg.cursoPorId.GR7EB), null);
  assert.equal(motivoSinClase(cfg, '2026-10-14', cfg.cursoPorId.GR7SA), null);
  assert.equal(motivoSinClase(cfg, '2026-12-30', cfg.cursoPorId.GR7SA), 'Receso');
});

test('Semana Politécnica (23–27 nov): solo hay clases de 07:00–09:00 y 14:00–16:00, también el lunes', () => {
  const conClase = ['GR3MB', 'GR1AA', 'GR4EB', 'GR6CD', 'GR7SA', 'GR1QA'];
  for (const curso of cfg.cursos) {
    const e = eventosDe(curso.paralelo).find((x) => x.semana === 9 && x.sesion);
    assert.equal(e.estado, conClase.includes(curso.paralelo) ? 'normal' : 'feriado', curso.paralelo);
    if (e.estado === 'feriado') assert.equal(e.motivo, 'Semana Politécnica', curso.paralelo);
  }
  assert.equal(motivoSinClase(cfg, '2026-11-20', cfg.cursoPorId.GR7EB), null);
  assert.equal(motivoSinClase(cfg, '2026-11-30', cfg.cursoPorId.GR2QB), null);
});

test('GR1AA (A-SQI): taller complementario sin nota en la semana 9 y lo demás corrido una semana; GR6CD no cambia', () => {
  const eventos = eventosDe('GR1AA');
  const comp = eventos.find((e) => e.codigo === 'COMPLEMENTARIO');
  assert.deepEqual([comp.fecha, comp.semana, comp.sesion, comp.con_nota, comp.estado], ['2026-11-24', 9, true, false, 'normal']);
  // Reemplaza a una práctica del 2.º bimestre: las décimas que se den ahí no cambian la nota del 1.º, ya enviada.
  assert.equal(comp.bimestre, 2);
  const fechas = Object.fromEntries(eventos.filter((e) => e.sesion && e.semana >= 10).map((e) => [e.codigo, e.fecha]));
  assert.deepEqual(fechas, {
    P4: '2026-12-01', T4: '2026-12-08', P5: '2026-12-15', T5: '2026-12-22', P6: '2027-01-05', T6: '2027-01-12', P7: '2027-01-19', T7: '2027-01-26',
  });
  assert.equal(eventos.find((e) => e.codigo === 'TC4').semana, 10);
  assert.ok(!eventos.some((e) => e.codigo === 'REVISION'), 'la revisión de notas cede su semana');
  assert.ok(eventos.every((e) => e.fecha <= cfg.semestre.ultimo_dia_clases));
  // El orden de las columnas del Excel no cambia.
  assert.deepEqual(eventos.filter((e) => e.con_nota && e.bimestre === 2 && e.tipo !== 'plic').map((e) => e.codigo),
    ['P4', 'TC4', 'T4', 'P5', 'TC5', 'T5', 'P6', 'T6', 'P7', 'TC7', 'T7']);
  const otro = eventosDe('GR6CD');
  assert.deepEqual(['T4', 'P4', 'P7'].map((c) => otro.find((e) => e.codigo === c).fecha), ['2026-11-25', '2026-12-02', '2027-01-13']);
  assert.ok(cfg.cursos.filter((c) => c.paralelo !== 'GR1AA').every((c) => !eventosDe(c.paralelo).some((e) => e.codigo === 'COMPLEMENTARIO')));
});

test('el TC sigue a su práctica: si la práctica se pierde, el TC tampoco cuenta', () => {
  const curso = cfg.cursoPorId.GR1AA;
  const eventos = generarEventos(cfg, curso, [{ evento: 'GR1AA:P2', estado: 'sin_clase', motivo: 'Clase suspendida' }]);
  const tc2 = eventos.find((e) => e.codigo === 'TC2');
  assert.equal(tc2.estado, 'sin_clase');
  assert.match(tc2.motivo, /P2/);
  assert.equal(eventos.find((e) => e.codigo === 'TC1').estado, 'normal');
  assert.equal(tc2.practica, 'GR1AA:P2');
  // Orden del Anexo J: P1, TC1, …, T1
  const orden = eventos.filter((e) => e.con_nota && e.bimestre === 1).map((e) => e.codigo);
  assert.deepEqual(orden, ['P1', 'TC1', 'T1', 'P2', 'TC2', 'T2', 'P3', 'TC3', 'T3']);
});

test('bimestre por actividad: P4 (A) y T4 (B) de la semana 9 cuentan en el 2.º', () => {
  const p4 = eventosDe('GR2QB').find((e) => e.codigo === 'P4');
  const t4 = eventosDe('GR3QA').find((e) => e.codigo === 'T4');
  assert.equal(p4.semana, 9); assert.equal(p4.bimestre, 2);
  assert.equal(t4.semana, 9); assert.equal(t4.bimestre, 2);
  assert.ok(p4.fecha <= cfg.semestre.fin_bimestre_1, 'la semana 9 aún es del 1.er bimestre en el calendario');
});

test('PLIC: jueves 21 de enero de 2027 para todos los cursos, 2.º bimestre', () => {
  for (const curso of cfg.cursos) {
    const plic = generarEventos(cfg, curso).find((e) => e.codigo === 'PLIC');
    assert.equal(plic.fecha, '2027-01-21');
    assert.equal(plic.bimestre, 2);
    assert.equal(plic.sesion, false);
  }
});

test('sesiones con control oral en el 1.er bimestre: GR2QB tiene 5 (pierde el T2)', () => {
  const sesionesB1 = eventosDe('GR2QB').filter((e) => ['practica', 'taller'].includes(e.tipo) && e.bimestre === 1 && e.estado === 'normal');
  assert.deepEqual(sesionesB1.map((e) => e.codigo), ['P1', 'T1', 'P2', 'P3', 'T3']);
});

test('evento sugerido: la sesión de la semana o la próxima', () => {
  const eventos = eventosDe('GR2QB');
  assert.equal(eventoSugerido(cfg, eventos, '2026-10-02').codigo, 'INTRO'); // viernes de la semana 1
  assert.equal(eventoSugerido(cfg, eventos, '2026-10-03').codigo, 'P1');    // sábado: la próxima
  assert.equal(eventoSugerido(cfg, eventos, '2026-10-05').codigo, 'P1');
  assert.equal(eventoSugerido(cfg, eventos, '2026-10-08').codigo, 'P1');   // jueves de la semana 2
  assert.equal(eventoSugerido(cfg, eventos, '2026-12-30').codigo, 'T6');   // receso → la próxima
  assert.equal(eventoSugerido(cfg, eventos, '2027-03-01').codigo, 'REVISION');
});

test('dónde es la clase: laboratorio y aula según el cronograma y el horario asignado del curso', () => {
  const lugar = (paralelo, semana) => {
    const e = eventosDe(paralelo).find((x) => x.semana === semana && x.sesion);
    return lugarDeClase(cfg.cursoPorId[paralelo], e.lugar).texto;
  };
  // Grupo A: lab. en la semana 2 y aula en la 3; grupo B, al revés. Salas del horario asignado (11-oct-2026).
  assert.equal(lugar('GR2QB', 2), 'Laboratorio · LAB 1');
  assert.equal(lugar('GR2QB', 3), 'Aula · E14/P5/E015');
  assert.equal(lugar('GR9EB', 2), 'Laboratorio · LAB 2');
  assert.equal(lugar('GR1AA', 3), 'Aula · E14/P5/E014');
  assert.equal(lugar('GR7EB', 2), 'Laboratorio · LAB 1');
  assert.equal(lugar('GR6CD', 2), 'Aula · E14/P5/E014');
  assert.equal(lugar('GR6CD', 3), 'Laboratorio · LAB 2');
  assert.equal(lugar('GR3QA', 3), 'Laboratorio · LAB 2');
  assert.equal(lugarDeClase(cfg.cursoPorId.GR2QB, null), null);
  assert.deepEqual(lugarDeClase({}, 'aula'), { tipo: 'aula', sala: null, texto: 'Aula', corto: 'aula' });
  const horario = { GR1AA: ['LAB 2', 'E14/P5/E014'], GR1QA: ['LAB 2', 'E14/P5/E014'], GR2QB: ['LAB 1', 'E14/P5/E015'], GR3MB: ['LAB 2', 'E14/P5/E014'],
    GR3QA: ['LAB 2', 'E14/P5/E014'], GR4EB: ['LAB 1', 'E14/P5/E015'], GR6CD: ['LAB 2', 'E14/P5/E014'], GR7EB: ['LAB 1', 'E14/P5/E014'],
    GR7SA: ['LAB 1', 'E14/P5/E014'], GR9EB: ['LAB 2', 'E14/P5/E015'] };
  for (const [p, [lab, aula]] of Object.entries(horario)) assert.deepEqual([cfg.cursoPorId[p].laboratorio, cfg.cursoPorId[p].aula], [lab, aula], p);
});
