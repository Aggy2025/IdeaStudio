# IdeaStudio — IdeaCode & IdeaScratch para Sumobot CENFOTEC

**Sitio web en vivo (GitHub Pages):** https://aggy2025.github.io/ideastudio/

**IdeaStudio** es una plataforma web educativa todo-en-uno para programar, simular y calibrar robots **SumoBot (V1 y V2)** e **IdeaSense Explorer** basados en la placa **IdeaBoard (CircuitPython)**, directamente desde el navegador y sin instalaciones locales.

---

## ¿Cuál es la idea detrás de IdeaStudio?

En robótica educativa, los estudiantes suelen alternar entre editores de código externos, bloqueadores de archivos USB, herramientas separadas de graficación y pruebas físicas continuas en el dojo. **IdeaStudio** unifica todo ese flujo en un solo entorno web:

1. **Transición gradual de bloques a Python:** permite programar visualmente con **IdeaScratch** (bloques) y ver o editar al instante su equivalente en **CircuitPython** dentro de **IdeaCode**, manteniendo ambos sincronizados.
2. **Probar antes de conectar el robot:** incluye un simulador del **Dojo de Sumo** con las tres salidas oficiales de competencia (**De frente 0°**, **De lado 90°** y **De espaldas 180°**), sensores virtuales (4 IR, ultrasónico HC-SR04, color/detector V2) y vistas interactivas de **IdeaBoard** e **IdeaSense**.
3. **Del navegador a la placa real por USB:** gracias a Web Serial API sobre HTTPS, permite conectarse por USB a la placa IdeaBoard, cargar programas a `CIRCUITPY`, usar la consola REPL, visualizar sensores en vivo y calibrar controladores sin salir de la página.
4. **Del control clásico al aprendizaje automático:** además de calibración **PDI** con estabilización IMU, incorpora un laboratorio de **KNN + IMU** para entender de forma visual cómo un robot aprende a reconocer patrones de movimiento, vibración, giro o impacto a partir de ejemplos.

---

## Módulos principales

- **Espacio de Trabajo (`IdeaScratch` + `IdeaCode` + `Simulador`)**
  - Editor visual por bloques (Blockly) con categorías para Control, IdeaBoard, IoT, Dashboard, Sumobot, SumoBot v2 y Explorador.
  - Editor CircuitPython con resaltado, snippets rápidos y conversión bidireccional bloques ↔ código.
  - **Explorador de archivos** con ejemplos organizados listos para abrir (basados en el repositorio oficial de CENFOTEC: `Sumobot`, `Sensores`, `Motores_y_LED`, `Control_Avanzado`, `IdeaSense_Explorer` y `Sumobot_v2`), proyectos locales y acceso directo a la unidad `CIRCUITPY`.
  - Consola **REPL** interactiva y **Graficador serial** en tiempo real.
  - Simulador físico del Dojo con selección de oponente (`Sin oponente`, `Estático`, `Patrulla`, `Agresivo`) y salidas Shikiri (`De frente`, `De lado`, `De espaldas`).

- **Sensores**
  - Lectura y diagnóstico en vivo por USB de los sensores conectados al Sumobot (infrarrojos, distancia ultrasónica, color/detector y telemetría).

- **Calibración de PDI**
  - Ajuste y prueba de parámetros PID/PDI con asistencia de IMU para corregir rumbo y estabilidad, tanto en modo simulado como conectado por USB a la placa.

- **KNN + IMU (Reconocimiento de patrones mediante ejemplos)**
  - Explica visualmente el flujo completo: **Sensor IMU → Lecturas de acelerómetro y giroscopio → Extracción de características → Modelo KNN → Clasificación del movimiento**.
  - Funciona con **Simulación sintética en el navegador** (reposo, avance normal, giro, inclinación, vibración y golpe/impacto) o con **Datos reales en vivo por USB** desde el sensor `LSM6DS3TRC` de la IdeaBoard.
  - Permite ajustar `K`, cambiar métrica (Euclidiana / Manhattan), capturar nuevos ejemplos en tiempo real, explorar el espacio 2D de características y exportar el código **CircuitPython** generado para correrlo directo en la placa.

- **Documentación**
  - Guía técnica de referencia rápida sobre IdeaBoard, pines, módulos de SumoBot V1/V2, IdeaSense Explorer y enlaces directos al [repositorio oficial de Sumobot CENFOTEC](https://github.com/Universidad-Cenfotec/Sumobot) y al asistente GPT de programación.

---

## Requisitos del navegador

- **Programación por bloques, Python, ejemplos, simulador del Dojo, calibración simulada y laboratorio KNN simulado:** funcionan en cualquier navegador moderno (escritorio o móvil).
- **Conexión física por USB (Web Serial) y apertura directa de la unidad `CIRCUITPY`:** requieren **Google Chrome** o **Microsoft Edge** en computadora de escritorio sobre HTTPS (como en GitHub Pages).

---

## Desarrollo local y despliegue

### Ejecutar en local
```bash
npm install --legacy-peer-deps
npm run dev
```

### Compilar versión de producción
```bash
npm run build
npm run lint
```

### Pruebas unitarias
```bash
npx tsx --test src/core/**/*.test.ts
```

### Despliegue en GitHub Pages
El repositorio incluye el workflow [`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml), que compila automáticamente el proyecto con Vite (`base: './'`) y publica la carpeta `dist/` en GitHub Pages cada vez que se realiza un `push` a `main` o `master` (o de forma manual desde **Actions → Deploy IdeaStudio to GitHub Pages → Run workflow**).

---

## Créditos y referencias

- Hardware y librerías base: **IdeaBoard**, **SumoBot V1/V2** e **IdeaSense Explorer** — [Universidad CENFOTEC · Sumobot](https://github.com/Universidad-Cenfotec/Sumobot).
