# Percepción del Esfuerzo (RPE) — Corporación Deportiva Área Chica

Formulario web responsivo para publicar en **GitHub Pages**, compatible con PC (Windows, Linux, macOS), tablets, laptops y celulares (Android y iPhone), sin mensajes de advertencia de Google Apps Script.

## Arquitectura (sin mensaje de advertencias)
- **Frontend (GitHub Pages)**: `index.html`, `styles.css`, `app.js` y `assets/logo.png`. Se sirve directamente desde GitHub Pages con HTTPS y diseño adaptable:
  - **PC** (`>= 1024px`): 4 columnas
  - **Tablet** (`640px - 1023px`): 2 columnas
  - **Celular** (`< 640px`): 1 columna
- **Backend (Google Apps Script JSON API)**: [`gas/Code.gs`](gas/Code.gs) expone únicamente respuestas JSON (`ContentService.MimeType.JSON`), leyendo `Configuracion` y `Deportistas` y guardando los registros en `RPEAC` (tabla `RPE`) con código consecutivo `PE0001` y bloqueo concurrente (`LockService`).

## Cómo conectar con Google Sheets
1. Abre la hoja de cálculo **🟢RENDIMIENTO AREA CHICA** y ve a **Extensiones → Apps Script**.
2. Pega el contenido de `gas/Code.gs` en `Code.gs`.
3. Haz clic en **Implementar → Nueva implementación → Tipo: Aplicación web**:
   - **Ejecutar como:** Yo
   - **Quién tiene acceso:** Cualquier persona
4. Copia la URL de la aplicación web (`/exec`) y pégala en `DEFAULT_API_URL` dentro de `app.js`.
5. Haz commit y push a la rama `main` de GitHub para que GitHub Pages se actualice automáticamente.
