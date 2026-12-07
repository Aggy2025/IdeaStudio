# IdeaStudio — IdeaCode & IdeaScratch para Sumobot CENFOTEC

**Sitio web en vivo (GitHub Pages):** https://aggy2025.github.io/IdeaStudio/

**IdeaStudio** es una plataforma web educativa todo-en-uno para programar, simular y calibrar robots **SumoBot** e **IdeaSense Explorer** basados en la placa **IdeaBoard (CircuitPython)**, directamente desde el navegador y sin instalaciones locales.

---

## ¿Cuál es la idea detrás de IdeaStudio?

En robótica educativa, los estudiantes suelen alternar entre editores de código externos, bloqueadores de archivos USB, herramientas separadas de graficación y pruebas físicas continuas en el dojo. **IdeaStudio** unifica todo ese flujo en un solo entorno web:

1. **Transición gradual de bloques a Python:** permite programar visualmente con **IdeaScratch** (bloques) y ver o editar al instante su equivalente en **CircuitPython** dentro de **IdeaCode**, manteniendo ambos sincronizados.
2. **Probar antes de conectar el robot:** incluye un simulador del **Dojo de Sumo** con las tres salidas oficiales de competencia (**De frente 0°**, **De lado 90°** y **De espaldas 180°**), sensores virtuales (4 IR, ultrasónico HC-SR04, color/detector) y vistas interactivas de **IdeaBoard** e **IdeaSense**.
3. **Del navegador a la placa real por USB:** gracias a Web Serial API sobre HTTPS, permite conectarse por USB a la placa IdeaBoard, cargar programas a `CIRCUITPY`, usar la consola REPL, visualizar sensores en vivo y calibrar controladores sin salir de la página.
4. **Del control clásico al aprendizaje automático:** además de calibración **PDI** con estabilización IMU, incorpora un **Entrenador de IA (KNN + IMU)** para entender de forma visual cómo un robot aprende a reconocer patrones de movimiento, vibración, giro o impacto a partir de ejemplos.

---

## Módulos principales

- **Espacio de Trabajo (`IdeaScratch` + `IdeaCode` + `Simulador`)**
  - Editor visual por bloques (Blockly) con categorías para Control, IdeaBoard, IoT, Dashboard, Sumobot y Explorador.
  - Editor CircuitPython con resaltado, snippets rápidos y conversión bidireccional bloques ↔ código.
  - **Explorador de archivos** con ejemplos organizados listos para abrir (basados en el repositorio oficial de CENFOTEC), proyectos locales y acceso directo a la unidad `CIRCUITPY`.
  - Consola **REPL** interactiva y **Graficador serial** en tiempo real.
  - Simulador físico del Dojo con selección de oponente (`Sin oponente`, `Estático`, `Patrulla`, `Agresivo`) y salidas de competencia (`De frente`, `De lado`, `De espaldas`).

- **Laboratorio**
  - **Sensores:** Lectura y diagnóstico en vivo por USB de los sensores conectados al Sumobot (infrarrojos, distancia ultrasónica, color/detector y telemetría).
  - **Calibración de PDI:** Ajuste y prueba de parámetros PID/PDI con asistencia de IMU para corregir rumbo y estabilidad.
  - **Entrenador de IA (KNN + IMU):** Reconocimiento de movimientos mediante ejemplos y visualización de espacio 2D de características.
  - **Sumo IA:** Control por gestos y cámara mediante Teachable Machine.
  - **Control Bluetooth:** Manejo inalámbrico remoto en vivo con pad direccional y teclado.

- **Documentación**
  - Guía técnica de referencia rápida sobre IdeaBoard, pines, módulos de SumoBot, IdeaSense Explorer y enlaces directos al [repositorio oficial de Sumobot CENFOTEC](https://github.com/Universidad-Cenfotec/Sumobot).

---

## Requisitos del navegador

- **Programación por bloques, Python, ejemplos, simulador del Dojo, calibración simulada y laboratorio KNN simulado:** funcionan en cualquier navegador moderno (escritorio o móvil).
- **Conexión física por USB (Web Serial) y apertura directa de la unidad `CIRCUITPY`:** requieren **Google Chrome** o **Microsoft Edge** en computadora de escritorio sobre HTTPS (como en GitHub Pages).

---

## Créditos y referencias

- Hardware y librerías base: **IdeaBoard**, **SumoBot** e **IdeaSense Explorer** — [Universidad CENFOTEC · Sumobot](https://github.com/Universidad-Cenfotec/Sumobot).
