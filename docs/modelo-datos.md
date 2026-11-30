# Modelo de datos

Ajuste del modelo sugerido en el §4 del plan. Rige desde la Fase 1.

## Qué se guarda y qué se calcula

| Qué | Dónde vive | Notas |
|---|---|---|
| Cursos, calendario, feriados, esquemas de nota, rúbricas, etiquetas, preguntas | `/config` (viaja con la app) | Nunca en el código ni en la base de datos. Se valida con `npm run config`. |
| Eventos (una actividad de un curso) | **Se calculan** desde la configuración (`src/nucleo/calendario.js`) | Id estable `PARALELO:CÓDIGO`: `GR2QB:P1`, `GR1AA:TC1`, `GR2QB:INTRO`, `GR2QB:PLIC`. Solo se guardan sus cambios manuales (`cambios_evento`). |
| Estudiantes | Base local (IndexedDB) | Se leen del Excel del semestre. |
| Todo lo registrado en clase o fuera de ella | Base local (IndexedDB, con Dexie) | Una base por semestre: `lab-mn-2026B`. |
| Notas | **Se calculan** con el motor (`src/nucleo/motor.js`) | Nunca se guardan notas derivadas; así un cambio (un pase corregido, un ajuste) se refleja en todo. |

Cambios respecto al §4:
- **Eventos calculados.** Antes eran una tabla `events`; así no hay que mantenerla sincronizada con el calendario. Los cambios manuales de estado van en `cambios_evento`.
- **Cursos en la configuración.** Antes eran una tabla `courses`.
- **Nombre completo en un solo campo.** `apellidos` y `nombres` desaparecen por la decisión de Joel de no separarlos.
- **Control oral en una fila por estudiante y evento,** con la lista de puntajes de las preguntas (hasta 3).
- **Pase cerrado.** Se agregó la tabla `pases` para saber si el pase del evento se cerró.

## Tablas

Claves entre corchetes: compuestas. Todas las tablas de registro llevan `fecha` (ISO, momento del último cambio).

| Tabla | Clave | Campos | Para qué | En el plan (§4) |
|---|---|---|---|---|
| `estudiantes` | `id` (= código único) | `codigo`, `nombre` (apellidos y nombres, sin separar), `curso`, `estado` (`nomina` · `pendiente` · `baja` · `visitante`), `grupo_excel`, `observacion_excel` (solo lectura), `numero` (N° en el Excel), `actualizado`; un visitante lleva además `visita` (`evento`, `paralelo`, `profesor`); un estudiante agregado en la app lleva `agregado` (fecha); `ajustes_razonables: true` (opcional) marca a quien Bienestar Estudiantil indicó que requiere ajustes razonables (solo la marca, sin motivo; no afecta notas, feedback ni Excel; sobrevive a leer el Excel) | Lista de cada curso. Un estudiante **agregado en la app** (por ejemplo, de matrícula extraordinaria) entra como `pendiente` desde el grupo de un evento; leer el Excel no lo da de baja mientras no aparezca en él, y cuando aparece pasa a ser uno más (`agregado` vuelve a `null`) (0.11.1). Su código y su nombre se corrigen en la app; si cambia el código, sus filas pasan al nuevo (0.11.2). Desde la pantalla del curso («Estudiantes › Agregar un estudiante») se suma uno nuevo, sin grupo, o se **pasa** uno de mis otros cursos: cambia su `curso`, queda `pendiente` y `viene_de` guarda cómo estaba (`curso`, `estado`, `grupo_excel`, `numero`…) para devolverlo si fue un error; lo registrado en los eventos del curso anterior se conserva allá, y leer el Excel lo deja en el curso que diga el Excel (0.12.6). Un **cambio interno de paralelo** (0.12.39) se guarda en la ficha del estudiante como `asiste` (`paralelo`, `desde`, `hasta` o null, `fecha`): no cambia su `curso`, sobrevive a leer el Excel y, al leer el otro curso, aparece allí como una copia de visita con `asiste_aqui` (`de`, `desde`, `hasta`, `eventos` donde aparece, `delegados`: evento de su curso → evento de allá), que no se guarda; su curso recibe `reg.vinculos` («evento|estudiante» → contexto y evento de allá) y las décimas de allá (ver `src/nucleo/asiste.js` y `src/datos/consultas.js`). Un **visitante** es un estudiante de otro docente que recupera en una sesión del curso: su id es `v-<código>-<paralelo>-<actividad>`, solo aparece en ese evento y no va al Excel (Fase 6) | `students` |
| `grupos_evento` | `[evento+estudiante]` | `grupo` (texto, o `null` = sin grupo) | Grupos del evento (ver abajo) | `event_groups` |
| `asistencia` | `[evento+estudiante]` | `estado` (`presente` · `no_vino` · `salio` · `se_retiro_antes`), `motivo`, `observacion`, `sin_coloquio` (opcional, solo talleres: estuvo en clase pero no hizo el coloquio; la asistencia no cambia y el taller queda en 0) | Pase final por grupo, observaciones por estudiante y faltas anotadas antes del pase (no ingresa, salió) | `attendance` |
| `pases` | `evento` | `cerrado`, `cerrado_en` | Pase cerrado: sin pase cerrado no se calculan notas | (nuevo) |
| `revisiones_grupo` | `[evento+grupo]` | `verificado` (integrantes revisados), `trabajo_firmado`, `penalizacion_total`, `motivo_penalizacion`, `nota_fijada` (opcional, 0.12.29: nota del grupo con decimales, en las unidades de la actividad —sobre 10 en una práctica, sobre el máximo de la escala en un taller—; manda sobre la de la rúbrica, que se conserva; las décimas de premio se suman encima y la penalización total manda sobre ambas; `notaGrupo` la devuelve con `fijada`, `nota_fijada`, `tope` y `valor_rubrica`) | Cierre del trabajo de cada grupo y nota fina | `group_checks` |
| `puntajes` | `[evento+grupo+aspecto]` | `valor` | Un puntaje por grupo, evento y aspecto o criterio (formato largo) | `group_scores` |
| `etiquetas` | `[evento+grupo+etiqueta]` | | Etiquetas rápidas marcadas a un grupo | `tags_applied` |
| `notas` | `[evento+unidad+unidad_id]` | `unidad` (`grupo` · `estudiante`), `texto` | Nota del profesor, escrita o dictada | `notes` |
| `controles` | `[evento+estudiante]` | `estado` (`sorteado` · `respondio` · `no_esta` · `salio`), `puntajes` (lista 0/1/2, Clásica), `aprobado` (SQI), `conceptos` (opcional, desde la Fase 8: ids de `conceptos_control` de la actividad, alineados con `puntajes`; en SQI, uno), `orden`, `manual` | Control oral | `oral_control` |
| `revision_preparatorio` | `evento` | `revisada` | «Revisión hecha: todos cumplieron» | `prep_review` |
| `novedades_preparatorio` | `[evento+estudiante]` | `nivel` (1 incompleto · 0 no lo hizo · `null` en SQI), `no_ingresa`, `observacion` | Solo las excepciones de la revisión en la puerta | `prep_novedades` |
| `ajustes` | `[evento+estudiante]` | `valor` (0–1), `motivo` (obligatorio) | Ajuste individual explícito de la nota del evento | `overrides` |
| `retroalimentaciones` | `[evento+grupo]` | `dada` | Retroalimentación de la práctica anterior dada en el taller (`evento` = el taller; `grupo` = el de la práctica). Desde la versión 2 de la base (Fase 4) | (nuevo) |
| `recuperaciones` | `[evento+estudiante]` | `estado` (`solicitada` · `realizada` · `no_asistio`), `nota` (0–1, si se realizó), `motivo` (`justificada` · `feriado`), `detalle` (dónde y cuándo) | Recuperación de un estudiante del curso en otra sesión. Las recuperaciones **vinculadas** (0.12.11) no se guardan: `registrosDelCurso(db, paralelo, cfg)` las calcula desde los visitantes de otros cursos míos con el mismo código y metodología, y llevan `vinculada: { evento, visitante }`; una fila escrita a mano manda sobre la vinculada. Desde la versión 4 de la base (Fase 6) | `recoveries` |
| `plic` | `[evento+estudiante]` | `completo_valido` | PLIC del 2.º bimestre (`evento` = `PARALELO:PLIC`). Desde la versión 4 (Fase 6) | `plic` |
| `trabajos_casa` | `[evento+unidad+unidad_id]` | `unidad` (`grupo` · `estudiante`, según `unidad_calificacion` del TC), `unidad_id` (número de grupo o código), `entregado`, `puntajes` (`{ pregunta: puntos }`), `etiquetas` (ids de la configuración), `descuento` (puntos, múltiplo de 0.1) y `descuento_motivo` (opcionales: sanción por redacción u ortografía, que la rúbrica no cubre; se resta de la suma sin bajar de 0), `nota_fijada` (opcional, 0.12.31: nota directa del TC con decimales, en puntos sobre la escala total; manda sobre las preguntas y el descuento, que se conservan; `entregado: false` sigue mandando; `notaTrabajo` la devuelve con `fijada`, `nota_fijada` y `puntos_rubrica`) | TC de SQI pregunta por pregunta. `entregado: false` vale 0 y conserva los puntajes por si fue un toque equivocado. Desde la versión 3 de la base (Fase 5) | `homework` |
| `feedback` | `[evento+unidad+unidad_id]` | `unidad` (`grupo` · `estudiante`), `texto` (el editado, o `null`), `base` (el texto generado cuando se editó), `copiado` (momento en que se copió o compartió) | Solo lo que el profesor hizo con el feedback: el texto generado no se guarda, se arma cada vez con lo registrado. Si lo registrado cambia después de editar, `base` ya no coincide y la app lo avisa. Desde la versión 5 (Fase 7) | (nuevo) |
| `cambios_evento` | `evento` | `estado` (`sin_clase` · `normal`), `motivo` | Cambios manuales del calendario (clase suspendida, semana 1 sin clase) | `events.estado` |
| `decimas` | `[evento+id]` | `estudiante`, `valor` (múltiplo de 0.1, en décimas de punto sobre 10), `motivo`, `lote` (las filas de un mismo premio), `unidad` (`grupo` · `estudiante`), `grupo` (solo informativo) | Premio en décimas por responder una pregunta compleja. `evento` = donde se ganó. Desde la 0.12.30 dan un **bono a la nota del bimestre** (`bonoDecimas` en `motor.js`): cada punto de premio vale 0.625 (el mayor premio dado, 0.8, vale 0.5) y un estudiante no recibe más de 0.5 por bimestre; cuenta en el bimestre del evento donde se ganó y la nota del bimestre no pasa de su total. Ya no se suman a la nota de la práctica. Un premio de grupo guarda una fila por integrante presente, visitas incluidas (id `v-…`); si la visita es mío y de la misma metodología, `decimasVinculadas` lo trae a su curso al leer (sin copiar) y cuenta en el bimestre de la sesión (`evento_bimestre`). Desde la versión 6 de la base (0.12.14) | (nuevo) |
| `importaciones` | autoincremental | `tipo` (`excel_semestre` · `asistencia_semana1` · `respaldo`), `archivo`, `resumen` (solo conteos) | Historial de lecturas del Excel y de restauraciones | (nuevo) |
| `meta` | `clave` | `valor` | Datos sueltos: último respaldo, versión del modelo | (nuevo) |


**Versiones de la base** (`VERSION_BASE` en `src/db.js`). Una versión nueva solo agrega tablas o índices; Dexie actualiza la base del dispositivo al abrirla, sin perder datos. Una prueba lo comprueba.
- 1: Fases 1 a 3.
- 2: Fase 4, con la tabla `retroalimentaciones`.
- 3: Fase 5, con la tabla `trabajos_casa`.
- 4: Fase 6, con las tablas `recuperaciones` y `plic`.
- 6: 0.12.14, con la tabla `decimas`.
- 5: Fase 7, con la tabla `feedback`.

**Lo último que se escribió en el Excel** (`excel_writes` en el §4) no va en la base: va en la hoja oculta «_app» del propio Excel (ver `docs/excel.md`). Así viaja con el archivo y no se pierde cuando la Mac importa un respaldo del iPhone, que reemplaza toda la base.

**Datos solo de este dispositivo** (base aparte `lab-mn-2026B-local`, que no va en el respaldo):
- La carpeta del Excel elegida en Chrome.
- El último respaldo importado.
- El registro de escrituras en el Excel (solo conteos).
- El nombre del profesor (Datos › Este dispositivo), para la columna PROFESOR de las hojas de coordinación y la firma del texto para otros profesores. No está en la configuración porque el repositorio es público; se escribe una vez en el iPhone y otra en la Mac.

## Reglas del modelo

- **Todo se enlaza por el código único.** El nombre solo se muestra y se exporta; quitarlo más adelante no rompe nada.
- **Nunca se guardan correos.** El lector del Excel no lee la columna de correo. Una prueba automática recorre toda la base y comprueba que ningún valor contenga «@».
- **Guardado inmediato:** cada toque escribe su fila. No hay botón «guardar».
- **Faltas registradas antes del pase.** «No ingresa» (preparatorio) y «salió» (control) se escriben en `asistencia` en el momento. El pase final las muestra ya marcadas.
- **Pase completo al cerrar.** Mientras el pase está abierto, en `asistencia` solo hay excepciones («no vino», «se retiró antes», «no ingresa», «salió») y observaciones. Al cerrar el pase, la app escribe una fila por estudiante:
  - Quien está en un grupo y no tiene falta queda presente.
  - Quien no quedó en ningún grupo queda como «no vino», con el motivo «sin grupo al cerrar el pase»; la app lo confirma antes.
  Así, un estudiante agregado después, por ejemplo por un cambio de nómina, no recibe notas de un evento al que no consta que asistió: queda «no consta en el pase» hasta que Joel lo registre.

**Grupos de un evento:**
- Si el evento tiene instantánea en `grupos_evento`, se usa esa.
- Si no, se toma la del evento anterior más cercano del curso que la tenga.
- Si no hay ninguna, se usan los grupos del Excel (`grupo_excel`).

**Eliminar un grupo** (0.12.9; pantalla del grupo › «Eliminar este grupo…», con el pase abierto): los integrantes que faltaron («no vino» o «salió») quedan sin grupo y los demás pasan a otro grupo o a «sin grupo»; se borra lo registrado del grupo (puntajes, etiquetas, pase y firma, notas y feedback; las entregas de sus TC y la retroalimentación del taller siguiente). Los grupos no se renumeran: si se elimina el 2, quedan 1, 3, 4…; el cambio pasa a los eventos siguientes sin instantánea propia.

La instantánea se crea la primera vez que se registra algo de grupo en el evento: un puntaje, el pase de un grupo o un cambio de grupo. Desde ahí las notas de ese evento ya no cambian si después se mueven estudiantes en otro evento. Un cambio de grupo pasa a los eventos siguientes que aún no tienen instantánea.

**Trabajos en casa:**
- Usan los grupos y la asistencia de su práctica (`evento.practica`). Calificar un TC no crea instantánea de grupos: si en la práctica se mueve a alguien, el TC lo sigue.
- La nota del TC (por grupo) se copia a los integrantes que estuvieron en la práctica; quien faltó tiene 0.
- La nota del profesor del TC va en `notas`, con la misma unidad que el TC.

## Respaldo del día (archivo Excel) · desde la versión 0.6.0

El respaldo es **un solo archivo Excel** (`respaldo-lab-mn-2026B-AAAA-MM-DD-HHMM.xlsx`) para subir a Drive cada día:
- **Para leer:**
  - «Léeme», con lo registrado ese día.
  - Una hoja por curso con las mismas columnas que la app escribe en el Excel del semestre.
  - «Asistencia (app)» y «Detalle (app)».
- **Para restaurar:** la hoja muy oculta `_respaldo` guarda el respaldo completo, que es el mismo JSON de abajo. Va partido en celdas de hasta 30 000 caracteres; los emojis y U+FFFE/U+FFFF se guardan como escapes de JSON.

«Restaurar un respaldo…» acepta este Excel, el .zip del respaldo completo y el JSON. Una prueba comprueba que el Excel guarda exactamente los mismos datos que el JSON.

La app avisa en Inicio cuando hay registros sin respaldar:
- Cada escritura en la base anota la hora en el dispositivo, con un middleware de Dexie (`abrirBase(nombre, { alCambiar })`).
- Exportar el respaldo anota la hora del respaldo.
- Restaurar también la anota, porque los datos quedan iguales a un archivo de respaldo.
- Desde la Fase 9, si pasaron más de `recordatorio_dias` (`config/respaldo.json`) el aviso es urgente.

**Fase 9** (ver `docs/respaldo.md`):
- El **respaldo completo** (.zip) lleva el JSON y un CSV por tabla.
- El **paquete de eventos** pasa uno o varios eventos de un dispositivo a otro.
- Al restaurar o recibir eventos, la app avisa si se perderían cambios de este dispositivo.

## Respaldo (formato JSON)

```json
{
  "formato": "lab-mn-respaldo",
  "version": 1,
  "semestre": "2026B",
  "creado": "2026-10-05T11:02:00.000Z",
  "app": "0.6.0",
  "config": "4dd857fec9e1",
  "tablas": { "estudiantes": [ … ], "asistencia": [ … ], … }
}
```

- Contiene todas las tablas y es el archivo que pasa del iPhone a la Mac. Viaja dentro del respaldo del día (Excel), dentro del respaldo completo (.zip) o solo.
- Restaurar **reemplaza todo** lo del dispositivo, previa confirmación.
- Un respaldo de una versión anterior de la app (sin alguna tabla nueva) se puede restaurar: la tabla que falta queda vacía. Uno de una versión más nueva, con tablas que esta versión no conoce, se rechaza.
- Nombre del archivo: `respaldo-lab-mn-2026B-AAAA-MM-DD-HHMM.json` (en el .zip, con la misma base).
- La clave de cada tabla está también en `CLAVES` (`src/nucleo/tablas.js`). Sirve para reconocer la misma fila en dos dispositivos y para ordenar las columnas de los CSV, y una prueba la compara con `TABLAS`.
- Tiene datos de estudiantes: el `.gitignore` impide que entre al repositorio.
