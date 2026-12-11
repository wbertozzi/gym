# GymTrack — Rutinas y progresión (Angular 14)

Aplicación personal para organizar rutinas y registrar la evolución de cada ejercicio por fecha. Los datos se guardan en `localStorage`; no requiere backend ni cuenta.

## Requisitos
- Node.js 16.14 o superior (recomendado para Angular 14)
- npm

## Instalación y ejecución
```bash
npm install
npm start
```
Abrir http://localhost:4200

## Cómo está organizado
- Una rutina activa, con nombre y días numerados (Día 1, Día 2, etc.).
- Cada día puede contener varios grupos musculares.
- Cada grupo muscular puede contener varios ejercicios.
- El mismo ejercicio puede estar en distintos días: cada aparición tiene un identificador y un historial independiente.
- Se pueden quitar ejercicios de la rutina sin borrar su historial; también se pueden restaurar mientras la rutina siga activa.
- Al cambiar de rutina, la anterior queda archivada y se conserva todo su historial.

## Registro de progresión
- Se elige la fecha, el día y el ejercicio.
- La aplicación carga las series del último registro como punto de partida.
- Se pueden modificar repeticiones y peso de cada serie, agregar series o quitar series.
- Al guardar se almacena una fotografía completa de las series para esa fecha.
- Si se vuelve a guardar el mismo ejercicio y fecha, se actualiza ese registro en lugar de duplicarlo.

## Historial y gráficos
- Historial por fecha, grupo muscular, ejercicio y rutina.
- Consulta de rutinas archivadas.
- Gráfico de peso máximo, repeticiones máximas o cantidad de series por fecha.
- Detalle de cada serie por fecha.

## Respaldo
Desde Historial se puede exportar e importar un archivo JSON con todas las rutinas y registros. Los datos permanecen en el navegador y dispositivo donde se cargan. Exportá respaldos periódicamente para evitar perderlos si se borran los datos del sitio o cambiás de dispositivo.

## Tecnologías
Angular 14, TypeScript 4.7, Bootstrap 5 y Chart.js 4.
