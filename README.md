# IdeaStudio — IdeaCode, IdeaScratch y Simulador Sumobot CENFOTEC

**Sitio web en vivo (GitHub Pages):** https://aggy2025.github.io/IdeaStudio/

**IdeaStudio** es una plataforma web educativa todo-en-uno (instalable como **PWA**) para programar, simular, calibrar y jugar con robots **SumoBot**, placas **IdeaBoard** y módulos **IdeaSense Explorer** basados en **CircuitPython**, directamente desde el navegador y sin instalaciones locales.

---

## ¿Qué resuelve IdeaStudio?

En robótica educativa, los estudiantes suelen alternar entre editores externos, manejo manual de archivos USB, consolas seriales separadas y pruebas continuas sobre el dohyo físico. **IdeaStudio** unifica todo ese flujo en una sola aplicación:

1. **Transición gradual de bloques a Python:** programa visualmente con **IdeaScratch** (Blockly) y observa o edita al instante su código equivalente en **CircuitPython** dentro de **IdeaCode**, con sincronización bidireccional y depuración paso a paso.
2. **Simulador del Dojo con modo Batalla y modo Motores / Libre:**
   - **Batalla:** ensaya estrategias 1v1 con reglamento oficial *Nihon-senbo* al mejor de 3 rondas, salidas de competencia (**Frente a frente**, **Lado a lado** y **Espalda con espalda**), conteo de *Ippon* / *Fuwa* y selección de oponente (`Sin oponente`, `Estático`, `Patrulla`, `Agresivo`).
   - **Motores / Libre:** prueba rutinas de motores, giros, NeoPixel, servos y sensores sin rival ni interrupciones del árbitro, con escenarios dedicados (**Centro libre**, **Objeto 20 cm (Sonar)** y **Borde blanco (IR)**) y **Banco de Motores** en vivo.
   - **Vistas de hardware:** además del Dojo 2D, incluye vista interactiva de **IdeaBoard** e **IdeaSense Explorer** (matriz 5×5, botones y sensores ambientales).
3. **Del navegador a la placa real por USB:** mediante **Web Serial API** y acceso a la unidad **`CIRCUITPY`**, conecta la IdeaBoard por USB, sube o edita archivos en la placa, ejecuta código en la consola **REPL** y grafica telemetría en tiempo real.
4. **Del control clásico al aprendizaje automático y gamificación:** integra diagnóstico de sensores en vivo, calibración **PDI**, entrenador **KNN + IMU**, **Sumo IA** por cámara, control remoto **Bluetooth (BLE)** y la colección **IdeaPlay** con 6 juegos interactivos para **IdeaSense** e **IdeaBoard + Sumobot**.

---

## Módulos principales

### 1. Espacio de Trabajo (`IdeaScratch` + `IdeaCode` + `Simulador`)
- **IdeaScratch (Blockly):** categorías organizadas para *Control, Lógica, Matemáticas, Texto, Variables, Funciones, Listas, IdeaBoard, IoT, Dashboard, Sumobot, SumoBot v2* y *Explorador*.
- **IdeaCode (CircuitPython):** editor con numeración de líneas, resaltado durante depuración paso a paso, snippets rápidos (`IdeaBoard`, `HC-SR04`, `Sensores IR`) y conversión automática bloques ↔ código.
- **Explorador de archivos:** proyectos locales listos para usar (motores, sensores IR, ultrasónico, NeoPixel, `BOOT`, *Sumobot v2* e *IdeaSense Explorer*), lectura/escritura sobre `CIRCUITPY` y sincronización directa por USB.
- **Consola REPL, Graficador y Variables:** consola serial interactiva (`Ctrl+C` / `Ctrl+D`), graficador multilínea en tiempo real e inspector de variables durante la ejecución paso a paso.
- **Simulador interactivo:** modos **Batalla** y **Motores / Libre**, control por código o manual por teclado (`WASD` / flechas + `Shift` turbo), botón `BOOT (IO0)` y misiones guiadas del Dojo.

### 2. Laboratorio de Sumobot
- **Sensores:** lectura y diagnóstico en vivo por USB de los 4 sensores IR de borde (`IO36`, `IO39`, `IO34`, `IO35`), distancia ultrasónica HC-SR04 (`IO25`/`IO26`), sensores de color/detector y telemetría de la placa.
- **Calibración PDI:** ajuste y prueba de constantes proporcionales/integrales/derivativas asistidas por IMU para corrección de rumbo y estabilidad.
- **IA (KNN + IMU):** captura de muestras de movimiento, entrenamiento de un clasificador *K-Nearest Neighbors* y visualización interactiva de regiones en espacio 2D.
- **Sumo IA:** control por gestos o visión mediante cámara web usando modelos de *Teachable Machine*.
- **Bluetooth (BLE):** control inalámbrico en vivo mediante pad táctil y teclado para robots compatibles con BLE.

### 3. IdeaPlay (Juegos IdeaSense + Dojo Sumo)
Incluye 6 juegos arcade conectables por USB con **IdeaSense Explorer** o **IdeaBoard + Sumobot**, además de soporte para teclado y **Pad Virtual** táctil adaptativo:
- **`01. Cóndor-1`:** combate aéreo controlado con inclinación y botones A/B/C.
- **`02. Escudo 5×5`:** defensa orbital rotando el deflector de plasma.
- **`03. Drone VTOL`:** estabilidad frente a ráfagas de viento con ambos ejes del acelerómetro.
- **`04. Laberinto IMU`:** tablero cinético por gravedad con salto, freno y cambio de polaridad.
- **`05. Túnel Mach`:** vuelo en perspectiva por túnel hexagonal con láser, onda sónica y escudo de fase.
- **`06. Dojo Sumo`:** duelo arcade exclusivo para **IdeaBoard + Sumobot** usando sensores IR de borde, radar ultrasónico HC-SR04 y **Pad Virtual** especializado con *Turbo Embiste* (`BOOT IO0`), *Esquive 180°* y *Pulso Radar*, además de carga de firmware directa desde la misma vista.

### 4. Documentación y Búsqueda Rápida
- Manual técnico integrado con referencia de pines de **IdeaBoard**, librerías de **SumoBot**, **IdeaSense Explorer**, ejemplos listos para abrir en el editor y buscador global rápido (`Ctrl+K` / `⌘+K`).
- **PWA Instalable y Tema Claro/Oscuro:** botón **"Instalar App"** en la barra superior para instalar IdeaStudio en escritorio o móvil y trabajar sin conexión.

---

## Requisitos del navegador

- **Bloques, Python, ejemplos, simulador (Batalla y Motores / Libre), laboratorio simulado e IdeaPlay con teclado/pad:** funcionan en cualquier navegador moderno en escritorio, tableta o teléfono.
- **Conexión física por USB (Web Serial), carga directa a `CIRCUITPY` y Bluetooth Web:** requieren **Google Chrome** o **Microsoft Edge** en escritorio sobre HTTPS (o `localhost`).

---

## Desarrollo local y pruebas

```bash
# 1. Instalar dependencias
npm install --legacy-peer-deps

# 2. Iniciar servidor de desarrollo (http://localhost:3000)
npm run dev

# 3. Verificar tipos y compilación de producción
npm run lint
npm run build
```

---

## Créditos y licencia

- Hardware, librerías base y ejemplos de referencia: **IdeaBoard**, **SumoBot** e **IdeaSense Explorer** — [Universidad CENFOTEC · Sumobot](https://github.com/Universidad-Cenfotec/Sumobot).
- Distribuido bajo licencia **Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International (CC BY-NC-SA 4.0)**. Consulta el archivo [`LICENSE`](./LICENSE) para más detalles.
