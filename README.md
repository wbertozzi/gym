# Gym Tracker (Angular + Bootstrap)

Aplicación personal de seguimiento de gimnasio. Guarda los datos en `localStorage` del navegador: no requiere backend ni cuenta.

## Requisitos
- Node.js 16.14+ (recomendado para Angular 14)
- npm

## Instalación
```bash
npm install
npm start
```
Abrir http://localhost:4200

## Incluye
- Registro por fecha, músculo y ejercicio.
- Tres series por ejercicio, cada una con repeticiones y peso.
- Historial con filtros por músculo y ejercicio.
- Edición y eliminación de registros.
- Evolución de peso y repeticiones por ejercicio.
- Récords y volumen total.
- Persistencia local automática.

## Persistencia y respaldo
Los datos quedan en el navegador y dispositivo donde se cargan. Borrar los datos del sitio o cambiar de navegador/dispositivo puede eliminarlos. Se puede exportar e importar un respaldo JSON desde la sección Historial.

## Ejecutar en un proyecto Angular existente
Copiar `src/app` y agregar Bootstrap y Chart.js:
```bash
npm install bootstrap chart.js
```
Agregar en `angular.json`:
```json
"styles": [
  "node_modules/bootstrap/dist/css/bootstrap.min.css",
  "src/styles.css"
]
```
