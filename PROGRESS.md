# Progreso

Plan: [PROYECTO_LABORATORIOS_v4.md](PROYECTO_LABORATORIOS_v4.md). Al empezar una sesión, leer el plan y este archivo; al terminar una fase, actualizar este archivo y hacer commit.

## Estado

| Fase | Estado | Fecha |
|---|---|---|
| 0. Preparación y configuración del semestre | ✅ Completa | 3-oct-2026 |
| 1. Lectura del Excel, navegación y respaldo | ✅ Completa | 3-oct-2026 |
| 2. La clase: prácticas, control oral, asistencia y preparatorio | ✅ Completa | 3-oct-2026 |
| 3. Escritura en el Excel (Mac, Chrome) | ✅ Completa | 3-oct-2026 |
| 4. Talleres | ✅ Completa | 3-oct-2026 |
| 5. Trabajos en casa (SQI) | ✅ Completa | 3-oct-2026 |
| 6. Nota bimestral, excepciones y coordinación | ✅ Completa | 4-oct-2026 |
| 7. Feedback | ✅ Completa | 4-oct-2026 |
| 8. Métricas | ✅ Completa | 4-oct-2026 |
| 9. Respaldo completo y varios dispositivos | ✅ Completa | 4-oct-2026 |

## Fase 0 (3-oct-2026)

**Hecho**
- **Entorno aislado:**
  - `.venv` (uv) con Python, nodeenv y openpyxl.
  - Node 24.21.0 dentro del mismo `.venv`.
  - Dependencias en `node_modules`.
  - `scripts/crear-entorno.sh` lo recrea. Una guarda impide `npm install` y `npm test` con un Node global.
- **Stack final:**
  - HTML + JavaScript (módulos ES) sin paso de compilación.
  - Preact + htm (13 KB, un solo archivo) para la interfaz.
  - Dexie 4 (IndexedDB).
  - ExcelJS 4.4 para el Excel; se carga solo al leerlo o escribirlo.
  - Pruebas con el corredor de Node, fake-indexeddb y Ajv.
  - Las librerías del navegador están copiadas en `src/vendor` (con licencias).
- **Configuración real** en `/config`:
  - 10 cursos y calendario 2026B (Anexo H).
  - 4 cronogramas: A/B × Clásica/SQI.
  - Esquemas de nota TRAD/SQI B1/B2 (Anexo A).
  - Catálogo de actividades.
  - Aspectos SQI y aspectos por práctica.
  - P1-TRAD, P1-SQI, T1 y TC1–TC7 (Anexos B, C, D y G).
  - Control oral, trabajo preparatorio, Planificación y conocimiento, asistencia y estructura del Excel.
- **Esquemas JSON** en `config/schemas/`. `npm run config` valida forma y reglas cruzadas: pesos que suman 1, TC que suman 10, aspectos oficiales y referencias de etiquetas. También genera `config/manifest.json`.
- **Datos ficticios** en `datos-ejemplo/`, generados con openpyxl copiando el formato de `generar.py`:
  - Excel del semestre con 10 hojas de curso (17 a 22 estudiantes), grupos de 3 y 4, algunos sin grupo, 2 pendientes en fila ámbar y correos falsos.
  - Excel de asistencia de la semana 1.
- **Documentación:** `docs/modelo-datos.md` y `docs/reglas-oficiales.md`.
- **Pruebas** (23): configuración, casos que deben fallar, calendario con las sesiones perdidas del Anexo H y forma del Excel ficticio.

**Decisiones de implementación**
- **Los eventos se calculan desde la configuración; no se guardan.** Id `PARALELO:CÓDIGO`. Solo se guardan los cambios manuales de estado.
- **Sesiones sin nota.** Introducción, refuerzo y revisión de notas también son eventos, para registrar su asistencia (columnas S1…S18).
- **El TC sigue a su práctica.** Si la práctica se pierde, el TC queda excluido.
- **Valores definidos por defecto** (se cambian en la configuración):
  - «Salió» en el control cuenta como control con nota 0 (`control-oral.json → salio`). Pierde la actividad, pero ya tuvo su control.
  - Frases rápidas de observación: «Está pero no trabaja», «Llegó tarde», «Participa poco», «Trabajo destacado» (`asistencia.json`).
- **Planificación y conocimiento.** Su JSON incluye `valor: 1.5`. Los esquemas PLIC del B2 llevan `items: { PLIC: 1 }` para enlazar la actividad.
- **El plan se movió a la raíz de este repositorio** (Anexo E).

## Fase 1 (3-oct-2026) · versión 0.2.0

**Hecho**
- **Base local** (Dexie, una base por semestre: `lab-mn-2026B`) con el modelo de `docs/modelo-datos.md`.
- **Lectura del Excel del semestre** (`src/nucleo/excel-lectura.js`):
  - Busca los encabezados por su texto, en cualquier fila y orden.
  - No lee la columna de correo y quita cualquier correo colado en el nombre o la observación.
  - Reporta errores: filas sin código y códigos repetidos.
  - Avisa de hojas desconocidas, columnas faltantes y diferencias de cronograma o metodología.
- **Importación con vista previa** antes de guardar (nuevos, actualizados, bajas, por curso). Al volver a leer:
  - Agrega a los nuevos.
  - Marca «baja» a quien ya no está, sin borrar sus evaluaciones.
  - Reactiva a quien vuelve.
  - Si una hoja falta, no da de baja a nadie de ese curso.
- **Asistencia de la semana 1** (opcional): presente/no vino en la Introducción, con el pase cerrado. Los cursos sin clase (GR2QB) quedan «sin clase».
- **Navegación** Curso → Evento → Grupo:
  - Metodología y cronograma visibles.
  - Estado de cada evento: pendiente, en curso, pase hecho, evaluado, feriado o sin clase.
  - Sesión sugerida: la de la semana; el fin de semana, la próxima.
- **Grupos por evento** (`src/nucleo/grupos.js`): instantánea propia → evento anterior → Excel. El TC usa los de su práctica.
- **Respaldo JSON:**
  - Exportar (en el iPhone, hoja de compartir para AirDrop; en la Mac, descarga).
  - Restaurar con validación (formato, versión, semestre) y confirmación «Reemplazar todo».
- **PWA:**
  - Manifiesto, íconos (péndulo) y service worker generado por `npm run build` con todos los archivos.
  - Sin conexión: en localhost primero la red; publicada, primero la caché.
  - Una versión nueva se instala solo cuando Joel toca «Actualizar».
- **Demostración** (`?demo=1`): una base aparte con el Excel ficticio, para probar sin tocar los datos reales.
- **Pruebas** (44 en total):
  - Lector del Excel.
  - Importación y relectura.
  - Ningún «@» guardado.
  - Respaldo: exportar → borrar → restaurar → idéntico.
  - Grupos.
  - PWA al día.

**Verificado en el navegador** (375 px):
- Se lee el Excel ficticio y se navega por cursos, eventos y grupos.
- La asistencia de la semana 1 queda registrada.
- Los datos persisten al recargar.
- Con el servidor apagado, la app abre desde la caché con sus datos.

**Notas**
- El panel de vista previa no pudo lanzar el servidor (el proceso quedaba detenido antes de arrancar, probablemente por un permiso de macOS). Se usa `npm run servidor` desde la terminal y el panel se conecta a http://localhost:8765.
- Para instalar la app en el iPhone hace falta publicarla con HTTPS (por ejemplo GitHub Pages). Sin eso, el service worker no se registra fuera de localhost.

## Fase 2 (3-oct-2026) · versión 0.3.0

**Hecho**
- **Motor de notas** (`src/nucleo/motor.js`), funciones puras con desglose de cada nota:
  - Nota de actividad (Clásica, SQI, taller y TC).
  - Elegibilidad según el pase. La falta deja 0 en la actividad, en el preparatorio y, en SQI, en el TC de esa práctica.
  - Replicación de la nota del grupo a sus integrantes presentes.
  - Exclusión por feriado con renormalización, y recuperación.
  - Penalización total y ajuste individual con motivo.
  - Preparatorio derivado de la revisión en la puerta.
  - Control oral y Planificación y conocimiento.
  - Componentes del bimestre: nota acumulada y proyectada, sin mezclarlas.
- **Sorteo del control oral** (`src/nucleo/sorteo.js`):
  - Prioridad a quien no tiene control en el bimestre.
  - Cobertura «faltan N; quedan M sesiones; conviene K», con aviso si K pasa de 4.
  - Excluye a quien no ingresó, faltó o ya fue sorteado.
  - Sorteo con el generador criptográfico.
- **Acciones** (`src/datos/acciones.js`): cada toque se guarda de inmediato. La primera escritura de grupo del evento crea su instantánea de grupos.
- **Pantallas del evento:**
  - **Puerta:** «Revisión hecha: todos cumplieron» y novedades buscando por apellido. Clásica: «incompleto», «no lo hizo» o «no lo hizo y no ingresa»; SQI: «no ingresa».
  - **Control:** indicador de cobertura, Sortear 3/4/+1 o elegir a mano. Hasta 3 preguntas con 0/1/2 (Clásica) o aprobado/no aprobado (SQI). «No está» sortea un reemplazo y «Salió» queda como falta.
  - **Grupos:** estado de cada grupo (nota, pase, firmado, faltas), estudiantes sin grupo y cierre del pase con avisos.
  - **Resumen:** nota de cada estudiante con el motivo de cada 0 o pendiente, y detalle con ajuste individual.
- **Pantalla del grupo:**
  - Rúbrica configurada: Clásica con 3 secciones 0–4; SQI solo con los aspectos que aplican. Guía con indicadores y descriptores.
  - Etiquetas rápidas y nota del profesor dictable.
  - Pase de los integrantes (presente por defecto, no vino, se retiró), observaciones con frases rápidas y mover de grupo o agregar.
  - Trabajo firmado y penalización total con motivo.
  - «Listo · siguiente grupo».
- **Interfaz:** Preact 10.29.8 + htm. El paquete «standalone» de htm traía un Preact antiguo que reordenaba elementos en pantalla.
- **Pruebas** (76):
  - Los 15 casos mínimos del §4.
  - Sorteo: GR2QB pide 5, 5, 4, 4, 4 y cubre a los 22.
  - Una clase completa de P1 contra la base (ausentes, «salió», pendiente de nómina, estudiante movido, penalización y ajuste).

**Verificado en el navegador** (375 px, demostración con datos ficticios), clase de P1 en GR2QB:
- Revisión en la puerta con dos novedades.
- Control: 4 sorteados, preguntas, «no está» y «salió».
- 6 grupos evaluados: cada uno con 3 toques más «Listo».
- Observación con frase rápida, firmado y cierre del pase.
- El resumen coincide con el cálculo manual.
- También SQI (GR1AA): aspectos de P1, revisión sin nota y control aprobado/no aprobado.

**Decisiones de implementación**
- **Tocar un nivel siempre lo elige.** Un doble toque accidental no borra la nota; para quitar puntajes hay «Borrar los puntajes de este grupo», con confirmación.
- **Pestaña inicial del evento:** la primera con algo por hacer (puerta → control → grupos; con el pase cerrado, resumen). Se elige una sola vez al abrir el evento.
- **Taller:** la puerta, el control y el pase ya sirven. La evaluación integral del grupo queda para la Fase 4, como dice el plan.
- **«Se retiró antes» en una práctica:** conserva la nota del grupo; Joel puede registrar un ajuste.

## Fase 3 (3-oct-2026) · escritura en el Excel

Detalle en [docs/excel.md](docs/excel.md).

**Hecho**
- **Pantalla «Excel del semestre»** (Datos › Escribir las notas en el Excel), pensada para Chrome en la Mac:
  - Importa el respaldo del iPhone.
  - Recuerda la carpeta del Excel.
  - Revisa, pregunta por las ediciones a mano y escribe sobre el mismo archivo con la API de acceso a archivos de Chrome.
  - En el iPhone explica el camino; en la demostración usa el Excel ficticio y descarga el resultado.
- **Zonas de la app** (Anexo J.2):
  - En cada hoja de curso, columnas a la derecha tras una columna vacía: «Grupo actual», eventos por bimestre en el orden del cronograma, componentes, nota del bimestre y observaciones.
  - Hojas «Asistencia (app)» (S1…S18) y «Detalle (app)».
  - Hoja oculta «_app».
  - Cada estudiante se ubica por su código.
- **Ediciones a mano:** se detectan comparando con lo último que escribió la app, guardado en «_app». Cada una se puede conservar o reemplazar. Conservar una nota de evento la convierte en ajuste «editado en el Excel»; queda fijada y no se vuelve a preguntar mientras no cambie.
- **Seguridad antes de guardar:**
  - Revisión de las partes del archivo: no escribe si hay algo que la librería no conserva, como gráficos, tablas o formato condicional avanzado.
  - Excel cerrado (archivo `~$`) y archivo sin cambios desde la revisión.
  - Comparación celda por celda (valor y formato) fuera de las zonas.
  - Copia del archivo anterior en Descargas.
  - Comprobación final de que el archivo guardado quedó al día.
- **Prueba de ida y vuelta** con el Excel ficticio y una clase simulada en GR2QB y GR1AA:
  - Fuera de las zonas todo queda idéntico, con ExcelJS y con openpyxl (`scripts/comparar_excel.py`).
  - Las zonas tienen lo que calcula el motor.
  - Escribir dos veces no cambia nada.
  - Una edición a mano se detecta.
  - **8 pruebas nuevas.**

**Verificado en el navegador** (demostración, 375 px):
- Revisión de las 10 hojas: 568 celdas, zona desde la columna J.
- Escritura con la verificación previa y el archivo resultante revisado celda por celda.
- Segundo archivo con tres ediciones a mano: el aviso, las decisiones (conservar, usar la de la app) y el resultado, con la celda conservada fijada en «_app».

**Decisiones de implementación**
- **Los componentes y la nota del bimestre se escriben solo cuando están completos.** Mientras tanto, la celda queda vacía, como cualquier cosa sin evaluar. «Preparatorios» y «Control» muestran el promedio de lo que hay.
- **El PLIC va solo como componente** «PLIC (/0.5)», sin una columna de evento aparte.
- **Lo último escrito va en el Excel** (hoja «_app»), no en la base: la base de la Mac se reemplaza con cada respaldo del iPhone. Las celdas conservadas también se guardan ahí y entran al cálculo como ajustes.
- **Una nota de evento escrita a mano solo se conserva si es un número de 0 a 10.** Un texto («revisar») solo se puede reemplazar.
- **Columna adicional «Etiquetas»** en «Detalle (app)» (la lista del Anexo J no la tenía), para tener todo lo registrado.
- **Datos solo del dispositivo** (carpeta del Excel, último respaldo importado, registro de escrituras) en una base aparte que no va en el respaldo.
- **Criterios y aspectos con nombre corto** en la configuración (`corto`), para la columna «Puntajes» del detalle («diseño 3 · datos 4 · análisis 2»).

## Fase 4 (3-oct-2026) · talleres · versión 0.5.0

**Hecho**
- **Evaluación integral por grupo** con la escala configurada (0/1/2). La pantalla del grupo muestra:
  - Qué incluye y cómo se calcula la nota del taller: 50 % asistencia y permanencia + 50 % evaluación integral.
  - La guía con las tareas del taller.
  - El **banco de preguntas**, abierto en los talleres; en las prácticas aparece plegado.
  - Etiquetas, nota dictable, pase de los integrantes (presente 1, se retiró antes 0.5, no vino 0, con observaciones) y trabajo firmado.
- **Pestaña «Retro»** en los talleres:
  - Muestra los grupos de la última práctica realizada del curso: integrantes (quién faltó), control oral, rúbrica por aspecto (en rojo lo bajo), etiquetas y nota del profesor.
  - La casilla «Retro dada» se guarda en la tabla nueva `retroalimentaciones` (base versión 2).
  - Si la práctica anterior se perdió por feriado, usa la anterior que sí se hizo. En el cronograma B, el T1 no lleva retro.
- **Grupos y resumen:**
  - En «Grupos», el avance de la evaluación y el nivel de cada grupo («2/2»).
  - El cierre del pase avisa de los grupos sin evaluar.
  - El detalle del resumen muestra la asistencia y permanencia.
- **Puerta, control oral y pase** como en la Fase 2. El control tiene nota en Clásica.
- **Pruebas** (90 en total):
  - Un T1 completo contra la base: 1.0, 0.75 con integral 1/2 y 0.75 si «se retiró antes» (casos del §4).
  - GR2QB, que pierde el T2 por feriado: Talleres = (T1 + T3)/2 = 0.875; en el Excel, T2 «—» y Talleres 0.88.
  - La retroalimentación del T1 con los datos de P1.
  - La práctica perdida por feriado.
  - La actualización de la base de la versión 1 a la 2 sin perder datos, y un respaldo de la versión anterior que se restaura.

**Verificado en el navegador** (demostración): retro del T1 de GR2QB con los datos de la P1 evaluada en la Fase 2, casilla «Retro dada», evaluación integral 2/2, «se retiró» → 7.5 y pase cerrado con el resumen correcto.

**Decisiones de implementación**
- **La nota del grupo de un taller se muestra como nivel** («1/2»), no sobre 10: es la mitad grupal de la nota.
- **El trabajo firmado y la penalización total salen de la configuración** de cada actividad (`cierre`, `penalizacion_total`). Los talleres no tienen penalización total.

## Métricas por día, semana y mes (6-oct-2026) · versiones 0.12.0 y 0.12.1

- Pedido: las métricas mostraban la asistencia de la semana anterior porque el periodo era el bimestre y solo contaban las sesiones con el pase cerrado.
- Periodo: **día, semana, mes, bimestre o semestre** (`src/nucleo/periodos.js`), con flechas ‹ ›. Por defecto, la semana en curso.
- Las sesiones ya empezadas cuentan **con el pase abierto**, de forma provisional (quien está en un grupo = presente, como al cerrar el pase); «Antes de leer» lo avisa. Ya no hace falta terminar el día.
- Sin almacenamiento extra: todo se calcula al abrir la pantalla desde lo registrado.
- **Comunicación y colaboración** (SQI) se quitó y se **volvió a poner** el mismo día (0.12.1): está en los lineamientos oficiales (P3, P5, P6 y P7, y el TC6 se evalúa ahí). Sigue con la escala oficial 1/0.
- 2 pruebas nuevas (periodos y sesión abierta); 150 en total. Probado en la demostración.

## Escala SQI más amplia (6-oct-2026) · versión 0.11.3

- Decisión del profesor: la escala 2/1/0 era muy cerrada. Ahora los aspectos objetivos (respuestas, ejecución, análisis) van de **0 a 3** y la discusión de **0 a 2**, con descriptores nuevos para cada nivel (`config/sqi/aspectos.json`). Comunicación sigue 0–1 (no se pidió cambiarla; se usa desde P3).
- La nota sigue siendo puntos / máximo de los aspectos aplicables: P1 sobre 8 (antes 5), P2 sobre 11, P3 sobre 12.
- Los puntajes SQI que ya estuvieran guardados con la escala vieja se leen con la nueva (un 2 de 2 pasa a 2 de 3): hay que revisarlos.
- Pruebas ajustadas a la escala nueva; 148 en total.

## Corregir al estudiante nuevo (5-oct-2026) · versión 0.11.2

- Botón **«Corregir»** en los agregados en la app: en el grupo (junto a «Mover») y en Curso › Estudiantes. Cambia el nombre y también el código; si cambia el código, todo lo registrado pasa al nuevo (grupos, asistencia, controles, ajustes, notas…). Ahí mismo está «Quitar del curso».
- Una prueba más en `tests/estudiante-nuevo.test.js`; 148 en total. Probado en la demostración.

## Estudiante nuevo en la app (5-oct-2026) · versión 0.11.1

Pedido en clase: al GR2QB llegaron estudiantes de matrícula extraordinaria que no están en el Excel.
- En un grupo › «+ Agregar integrante» › **«Estudiante nuevo en este curso (no está en el Excel)…»**: código y nombre. Entra al curso como **pendiente** (con `agregado`), en ese grupo y presente; sigue con su grupo en los eventos siguientes y va a las hojas de la app en ámbar.
- Leer el Excel no lo da de baja. Cuando el Excel lo trae, pasa a ser uno más.
- Se rechazan códigos que no son números, códigos que ya están en otro curso y correos.
- Curso › Estudiantes › «Quitar» (desde la 0.11.2, dentro de «Corregir»; solo los agregados en la app): lo quita con todo lo que se le registró, por si fue un error.
- `tests/estudiante-nuevo.test.js` (4 pruebas); 147 en total. Probado en la demostración.

## Fase 9 (4-oct-2026) · respaldo completo y varios dispositivos · versión 0.11.0

Detalle en [docs/respaldo.md](docs/respaldo.md).

**Hecho**
- **Respaldo completo** (Datos › «Respaldo completo en CSV y JSON (.zip)»):
  - Un .zip con el JSON (se restaura), un CSV por tabla y un LEEME, todo con la fecha en el nombre.
  - CSV en UTF-8 con BOM, separador coma y punto decimal. La clave de la tabla va primero, y las listas y los objetos van como JSON en su celda.
  - El zip lo arma la app (`crearZip`, con CRC-32 y deflate del navegador). «Restaurar un respaldo…» acepta el .zip.
- **Paquete de eventos:**
  - Datos › «Enviar eventos…» (por curso, con los cambiados aquí ya marcados) y el menú ⋯ de cada evento, ahora también en los TC.
  - Datos › «Recibir eventos…». La pantalla del Excel en la Mac también lo acepta.
  - El paquete lleva las filas de esos eventos y sus visitantes. Se valida: semestre, demostración, eventos conocidos, filas propias y estudiantes presentes.
  - Muestra qué cambia en cada evento y, al confirmar, reemplaza solo esos eventos.
- **Aviso de lo que se perdería** (`src/nucleo/sincronia.js`), al recibir un paquete y al restaurar un respaldo completo: filas de aquí más recientes o posteriores al último respaldo restaurado. En la Mac, avisa si restaurar el respaldo del iPhone borraría TC calificados ahí.
- **Recordatorio:** el aviso de Inicio se vuelve urgente (rojo) si hay registros sin respaldar y pasaron más de `recordatorio_dias` desde el último respaldo (`config/respaldo.json`, 2 días).
- **Pruebas** (143 en total, 10 nuevas: 9 en `tests/respaldo.test.js` y 1 en `tests/pwa.test.js`):
  - Listo cuando: el .zip se exporta, se borra todo, se restaura y los datos quedan idénticos. Se comprueban también cada celda de cada CSV, el BOM y el CRC.
  - Listo cuando: un paquete pasa de la Mac al iPhone y los eventos quedan idénticos, con las mismas notas; lo demás no cambia.
  - Pérdidas, validación, recordatorio, CSV y zip, y claves de las tablas.
  - Ningún archivo publicado ni de `/config` está ignorado por git. La regla `respaldo*.json` del `.gitignore` ignoraba `config/respaldo.json`, y la app publicada no habría podido cargar la configuración. Ahora hay una excepción explícita y esta prueba lo vigila.
- El .zip se comprobó además con `unzip -t` y con `zipfile` y `csv` de Python.

**Verificado en el navegador** (demostración; 375 px, Mac y modo oscuro):
- Enviar eventos: lista por curso, «Todos / Ninguno», botón fijo al pie y «Archivo listo» con el paquete (1 KB).
- Recibir un paquete con cambios y un conflicto: la comparación por evento y el aviso en rojo; reemplazar; volver a recibirlo da «No hay cambios». Un paquete abierto desde «Restaurar un respaldo…» también se reconoce.
- Respaldo completo de la demostración: 55 KB, 22 archivos con CRC correcto y el JSON idéntico al leerlo de vuelta, en 21 ms.
- Restaurar un respaldo viejo avisa del TC1 calificado después.
- El menú ⋯ de un TC y de una sesión, y el aviso urgente de Inicio.
- Sin errores en la consola.

**Decisiones de implementación**
- **Un paquete reemplaza eventos enteros**, no fila por fila: es lo predecible. La app no guarda en qué dispositivo se registró cada fila ni lo que se borró, así que en vez de mezclar compara fechas y avisa.
- **Varios eventos en un paquete:** por ejemplo, los TC de los dos cursos SQI van en un solo archivo.
- **Los estudiantes no viajan en el paquete**, salvo los visitantes del evento: la nómina se lee del Excel en cada dispositivo.
- **Los CSV son para leer:** no se restauran. El JSON del mismo .zip es el que se restaura.
- **Sin registros nuevos no hay recordatorio**, aunque el último respaldo sea viejo.

## Fase 8 (4-oct-2026) · métricas · versión 0.10.0

Detalle en [docs/metricas.md](docs/metricas.md).

**Hecho**
- **Tablero** («Inicio › Métricas» y «Métricas del curso»):
  - Alcance: todos los cursos, una metodología o un curso.
  - Periodo: 1.er bimestre, 2.º bimestre o semestre.
  - Dos vistas: **Para presentar** (agregada, sin nombres) y **Profesor** (con quién falta, quién está en riesgo y los grupos por revisar).
- **Métricas** (`src/nucleo/metricas.js`, funciones puras sobre lo registrado):
  - Asistencia y permanencia por curso, grupo, sesión, día, franja y estudiante.
  - Distribución por criterio o aspecto en cada práctica, y de la evaluación integral en los talleres.
  - Etiquetas más marcadas.
  - TC: entregas y promedio por pregunta, de menor a mayor.
  - Control oral: cobertura por curso; respuestas 0/1/2 y aprobados; resultados por concepto.
  - Preparatorio por sesión (Clásica).
  - Evolución entre eventos, por metodología.
  - Feriados: sesiones perdidas, recuperaciones y sesiones que quedan para el control oral.
  - Comparación entre cursos.
  - Comparación entre metodologías: solo notas normalizadas de prácticas y talleres, nunca la nota total.
  - Estudiantes y grupos en riesgo.
- **Advertencias obligatorias** (`config/metricas.json`):
  - Muestras pequeñas.
  - Franjas de una sola metodología. Se calcula con los cursos: «la franja 07:00–09:00 solo tiene cursos SQI; las demás, solo Clásica».
  - Metodologías: descripción, no comparación causal.
- **Control oral por concepto:**
  - Cada práctica o taller puede listar `conceptos_control`. En la pantalla del control, cada pregunta tiene un selector opcional del concepto.
  - Se guarda en `controles.conceptos`; no hace falta cambiar la base.
  - Conceptos escritos para P1 (Clásica y SQI) y T1.
- **Gráficos SVG propios** (`src/nucleo/graficos.js`, sin librerías): barras, distribuciones, evolución y tablas.
  - En la pantalla se dibujan al ancho real (teléfono o Mac) y siguen el tema claro u oscuro.
  - En el navegador, el texto se mide con un lienzo para que nada se salga.
- **Exportar para presentar** (`src/nucleo/tablero.js`):
  - La lámina lleva las mismas secciones de la vista para presentar, con las advertencias y sin nombres.
  - **Imagen PNG** de una sola pieza.
  - **PDF** A4, con una imagen por página y sin cortar secciones. El escritor de PDF es propio, de unas 60 líneas (`src/nucleo/pdf.js`).
  - En el iPhone el archivo se prepara y se comparte con un toque; en la Mac se descarga.
- **Clases ficticias** en la demostración (Datos): simula hasta la semana 5, el 1.er bimestre o el semestre en todos los cursos.
  - Usa una semilla fija.
  - No toca lo registrado a mano y se niega a trabajar en la base real.
- **Pruebas** (133 en total, 10 nuevas):
  - Listo cuando: tablero con datos ficticios de varios eventos y lámina en páginas y continua, con las advertencias y **sin ningún nombre ni código**. PDF con estructura y desplazamientos válidos.
  - Simulador: solo demostración, no pisa lo registrado y es reproducible.
  - Asistencia, rúbricas (con penalización y escalas SQI distintas), control por concepto (y quitar una pregunta), preparatorio, TC, feriados y riesgo, contra cálculos a mano.
  - Advertencia de franjas calculada, recortes de texto y configuración.

**Verificado en el navegador** (demostración con el 1.er bimestre simulado; 375 px, 1100 px y modo oscuro):
- Tablero de todos los cursos y de GR7SA (asistencia por grupo).
- Vista del profesor.
- Concepto del control: elegir y quitar una pregunta.
- PNG de 1252 × 12779 px (2,3 MB) y PDF de 10 páginas (3,4 MB), generados en menos de 0,3 s cada uno.
- Sin errores en la consola.

**Decisiones de implementación**
- **Asistencia** = vinieron (presentes y quienes se retiraron antes) / registrados. **Permanencia** = se quedaron / vinieron. Solo cuentan los pases cerrados y los estudiantes activos.
- **Notas que se comparan:** la nota de grupo normalizada (prácticas y talleres) y la de cada unidad del TC. Así la asistencia no se mezcla con el desempeño, porque se muestra aparte.
- **Riesgo por rendimiento:** menos del 60 % de lo posible en lo evaluado, y solo desde 2 actividades con nota. Con una sola, una falta deja el componente en 0 y la proyección exagera. Los umbrales son valores por defecto, para revisar con Joel.
- **Talleres separados por metodología** en la distribución y en la evolución, para no mezclar Clásica y SQI.
- **La lámina se exporta solo desde la vista para presentar.** La vista del profesor no se exporta.

## Fase 7 (4-oct-2026) · feedback · versión 0.9.0

**Antes (0.8.1): el nombre del profesor pasa a un ajuste del dispositivo** (pedido de Joel: no quiere su nombre en el repositorio, que es público).
- Datos › «Este dispositivo» › «Tu nombre»: se guarda en la base local del dispositivo (`lab-mn-2026B-local`), no en la configuración, y no viaja en el respaldo. Se escribe una vez en el iPhone y otra en la Mac.
- Lo usan la columna PROFESOR de «Coordinación B1/B2» y la firma del texto para el profesor de un visitante. Sin él, esa columna queda vacía, la revisión del Excel lo avisa y lo pide en la misma pantalla, y el texto va sin firma.
- `semestre-2026B.json` ya no tiene `profesor`; las pruebas usan un nombre ficticio.

**Hecho**
- **Base versión 5** con la tabla `feedback`: solo lo que el profesor hizo con el texto (lo editado y si se copió). El texto generado no se guarda: se arma cada vez con lo registrado.
- **Generador** (`src/nucleo/feedback.js`, documentado en `docs/feedback.md`): arma el feedback solo con lo registrado.
  - Fuentes: puntajes por criterio o aspecto, etiquetas, nota del profesor (tal cual), control oral (sin decir quién) y puntajes por pregunta de los TC.
  - Estructura *lo mejor / a mejorar / sugerencia*; lo más bajo va primero.
  - Las etiquetas reemplazan la frase general de su criterio, aspecto o pregunta.
- **Plantillas en la configuración:**
  - Por etiqueta y por parte (criterio, aspecto, pregunta o `integral`), en cada actividad.
  - Por defecto en `config/feedback.json`, con el tono de cada metodología: Clásica concreto y correctivo («Sugerencia»); SQI con preguntas para explorar («Para explorar»).
  - Una frase puede ir por metodología (talleres comunes).
  - `npm run config` las valida contra las etiquetas y partes de cada actividad.
  - Escritas para P1 (Clásica y SQI), T1 y TC1, con frases en la voz del grupo («Respondieron sin explicar…»).
- **Pestaña «Feedback»** en prácticas, talleres y TC evaluados:
  - Por grupo: el texto editable (lo editado se guarda y se puede volver al generado), «Copiar», «Compartir» y «Copiar todos». Avisa si lo registrado cambió después de editar.
  - Corto: 2 o 3 líneas por grupo.
  - Curso: resumen sin nombres (promedios por sección o aspecto, preguntas de TC con más errores, etiquetas más marcadas, control oral y **qué reforzar**), con «Copiar».
- **Retro del taller:** ya no muestra los datos sueltos de la Fase 4. Muestra las 2 o 3 líneas de la práctica anterior y la nota del profesor, con un enlace al feedback completo.
- **Revisión de notas** (Notas del bimestre › «Revisión de notas»), para la semana 18:
  - Un estudiante a la vez, en letra grande, con su nota del bimestre y el desglose por componente.
  - Se pasa con ‹ › o se busca por apellido; no muestra las notas de los demás.
- **Pestañas en el iPhone:** cada una con su ancho natural. Las cinco de una práctica caben desde 390 px; con seis (talleres), la barra se desliza y la elegida queda a la vista.
- **Pruebas** (123 en total, 12 nuevas desde la 0.8.0):
  - Texto de grupos de Clásica y SQI, versión corta, resumen del curso, TC por pregunta, taller con frases por metodología y retro.
  - Ediciones guardadas y aviso de cambio; grupos sin evaluar y penalización total.
  - Validación de plantillas.
  - Que ningún texto lleve nombres ni códigos.
  - Nombre del profesor como ajuste del dispositivo (no viaja en el respaldo; sin él, aviso y columna vacía).
  - Base de la versión 4 a la 5.

**Verificado en el navegador** (demostración, 375 y 390 px):
- Feedback de P1 en GR2QB: textos, edición guardada al recargar, «Volver al texto generado», vistas Corto y Curso.
- Retro del T1, feedback del TC1 de GR1AA y revisión de notas de GR1AA y GR2QB.
- Ajuste «Tu nombre» en Datos y en la pantalla del Excel.
- Sin errores en la consola.

**Decisiones de implementación**
- «Nota baja» = 50 % o menos del máximo de la parte (`umbral_bajo`). En un TC, toda pregunta sin el puntaje completo va a «a mejorar».
- El control oral va sin nombres:
  - Si todos los integrantes consultados respondieron bien (75 % o más), va en «lo mejor».
  - Si alguno respondió por debajo del 50 %, va en «a mejorar», después de lo del trabajo del grupo.
- En SQI, un grupo sin nada que corregir recibe una pregunta para extender: la de una etiqueta positiva o una del banco de la práctica (distinta según el grupo).
- Copiar todos deja fuera a los grupos sin nada registrado.

## Fase 6 (4-oct-2026) · nota bimestral, excepciones y coordinación · versión 0.8.0

**Hecho**
- **Base versión 4** con dos tablas nuevas: `recuperaciones` y `plic`. Los estudiantes de otros cursos se guardan como «visitante» en `estudiantes` (ver `docs/modelo-datos.md`).
- **Notas del bimestre** (Curso › «Notas del bimestre»):
  - Tabla por estudiante con cada componente y el total. Se elige el 1.er o el 2.º bimestre.
  - Se ve la nota **acumulada** (lo pendiente cuenta 0) o la **proyectada** (lo pendiente sale como el promedio de lo evaluado), nunca mezcladas. ✓ marca la nota completa, la que va al Excel y a coordinación.
  - Desglose por estudiante: cada actividad con su peso renormalizado, su nota o el motivo (pendiente, feriado, falta, ajuste, recuperación). En Planificación y conocimiento, los preparatorios y los controles con sus promedios.
  - Arriba: lo que falta evaluar del bimestre (con el motivo) y el aviso de control oral (ver abajo).
- **Sesiones sin clase:** en cada sesión, el menú ⋯ permite:
  - Marcarla «sin clase» con motivo. Sus actividades (y el TC de esa práctica) quedan excluidas en ese curso y los componentes se renormalizan.
  - Indicar que en un feriado del calendario sí hubo clase.
  - Deshacer el cambio. Lo registrado nunca se borra.
- **Recuperaciones de estudiantes del curso:**
  - En el resumen del evento, quien faltó tiene «Registrar recuperación…», con tres estados: solicitada (nota pendiente), realizada (con la nota recibida) y no asistió (0).
  - En un feriado o una sesión sin clase, la pantalla del evento busca al estudiante y registra la recuperación, que es opcional.
  - Con la recuperación realizada, el preparatorio de la sesión que faltó no entra en su promedio. Las observaciones del Excel dicen dónde recuperó.
- **Estudiantes de otros docentes que recuperan aquí:**
  - En la pantalla del grupo: «+ Agregar integrante › Estudiante de otro curso». Se piden código, apellidos y nombres y, opcionalmente, su paralelo y su profesor.
  - Queda presente y se califica con su grupo. Solo aparece en ese evento: no entra en el sorteo ni en el TC, ni en el Excel o coordinación, y volver a leer el Excel no lo da de baja.
  - En el resumen, «Recuperan aquí» arma el texto con su nota para su profesor (asistencia, nota con su desglose, preparatorio, control y la firma), con «Copiar» y «Compartir».
- **PLIC** (en su evento, 2.º bimestre):
  - «Completó · 0.5» o «No válido · 0» por estudiante.
  - Un botón marca de una vez a los que faltan como «completó»; después se corrigen las excepciones.
  - En la lista del curso aparece «Calificado» cuando están todos.
- **Aviso de control oral al cierre:** cuando quedan 2 sesiones o menos del bimestre (`aviso_cierre_sesiones` en `control-oral.json`), el curso y las notas muestran quién sigue sin control.
- **Recordatorio del envío** en Inicio: los días que faltan para el 1-dic (o el 29-ene) y los eventos que ya pasaron y siguen sin evaluar en todos los cursos. Se destaca a 14 días o menos (`dias_aviso_envio`).
- **Excel:** hojas «Coordinación B1» y «Coordinación B2» (ver `docs/excel.md`):
  - APELLIDOS Y NOMBRES | NÚMERO ÚNICO | NOTA(/6) | PROFESOR. El nombre del profesor es un ajuste del dispositivo desde la 0.8.1 (ver Fase 7).
  - Orden alfabético; los pendientes van aparte, en ámbar.
  - La nota es la misma de la hoja del curso, con 2 decimales.
  - La verificación antes de guardar conoce las hojas nuevas.
- **Pruebas** (111 en total, 9 nuevas):
  - Un 1.er bimestre completo de Clásica (GR2QB) y otro de SQI (GR1AA) contra el cálculo a mano, con feriado, faltas, «salió», «se retiró antes», recuperación y un estudiante sin control. Las notas dan 5.01, 4.30, 5.11 y 5.28 en Clásica, y 5.46, 4.36 y 3.79 en SQI.
  - Recuperaciones (los tres estados y el feriado), PLIC, sesión sin clase y deshacer.
  - Visitantes: nota, texto para su profesor y que no aparezcan en el Excel.
  - Pendientes y aviso de control.
  - Hojas de coordinación: cuatro columnas, 2 decimales, profesor y pendientes aparte; también en la prueba de ida y vuelta con el Excel ficticio.
  - Base de la versión 3 a la 4.

**Verificado en el navegador** (demostración, 375 px):
- Notas de GR1AA (acumulada y proyectada) y el desglose de un estudiante.
- PLIC: todos marcados como «completó» y uno corregido a «no válido».
- Un visitante agregado al grupo 1 de P1 de GR2QB, con su nota y el texto para su profesor; también se probó quitarlo.
- Recuperación en el T2 de GR2QB (feriado): realizada con 9/10.
- P3 marcada sin clase y vuelta atrás.
- La revisión del Excel lista las cuatro hojas propias.
- Sin errores en la consola.

**Decisiones de implementación**
- **Recuperación realizada:** la nota recibida reemplaza la del evento y el preparatorio de esa sesión no cuenta.
- **«No asistió» a la recuperación:** 0 en la actividad y en el preparatorio.
- **Recuperación de un feriado:** solo cuenta si se realizó; «solicitada» la deja excluida.
- **Visitantes:**
  - Se agregan como presentes, porque están en la sala; se corrigen como cualquiera.
  - No se pueden sortear para el control. Su texto incluye el control si se registró.
- **Coordinación:** una sola lista por bimestre con todos los cursos, por orden alfabético, y la nota solo cuando el bimestre está completo.
- El nombre del profesor estuvo en la configuración hasta la 0.8.0; desde la 0.8.1 es un ajuste del dispositivo (ver Fase 7).

## Fase 5 (3-oct-2026) · trabajos en casa (SQI) · versión 0.7.0

**Hecho**
- **Tabla `trabajos_casa`** (base versión 3): una fila por TC y unidad, con la entrega, el puntaje de cada pregunta y las etiquetas. La unidad sale de `unidad_calificacion` en la configuración de cada TC: por grupo (como ahora) o por estudiante.
- **Pantalla del TC** (en el curso, debajo de su práctica). Tiene dos pestañas:
  - «Grupos»:
    - Los grupos de la práctica con su estado: sin calificar, «8.5/10», «no entregó · 0» o «6 · faltan 2».
    - Quién faltó a la práctica.
    - El botón «Empezar» o «Seguir», que lleva al siguiente grupo por calificar.
    - Un grupo en el que faltaron todos queda atenuado: tiene 0 y no hace falta calificarlo.
  - «Resumen»: la nota de cada estudiante con el motivo de cada 0 o pendiente, el detalle por pregunta y el ajuste individual (también vale en un TC).
- **Calificación de un grupo:**
  - Integrantes con su asistencia en la práctica. Quien faltó aparece en rojo con «no vino a P1 · 0».
  - «Entregó» o «No entregó (0)».
  - Rúbrica oficial pregunta por pregunta: un toque por nivel (1 · 0.5 · 0, etc.).
  - Suma sobre 10 siempre a la vista, en la barra superior: «6.5/10 · faltan 2».
  - Etiquetas de errores comunes debajo de su pregunta (por ahora solo el TC1 trae etiquetas).
  - Nota del profesor (dictable).
  - Borrar la calificación, con confirmación.
- **Avance automático:**
  - Cuando un toque completa el grupo (la última pregunta, o «No entregó»), aparece «✓ 8.5/10 · pasando al grupo 4…» y a los 1.5 s la app abre el siguiente grupo por calificar.
  - Salta los grupos ya calificados y los que faltaron completos, y da la vuelta al llegar al final.
  - Con «Quedarme», o con cualquier otro toque, se queda. Al terminar el último grupo va al resumen.
- **En el Excel:** las columnas TC1…TC7 y «Trabajos en casa (/2 o /1.5)» ya existían; ahora tienen valores. El detalle del TC lleva:
  - Los puntajes por pregunta.
  - La nota del grupo.
  - Las etiquetas, con su pregunta.
  - La nota del profesor.
- **Curso y navegación:**
  - El TC muestra «Calificado · 6/6 grupos» o «En curso · 3/6 grupos».
  - El TC6 dice «Sin nota».
- **Aviso en la Mac:** si el dispositivo trabaja con un respaldo importado del iPhone, la pantalla del TC avisa que lo calificado ahí no vuelve al iPhone. En el iPhone no se avisa, porque allí restaurar es una recuperación.
- **Pruebas** (102 en total, 8 nuevas):
  - Componente: TC1 = 40 % de 2 puntos = 0.80 como máximo; TC1, TC2 y TC3 ponderados 40/25/35.
  - «No entregó» y faltas a la práctica.
  - Preguntas pendientes y pase sin cerrar.
  - TC individual, TC6 sin nota y ajuste en un TC.
  - Un TC1 completo contra la base: grupos de P1, avance automático, etiquetas, corrección y borrado.
  - Prueba de ida y vuelta del Excel con el TC1 de GR1AA calificado: las celdas coinciden con el motor y no cambia nada fuera de las zonas.
  - Actualización de la base de la versión 2 a la 3.

**Verificado en el navegador** (demostración, 375 px):
- GR1AA, tras cerrar el pase de P1: 6 grupos del TC1 calificados.
- Grupo 1 con 8.5/10 y dos etiquetas, pasando solo al grupo 2.
- Grupo 2 «no entregó».
- «Quedarme» en el grupo 5.
- Grupo 6 → grupo 4 (vuelta al pendiente).
- Al terminar, el resumen con «TC1 calificado: 6 grupos.».
- Sin errores en la consola.

**Decisiones de implementación**
- **Calificar una pregunta deja el TC como entregado.** «No entregó» conserva los puntajes (no cuentan), por si fue un toque equivocado.
- **Calificar un TC no crea instantánea de grupos:** el TC sigue a los grupos de su práctica.
- **Avance automático con 1.5 s de margen** y botón «Quedarme», para poder agregar una etiqueta o una nota antes de pasar.
- **Los TC se califican en el iPhone.** La Mac trabaja con copias del iPhone: lo que se registre ahí se pierde con el próximo respaldo que se importe. Si Joel prefiere calificar en la Mac, haría falta una importación que solo sume los TC (trabajo en varios dispositivos, previsto para más adelante).
- **Etiquetas solo en el TC1** (las del Anexo C). Las de TC2–TC7 se pueden agregar cuando lleguen sus hojas.

## Respaldo del día (3-oct-2026) · versión 0.6.0

Pedido de Joel: un solo archivo por día con todo (notas, asistencia, etc.) para subirlo a Drive, como respaldo por si algo le pasa al celular o a la Mac.

**Hecho**
- **«Exportar el respaldo del día»** genera un Excel. En el iPhone abre la hoja de compartir (Drive, Archivos o AirDrop); en la Mac lo descarga. El archivo tiene:
  - «Léeme», con lo registrado ese día.
  - Una hoja por curso con las notas.
  - «Asistencia (app)» y «Detalle (app)».
  - Una hoja muy oculta con los datos completos para restaurar.
- **«Restaurar un respaldo…»** (en «Datos» y en «Excel del semestre») acepta ese Excel y también el JSON anterior.
- **Aviso en Inicio** cuando hay registros sin respaldar, con el botón para exportar. Cuando todo está respaldado, muestra «Respaldo al día · hoy a las …».
- **4 pruebas nuevas** (94 en total):
  - El Excel guarda exactamente los mismos datos que el JSON y se restaura igual, incluso con emojis, textos largos y espacios en los bordes.
  - Se puede leer: Léeme, cursos y detalle.
  - El Excel del semestre no se confunde con un respaldo.
  - La base avisa cada escritura.

**Verificado en el navegador** (demostración): aviso en Inicio, exportación (0.6 s, 76 KB, 14 hojas), aviso «al día» y restauración desde el mismo Excel.

**Nota técnica**
- La librería de Excel, cuando corre en Node, comprime el archivo en bloques y puede partir un emoji en dos.
- En el navegador no pasa (convierte todo el texto de una vez), y nunca afecta letras con tilde.
- Por eso los datos del respaldo guardan los emojis como escapes de JSON.

## Publicación

- GitHub CLI (`gh`) se instala **dentro de `.venv`** con `scripts/instalar-gh.sh` (versión fija y suma SHA-256 verificada). Se usa con `scripts/gh.sh`, que guarda su configuración en `.venv/gh`.
- Repositorio público `JoelCC64/lab-mn-evaluacion`. La app se publica con GitHub Pages desde `main` en https://joelcc64.github.io/lab-mn-evaluacion/.
- Los commits van con el autor `JoelCC64` y el correo privado de GitHub (`156632030+JoelCC64@users.noreply.github.com`). Están configurados solo en este repositorio (`git config --local`).
- El 4-oct-2026 se reescribió el historial con un force push autorizado. Se quitó un nombre real del commit de la Fase 6 y se cambió el autor de todos los commits. El contenido de cada commit quedó idéntico, salvo en la Fase 6.
- Todo lo de la app usa rutas relativas, así que funciona en la subcarpeta de GitHub Pages. El service worker solo borra sus propias cachés (`lab-mn-…`).

## Pendiente

- **Configuraciones de las próximas actividades** (§8 del plan), a partir de sus guías:
  - Joel recibe el material de la semana **los viernes** y lo pasa para cargarlo. Cada vez hay que:
    1. Agregar las configuraciones (`config/actividades/`).
    2. Correr `npm run build && npm test`.
    3. Hacer commit y `git push`.
    4. La app del iPhone ofrece «Actualizar».
  - Sin su configuración, el evento no se puede evaluar en la app; la puerta, el control y el pase sí funcionan, y la evaluación se puede cargar después.
  - Las primeras que hacen falta:
    - P2 (Clásica y SQI): cronograma A, semana 5, desde el 26-oct.
    - T2: cronograma B, semana 5; cronograma A, semana 6.
- Plantillas de feedback de TC2–TC7, con sus etiquetas, cuando lleguen sus hojas; las de P2, T2, … con cada guía (ver `docs/feedback.md`), y sus `conceptos_control` (ver `docs/metricas.md`).
- Revisar con Joel los umbrales de riesgo (`config/metricas.json`) y los conceptos del control de P1 y T1.
- Revisar con Joel los días del recordatorio de respaldo (`config/respaldo.json`, 2 por defecto).
- Probar en el iPhone real: «Respaldo completo» y «Enviar eventos…» con la hoja de compartir (AirDrop a la Mac), y «Recibir eventos…» desde Archivos.

- **0.12.4 (11-oct-2026): se vuelve a la planificación original.** La universidad confirmó que no cambió (los cambios 0.12.2 y 0.12.3 fueron un malentendido). Semana 3: refuerzo de errores; semana 4: T1 (grupos A) y P1 (grupos B, con TC1 en SQI); Integración Politécnica 13–16-oct (semana 3). Se revirtieron los cronogramas, el feriado, las pruebas y la documentación; no hay migración de datos (los eventos se calculan desde la configuración y sus ids no cambian).
- **0.12.5 (12-oct-2026): sin Integración Politécnica.** La universidad la suspendió hasta nuevo aviso; se quitó el feriado de `config/semestre-2026B.json` (13–16-oct), así que todas las clases de esa semana se dictan (GR7EB y GR3QA ya no pierden el refuerzo). El código y el esquema siguen aceptando `franjas_con_clase` por si vuelve a fijarse una fecha.
- **0.12.6 (12-oct-2026): agregar estudiantes desde el curso.** En «Estudiantes › Agregar un estudiante»: (1) uno nuevo o de otro docente (código y nombre; queda pendiente y sin grupo) o (2) uno de mis otros cursos (buscar por curso y nombre; pasa de curso con `viene_de`, se puede devolver desde «Corregir» y lo registrado en el curso anterior se conserva allá). Funciones `sumarEstudianteAlCurso` y `pasarEstudianteAlCurso` en `src/datos/acciones.js`; 4 pruebas nuevas.
- **0.12.7 (12-oct-2026): dónde es la clase.** Inicio («Clase en: Aula · E14/P5/E015»), curso (tarjeta de la semana y lista de eventos) y evento muestran el laboratorio o el aula concretos de cada sesión, según el cronograma (`lugar`) y el horario asignado (`laboratorio` y `aula` en `config/cursos-2026B.json`, ya coincidían con el horario compartido el 12-oct). Función `lugarDeClase` en `src/nucleo/util.js`; 1 prueba nueva.
- **0.12.8 (12-oct-2026): nota de otro profesor sin grupo.** Para quien recuperó con otro profesor y solo te envió su nota final: en la pestaña «Resumen» de cualquier evento con nota, la sección «Notas de otros profesores» (buscar al estudiante, nota sobre 10 y con quién/cuándo); también desde la ficha del estudiante, que ahora ofrece «Registrar nota de otro profesor…» aunque no tenga falta. No necesita grupo ni pase cerrado: la nota recibida es la del evento (se usa la tabla `recuperaciones`, estado «realizada»). 1 prueba nueva.
- **0.12.9 (12-oct-2026): eliminar un grupo.** En la pantalla de un grupo, «Eliminar este grupo…» (pase abierto): quien faltó queda sin grupo, los demás pasan a otro grupo elegido o a «sin grupo», y se borra lo registrado del grupo (con aviso de qué y cuánto). Caso: se formaron 3 de los 5 grupos del Excel. `eliminarGrupo` en `src/datos/acciones.js`, `resumenEliminarGrupo` en `src/nucleo/eliminar-grupo.js`, 2 pruebas nuevas.
- **0.12.10 (12-oct-2026): «R» de recuperó en el Resumen.** En la pestaña «Resumen», quien recuperó con otro profesor (recuperación «realizada») muestra **R** en la columna de asistencia (en verde) aunque no haya venido, y arriba se cuenta «recuperaron (R)». Para no confundir, «se retiró antes» pasa a **RA** en esa pestaña; la hoja «Asistencia (app)» del Excel no cambia (allí R sigue siendo «se retiró antes»). Sin cambios en notas ni en la base.
- **0.12.11 (12-oct-2026): recuperación vinculada entre mis cursos.** Un estudiante de uno de mis cursos que recupera como «recupera aquí» en otro de mis cursos de la misma metodología (SQI con SQI, Clásica con Clásica) ya no necesita que se escriba su nota a mano: la nota de esa sesión aparece sola en la misma actividad de su curso (R en el Resumen, nota calculada, detalle «GR1QA, jue 15 oct»), pendiente mientras allá esté pendiente, 0 si allá no vino, y se actualiza sola. No se guarda: `recuperacionesVinculadas` en `src/datos/consultas.js` la calcula al leer el curso (`registrosDelCurso(db, paralelo, cfg)`). Una recuperación escrita a mano manda. El formulario «Recupera aquí» tiene «De mis otros cursos» (busca por nombre, código o curso; solo ofrece la misma metodología). 4 pruebas nuevas.
- **0.12.12 (13-oct-2026): envío de notas del 1.er bimestre el 25 de noviembre.** `envio_notas["1"]` pasa del 1-dic al 25-nov-2026 (`config/semestre-2026B.json`); el reglamento (Tabla 1) aún dice 01/12/2026, pero Joel lo adelantó. El recordatorio de Inicio, la pantalla de notas y el título de «Coordinación B1» usan la fecha nueva. `fin_bimestre_1` sigue en el 26-nov (solo reparte por fecha las sesiones de la semana 9; cada actividad cuenta en su bimestre).
- **0.12.13 (14-oct-2026): criterios de la rúbrica de los trabajos en casa SQI.** Del reglamento para profesores (`Reglamentos SQI Profesores.pdf`, Tablas 7 a 12) se agregaron a cada pregunta de TC1, TC2, TC3, TC4, TC5 y TC7 el «aspecto evaluado» y el criterio de cada nivel (completo, parcial, sin puntaje) en `config/actividades/TC*-SQI.json` (`aspecto` y `criterios`, con el esquema actualizado). Al calificar un TC, cada pregunta tiene «ver criterio». Los puntajes, las ponderaciones (TC1 40 %, TC2 25 %, TC3 35 %; TC4 20 %, TC5 30 %, TC7 50 %) y las notas no cambian; coincidían con el reglamento. TC6 no tiene rúbrica (no es evaluable en sí mismo). 3 pruebas nuevas.
- **0.12.14 (14-oct-2026): décimas de premio.** Para la dinámica de premiar con décimas (múltiplos de 0.1) a un grupo o a un estudiante que responde una pregunta compleja. En la pantalla de un grupo: «+ Décimas al grupo» (una fila por integrante presente) y «+ Décimas» por estudiante, con valor (+0.1 … +1 u otro múltiplo de 0.1) y motivo. Se suman a la nota de la **próxima práctica a la que asista** cada uno (si falta, pasan a la siguiente), sin pasar de 10; en la nota queda «incluye +0.3 de décimas de premio» (también en las observaciones del Excel) y `valor_sin_decimas`. El ajuste individual manda y una penalización total no recibe décimas. Resumen: lista «Décimas de premio» del evento (con «Quitar») y la ficha del estudiante lo que ganó y dónde cuenta. Tabla nueva `decimas` (base versión 6, en respaldos y paquetes de eventos); `otorgarDecimas`/`quitarDecimas` en `src/datos/acciones.js`, `destinoDecimas`/`decimasDelEvento` en `src/nucleo/motor.js`, `src/ui/decimas.js`. 6 pruebas nuevas y ajustes a las de la base y el respaldo.
- **0.12.15 (15-oct-2026): las décimas de grupo no cuentan para quien faltó.** Un premio de grupo no se suma a quien no vino (o salió) a la clase donde se ganó, aunque su falta se marque después de darlo (`premioCuenta` en `src/nucleo/motor.js`); si se corrige la falta, vuelve a contar. El premio individual sí cuenta. En el Resumen se indica cuántos quedaron sin contar por faltar. Una prueba nueva.
- **0.12.16 (15-oct-2026): décimas para quien recupera como visita.** Un premio de grupo ahora incluye a las visitas («recupera aquí») presentes en el grupo; en la hoja de décimas se toca un nombre para quitarlo o ponerlo. Si la visita es estudiante de uno de mis cursos de la misma metodología, sus décimas llegan solas a su curso (no se copian: `decimasVinculadas` en `src/datos/consultas.js`, se calculan al leer) y se suman a la **primera práctica propia posterior a la fecha de la sesión** donde las ganó (si falta, a la siguiente); no a la práctica que recuperó. El premio de grupo no cuenta si la visita faltó a esa sesión; el individual sí. Quitar el premio allá lo quita en su curso. En la sesión anfitriona el Resumen dice «cuentan en su curso». Si la visita es de otro profesor, el texto para su profesor (`textoParaSuProfesor`) incluye «Décimas ganadas con su grupo: +0.3». 5 pruebas nuevas (`tests/decimas-visitante.test.js`).
- **0.12.17 (15-oct-2026): visitas en sesiones sin nota (refuerzo).** En el refuerzo (y la introducción, la revisión) ahora se puede agregar a un estudiante de otro curso con «+ Estudiante de otro curso (asiste aquí)…» para que gane décimas con su grupo. Sus décimas llegan a su curso igual que en una recuperación (primera práctica propia posterior a la sesión); no se crea recuperación ni nota. El texto para el profesor de otro curso dice «Sesión sin nota» y solo incluye asistencia y décimas. Una prueba nueva.
- **0.12.18 (16-oct-2026): ajuste por redacción y ortografía en los TC de SQI.** Al final de la pantalla de calificación de cada trabajo en casa (grupo o estudiante), el apartado «Ajuste por redacción y ortografía»: sin descuento, −0.5, −1, −1.5, −2 u otro valor (múltiplo de 0.1) y un motivo obligatorio (por defecto «Redacción u ortografía deficientes»). Se resta de la suma de las preguntas sin bajar de 0 y la nota (sobre 10) ya lo incluye; `puntos` trae el descuento restado y `suma` la de las preguntas. Aparece en el Resumen del evento y en el texto de feedback («descuento −1: motivo»). Campos nuevos opcionales `descuento` y `descuento_motivo` en `trabajos_casa` (sin migración); `descontarTrabajo` en `src/datos/acciones.js`. Una prueba nueva.
- **0.12.19 (19-oct-2026): taller «sin coloquio» (asistió, sin nota).** Para quien está en el taller pero no hizo el coloquio: la asistencia queda como está (presente o se retiró) y el taller queda en 0 con el motivo «no hizo el coloquio (asistió, sin nota)»; así se llevan por separado asistencia y cumplimiento. En la pestaña «Control» de un taller, la sección «Sin coloquio» (registrar a cualquier estudiante del curso o quitarlo) y, en el pase del grupo, el botón «No hizo el coloquio» por estudiante. El Resumen cuenta «sin coloquio (sin nota)» aparte de presentes y faltas; las métricas de asistencia lo siguen contando como presente. Campo opcional `sin_coloquio` en `asistencia` (sin migración); `marcarSinColoquio` en `src/datos/acciones.js`; el ajuste individual sigue mandando. 2 pruebas nuevas.
- **0.12.20 (19-oct-2026): «Sin coloquio» pasa a la pestaña Puerta.** La sección «Sin coloquio» de los talleres (registrar o quitar a quien está en clase pero no hizo el coloquio; sin nota, asistencia intacta) se movió de «Control» a «Puerta», donde se revisa el ingreso. Se quitó el botón del pase del grupo; allí solo queda la marca «Sin coloquio · sin nota». Las reglas y los datos no cambian.
- **0.12.21 (19-oct-2026) — retirada en la 0.12.22.** Se agregó «Conservar su nota actual» al mover de grupo dentro de un evento ya evaluado; Joel indicó que ese caso no tiene sentido (no se cambia a nadie de grupo a media práctica) y se eliminó.
- **0.12.22 (19-oct-2026): mover de grupo en un evento posterior.** Se comprobó con una prueba que mover a alguien de grupo en un evento posterior (p. ej., en T1) no cambia su nota de P1 ni de sus TC, porque cada evento guarda sus grupos y el cambio solo pasa hacia adelante. Se retiró lo de la 0.12.21 y queda esa prueba (`tests/mover-conserva-nota.test.js`).
- **Pendiente (22-oct-2026):** Joel quiere la evaluación integral de los talleres de 0 a 5 (hoy 0–2), a aplicar desde la próxima práctica. Se publicó como 0.12.23 y se retiró antes de que la instalara (el sitio volvió a 0.12.22). Al aplicarla: cambiar `escala` en `config/actividades/T1.json` (y T2–T7 al agregarlas) y ajustar las pruebas de talleres (5 = máximo, 2.5 = mitad); los valores ya guardados con 0–2 no se convierten.
- **0.12.24 (26-oct-2026): práctica 2 de Clásica cargada.** Nueva `config/actividades/P2-TRAD.json` desde la guía «Velocidad media de un móvil y MRUV» (`Practica_2_clasica.pdf`; `Practica_1.pdf` del mismo directorio es la misma guía): rúbrica de Clásica con diseño 20 % · datos 30 % · análisis 50 % (escala 0–4 y niveles 4/2/0), indicadores de la guía y las preguntas de análisis de Joel (bosquejos de v–t y a–t; qué pasa si se duplica h, con un empujón o con más fricción), 18 etiquetas con su feedback y 7 conceptos para el control. Las 6 preguntas del coloquio de Joel más 5 sugeridas están en `preguntas_control` (campo nuevo del esquema, opcional): la pestaña «Control» las muestra en «Preguntas del coloquio». La prueba de métricas ahora incluye P2-TRAD entre las rúbricas.
- **0.12.25 (26-oct-2026): ajustes a la práctica 2 de Clásica.** Preguntas del coloquio nuevas (a–t en un MRUV retardado; posición cuadrática desde el reposo; aceleración negativa desde el reposo, con su respuesta entre paréntesis) y dos conceptos de control más. La pregunta de fricción del análisis distingue dos casos: si no detiene al carro (x–t más abierta, v–t con menor pendiente, a–t menor) y si lo detiene (no se mueve al soltarlo desde el reposo); etiqueta y feedback nuevos. La pregunta «MRUV retardado con velocidad inicial cero» se reformuló: con v₀ = 0 el movimiento no puede ser retardado (v y a tienen el mismo sentido en cuanto se mueve), así que se pregunta por aceleración negativa desde el reposo.
- **0.12.26 (27-oct-2026): práctica 2 de SQI cargada.** Nueva `config/actividades/P2-SQI.json` (Introducción a la comprobación de modelos; guía del docente Unit 1 «Model testing», período del péndulo a 10° y 20° y distinguibilidad de mediciones) con los cuatro aspectos de la Tabla 6 del reglamento SQI: respuestas, predicciones y planificación (0–3), ejecución y registro (0–3), análisis, interpretación y conclusiones (0–3) y discusión y reflexión (0–2), máximo 11. Trae indicadores por aspecto, 16 etiquetas con su feedback (tono SQI, en preguntas), 5 preguntas para la discusión, 6 preguntas del control (que se ven en la pestaña «Control») y 5 conceptos para el control sin nota. Los descriptores de cada nivel salen de `config/sqi/aspectos.json`.
- **0.12.27 (27-oct-2026): TC2 de SQI completo y marca «AR» (ajustes razonables).** (1) `TC2-SQI.json` ya traía la rúbrica del reglamento (4 preguntas, 10 puntos; 0.12.13); ahora tiene además 5 etiquetas y el feedback (tono SQI) por pregunta y por etiqueta. (2) Marca «AR» para estudiantes que, según Bienestar Estudiantil, requieren ajustes razonables: chip «AR» junto al nombre en todas las pantallas, tarjeta «Ajustes razonables (AR)» en Datos (busca entre todos los cursos, marca y quita) y botón AR por estudiante en la lista del curso. Solo se guarda `ajustes_razonables: true` en el estudiante: sin motivo, sin cambios en notas, ni en el feedback ni en el Excel; se conserva al volver a leer el Excel y va en los respaldos. `marcarAjustesRazonables` en `src/datos/acciones.js`; una prueba nueva. Los nombres no se guardan en el repositorio: la marca se pone en la app.
- **0.12.28 (28-oct-2026): T2 con la rúbrica del T1.** `config/actividades/T2.json` (Presentación de gráficas, Clásica y SQI): misma evaluación integral 0–2 por grupo, 50 % asistencia y permanencia + 50 % integral, retroalimentación de la práctica anterior y cierre con trabajo firmado. La guía T02 aún no está en los documentos, así que no lleva tareas, preguntas de discusión, conceptos de control ni etiquetas (nada inventado); el feedback usa solo la sugerencia general del taller. Cuando llegue la guía se completan esos campos.
- **0.12.29 (29-oct-2026): nota con decimales y notas de las observaciones.** (1) En la tarjeta «Evaluación» de un grupo, «Nota con decimales»: atajos −0.25 / −0.1 / +0.1 / +0.25 y un campo para escribir otra nota (0–10 en una práctica; 0–máximo de la escala en un taller, p. ej. 1.8 de 2). Se guarda como `nota_fijada` en `revisiones_grupo` (`fijarNotaGrupo`), manda sobre la nota de la rúbrica —que se conserva para el feedback y las métricas por criterio— y «Quitar» vuelve a la rúbrica. Las décimas de premio se suman encima (tope 10) y la penalización total manda sobre ambas. Aparece en el Resumen, el Excel, el feedback y las métricas. En un taller, 1.8/2 da 9.5 al estudiante (50 % asistencia + 50 % integral). (2) Datos › «Notas escritas en las observaciones» (`src/nucleo/notas-observaciones.js`): detecta las observaciones de grupo que son solo una nota («9.5») o la traen sola en la última línea, muestra actual → comentario, deja sin marcar lo que cambia más del 30 % del tope y lo que pasa del tope, y al aplicar fija la nota y quita el número de la observación. Pruebas nuevas en `tests/nota-fijada.test.js`.
- **0.12.30 (29-oct-2026): bono al bimestre por las décimas y nota directa desplegable.** (1) Las décimas de premio ya no se suman a la nota de la práctica: dan un bono a la nota del bimestre, 0.625 por punto de premio (el mayor premio dado, 0.8, vale 0.5) con tope de 0.5 por estudiante y bimestre, y la nota del bimestre no pasa de su total. Cuenta en el bimestre del evento donde se ganó (los de visitas, en el de la sesión: `evento_bimestre`). `bonoDecimas`, `BONO_POR_PREMIO` y `BONO_TOPE` en `src/nucleo/motor.js`; `notaBimestre` devuelve `bono` y lo suma a `acumulada` y `proyectada`; la nota final del Excel (`finalDelBimestre`) lo suma cuando todo está evaluado y la observación lo explica («B1: +0.31 de bono…»); desglose y revisión de notas muestran la tarjeta «Bono por décimas de premio»; el texto para el profesor de una visita ajena indica el bono. Se quitaron `destinoDecimas` y `decimasDelEvento`. (2) La nota con decimales de un grupo pasa a ser «Poner la nota directa (decimales)», un desplegable: al abrirlo (o si ya hay nota fijada) los botones de la rúbrica se bloquean para que el grupo tenga una sola nota; «Volver a los botones» quita la nota directa y los desbloquea. Los puntajes ya marcados se conservan. Pruebas reescritas en `tests/decimas.test.js` y `tests/decimas-visitante.test.js`.
- **0.12.31 (30-oct-2026): nota con decimales y notas de las observaciones en los TC de SQI.** Los trabajos en casa tienen ahora «Poner la nota directa (decimales)» como las prácticas y talleres, sobre la escala total (10): campo `nota_fijada` en `trabajos_casa` (sin subir la versión de la base). Al abrirla se bloquean los botones de las preguntas y el apartado de descuento por redacción (una sola nota por grupo); «Volver a las preguntas» la quita y todo se restaura. Manda sobre las preguntas y el descuento, que se conservan; «No entregó» sigue valiendo 0; una nota directa completa un TC sin preguntas calificadas. `notaTrabajo` devuelve `fijada`, `nota_fijada` y `puntos_rubrica`; `topeDeNota` entiende los TC; Resumen y feedback indican la nota directa. `NotaDirectaCampo` (en `src/ui/grupo.js`) es ahora el componente común. La herramienta de Datos «Notas escritas en las observaciones» también lee los TC (por grupo, o por estudiante si el TC es individual; no propone los «no entregó»). Pruebas en `tests/trabajo-nota-fijada.test.js` (195 en total).
- **0.12.32 (8-nov-2026): Práctica 3 (Clásica y SQI) y Taller 3.** Guías P03 «Poleas y polipastos», P3 SQI «Comprobación de modelos y ética» (phyphox, caída libre con y sin resistencia del aire) y T3 «Tensión - Ejercicio» (el mismo para las dos metodologías). `P3-TRAD.json`: rúbrica diseño/datos/análisis (20/30/50, escala 0–4) con indicadores del montaje, F vs W y ventaja mecánica, 16 etiquetas con su feedback, preguntas de discusión de las tareas 3.3.1 y 17 preguntas del control con su respuesta esperada (8 conceptos). `P3-SQI.json`: los cinco aspectos de la P3 (máximo 12), indicadores de la guía, 18 etiquetas con feedback en tono de pregunta, 11 preguntas del control (8 conceptos). `T3.json`: evaluación integral y pesos del T1, 6 tareas de la guía, 7 etiquetas con feedback por metodología y 15 preguntas del control (8 conceptos). Pruebas en `tests/config.test.js` y la lista de rúbricas de `tests/metricas.test.js` (195 en total).
- **0.12.33 (13-nov-2026): textos para cualquier celular (iPhone o Android).** Los textos ya no dicen «iPhone» ni «AirDrop»: dicen «celular» y el respaldo se pasa a la Mac por Drive, correo o cable. Si el celular no puede compartir el archivo (Chrome en Android no comparte .xlsx ni .json), queda en Descargas y el aviso lo dice. El aviso «Este dispositivo tiene una copia del celular» en los TC ahora se omite en cualquier pantalla táctil (antes solo en iOS, y en Android salía por error después de restaurar). Sin cambios en la configuración (25e1073e87b3) ni en el formato del respaldo. 195 pruebas.
- **0.12.34 (14-nov-2026): restaurar un respaldo en Android sin que la pantalla se quede bloqueada.** En un Android de prueba, los botones dejaron de responder después de cargar el respaldo. No se pudo reproducir con la pantalla de Android simulada (el respaldo real del 13-nov se restaura en 0.2 s y 4 cursos recorridos pantalla por pantalla sin errores), así que se cerraron las vías que dejan la app así: (1) `elegirArchivo` ya no espera para siempre si el navegador no avisa ni el archivo ni la cancelación: al volver a la app, a los 4 s se da por cancelado; antes, «Datos» quedaba con todos los botones deshabilitados; (2) «Leyendo el respaldo…» se muestra también flotante, visible aunque la página esté desplazada; (3) «Reemplazar todo» muestra «Restaurando…», no se puede tocar dos veces y, si falla, dice por qué (antes fallaba en silencio); (4) los errores no atrapados se muestran en un aviso, y una pantalla que falla al dibujarse muestra el error con «Ir a Inicio» y «Recargar» en vez de quedar a medio dibujar. 195 pruebas.
- **0.12.35 (14-nov-2026): eventos «por evaluar» que nunca se iban.** Inicio decía «Faltan por evaluar: 4 eventos» aunque GR2QB T1, GR4EB P1 y GR4EB T1 estaban calificados. Causa (respaldo real del 13-nov): (1) Ortega Catucuamba se agregó en GR4EB el 27-oct, después de cerrados los pases de P1 y T1: sin fila en el pase quedaba «no consta en el pase» (pendiente) para siempre. Ahora, quien se agregó después del cierre del pase (o, sin hora de cierre, después del día de la sesión) perdió esa sesión: 0 con «aún no estaba en el curso», recuperable con una recuperación. Quien se agregó antes y no tiene fila sigue pendiente (descuido del pase). (2) Sabando Astudillo (GR2QB T1) no tenía fila en el pase y se le marcó «sin coloquio» después: la fila quedaba sin estado. Ahora una fila con «sin coloquio» y sin estado cuenta como presente (taller en 0), y `marcarSinColoquio` crea la fila como presente. Las 3830 notas del respaldo real son iguales salvo esas 3. Queda solo GR1AA TC3, que de verdad falta calificar. 197 pruebas.
- **0.12.36 (15-nov-2026): Práctica 4 (Clásica) y Taller 4.** Guías descargadas del aula virtual (curso general; copia local en `docencia_epn/guias_aula_virtual_2026B/`, fuera del repo). `P4-TRAD.json` «Segunda ley de Newton» (DigiCart, F vs a): rúbrica diseño/datos/análisis (20/30/50, escala 0–4) con indicadores del montaje y del análisis (a = 2d/t², pendiente = masa del sistema, error relativo frente a Mt), 16 etiquetas con su feedback, 6 preguntas de discusión y 15 del control (8 conceptos). `T4.json` «Fuerzas de fricción» (plano inclinado con Phyphox; el mismo para Clásica y SQI): evaluación integral y pesos del T1, 6 tareas, 8 etiquetas con feedback por metodología y 15 preguntas del control (8 conceptos). El título del T4 en el catálogo pasa de «Segunda ley de Newton» a «Fuerzas de fricción». La P4 de SQI aún no está publicada en el aula virtual: sus eventos muestran «falta la rúbrica de la actividad». Preguntas del control propuestas, pendientes de revisión. 197 pruebas.
- **0.12.37 (23-nov-2026): Semana Politécnica y taller complementario de SQI.** (1) Semana Politécnica del 23 al 27 de noviembre: solo hay clases de 07:00–09:00 y 14:00–16:00, también el lunes (`franjas_con_clase` en `config/semestre-2026B.json`). Pierden su sesión GR2QB, GR9EB y GR7EB (P4) y GR3QA (T4): la actividad no cuenta y los pesos se reparten, como en un feriado; si alguno sí tuvo clase, se indica en el menú ⋯ del evento. (2) GR1AA dicta el martes 24 un taller complementario («Movimiento rotacional») en lugar de la P4, para no adelantarse a otros cursos: sesión sin nota, como el refuerzo (pase y décimas). Código `COMPLEMENTARIO`, del 2.º bimestre (campo nuevo opcional `bimestre` en el catálogo, para sesiones sin nota): las décimas que se den ahí no cambian la nota del 1.er bimestre. (3) El resto del cronograma A-SQI se corre una semana: P4 el 1-dic, T4 el 8, P5 el 15, T5 el 22, P6 el 5-ene, T6 el 12, P7 el 19 y T7 el 26; la revisión de notas de la semana 18 desaparece y el PLIC sigue el 21-ene. Los ids de los eventos no cambian (no hay migración). GR6CD (B-SQI) no cambia: T4 el 25-nov. Las guías de P4 de Clásica y T4 ya estaban cargadas (0.12.36). Por confirmar: la sala de GR1AA (el laboratorio en las semanas 10, 12, 15 y 17 le tocaba al cronograma B) y la P4 de SQI sigue sin rúbrica. 199 pruebas.
- **0.12.38 (29-nov-2026): Práctica 4 de SQI.** Guía «Comprobación y ampliación de modelos», publicada en el aula virtual (Tema 4 SQI) el 27-nov; copia local en `docencia_epn/guias_aula_virtual_2026B/SQI/`, fuera del repo. `P4-SQI.json`: los tres aspectos de la Tabla 6 del reglamento (respuestas, predicciones y planificación; ejecución y registro; análisis, interpretación y conclusiones; máximo 9). Los cinco criterios de la guía (variables, recolección de datos, reflexión, interpretación y presentación) van como indicadores de esos aspectos. Actividad I: analizar los datos de la Tabla 4.2 (estirar y relajar un resorte) y decir qué debería hacer el experimentador; actividad II: probar la ley de Hooke con un solo resorte y proponer otro sistema o supuesto. 17 etiquetas con su feedback en tono de pregunta, 5 preguntas de discusión, 14 del control con la respuesta esperada (8 conceptos), pendientes de revisión. Nota para el control: con un ajuste lineal, los residuos de la Tabla 4.2 son varias veces la incertidumbre de la fuerza (χ² por grado de libertad ≈ 10), pero la tabla no da la incertidumbre de la extensión (±0.5 mm × k ≈ 0.04 N, del orden de los residuos). El TC4 de la app ya coincidía con la hoja del aula virtual (Tabla 10). GR1AA la tiene el 1-dic y GR6CD el 2-dic. 199 pruebas.
- **0.12.39 (29-nov-2026): cambio interno de paralelo.** Pedido: una estudiante quiere ir a las clases de otro paralelo del mismo profesor, pero la nómina no cambia y sus notas se presentan en su paralelo. El «pasar de curso» de la 0.12.6 no servía: es para un cambio oficial, no trae lo registrado (con el respaldo real del 14-nov, una nota de B1 de 5.25 pasaba a 0.00 en el curso nuevo) y la estudiante desaparecía de su curso. Ahora, en el curso al que va: «Estudiantes › Agregar un estudiante › De mis otros cursos › Elegir» ofrece primero el **cambio interno** («Asiste aquí desde» una fecha; solo entre cursos de la misma metodología) y, aparte, el cambio oficial de antes (con la advertencia de que no trae lo registrado). Se guarda en su ficha (`asiste: { paralelo, desde, hasta, fecha }`); sigue en su curso, en su hoja del Excel y en «Coordinación». Desde esa fecha aparece en las sesiones del otro paralelo como visita (sin grupo la primera vez; no cuenta en su lista ni en su Excel) y lo que hace allá (grupo, asistencia, nota, preparatorio, control, décimas) es lo de su paralelo, calculado cada vez (`src/nucleo/asiste.js`, `asistentesDe` y `cambioInterno` en `src/datos/consultas.js`, `vinculoDe` en el motor). Regla (pedido de la misma sesión): **conserva las actividades de su paralelo, ni más ni menos que su grupo**, porque más o menos actividades obligaría a reajustar los pesos de sus notas. Por actividad (mismo código): la hace allá si las dos sesiones, la de allá y la de su paralelo, caen en el periodo y se dictan, y en su paralelo aún no tiene asistencia; lo que su paralelo no tiene (feriado, como la P6 de GR1QA el 24-dic, o fuera de su cronograma, como el taller complementario de GR1AA) tampoco lo hace allá; lo que allá no se puede (ya pasó antes del cambio, o allá es feriado) lo hace en su paralelo. Al elegir la fecha, y después en «Cambio», la app dice qué hace allá y cuáles le quedan en su paralelo («tiene que ir a esas sesiones o recuperarlas»). Un TC sigue a su práctica. En su paralelo: no está en los grupos de esas actividades, la pestaña Grupos lo avisa, el Resumen la muestra con «·GR…» y la nota de allá (solo lectura) y el desglose dice «en GR…»; el Excel pone la observación «asiste en GR… desde el … (cambio interno): … de allá». Botón «Cambio» en la lista de estudiantes de los dos cursos: «Vuelve a su paralelo desde» una fecha, o «Quitar el cambio (fue un error)», que borra lo registrado allá. Con el respaldo real: sin cambios internos, las 4767 notas, asistencias y grupos dan la misma huella que la 0.12.38; con uno (GR1QA → GR7SA desde el 30-nov), su B1 no cambia (5.25), nadie más cambia y la P6 queda como feriado, igual que para su grupo. Límite: el cambio viaja en el respaldo completo, no en el paquete de eventos. 6 pruebas nuevas, entre ellas que cuenten exactamente las mismas actividades que a un compañero de su paralelo (205).
- **0.12.40 (8-dic-2026): Práctica 5 (las dos metodologías), Taller 5 y etiquetas del TC4.** Guías del aula virtual (copias locales en `docencia_epn/guias_aula_virtual_2026B/`, fuera del repo; las que llegaron hoy son idénticas byte a byte a esas copias). `P5-TRAD.json` «Trabajo y energía cinética» (DigiCart tirado por el contenedor de película, sensor de fuerza con measureAPP, 90 cm, cinco masas de 20 a 60 g con 5 ensayos): diseño/datos/análisis (20/30/50, escala 0–4) con indicadores del montaje, de la corrección del cero del sensor y del análisis (v = 2d/t, ΔK = ½mv² del DigiCart, gráfica ΔK vs F con pendiente = distancia recorrida, error entre ΔK y W con 40 g, transformación de energía y tensión en reposo frente a en movimiento), 19 etiquetas con su feedback, 6 preguntas de discusión y 15 del control (8 conceptos). El título de la P5 Clásica en el catálogo pasa a «Trabajo y energía cinética», como la guía. `P5-SQI.json`: la guía de SQI de la P5 es la misma «Comprobación y ampliación de modelos» de la P4 (publicada otra vez como P05_SQI); es la segunda sesión, en la que cada grupo prueba el sistema o supuesto que propuso en la P4 y planificó en el TC4. Los cuatro aspectos de la Tabla 6 para la P5 (respuestas, ejecución, análisis y comunicación; máximo 10), con los criterios de la guía como indicadores, 17 etiquetas con feedback en tono de pregunta, 5 preguntas de discusión y 14 del control (8 conceptos). `T5.json` «Energía - Trabajo» (el mismo taller para Clásica y SQI): evaluación integral y pesos del T1, 6 tareas (signo del trabajo, dos manos, fuerza inclinada, generalización con W_neto = ΔK, deslizadores, bloque con resorte), 8 etiquetas con feedback por metodología y 16 preguntas del control (8 conceptos). TC4: la hoja coincide con lo cargado (1a–1e, Tabla 7); se le agregan 7 etiquetas por pregunta y su feedback, como al TC1 y al TC2. Fechas: P5 Clásica GR4EB el 8-dic, GR7SA y GR7EB el 9, GR1QA el 10 (GR2QB, GR9EB y GR3MB la pierden por la Fundación de Quito); T5 GR6CD el 9, GR3QA el 10; P5 SQI GR1AA el 15 y GR6CD el 16. Preguntas del control propuestas, pendientes de revisión. 205 pruebas.
