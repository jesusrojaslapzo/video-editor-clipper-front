## HU 1: Carga de Archivo y Preparación del Motor (FFmpeg.wasm)

**Como** usuario, **quiero** cargar un archivo de video local en la aplicación **para** que el motor de procesamiento se inicialice y el video esté listo para la edición sin depender de un servidor externo.

### **Scenario: Successful initialization and video loading**

* **Given** the user has accessed the web editor and the browser supports `SharedArrayBuffer` (Required for FFmpeg.wasm multi-threading).
* **When** the user selects a video file (e.g., `clip.mp4`) through the "Upload" button or drag-and-drop.
* **Then** the system should load the FFmpeg core, mount the file into the virtual file system (MEMFS), and display the first frame of the video in the preview player.

### **Criterios de Aceptación:**

1. **Validación de Entorno:** La aplicación debe verificar si los encabezados de aislamiento de origen cruzado (**COOP/COEP**) están activos, ya que FFmpeg.wasm los requiere. De lo contrario, mostrar un mensaje de error técnico instructivo.
2. **Formatos Soportados:** El input de archivo debe aceptar extensiones `.mp4`, `.mov`, `.avi`, y `.mkv`.
3. **Estado de Carga:** Debe mostrarse un indicador visual (spinner o barra de progreso) mientras el archivo se "monta" en la memoria del navegador.
4. **Extracción de Metadatos:** Tras la carga, la interfaz debe mostrar automáticamente la duración total del video, la resolución (ej. 1080p) y los FPS (cuadros por segundo).
5. **Persistencia en Memoria:** El video debe permanecer accesible en el sistema de archivos virtual de FFmpeg sin necesidad de recargar si el usuario comete un error menor.

---

## HU 2: Línea de Tiempo y Navegación Visual (Scrubbing)

**Como** usuario, **quiero** interactuar con una línea de tiempo que tenga miniaturas **para** navegar por el video con precisión y encontrar los momentos exactos de corte.

### **Scenario: Navigating the video via timeline scrubbing**

* **Given** a video has been successfully loaded and its metadata is available.
* **When** the user moves the playhead (cursor) along the timeline or clicks on a specific point.
* **Then** the preview player must seek to that exact timestamp with frame-level accuracy, and the current time indicator must update accordingly.

### **Criterios de Aceptación:**

1. **Generación de Miniaturas (Filmstrip):** Al cargar el video, el sistema debe generar automáticamente una serie de imágenes (thumbnails) representativas. Se sugiere una imagen cada 5 o 10 segundos de video para no saturar la memoria.
2. **Sincronización Bidireccional:** Si el usuario pulsa "Play" en el reproductor, el cabezal de la línea de tiempo debe moverse en tiempo real. Si el usuario arrastra el cabezal, el reproductor debe actualizarse (scrubbing).
3. **Precisión del Frame:** La línea de tiempo debe permitir una navegación fina. Si el video es a 30fps, el usuario debería poder moverse en incrementos de  de segundo (aprox. 33ms).
4. **Formato de Tiempo:** El reloj de posición debe seguir el formato `HH:MM:SS:FF` (Horas, Minutos, Segundos, Frames) para un look profesional.
5. **Rendimiento:** El proceso de extracción de miniaturas debe ejecutarse en un **Web Worker** separado para que la interfaz principal (UI) no se bloquee ni se sienta "lenta" mientras se generan las imágenes de la cinta.

---

## HU 3: Definición de Segmentos y Recortes (Trimming)

**Como** usuario, **quiero** definir puntos de entrada y salida exactos **para** seleccionar únicamente la parte del video que me interesa conservar y descartar el resto.

### **Scenario: Selecting a specific time range for clipping**

* **Given** a video is loaded and the user is navigating through the timeline.
* **When** the user marks a "Start Point" () and an "End Point" () using the interface or keyboard shortcuts.
* **Then** the timeline should visually highlight the area between  and , and the "Total Clip Duration" should be calculated as .

### **Criterios de Aceptación:**

1. **Selectores Deslizables (Handles):** La línea de tiempo debe tener dos controladores (izquierdo y derecho) que el usuario pueda arrastrar para ajustar el rango.
2. **Atajos de Teclado Profesionales:** Se deben implementar las teclas `I` (In) para marcar el inicio y `O` (Out) para el final, basándose en la posición actual del cabezal de reproducción.
3. **Previsualización del Clip:** Al activar el modo "Loop", el reproductor debe saltar automáticamente de  de regreso a  para permitir al usuario verificar si el corte es fluido.
4. **Validación de Rango:** El sistema no debe permitir que  sea menor o igual a . Si el usuario intenta cruzar los marcadores, estos deben bloquearse o intercambiar posiciones automáticamente.
5. **Corte Múltiple (Opcional pero recomendado):** La interfaz debe permitir "eliminar" partes centrales, creando una lista de segmentos (ej. Segmento A: 0-10s, Segmento B: 20-30s) que luego se concatenarán.

---

## HU 4: Renderizado y Exportación (FFmpeg CLI execution)

**Como** usuario, **quiero** procesar el fragmento seleccionado **para** descargar un nuevo archivo de video independiente que contenga solo mi edición.

### **Scenario: Exporting the edited clip to local storage**

* **Given** the user has defined a valid segment (, ) and clicked the "Export" button.
* **When** the FFmpeg.wasm command is triggered with the parameters `-ss` (start) and `-to` (end).
* **Then** the system should generate a progress percentage, create a Virtual Blob of the new video, and trigger a browser download.

### **Criterios de Aceptación:**

1. **Ejecución de Comando:** Se debe ejecutar el comando de FFmpeg utilizando el buscador de *keyframes* rápido:
`ffmpeg -ss [inicio] -to [fin] -i input.mp4 -c copy output.mp4`.
*Nota: El uso de `-c copy` es vital para que el proceso sea casi instantáneo al no re-codificar el video.*
2. **Feedback de Progreso:** La interfaz debe mostrar una barra de progreso que lea los logs de FFmpeg para informar al usuario cuánto falta para terminar el renderizado.
3. **Gestión de Memoria:** Tras finalizar la exportación y descarga, el archivo temporal generado en el sistema de archivos virtual (FS) de FFmpeg debe ser eliminado para liberar la memoria RAM del navegador.
4. **Naming del Archivo:** El archivo descargado debe seguir el patrón: `nombre_original_editado.mp4`.
5. **Manejo de Errores:** Si el video original tiene un códec no soportado para el copiado directo, el sistema debe informar al usuario y ofrecer una opción de "Re-codificación lenta".
