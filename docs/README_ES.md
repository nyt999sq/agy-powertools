<div align="center">
  <img src="../assets/logo.svg" width="72" height="72" alt="Agy Powertools Logo" />
  <h1>Agy Powertools</h1>
  <p><strong>Plugin de mejora nativo para Antigravity 2.0</strong></p>
  <p>Interfaz multilingüe, estadísticas de contexto y uso, diseño compacto, bifurcación y edición de sesiones, cambio entre varias cuentas, proxy sin TUN y soporte para SSH y WSL2</p>
  <!-- plugin-badges:start -->
  <p>
    <a href="https://github.com/WhiteBr1ck/agy-powertools/releases"><img src="https://img.shields.io/github/v/release/WhiteBr1ck/agy-powertools?label=Release&color=2563eb" height="20" alt="Release" /></a>
    <a href="https://github.com/WhiteBr1ck/agy-powertools/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/WhiteBr1ck/agy-powertools/ci.yml?label=CI" height="20" alt="CI" /></a>
    <a href="../LICENSE"><img src="https://img.shields.io/github/license/WhiteBr1ck/agy-powertools?label=License&color=16a34a" height="20" alt="MIT License" /></a>
    <img src="https://img.shields.io/badge/Antigravity-2.35.0-0f172a" height="20" alt="Antigravity 2.35.0" />
    <img src="https://img.shields.io/badge/Node.js-%3E%3D22.13-339933" height="20" alt="Node.js >= 22.13" />
    <img src="https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux%20%7C%20WSL2-475569" height="20" alt="Platform" />
  </p>
  <!-- plugin-badges:end -->
  <p><a href="../README.md">简体中文</a> | <a href="README_ZH_TW.md">繁體中文</a> | <a href="../README_EN.md">English</a> | <a href="README_FR.md">Français</a> | <a href="README_JA.md">日本語</a> | <a href="README_KO.md">한국어</a> | <a href="README_DE.md">Deutsch</a> | <strong>Español</strong> | <a href="README_RU.md">Русский</a> | <a href="README_VI.md">Tiếng Việt</a> | <a href="README_PT_BR.md">Português (BR)</a> | <a href="README_TR.md">Türkçe</a></p>
  <p>
    <a href="#capturas-de-pantalla">Capturas</a> |
    <a href="#funciones">Funciones</a> |
    <a href="#instalación">Instalación</a> |
    <a href="#configuración">Configuración</a> |
    <a href="#registro-de-cambios">Cambios</a>
  </p>
</div>

<p align="center">
  <img src="./images/hero-workspace.png" alt="Espacio de trabajo de Agy Powertools" width="100%" />
</p>

> Se conecta a Antigravity 2.0 mediante la interfaz de depuración local y lee en modo de solo lectura los archivos locales de sesión SQLite y JSONL. No modifica los archivos de instalación del cliente ni abre páginas web externas.

---

## Capturas de pantalla

<table>
  <tr>
    <th width="50%">Ventana de contexto y velocidad</th>
    <th width="50%">Progreso de tareas y cuota en Resumen</th>
  </tr>
  <tr>
    <td>
      <img src="./images/card-composer.png" alt="Ventana de contexto y estadísticas de velocidad" width="100%" />
      <p>Consulta el uso de contexto, la reutilización de caché y la velocidad de generación junto al selector de modelos, con un halo de cuota opcional alrededor del compositor.</p>
    </td>
    <td>
      <img src="./images/card-overview-panel.png" alt="Progreso de tareas y cuota en Resumen" width="100%" />
      <p>Sigue los pasos de ejecución en vivo, la duración de cada paso y la cuota restante por modelo en el panel derecho de Resumen; haz clic en los encabezados para contraer cada sección.</p>
    </td>
  </tr>
  <tr>
    <th>Resumen de uso (claro)</th>
    <th>Resumen de uso (oscuro)</th>
  </tr>
  <tr>
    <td>
      <img src="./images/card-dashboard-light.png" alt="Resumen de uso en tema claro" width="100%" />
      <p>Usa por defecto el ciclo de cuota semanal actual y muestra solicitudes, tokens, tasa de acierto de caché, costo estimado, mapa de calor de 53 semanas y estado de los modelos.</p>
    </td>
    <td>
      <img src="./images/card-dashboard-dark.png" alt="Resumen de uso en tema oscuro" width="100%" />
      <p>Sigue los temas claro y oscuro del cliente y compara la distribución de tokens, costos, aciertos de caché y velocidad entre modelos.</p>
    </td>
  </tr>
  <tr>
    <th>Solicitudes y anomalías de caché</th>
    <th>Multicuenta y cuotas (desactivado por defecto)</th>
  </tr>
  <tr>
    <td>
      <img src="./images/card-requests.png" alt="Registro de solicitudes y anomalías de caché" width="100%" />
      <p>Filtra solicitudes por cuenta, modelo, conversación y estado, y señala caídas de caché en intervalos cortos ignorando arranques en frío y compactaciones.</p>
    </td>
    <td>
      <img src="./images/card-accounts.png" alt="Cambio entre varias cuentas y gestión de cuotas" width="100%" />
      <p>Almacena y alterna varias cuentas de Google localmente mediante el almacén nativo del sistema operativo, con vistas de cuota de 5 horas y semanal en un solo lugar.</p>
    </td>
  </tr>
  <tr>
    <th>Idioma y visualización</th>
    <th>Proxy sin TUN (desactivado por defecto)</th>
  </tr>
  <tr>
    <td>
      <img src="./images/card-settings.png" alt="Configuración de idioma y visualización" width="100%" />
      <p>Elige entre nueve idiomas de interfaz y activa o desactiva el diseño compacto, el tinte de burbujas del usuario y la ventana del halo de cuota.</p>
    </td>
    <td>
      <img src="./images/card-proxy.png" alt="Configuración de proxy de aplicación sin TUN" width="100%" />
      <p>Enruta únicamente Antigravity mediante HTTP o SOCKS5 con comprobaciones de conectividad integradas, Forzar HTTP/1.1 y verificación de actualizaciones dentro de la aplicación.</p>
    </td>
  </tr>
</table>

---

## Funciones

- **Interfaz multilingüe**: Traduce los paneles de Powertools, menús nativos comunes de Antigravity, diálogos de permisos, configuración e iframes de Swarm sin alterar los mensajes del chat ni los bloques de código.
- **Telemetría de contexto y velocidad**: Agrega junto al compositor un anillo de uso de contexto (con reutilización de caché, contador de compactaciones y barras de planificador/ejecutor de Orchestrator) y un indicador de velocidad (`tok/s`, TTFT, tiempo de modelo frente a herramientas y costo estimado de sesión), incluyendo estadísticas de subagentes.
- **Panel local de uso y solicitudes**: Añade la página `Powertools` en la barra lateral combinando el uso de escritorio y de `agy` CLI, con resumen de uso (mapa de calor de 53 semanas, gráficos de tokens y costos, tabla de modelos), registro por solicitud, detección de anomalías de caché en intervalos cortos, copia de errores en un clic, estimación de cuotas y actualización de precios oficiales de API.
- **Diseño compacto y actualizaciones por etapa**: Conserva el tamaño de fuente del cliente mientras ajusta el interlineado y el espaciado; muestra breves avances durante ejecuciones con múltiples herramientas y los pliega en el encabezado de duración al terminar.
- **Bifurcación de sesiones y edición en línea**: Bifurca un nuevo chat desde cualquier respuesta o menú de conversación conservando todo el historial (incluso en chats que usaron subagentes), o edita un mensaje enviado en su lugar usando el compositor nativo de Antigravity.
- **Cambio entre varias cuentas (desactivado por defecto)**: Usa el Administrador de credenciales de Windows, Llavero de macOS o Secret Service de Linux para mantener aisladas varias cuentas de Google sin tokens en texto plano; consulta cuotas de 5 horas y semanales, cambia desde la barra lateral y activa opcionalmente el cambio automático al agotarse la cuota.
- **Proxy de aplicación sin TUN (desactivado por defecto)**: Inyecta parámetros y variables de entorno de proxy solo para Antigravity al reiniciar, con pruebas HTTP CONNECT / SOCKS5, aviso en inicio en frío y opción `GODEBUG=http2client=0` para reducir desconexiones `EOF`.
- **Soporte para SSH remoto y WSL2**: Lee métricas de sesiones remotas, subagentes y panel en ventanas de escritorio `SSH` a través de OpenSSH local sin instalar nada en el servidor; soporta Antigravity en Windows con backend WSL2 en redes NAT y Mirrored, almacenamiento híbrido de credenciales y delegación de reinicio.
- **Menú contextual de archivos y utilidades**: Haz clic derecho sobre enlaces de archivos o elementos del árbol de Archivos para adjuntar al chat, abrir, mostrar en carpeta, copiar el archivo o copiar su ruta (incluidas rutas NAS LAN / SMB en Windows); incluye secciones contraíbles de Progreso de tareas y Cuota en Resumen, contador de no leídos en la barra de título, halo de cuota opcional en el compositor y tinte opcional para burbujas del usuario.

---

## Funciones inútiles (pero geniales)

<p align="center">
  <img src="./images/card-border-beam.webp" alt="Vista previa del borde luminoso del compositor" width="100%" />
</p>

- **Borde luminoso del compositor al trabajar (desactivado por defecto)**: Inspirado en [border-beam-ios](https://github.com/ismnoiet/border-beam-ios), funciona mediante un shader WebGL SDF ligero de rectángulo redondeado. Desplaza un haz fluido y un brillo interior suave a velocidad constante alrededor del compositor mientras el agente trabaja, y se desvanece hasta consumo nulo de CPU/GPU al finalizar el turno. Realiza una transición limpia con el halo de cuota cuando ambos están activos e incluye 6 paletas (`Gemini`, `Aurora`, `Multicolor`, `Neón`, `Acento`, `Cuota`) además del botón **Probar vista previa** en Configuración.

---

## Instalación

> Requisitos: tener Antigravity instalado y haberlo iniciado al menos una vez. Usa Node.js local `>= 22.13` o recurre al `agy-node` incluido con Antigravity. No requiere `npm install` ni permisos de administrador.

### Opción 1: Dejar que un agente lo instale (recomendado)

Envía este prompt a Antigravity o a otro agente local de programación:

> Instala Agy Powertools desde https://github.com/WhiteBr1ck/agy-powertools . Lee primero README_EN.md y docs/INSTALL_AGENT.md, y ejecuta el instalador unificado del proyecto usando Node.js local o el entorno incluido con Antigravity. Conserva intactos los demás plugins, ajustes de cuentas e historial de chats, y no cierres por la fuerza el cliente en ejecución. Verifica la versión instalada al finalizar y avísame si hace falta reiniciar el cliente.

Consulta la [Guía de instalación para agentes](./INSTALL_AGENT.md) para más detalles.

### Opción 2: Línea de comandos

Descarga y extrae el último archivo ZIP desde [Releases](https://github.com/WhiteBr1ck/agy-powertools/releases) (o clona este repositorio) y ejecuta:

```powershell
# Windows (PowerShell)
powershell -NoProfile -ExecutionPolicy Bypass -File .\install.ps1
```

```sh
# macOS / Linux / WSL2
sh ./install.sh
```

Al reinstalar se conservan tus ajustes guardados y no se cierra Antigravity a la fuerza. Reinicia Antigravity cuando termines tu tarea actual y **Powertools** aparecerá en la barra lateral izquierda. En macOS no se crea un lanzador `.app` duplicado: abrir el `Antigravity.app` original reinicia automáticamente una vez con el parámetro de depuración cuando es necesario (con protección antibucle integrada y un interruptor en Configuración o en Plugins -> Powertools para cambiar a reinicio manual en cualquier momento).

### Actualizaciones y desinstalación

- **Actualizaciones dentro de la app**: Ve a **Powertools -> Configuración -> Acerca de -> Buscar actualizaciones** y haz clic en **Instalar actualización**. Los paquetes se verifican con SHA-256 y se revierten automáticamente si el arranque falla.
- **Desinstalación**: Ejecuta `powershell -NoProfile -ExecutionPolicy Bypass -File .\uninstall.ps1` (Windows) o `sh ./uninstall.sh` (macOS / Linux / WSL2). Añade `--keep-settings` para conservar tus preferencias. El historial nativo de chats, las cuentas y los demás plugins no se modifican.

---

## Configuración

Cada ajuste se aplica al instante en **Powertools -> Configuración** y se guarda automáticamente (**Restaurar valores predeterminados** está al final).

<details>
<summary><strong>Ver todos los ajustes, variables de entorno y rutas</strong></summary>

### Interfaz y visualización

| Ajuste | Predeterminado | Descripción |
| --- | --- | --- |
| Activar Powertools | Activado | Interruptor principal; pausa todas las mejoras de interfaz conservando los ajustes guardados |
| Idioma | `简体中文` | Elige uno de los nueve idiomas de interfaz |
| Fuente local y grosor | Predeterminado del cliente | Busca por nombre localizado o de familia y selecciona para aplicar. El grosor puede configurarse por separado. Restablecer devuelve ambos valores por defecto. La terminal integrada conserva su fuente nativa |
| Diseño compacto | Activado | Reduce el interlineado (`1.4`), el espaciado entre bloques y las filas de herramientas manteniendo el tamaño de fuente del cliente |
| Teñir burbujas de mensajes del usuario | Desactivado | Agrega tinte y borde a los mensajes del usuario (Acento, 5 preajustes, color personalizado y control de intensidad del 10% al 100%) |
| Mostrar siempre el esquema de conversación | Activado | Mantiene visible el riel de navegación por turnos en conversaciones con varios turnos |
| Mantener Resumen abierto al cambiar de chat | Activado | Conserva el estado abierto del panel derecho de Resumen entre conversaciones |
| Conversaciones por proyecto | `Predeterminado (6)` | Controla cuántos chats visibles muestra cada proyecto en la barra lateral (`Predeterminado (6)`, `1-10` o `Mostrar todo`) |
| Arrastrar carpetas a la barra lateral | Activado | Crea o abre proyectos soltando carpetas locales en la barra lateral en una ventana local |
| Fijar proyectos soltados | Desactivado | Fija automáticamente los proyectos creados o abiertos al soltar carpetas |
| Borde luminoso en chats activos de la barra lateral | Desactivado | Dibuja un borde luminoso fluido en los chats activos de la barra lateral (sigue la paleta del compositor o usa una propia, permite ocultar el indicador nativo de cuatro puntos y probar vista previa; cambia a ámbar al esperar confirmación) |
| Grupo de conversaciones en ejecución en la barra lateral | Desactivado | Fija una sección contraíble En ejecución en la parte superior de la barra lateral con chats activos, proyectos, subagentes activos y avisos de confirmación; se oculta al quedar inactivo |
| Contador de no leídos en la barra de tareas | Activado | Muestra `(N)` no leídos en el título de la ventana y de la barra de tareas cuando terminan chats en segundo plano |

### Telemetría y progreso

| Ajuste | Predeterminado | Descripción |
| --- | --- | --- |
| Rango predeterminado de Resumen | `Cuota semanal actual` | Elige ciclo de cuota semanal, Hoy, 24h, Ayer, Esta semana, Este mes, 30 días o Todo el historial |
| Anillo de contexto | Activado | Muestra el anillo de uso de contexto, el desglose de reutilización de caché y las barras por modelo de Orchestrator |
| Velocidad y estadísticas | Activado | Muestra el indicador de velocidad y abre la telemetría de sesión y el costo estimado |
| Progreso de tareas | Activado | Sección contraíble en Resumen con progreso de lista de tareas, fase en vivo y duración por paso |
| Mostrar cuota en Resumen | Desactivado | Sección contraíble en Resumen con las cuotas restantes de 5 horas y semanal |
| Resumen rápido en la barra de título | Desactivado | Agrega un botón de Powertools en la barra de título superior derecha para abrir el panel completo de 6 pestañas sobre el chat actual |
| Halo de cuota en el compositor | Desactivado | Dibuja la cuota restante en sentido horario alrededor de la tarjeta del compositor (esmeralda, ámbar o rojo) |
| Ventana del halo de cuota | `Automático (menor)` | Elige `Automático (menor)`, `Límite semanal` o `Límite de 5 horas` cuando el halo está activado |
| Borde luminoso del compositor al trabajar | Desactivado | Anima un borde luminoso alrededor del compositor mientras trabaja (sin consumo en reposo), con transición limpia junto al halo de cuota, 6 paletas y vista previa en vivo |
| Contexto y telemetría de subagentes | Activado | Muestra modelo, uso de contexto, tokens, tasa de acierto de caché, velocidad y costo por subagente |
| Duración del turno / Expandir herramientas | Activado | Muestra la duración total en turnos completados y expande detalles de herramientas al hacer clic |
| Telemetría al pie del turno | Desactivado | Muestra modelo, tasa de acierto de caché, tokens de entrada/salida y costo estimado al pie de cada respuesta completada con desglose al pasar el cursor |

### Mejoras, cuentas, proxy y contexto experimental

| Ajuste | Predeterminado | Descripción |
| --- | --- | --- |
| Actualizaciones por etapa | Activado | Muestra breves actualizaciones de progreso durante ejecuciones de herramientas y las pliega al terminar |
| Búsqueda y lectura en paralelo | Desactivado | Indica al agente que agrupe búsquedas y lecturas de archivos en un solo turno |
| Búsqueda de texto completo en el selector nativo | Activado | Amplía el modal nativo de búsqueda de conversaciones para buscar en mensajes, bloques de código y comandos, saltando directamente al turno coincidente |
| Bifurcación / Edición de mensajes / Menú de archivos | Activado | Bifurcación nativa de sesiones, edición de mensajes en línea y menú contextual local/NAS/árbol de Archivos (con Abrir con dinámico y salto `#L:C`) |
| Reconocer comandos SSH pegados | Activado | Extrae `user@host:port` al pegar `ssh -p PORT user@host` en Crear nuevo proyecto -> SSH Host (descarta contraseñas adjuntas) |
| Activar cambio entre varias cuentas | Desactivado | Activación opcional con aviso de riesgos; selector en barra lateral, vista de lista/tarjetas, selector 5H/semanal y cambio automático |
| Proxy de aplicación (sin TUN) | Desactivado | Campos de protocolo/host/puerto, pruebas de conectividad, aviso en inicio en frío y Forzar HTTP/1.1 |
| Objetivo de contexto (Experimental) | `Predeterminado` | Elige `Predeterminado`, `256K`, `500K` o `1M` (`Predeterminado` no modifica la configuración nativa) |

### Variables de entorno y rutas

| Nombre / Ruta | Descripción |
| --- | --- |
| `ANTIGRAVITY_USER_DATA_DIR` | Directorio personalizado de datos de usuario de Antigravity para perfiles aislados |
| `ANTIGRAVITY_CLI_DATA_DIR` | Directorio personalizado de datos de `agy` CLI (por defecto `~/.gemini/antigravity-cli`) |
| `ANTIGRAVITY_CDP_PORT_FILE` | Ruta explícita a `DevToolsActivePort` (también respeta `AGY_BROWSER_ACTIVE_PORT_FILE`) |
| `~/.gemini/config/plugins/agy-powertools/` | Archivos instalados del plugin y scripts de ejecución |
| `~/.gemini/antigravity/plugin_data/agy-powertools/` | Configuración guardada, metadatos de cuentas, muestras de cuota y caché de precios |

</details>

---

## Registro de cambios

### v2.20.0-beta.7

**Mejoras de Beta y refuerzo de rendimiento**
- `translate` Refuerza el traductor y la traducción de razonamiento en streaming: respaldo ante tiempo de espera por lote y restauración de marcadores mixtos de ancho completo/medio (PR #266), protección contra tormentas de reintentos fallidos / estabilidad DOM de la barra de control / sincronización LRU al purgar la caché (PR #267), texto original al pasar el cursor en modo reemplazo (PR #268), volcado asíncrono atómico con antirrebote / cola de streaming con `useCache: false` y promoción segura / agrupación gratuita multipárrafo (PR #269, gracias a @GavinYeow123), y protección ligera de nombres de archivo simples e identificadores de código (#270)
- `beta-ai` Desacopla la traducción de resúmenes de pasos y comandos (`betaActivityTranslate`) en un interruptor independiente que funciona en modo manual e incluso con la traducción de razonamiento desactivada (#271)
- `proxy` Refuerza el pool de túneles proxy HTTPS Keep-Alive, la reutilización de sesiones TLS acotada por proxy y la separación de tiempos de espera de conexión y streaming (PR #277, gracias a @Hi-Jiajun)
- `analytics` Añade escrituras atómicas asíncronas por bloques para las cachés de analítica (`db-events-cache.json`, `usage-history-cache.json`) con reintentos de renombrado en Windows y volcado en cierre ordenado (PR #278, gracias a @Hi-Jiajun)

**Incluye todas las mejoras estables de v2.19.8**
- `paste` Admite pegar texto plano de gran tamaño (1-32 MiB) guardado de forma asíncrona como referencia de archivo local con limpieza automática (14 días / 256 MiB) en los 13 idiomas de la interfaz (PR #265, gracias a @LeonMinGod)
- `composer` Corrige el filtrado de velocidad/telemetría y TTFT subsegundo `xxxms`, barras de caché obsoletas previas a compactación, anillo de error completo al superar la capacidad, `<0.1%` en ventanas de 1M, `SpeedIcon` logarítmico, tokens de razonamiento sangrados con explicación en 13 idiomas y coordenadas de puntero en SVG con márgenes (PRs #260, #261, #262, gracias a @GavinYeow123)
- `overview` Corrige gráficos y filtros de Resumen, desbordamiento de pila con >100k solicitudes, protección de alias contra traducción y respaldos de modelo/ID; separa los estados semanales `expired` y `unstarted`, añade actualización manual dirigida de WAL/pares de carpeta, alinea `recorded`/`retryErrors`/`avgTps` entre Resumen y Salud y pausa el sondeo del panel cada 15 s cuando está oculto o en otras pestañas (PRs #273, #274, #276, #275, gracias a @GavinYeow123)
- `session` Alinea los totales de tokens de `telemetry` con `requests` de SQLite, deduplica `errorCount`, incluye duraciones sin streaming y de puntos de control en `modelTimeMs` y cachea lecturas de precios/divisas por `mtimeMs:size` (#263, gracias a @GavinYeow123)
- `accounts` Vuelve a verificar `stillDepleted()` antes y después de buscar candidatos y antes de ejecutar la cuenta atrás del cambio automático, con respaldo `active` para grupo único (PR #259, gracias a @yulong-ge)
- `sidebar` Refuerza el reconocimiento DOM/fiber del seguimiento de preguntas secundarias `/btw` multipestaña y la depuración de proveedores compartidos (#272, gracias a @foreverchen9)

### v2.20.0-beta.6

**Correcciones específicas de Beta**
- `office` Corrige la clasificación errónea de ventanas de escritorio locales con `sshKind === 'local'` como SSH remoto en Vista previa de Office, Vista previa de HTML local y Mejora de prompts, y vuelve a comprobar el host tras recargar la página; restaura la apertura nativa de enlaces, la sincronización diferida y el montaje de respaldo en Vista previa de Office evitando cargas prematuras al hacer clic o pasar el cursor sobre pestañas que no son de Office (PR #251, gracias a @we1jia)
- `ui` Corrige unos 220px de espacio vertical en blanco sobre el área de instrucciones personalizadas del Mejorador de prompts en Configuración (`.pt-enhance-meta { flex: none }`) y adapta la conservación del esfuerzo guardado de Codex y el aviso de modelo no configurado para el selector de 3 columnas (PR #255, gracias a @nyt999sq)

**Incluye todas las mejoras estables de v2.19.7**
- `accounts` Añade un filtro de grupo de cuota para activar el cambio automático (`autoSwitchQuotaGroup`: `any` / `active` / `gemini` / `claude`) localizado en los 13 idiomas de la interfaz (#250, gracias a @Ceasers)
- `quota` Corrige el doble conteo por rebote/fluctuación en `segDelta` al estimar la cuota y refuerza el recorte de límites de `cycleStartMs` (#253, gracias a @fanchengliu)
- `sidebar` Mantiene el seguimiento persistente de tareas `/btw` en segundo plano dentro del grupo En ejecución de la barra lateral con comprobaciones de estado reguladas y caducidad (#252, gracias a @Ceasers); limita la comprobación de turnos de Beta AI a la conversación actual para que las sesiones en segundo plano no bloqueen chats inactivos o nuevos (PR #257, gracias a @nyt999sq)
- `ui` Añade una pista de fondo sutil de perímetro completo al halo de cuota del compositor y limita el haz de actividad a unos 20fps cuando la ventana está visible pero sin foco (#254, gracias a @axunhiro-source); inicia los accesos directos de Windows con `windowsHide: false` (#256, gracias a @sfgawrgarf)
- `subagent` Añade respaldos de Codex para `models_cache.json` y esfuerzo `[desktop]` con TTL degradado de 15s, y sincroniza en vivo el campo `phase` en el espacio de trabajo de subagentes (PR #255, gracias a @nyt999sq)

### v2.20.0-beta.5

**Rendimiento y mejoras de Beta**
- `office` Elimina los cuellos de botella de la vista previa sin conexión de Office: limita la vista previa y búsqueda de XLSX a las primeras 256 columnas (evitando explosiones de JSON de 82 MB en hojas dispersas `XFD1000`), añade una caché acotada de 30 s para DOCX validados que elimina lecturas de disco O(N^2) y el recálculo repetido de hashes SHA-256 entre fragmentos, descomprime entradas ZIP de XLSX en una sola pasada, deja de reescribir la hoja de estilos de 380 líneas en cada latido de 500 ms y añade un antirrebote de búsqueda de 175 ms en las vistas previas nativa y Sidecar (#245, gracias a @GavinYeow123)
- `perf` Selecciona y refuerza optimizaciones seguras de PR #239 (gracias a @Hi-Jiajun): análisis incremental de `transcript.jsonl` por desplazamiento de bytes (protección `fstatSync` contra lecturas cortas + límite de caché de 16 MiB) y escaneo de títulos en bloque inicial de 64 KB; percentiles de TTFT `p50`/`p90`/`last`, separación de anomalías de caché por nivel de razonamiento y actualización de `stateValueSig` de TTFT; deltas CDP incrementales `'append'` para la traducción del razonamiento y traducción gratuita ordenada de 2 vías; caché de ajustes de proxy sellada con `ino`/`bigint`; caché negativa de `temperature` acotada de 30 minutos, `prompt_cache_key` oficial de `api.openai.com`, `maxTokens: 1024` de razonamiento para predicción de intención y desactivación del razonamiento en Gemini 2.5 Flash mediante el esfuerzo de razonamiento unificado `#228`
- Incluye todas las funciones estables y correcciones de `v2.19.6` (columna `TTFT prom.` / `Avg TTFT` PR #234, sincronización multidispositivo y grupo familiar opcional de cuota compartida #237, correcciones de `agy-node.cmd` y `conhost.exe` en Windows PR #240 / #238, correcciones de backend/UI/i18n/aprobación automática/proxy PR #241/#242/#243, fiabilidad de MCP de subagentes y watchdog de Codex #244/#247, oclusión del navegador sobre el panel de subagentes acoplado #248, límites de búsqueda en transcripciones/caché LRU de BD/espacio de trabajo #245 y endurecimiento de seguridad de CDP/SSH/redirecciones/lanzador #246)

### v2.20.0-beta.4

**Novedades (Versión preliminar Beta)**
- `subagent` Actualiza el selector `Modelo de ejecución` de subagentes a un panel de tres columnas para proveedor / modelo / nivel de pensamiento, admitiendo la configuración del nivel de pensamiento para modelos de proveedores personalizados en los cuatro protocolos (OpenAI / Responses / Anthropic / Gemini); lee primero los metadatos de capacidad de la API y filtra los niveles disponibles por familia de modelo cuando faltan (#228, gracias a @huangjinbo)
- `browser` Añade en Mejoras de conversación y entrada el interruptor desactivado por defecto `Vista previa de HTML local en el navegador integrado (Beta)`, con accesos junto a la barra de direcciones del navegador integrado, en el menú contextual de archivos `.html` y al confirmar una ruta local en la barra de direcciones, sirviendo archivos HTML locales y recursos del mismo directorio mediante una ruta de bucle local protegida por un token aleatorio de 128 bits (#233, gracias a @meruchan0623)
- `stats` Añade al gráfico de líneas del velocímetro una curva de tasa de acierto de caché por solicitud (0%–100%) y lecturas de doble leyenda en la parte inferior; los nombres largos de modelos ya no tapan la numeración y, cuando no hay datos de caché, el gráfico vuelve automáticamente a una sola curva (PR #230, gracias a @qimengdunjia)
- `translate` Añade la opción compartida `Idioma de destino` (por defecto `Seguir idioma de la interfaz`) para la traducción del razonamiento y la traducción automática de títulos de nuevas conversaciones, permitiendo elegir un idioma de destino independiente con cachés aisladas (PR #221, gracias a @Aegisir)
- `motion` Añade en macOS, dentro de Brillo y animaciones, la opción de límite `Frecuencia de cuadros de las animaciones` (por defecto `Seguir la pantalla`, con valores de 15 / 24 / 30 / 45 / 60 FPS) que regula de forma uniforme las animaciones de estado y la esfera 3D de progreso para reducir el uso de GPU en pantallas de alta frecuencia (PR #226, gracias a @F1yingWhite)

**Mejoras y compatibilidad**
- `chat` Incorpora mejoras de PR #219: el plegado automático de bloques de pensamiento del chat principal y de tarjetas MCP pasa a usar controladores React `onClick` sin propagación y pausa el escaneo mientras haya paneles flotantes visibles abiertos; añade la subopción `Momento de contracción` bajo el plegado automático de MCP (por defecto `Contraer al finalizar`, opcional `Contraer de inmediato`, protegiendo siempre tarjetas en espera de confirmación, con error o expandidas manualmente; gracias a @soaringmz)
- `compat` Ignora de forma uniforme los nodos `[data-agy-ext-root]` en los MutationObserver y escáneres del DOM principales (`native-ui` / `native-beta-ai` / `native-i18n`, además de `[translate="no"]` en i18n) para garantizar la coexistencia segura de extensiones complementarias de la comunidad (gracias a @holoiallo)
- Incluye todos los cambios estables de `v2.19.5` (tailandés y 16 divisas globales PR #232, sincronización conservadora de cuota en segundo plano #231 y tipografía y grosores unificados en la página de configuración #225)

### v2.20.0-beta.3

**Novedades (Versión preliminar Beta)**
- `composer` Inserta referencias nativas de archivo al pegar archivos locales de más de 20 MB desde el gestor de archivos del sistema operativo, admitiendo pegado combinado de varios archivos de distinto tamaño y preservando el borrador de destino al cambiar de chat, al tiempo que excluye los cuadros de comentarios de diff y muestra fallos de desconexión (adaptado y reforzado a partir de PR #211, gracias a @MayIHaveK)
- `chat` Añade dos interruptores desactivados por defecto en Mejoras de conversación: `Expandir automáticamente los bloques de pensamiento` (mantiene abiertos los bloques de pensamiento del chat principal durante y después de la generación respetando el plegado manual) y `Contraer automáticamente las tarjetas de herramientas MCP finalizadas` (contrae las tarjetas nativas de herramientas MCP completadas sin afectar a las que estén en ejecución, en espera de aprobación, con error o expandidas manualmente; #218, gracias a @soaringmz)
- `sidebar` Añade en Barra lateral y diseño el interruptor desactivado por defecto `Mostrar fecha de creación en los títulos de la barra lateral`, que muestra un prefijo de fecha `MM-DD` tenue en cifras tabulares del mismo tamaño, oculta los nombres de proyecto duplicados en filas agrupadas o con subtítulo nativo y añade el nombre de proyecto acotado solo en filas sin agrupar ni subtítulo nativo, sin alterar los títulos guardados (adaptado y ajustado a partir de PR #216, gracias a @xiaojinlucky)

**Correcciones**
- Incluye todas las correcciones de `v2.19.4` (respaldo al renderizador en ejecución ante tiempo de espera agotado de `/health` en Windows con verificación posterior de PID PR #213, correcciones del instalador y diagnóstico del almacén de credenciales bajo `ConstrainedLanguage` de PowerShell #210, y animación de la esfera 3D de progreso con movimiento reducido del sistema operativo #215)

### v2.20.0-beta.2

**Novedades (Versión preliminar Beta)**
- `analytics` Atribuye el origen de escritorio (`App`) y de `agy` CLI (`CLI`) en eventos de uso locales, en caché, por SSH y sincronizados; muestra automáticamente filtros de origen e insignias por fila cuando existen registros de CLI, y añade el interruptor `Combinar uso de Antigravity CLI` en Telemetría y progreso (activado por defecto, recalculando los puntos de control de cuota al cambiarlo; #208, gracias a @zxc1518343069)
- `accounts` Añade un respaldo manual mediante código de autorización OAuth dentro del diálogo Añadir cuenta usando el modo de código de autorización del `authService` nativo, admitiendo pegar directamente el código o la URL de retorno y restaurando el estado de autenticación activo al cancelar (#195, gracias a @xinjiajuan)
- `beta-ai` Añade en Avanzado (Beta) la Mejora de prompts en el cuadro de entrada (`Alt+Shift+E`, desactivada por defecto) reutilizando proveedores personalizados existentes con restauración del borrador en un clic, reforzada con redacción de secretos previa al recorte en todos los campos, interruptor opcional independiente del historial reciente, comprobaciones de `.env*` sin distinción de mayúsculas y de enlaces simbólicos acotados, y manejo SSH fail-closed (adaptado y reforzado a partir de PR #196, gracias a @nyt999sq)
- `office-preview` Añade en Mejoras de conversación la Vista previa de Office (Beta) (desactivada por defecto) para visualizar sin conexión `.xlsx`, `.csv`, `.tsv` y `.docx` en pestañas de archivo nativas y en Sidecar (búsqueda en hojas, paginación, esquema, zoom y adjuntar fragmentos), reforzada con saneamiento por lista blanca en documento inerte fuera de pantalla antes del montaje DOM, límites dobles de cabecera ZIP y bytes descomprimidos reales, y validación de raíz de espacio de trabajo controlada por el host (adaptado y reforzado a partir de PR #164, gracias a @we1jia)

**Correcciones**
- Incluye todas las correcciones de `v2.19.3` (`sync --disable` y serialización de instantáneas #180, seguimiento de cuota de modelos sin precio #182, y `waitMs: 0`/`async: true` más protección ante `cwd` omitido en subagentes #183)

### v2.19.5

**Novedades**
- `i18n` Añade tailandés (`ไทย`, 13.er idioma de la interfaz), cubriendo menús nativos, página de configuración, cuentas regresivas y detección de omisión en la traducción del razonamiento (PR #232, gracias a @EEMEEMMEEx)
- `pricing` Amplía la visualización de tipos de cambio en tiempo real a 16 divisas globales (`USD`, `CNY`, `HKD`, `TWD`, `EUR`, `GBP`, `JPY`, `KRW`, `THB`, `SGD`, `CAD`, `AUD`, `BRL`, `TRY`, `VND`, `RUB`), con formato automático sin decimales para `JPY`/`KRW`/`VND` y compatibilidad con cachés `fx-rate.json` anteriores (ampliado a partir de PR #232, gracias a @EEMEEMMEEx)

**Correcciones**
- `quota` Restringe la política de sincronización de cuota en segundo plano: el sondeo periódico, la sincronización al finalizar cada turno y la apertura normal de Resumen ahora leen únicamente la caché local del `language_server` del cliente sin activar automáticamente `forceRefresh: true` en segundo plano; detiene el sondeo en segundo plano cuando los indicadores de cuota y el cambio automático de cuenta están desactivados y el panel está cerrado; añade un enfriamiento de 30 segundos para la actualización manual y de 5 minutos para la verificación del cambio automático al agotarse la cuota (#231, gracias a @xCube007)
- `ui` Unifica la jerarquía de tamaño de fuente, grosor e interlineado entre filas principales de configuración, títulos de subpaneles, etiquetas de controles deslizantes y descripciones, evitando que las etiquetas secundarias se vean más gruesas que las filas principales o apretadas en macOS y otras plataformas (#225, gracias a @inkcoalw-arch)

### v2.19.4

**Correcciones**
- `updates` Corrige reversiones erróneas en actualizaciones dentro de la aplicación en Windows cuando la comprobación `/health` del sidecar candidato agota el tiempo de espera: recurre a verificar la versión del renderizador en ejecución, la huella del paquete y el estado saludable a través de CDP en loopback, confirmando antes y después de la verificación que el mismo PID e identidad del sidecar candidato siguen activos (adaptado de PR #213 con verificación posterior de PID, gracias a @xiaojinlucky)
- `windows` Corrige el fallo de `install.ps1` / `uninstall.ps1` en el modo `ConstrainedLanguage` de PowerShell mediante el uso de `$env:APPDATA` y `node --version`, y añade diagnósticos censurados junto con avisos claros en la interfaz en `credential-vault` cuando `Add-Type` queda bloqueado por la política ConstrainedLanguage (#210, gracias a @Ceasers)
- `progress` Mantiene animada la esfera de progreso de tareas 3D cuando está activada incluso si la opción de movimiento reducido del sistema operativo está habilitada (en línea con #174), conservando la pausa automática al perder el foco o al ocultarse la ventana (#215, gracias a @Myoontyee)

### v2.19.3

**Correcciones**
- `sync` Corrige que `scripts/sync.mjs` ejecutara una sincronización inmediata al pasar `set-dir --disable` o `add-ssh --disable`; serializa las exportaciones de instantáneas locales en el coordinador de sincronización y vuelve a comprobar el indicador de activación y la versión de configuración antes de publicar (#180, gracias a @csszyft)
- `quota` Deja de descartar solicitudes de modelos sin precio de los conteos de tokens, conteos de solicitudes y puntos de control para que los modelos recién añadidos no activen falsas detecciones de brecha remota; mantiene activas las estimaciones de tokens mientras pausa la extrapolación en USD hasta que haya precios disponibles (#182, gracias a @csszyft)
- `subagent` Admite `waitMs: 0` y `async: true` en `external_worker_run` para el inicio inmediato no bloqueante y consultas de estado bajo despacho MCP en serie, e impide que un `cwd` omitido recurra por defecto al directorio de instalación del plugin (#183, gracias a @GavinYeow123)

### v2.19.2

**Novedades**
- `updates` Añade en **Configuración -> Acerca de** los dos canales de actualización «Estable» y «Beta» con comparación de versiones preliminares SemVer 2.0, aislamiento de caché por canal, regreso a «Estable» sin degradar versión e insignias compactas de Beta
- `progress` Añade el subinterruptor «Mostrar esfera de estado 3D» (`progressOrb`) bajo «Progreso de tareas» para desactivar el lienzo de la esfera 3D y detener limpiamente su bucle de animación sin desplazamientos de diseño (#205, gracias a @lkw0831)

**Correcciones**
- `updates` Recurre automáticamente al proxy del sistema operativo (Windows/macOS/Linux) cuando el proxy sin TUN de Powertools y los proxies de entorno no están configurados, con respaldo automático a conexión directa si el proxy del sistema no es accesible (#203, gracias a @notsoabstract)
- `sidebar` Corrige las tarjetas de vista previa de respuestas al pasar el cursor en la barra lateral que quedaban bloqueadas abiertas al salir en menos de 150ms o sobre elementos ajenos a la fila, añadiendo comprobaciones de límites en el movimiento del puntero y limpieza de tarjetas huérfanas (#207, gracias a @Hibioru421)
- `sidebar` Corrige que «Ocultar indicador nativo de cuatro puntos» no ocultara el indicador del grupo de monitoreo ni los indicadores de filas activas de subtareas y subagentes (#202, gracias a @foreverchen9)
- `host` Añade huella digital de contenido `bundleHash` a la inyección en vivo para que las instalaciones por sobrescritura de la misma versión recarguen la interfaz al instante sin reiniciar

### v2.19.1

**Novedades**
- `custom-css` Añade un editor persistente de CSS personalizado (`custom.css`) opcional (desactivado por defecto) con recarga en caliente y asistente de prompts de IA (#184 / PR #187, gracias a `@csszyft`)
- `subagent` Añade un botón flotante «Citar» al seleccionar texto con chips de cita en el cuadro de seguimiento, grupos nativos plegables de herramientas, caché LRU de detalles de 24 elementos y botón para limpiar completados (PR #185, gracias a `@csszyft`)
- `subagent` Añade streaming SSE por API directa en los 4 protocolos con tiempos de espera/reintentos por latido y compactación automática de contexto con catálogo de ventanas de contexto por modelo (PR #185, gracias a `@csszyft`)
- `turn-meta` Muestra el costo de turnos manuales independientes de `/compact` alineado a la derecha bajo la burbuja del usuario y filtra generaciones vacías, fallidas o 429 para evitar sesgos en las estimaciones de compactación (PR #190, gracias a `@csszyft`)
- `updates` Localiza las notas de la versión en **Configuración -> Acerca de** en los 12 idiomas desde `docs/README_<LANG>.md` con respaldo bilingüe y carga diferida no bloqueante (PR #198, gracias a `@nhattuan612`)

**Correcciones**
- `update` Desacopla la validación de paquetes entre versiones (`crossVersion`), muestra los errores de actualización en lugar de quedar bloqueado en «Descargando...», añade `update-worker.log` con fallo rápido ante procesos caídos y agrega un botón de cierre al banner de descarga de actualización (#177, #193, #197 / PR #191, gracias a `@jakero`)
- `subagent` Limita estrictamente el resumen lateral derecho y el panel acoplado de subagentes de Powertools a la conversación activa (ocultándose automáticamente al cambiar a sesiones vacías, con restauración por conversación y selector en línea «Actual / Todos»), refuerza la atribución concurrente a la sesión padre, corrige el recorte de esquinas en burbujas del usuario y el desbordamiento horizontal flex, y usa iconos SVG en línea para «Citar» y «Búsqueda web»
- `subagent` Corrige la detección del shim global `codex.exe` de npm en Windows con aviso de ACL para Store MSIX (#176 / PR #186, gracias a `@GavinYeow123`), elimina los límites fijos de `maxTokens` con protección frente a razonamiento vacío (PR #178, gracias a `@csszyft`), conserva `thoughtSignature` de Gemini y `functionCall.id` nativo con etiquetado explícito `syntheticId` (#181 / PR #194, gracias a `@BigApple12138`), y permite puntos de conexión directos `http://` para proveedores de IA personalizados (#201)
- `ssh` & `translate` Restaura la exportación faltante `reconnectSshWindow` en `lib/native-client.js` (#170 / PR #171, gracias a `@qimengdunjia`), `useCache`/`kind: 'title'` en `lib/translator.mjs` y la sincronización de ajustes de Sidecar (PR #175, gracias a `@everlst`)
- `accounts` Refuerza la seguridad del reinicio en Windows (comprobaciones de Junction/reparse-point, validación de recibos, mutex `runSwitchExclusive` y distinción del código Win32 `1168`) y conserva los borradores sin enviar del cuadro de entrada entre reinicios por cambio de cuenta sin VBScript (#188 / PR #189, gracias a `@csszyft`)
- `ui` & `i18n` Elimina encabezados duplicados de sección en los ajustes Beta («Traducción» / «Asistencia y agentes»), corrige el recorte por flex-shrink en los ajustes de QuickPopover, resuelve el solapamiento entre las columnas de marca de tiempo y modelo en la tabla «Solicitudes» en todos los idiomas (PR #199, gracias a `@jakero`) y completa las traducciones faltantes de la interfaz nativa en los 12 idiomas (PR #192, gracias a `@Assistest`)

### v2.19.0

**Novedades**
- `overview` Añade en Resumen un gráfico de anillo de uso por proyecto/espacio de trabajo y una lista de mapa de calor de 28 bloques con métricas de Tokens, Solicitudes y Costo (PR #167, gracias a `@hankexu`)
- `ssh` Admite en ventanas Linux SSH respaldo cifrado multicuenta remoto, cambio con reconexión y atribución de uso por ventana de solicitud (#170 / PR #171, gracias a `@qimengdunjia`)
- `sidebar` Añade al grupo fijado «En ejecución» retención opcional de chats sin leer, altura ajustable mediante arrastre o teclado y vista previa de respuestas al pasar el cursor (#165 / PR #172, gracias a `@FlowerOfFire`, `@openai0229`)
- `translate` Añade en Avanzado la traducción automática opcional de títulos de nuevas conversaciones mediante renombrado local nativo, sin sobrescribir títulos existentes ni editados por el usuario (PR #175, gracias a `@everlst`)
- `auto-allow` Añade en Estadísticas y chat la aprobación automática opcional de avisos de permisos (desactivada por defecto) con alcance configurable y restricción solo para modo Turbo (PR #166, gracias a `@shusfun`)
- `windows` Añade en los ajustes de Proxy sin TUN un acceso directo de inicio directo en un paso en el escritorio de Windows para aplicar proxy y puerto de depuración desde el arranque en frío sin reiniciar (#168, gracias a `@wuyi-levard`)
- `ui` Mejora el diseño en ventanas estrechas, las transiciones horizontales de contenido entre pestañas, la animación unificada de cierre de tarjetas flotantes y las barras de filtro fijas (PR #162, gracias a `@ChouChiu`)

**Correcciones**
- `subagent` Alinea el panel acoplado de subagentes al estilo nativo con cabecera minimalista de solo título y columna centrada de 680px, y elimina la pestaña redundante «Subagentes» de la barra superior
- `subagent` Corrige la telemetría de ventana de contexto de subagentes leyendo en vivo `last_token_usage` y `model_context_window` del rollout de Codex y sumando los tokens de caché separados de Anthropic
- `subagent` Evita que los subagentes externos de larga duración fallen por el límite MCP de 3 minutos mediante ejecución desacoplada en segundo plano, reanudación con `waitOnly` y watchdog de inactividad
- `quota` Corrige las estimaciones bajas de cuota en cuentas recién iniciadas ya consumidas persistiendo marcas de brecha remota más allá de 16 puntos de control, relajando la detección de primera muestra y priorizando segmentos incrementales locales verificados
- `accounts` Evita que las filas del menú emergente de cuentas en la barra lateral se aplasten y superpongan cuando hay más de 3 cuentas guardadas (#173, gracias a `@onekuta`)
- `tooltip` Garantiza que los tooltips flotantes del pie de turno siempre se cierren al salir del elemento o de la ventana (#169, gracias a `@Hibioru421`)
- `motion` Reproduce las animaciones de haz luminoso habilitadas explícitamente en el cuadro de entrada y la barra lateral incluso cuando está activo el modo de movimiento reducido del sistema (#174, gracias a `@YttriumWillow`)
- `windows` Corrige automáticamente el archivo `sidecar.json` instalado apuntando a un `node.exe` local en ruta ASCII cuando los nombres de usuario no ASCII rompen `agy-node.cmd` de Antigravity (#138, gracias a `@xyjddd`)

**Rendimiento**
- `motion` Pausa el renderizado del haz luminoso del cuadro de entrada y de la esfera 3D de progreso cuando la ventana está oculta o sin foco (PR #162)
- `sidebar` Limita el ámbito de observación del DOM para las vistas previas al pasar el cursor en lugar de observar todo el subárbol de `document.body`

### v2.18.0
- **Subagentes (Powertools) (Beta, desactivado por defecto)**: Delega tareas locales de lectura/escritura, pruebas y revisión en el repositorio mediante MCP oficial (`agy-powertools_external`) y un Skill progresivo hacia OpenAI Codex local (con detección automática de la CLI independiente `codex` y los binarios integrados de `Codex Desktop` en Windows Store / macOS, descubrimiento dinámico de modelos con mayúsculas y minúsculas exactas y nivel de razonamiento por modelo) o hacia proveedores personalizados de cuatro protocolos, con sobrecarga cero de hooks `PreInvocation`.
- **Panel lateral acoplado nativo, pestañas y espacio de trabajo a pantalla completa**: Añade en Resumen una sección compacta de `32px` llamada `Subagentes (Powertools)` con anillos de contexto y etiquetas de modelo exactas; al hacer clic se abre un panel acoplado integrado en la barra de pestañas nativa del panel auxiliar o se expande a un espacio de trabajo a pantalla completa que reutiliza Markdown nativo, bloques plegables y burbujas del usuario para razonamiento, llamadas a herramientas, diferencias de archivos `+X -Y`, ventanas emergentes de contexto y velocidad, mensajes de seguimiento y comandos copiables para retomar en terminal con Codex.
- **Herramientas mejoradas de espacio de trabajo Direct-API y búsqueda web nativa por proveedor**: Los subagentes Direct-API incorporan lectura con números de línea, búsqueda glob/grep, conteo de diferencias por línea mediante LCS, ejecución paralela de herramientas de solo lectura, persistencia atómica de sesión paso a paso y búsqueda web nativa en OpenAI, OpenAI Responses, Anthropic y Gemini con caché de respaldo automático.

### v2.17.3
- **Adjuntar automáticamente texto pegado largo como archivo `.txt` nativo (closes #135)**: Añade en **Estadísticas y chat -> Mejoras de conversación** el interruptor opcional **Adjuntar automáticamente texto pegado largo** (desactivado por defecto) con umbral configurable (`1,000` / `2,000` / `4,000` / `8,000` caracteres); al activarlo, los bloques largos de texto sin formato pegados en el compositor principal o de subagentes se convierten en archivos adjuntos nativos `pasted-N.txt` guardados únicamente en el directorio privado `.user_uploaded/` de cada conversación en Antigravity (sin ensuciar el espacio de trabajo ni Git), con respaldo automático al pegado nativo para contenidos >1 MB, >=5 adjuntos existentes, pegado de imágenes/archivos o ventanas SSH restringidas, además de recuperación íntegra del texto ante errores.
- **Sincronización opcional de uso multidispositivo y distribución por dispositivo en Resumen (integra y refuerza PR #140, gracias a `@oxibys`)**: Añade **Sincronización multidispositivo** (desactivada por defecto) en **Sistema** para consolidar estadísticas de solicitudes y costes entre varios dispositivos mediante carpeta compartida o SSH (sin sincronizar jamás el contenido de los chats), junto con el gráfico circular **Uso por dispositivo** y filtros por dispositivo en Resumen, insignias de dispositivo por solicitud y la herramienta CLI [scripts/sync.mjs](../scripts/sync.mjs); reforzado con cero E/S y cero escaneos SSH cuando está desactivado, `sync.status` asíncrono no bloqueante frente a bloqueos SMB/NAS, validación por lista blanca y comprobación de rutas en JSON remotos, compatibilidad con `retryErrors` y compactaciones `CHECKPOINT`, escrituras atómicas mediante [atomic-fs.mjs](../lib/atomic-fs.mjs) y paridad en los 12 idiomas.
- **Detección automática asíncrona de proxy local en un clic (reescritura limpia inspirada en PR #155, gracias a `@x1han`)**: Incorpora el módulo ligero puramente asíncrono [proxy-detect.mjs](../lib/proxy-detect.mjs), activado exclusivamente al pulsar **Detectar automáticamente** en **Cuentas y proxy -> Proxy de red**, que comprueba el proxy del sistema operativo (ruta completa `reg.exe` en Windows, `scutil` en macOS, modo manual `gsettings` en Linux, host WSL2), las variables de entorno y 6 puertos de proxy habituales seguros (excluyendo servidores de desarrollo `:8080`/`:8888`) con verificación real TLS+HTTPS para evitar falsos positivos; limpia estrictamente `authDraft` al cambiar a un candidato con distinto `host:port` para evitar filtraciones de credenciales entre proxies, completamente localizado en los 12 idiomas.

### v2.17.2
- **Corrección del cierre inesperado del proceso auxiliar por rechazo no controlado en la predicción de intención y compatibilidad con modelos de razonamiento (closes #152)**: Corrige el rechazo no controlado derivado de `.finally()` en [intent-predictor.mjs](../lib/intent-predictor.mjs) que provocaba el fallo del proceso auxiliar en Node 24 al cancelar o producirse un error HTTP; aumenta `maxTokens` de `70` a `256`, evita almacenar predicciones vacías en caché y elimina los bloques `<think>`/`<thought>`; hace opcional `temperature` en [ai-provider.mjs](../lib/ai-provider.mjs) con un reintento automático único sin `temperature` ante rechazos HTTP 400; coloca el botón manual de traducción del razonamiento en la parte superior de los bloques largos para evitar desplazarse.
- **Rediseño del panel de Progreso de tareas con análisis en vivo de `update_steps` nativo (closes #139)**: Analiza `update_steps` desde `PLANNER_RESPONSE` en [progress.mjs](../lib/progress.mjs) (admitiendo cadenas JSON y arreglos, los 5 estados de paso, coexistencia por marca de tiempo con `task.md` y continuidad entre turnos de listas incompletas); [native-panels.js](../lib/native-panels.js) conserva la esfera limpia de partículas 3D sin anillo exterior, incorpora una barra de progreso tipo píldora de 20 puntos e iconos monocromos nativos (cambiando los pasos pausados sin finalizar a `pause` en lugar de un indicador congelado) y agrupa las trazas recientes de herramientas en el desplegable inferior `Herramientas N >` cuando existe una lista de pasos.
- **Seguimiento y cálculo de coste de las solicitudes de compactación de contexto `CHECKPOINT` (integra y refuerza PR #161, gracias a `@csszyft`)**: Incluye las compactaciones reales de contexto (`kind: 'compaction'`) en los totales de uso, el coste estimado y el seguimiento de cuota en [database.mjs](../lib/database.mjs), [analytics.mjs](../lib/analytics.mjs), [dashboard.mjs](../lib/dashboard.mjs) y [session-parser.mjs](../lib/session-parser.mjs), con resolución verificada de enumeraciones de modelos, respaldo determinista por generación previa, protección de la velocidad de decodificación `avgTps`, contabilidad alineada de coste y tokens por turno, etiquetas `.pt-compaction-tag` e información detallada al pasar el cursor en los 12 idiomas.
- **Escrituras atómicas, refuerzo de seguridad y fiabilidad en el actualizador, proxy y macOS**:
  - **Escrituras atómicas en disco con archivos temporales únicos (closes #144)**: Introduce el módulo compartido [atomic-fs.mjs](../lib/atomic-fs.mjs) (`${filePath}.${pid}.${uuid}.tmp`, creación exclusiva `wx`, reintentos de renombrado en Windows y limpieza en `finally`) en los 10 puntos de escritura de configuración y caché para eliminar condiciones de carrera `ENOENT` entre varios procesos auxiliares.
  - **Autenticación fail-closed para la interfaz local del proceso auxiliar (closes #146)**: Endurece [sidecar-ui.mjs](../lib/sidecar-ui.mjs) para rechazar `/api/*` con `401` siempre que `token` falte o esté vacío usando comparación en tiempo constante `crypto.timingSafeEqual`.
  - **Respaldo mediante GitHub Web Releases ante límites de tasa en proxies compartidos (closes #151, integra PR #153, gracias a `@BlankXP`)**: Cambia automáticamente de los límites HTTP 403/429 de la API de GitHub a GitHub Web Releases con validación estricta (origen, redirecciones y límite de 4 KB para `.sha256` con soporte de proxy), conservando las notas de versión en caché de la misma versión y localizando el aviso `RATE_LIMITED` en toda la interfaz.
  - **Corrección del bloqueo del disyuntor de reinicio automático del proxy (closes #141)**: Conserva `lastProxyAutoRelaunchAt` al estar listo el puerto de depuración, añade un TTL de decaimiento automático de 30 minutos, reinicia automáticamente el contador al cambiar el proxy o reiniciar manualmente y muestra las advertencias del disyuntor en Configuración.
  - **Corrección de la detección errónea del paquete Electron Helper en macOS (closes #157, integra y amplía PR #158, gracias a `@xiaozixiaobei`)**: Filtra los paquetes `Antigravity Helper.app` y `Contents/Frameworks` tanto en `resolveMacSourceApp` como en `resolveAntigravityExecutable`.
- **Ajustes de interfaz y localización en 12 idiomas**:
  - **Incorporación de la localización al turco (`tr`), ampliando a 12 idiomas compatibles (integra y completa PR #142, gracias a `@brhnshn`)**: Alcanza el 100 % de paridad en los 9 paquetes de idiomas externos, añade detección de traducción al turco, recompila [lib/calendar-vendor.js](../lib/calendar-vendor.js) con `tr`, añade [docs/README_TR.md](README_TR.md) y actualiza las barras de idioma de los 12 archivos README.
  - **Traducción opcional en línea de pasos y resúmenes de comandos y recarga en caliente de i18n (integra PR #143, closes #145, integra PR #156; gracias a `@Hi-Jiajun`, `@oxibys`)**: Añade el subinterruptor opcional `betaActivityTranslate` (desactivado por defecto) y transporte por lotes con sobrecarga cero en reposo, protección del texto original y límites de concurrencia de IA; completa las traducciones en 12 idiomas para subagentes, Swarm y avisos de actualización de plan; recarga automáticamente `custom-i18n.json` cada 4 s y localiza las etiquetas de respaldo en chino codificadas de forma fija para sesiones ramificadas.
  - **Microinteracciones en ventanas emergentes y correcciones de estado**: Selecciona dos microinteracciones de `PR #149` (gracias a `@zhangr930103`) — un gráfico sparkline de rendimiento de las últimas 14 solicitudes con cursor interactivo en Estadísticas de sesión y resaltado bidireccional entre segmentos y leyenda más barra bicolor de caché de entrada del paso en Detalles del contexto; actualiza las barras de la ventana **Cuota de cuenta** a barras rectas redondeadas de 6 px más nítidas; guarda automáticamente los rangos de tiempo no personalizados elegidos en Resumen como rango predeterminado (closes #160); refleja las **Side Questions** en curso y los subagentes activos en el borde luminoso de la barra lateral incluso después de terminar el turno principal (closes #150).

### v2.17.1
- **Indicador de cuota en el editor con doble anillo concéntrico unificado para límites de 5 horas y semanal simultáneos (closes #136, adopta la idea de PR #137, gracias a `@CryingCamel`)**: Añade `5 h + Semanal` en **Configuración -> Estadísticas y chat -> Ventana de cuota**, combinando ambos límites en un único botón con un SVG concéntrico de doble anillo de `17x17` al estilo Apple (anillo exterior = 5 h, anillo interior = semanal; anillos y valores `94% / 77%` con coloración semántica independiente que abren una única ventana emergente **Cuota de cuenta**; se adapta limpiamente a un solo anillo en modelos de un único grupo y respeta **Gris neutro**, **Solo iconos** y el modo responsivo estrecho).
- **Conservación del botón de despliegue de subagentes anidados en filas compactas de Resumen con tooltips emergentes de título completo (closes #132, basado en PR #134, gracias a `@PIGzyj233`)**: Mantiene las filas de subagentes en Resumen en una sola línea compacta (`32px`), monta un botón proxy de despliegue seguro para React en las filas padre anidadas (con respaldo `expand_more` y observación en tiempo real del recuento de hijos) y asocia tooltips emergentes de Powertools adaptados al tema a todos los títulos de subagentes para mostrar el nombre completo sin truncar al pasar el cursor hacia la izquierda.
- **Controles deslizantes de velocidad continua para el Borde luminoso del compositor al trabajar y el Borde luminoso en chats activos de la barra lateral (closes #127)**: Añade en **Movimiento y barra lateral** controles continuos de `0.25x - 2.0x` para ambos efectos (valor predeterminado `1.0x`, paso `0.05x`, compatibles con exportación e importación de ajustes), con ajuste suave en vivo sin reiniciar la fase WebGL y vista previa sincronizada en Configuración.
- **Corrección del bucle infinito de reintentos del actualizador integrado cuando una nueva versión reemplaza la caché de 12 h (closes #124)**: Devuelve metadatos estructurados `VERSION_CHANGED` desde `update.install` en el backend y actualiza de inmediato `update-check.json`; **Acerca de**, el aviso flotante y el panel auxiliar se sincronizan automáticamente con la versión más reciente y ofrecen el botón **Comprobar de nuevo** en caso de fallo de instalación.
- **Corrección del lanzador directo sin respuesta en macOS y del cierre de sesión al reiniciar automáticamente en arranque en frío (closes #126, closes #128, integra PR #129, gracias a `@statertly-pixel`)**:
  - Filtra los binarios Electron Helper (`Antigravity Helper`) de `RECORDED_NODE` / `nodePath` y repara automáticamente al actualizar los paquetes `.app` dañados generados anteriormente (#126 / PR #129);
  - Añade un periodo de gracia de arranque en frío (`missingPortPolls >= 2`) antes del reinicio automático en macOS, finaliza primero de forma controlada el proceso principal y espera a que todo el árbol de procesos de `.app/Contents/` (incluidos los Helpers de `Contents/Frameworks/` y `language_server`) cierre por completo antes de relanzar en instancia única, elimina `-n` de `/usr/bin/open` y limpia variables residuales en `cleanGuiEnv`.
- **Caché incremental persistente en disco de eventos de BD y mayor velocidad en RPC de panel y cuota (integra y refuerza PR #122, gracias a `@lnb-git`)**: Persiste las entradas incrementales indexadas por huella `.db/-wal` en `plugin_data/agy-powertools/db-events-cache.json`, evitando reescaneos completos innecesarios de SQLite en `dashboard` y `quota.observe`; reforzado con validación por expresión regular del nombre de archivo de caché, validación y normalización del esquema de eventos deserializados y volcado inmediato a disco cuando `force: true`.
- **Incorporación de la localización al portugués de Brasil (`pt-BR`), ampliando a 11 idiomas compatibles (integra y completa PR #123, gracias a `@weesrnp`)**: Lleva `pt-BR` al 100 % de paridad en `v2.17.1` en las 724 entradas `uiEntries`, conecta la traducción y detección de omisión en portugués en [lib/translator.mjs](../lib/translator.mjs), recompila [lib/calendar-vendor.js](../lib/calendar-vendor.js) con `ptBR`, añade [docs/README_PT_BR.md](README_PT_BR.md) y agrega `Português (BR)` en las barras de idioma de los 11 archivos README.

### v2.17.0
- **Nueva 6.ª categoría de Configuración «Avanzado» (todas las funciones experimentales de IA vienen desactivadas por defecto con carga diferida de cero bytes)**:
  - **Traducción del razonamiento (Beta)**: Incluye de serie **Google Translate** sin inicio de sesión (respaldo en tres niveles `translateHtml` + `gtx` + Microsoft Edge a través del canal proxy del plugin, listo para usar sin configuración) y traducción en streaming opcional mediante un modelo de IA personalizado. Se limita estrictamente a los bloques plegables de razonamiento, protegiendo bloques de código, código en línea, URLs e identificadores mediante marcadores de posición; admite «Solo traducción» o «Bilingüe», carga diferida automática al entrar en vista o «Clic manual», alternancia inmediata «Original / Traducido» alineada a la izquierda por bloque, relleno automático de caché de bloque completo al finalizar el streaming para reabrir sin recargar y limpieza automática de la caché local `0600` de 7 días al desactivarlo.
  - **Predicción de intención en el editor (Beta)**: Genera sugerencias de continuación bajo demanda cuando finaliza una respuesta y el editor principal está vacío, y en hilos inactivos del historial solo se activa al hacer clic o enfocar el campo vacío con `Tab` (cero llamadas a la API al recorrer la barra lateral). Tras una espera de `160ms`, muestra en línea avisos dinámicos en 10 idiomas antes de sustituir el marcador nativo por texto fantasma gris tenue con una etiqueta discreta `Tab` (pulsar `Tab` inserta sin enviar; borrar todo restaura al instante la sugerencia en memoria del turno actual; escribir, pegar, usar IME o pulsar `Esc` la cancela y aborta la petición en curso, sin persistencia en disco).
  - **«Proveedores personalizados» multiprotocolo y «Selección de modelo» unificada**: Actualiza [proxy.mjs](../lib/proxy.mjs) para admitir POST, JSON y streaming SSE; gestiona varios proveedores independientes en el archivo local `0600` `ai-providers.json` (aislado de la exportación e importación de ajustes). El diálogo «Añadir proveedor» / «Editar proveedor» reutiliza el control segmentado de Precios para los protocolos **Compatible con OpenAI**, **OpenAI Responses**, **Compatible con Anthropic** y **Compatible con Gemini**, con botón de visibilidad para la clave API, obtención de modelos en un clic con selección múltiple buscable y prueba de conectividad; debajo asigna de forma unificada el **Modelo predeterminado**, el **Modelo de traducción de razonamiento** y el **Modelo de predicción de intención**.
- **Indicadores discretos en el editor y ventana emergente de cuota con barras onduladas MD3 Expressive (closes #115, closes #116)**:
  - En **Estadísticas y chat** se añaden **Estilo de indicadores del editor** (`Semántico` / `Gris neutro`) y **Solo iconos** (oculta los números en línea para un pie minimalista estilo Codex en el editor principal y en subagentes), además del tono **Monocromo** para **Halo de cuota en el compositor**.
  - Añade el **Indicador de cuota en el editor** opcional (desactivado por defecto) con selector independiente de **Ventana de cuota** (`Automático (menor)` / `Límite de 5 horas` / `Límite semanal`) vinculado al grupo de cuota del modelo activo; al pulsarlo abre la nueva ventana emergente compacta **Cuota de cuenta** de `268px`, con barras de progreso onduladas **Material 3 Expressive** (trazo activo sinusoidal, separación de 4px, pista inactiva recta y punto final) y jerarquía tipográfica clara por grupos.
- **Fijar el panel de Resumen en ventanas estrechas (closes #114)**: Añade **Fijar Resumen en ventanas estrechas** (desactivado por defecto) en la categoría renombrada **Movimiento y barra lateral**, junto con un botón monocromo de chincheta en el encabezado de Resumen (contorno sin fijar, relleno sólido al fijar) que mantiene el panel derecho acoplado en ventanas estrechas respetando el plegado manual.
- **Ajustes de usabilidad en Configuración y Resumen rápido**:
  - **Resumen rápido en la barra de título** y la página de gestión recuerdan de forma persistente la última pestaña y categoría de Configuración visitadas al cerrar, reabrir o cambiar de conversación;
  - La segunda pestaña de Configuración pasa a llamarse **Movimiento y barra lateral**, y los grupos irregulares de píldoras (motor, visualización y activación de traducción, estilo de indicadores, tono del halo y estilo del haz lateral) se unifican en selectores desplegables ordenados;
  - Localización completa en los 10 idiomas de interfaz para todos los controles nuevos y los 10 mensajes de carga, respaldada por una batería completa de pruebas automatizadas.

### v2.16.14
- **Corrección de la regresión al cambiar de cuenta en Windows que informaba `process-list-unavailable` y omitía la restauración de credenciales (closes #120)**: Reescribe `listWindowsCredentialWriters()` en [relaunch-worker.mjs](../scripts/relaunch-worker.mjs) para evitar los tiempos de espera agotados de la consulta sin acotar `tasklist /FI USERNAME`, ejecutando primero un escaneo rápido sin filtros `tasklist /FO CSV /NH`, omitiendo `PID 0` (`System Idle Process`) y consultando de forma acotada por cada `IMAGENAME + USERNAME` coincidente con soporte para mensajes localizados sin coincidencias solo cuando existen procesos de escritura activos.
- **Corrección de fallos de reinicio del proxy en modo WSL2 y bucles de desajuste `not-applied` (closes #113)**: Copia siempre `relaunch-worker.mjs` al directorio `%TEMP%` de Windows con el directorio de trabajo `cwd` correspondiente (evitando bloqueos de rutas 9P UNC más allá del tiempo de espera ACK de 6 s), reenvía y valida en lista blanca `--wsl-distro=<distro>`, y propaga o limpia automáticamente en [relaunch-worker.mjs](../scripts/relaunch-worker.mjs) las variables de proxy, `AGY_POWERTOOLS_PROXY_SPEC` y `GODEBUG` mediante entradas unidireccionales `WSLENV` `/u` para tareas WSL2.
- **Prioridad a entornos de ejecución Node 22.5+ compatibles con `node:sqlite` en hosts SSH remotos (integra PR #117, gracias a `@dubhe`)**: Actualiza [ssh-remote.mjs](../lib/ssh-remote.mjs) para explorar `nvm`, `fnm`, `mise`, `asdf`, `volta` y `~/.antigravity-hub-server/bin/agy-node` en busca de la versión más alta de Node compatible con `node:sqlite`, incorporando filtrado anclado por segmentos de versión y seguridad frente a `set -e`.

### v2.16.13
- **Cambio de la conversión a CNY a tipos de cambio en vivo silenciosos y automáticos (respaldo fijo `6.7`, sin interfaz de tasa)**: Añade `createExchangeRateStore` en [pricing.mjs](../lib/pricing.mjs) para consultar en segundo plano tipos de cambio públicos y gratuitos de USD a CNY mediante `createProxyFetcher()` (`open.er-api.com` con respaldo en `api.frankfurter.app`, caché local de 24 h y respaldo silencioso `6.7` sin conexión), y elimina el campo de tasa manual y la nota de referencia en Configuración y Precios.
- **Corrección de la ausencia de la telemetría al pie del turno y del botón de bifurcación `...` en Antigravity 2.35.2 (closes #111)**: Introduce la función dedicada `findResponseActionRow()` que recorre los contenedores ancestros del turno más allá de `[data-turn-content]` / `worked-for-collapsible`, desenvuelve los contenedores de tooltip de un solo botón y aplica detección escalonada por atributos, ligaduras de iconos, tooltips vinculados y metadatos de React fiber, restaurando además la caché `responseDoneCache`.
- **Conservación del ancho del panel emergente de Resumen rápido usando el espacio libre izquierdo en ventanas más estrechas (closes #110, integra PR #109, gracias a `@qimengdunjia`)**: Reemplaza el encogimiento fijo `64vw` de `.pt-qp-pop` por la medida dinámica `--pt-qp-max-w` para mantener el diseño amplio de dos columnas en ventanas de `960px–1468px`, limpiando el atributo al cerrar, desactivar o desmontar.
- **Incorporación de la localización al vietnamita (`vi`) y `docs/README_VI.md` (integra PR #112, gracias a `@nhattuan612`)**: Amplía Powertools a 10 idiomas compatibles con paridad completa de las 623 entradas `uiEntries`, alineación de expresiones regulares entre `Worked for` / `Đã xử lý` y enlaces de `Tiếng Việt` en los 10 archivos README.

### v2.16.12
- **Interfaz de Configuración rediseñada por categorías con búsqueda en vivo entre categorías**: Reorganiza Configuración en 5 categorías segmentadas en la parte superior (General, Haces y barra lateral, Estadísticas y chat, Cuentas y proxy, Sistema) junto con un cuadro de búsqueda en vivo global; agrupa 4 interruptores secundarios (ocultar indicador de cuatro puntos, ventana del halo de cuota, clic en la duración para expandir herramientas, fijar automáticamente proyectos arrastrados) dentro de sus paneles padre, elimina 3 filas de vista duplicadas manteniendo su persistencia, unifica Exportar / Importar / Restablecer en una sola fila limpia, simplifica descripciones y mantiene Acerca de visible en la parte inferior.
- **Nuevos estilos «Pulso interno» y «Pulso externo» para el borde luminoso activo de la barra lateral**: Incorpora un borde animado ultrafino de 1 px con 3 focos de luz que respiran y se desplazan de forma asíncrona con periodos coprimos, flujo continuo de tono para paletas multicolores, resplandor exterior compacto sin recortes, tamaño fijo de vista previa sin saltos, localización completa en nueve idiomas y ajuste de contraste en modo claro/oscuro, manteniendo «Barrido inferior» como estilo predeterminado.
- **Inicio directo híbrido en un paso para macOS (closes #87, closes #101, integra PR #105, gracias a `@puyialeng233-spec`)**: Incluye el motor compartido de inicio con configuración en vivo [launch-macos.mjs](../scripts/launch-macos.mjs) y controles exclusivos de macOS en Configuración (Crear app de inicio / Mostrar en Finder / Eliminar app de inicio y Copiar comando de inicio) para gestionar bajo demanda un paquete ligero `LSUIElement` en `~/Applications/Antigravity (Powertools).app` con sincronización automática del icono `.icns` y limpieza mediante `lsregister -f/-u`.
- **Unidad de tokens, visualización ligera en CNY y formato de duración en horas**:
  - Añade **Unidad de tokens** (`K / M / B` internacional con salto a `B` a partir de mil millones, o chino simplificado `万 / 亿` y chino tradicional `萬 / 億`) en Resumen, Solicitudes, Ventana de contexto, Estadísticas de sesión, Subagentes y Pie de turno;
  - Añade **Moneda de visualización** (`USD $` / `CNY ¥`) sin dependencias de red externas, con tipo de cambio de referencia integrado `7.2` y opción de tasa personalizada en todas las vistas de costos y Precios;
  - Convierte duraciones `>= 1 h` a horas / minutos / segundos (`21h 53m 18s` / `21小时53分18秒`) en Estadísticas de sesión y telemetría de subagentes, y a formato `h:mm:ss` en los relojes de Progreso de tareas.
- **Pulido visual y correcciones de interacción**: Corrige la apertura automática no deseada del tooltip del primer subagente al abrir el anillo de contexto (ahora exige foco de teclado `:focus-visible`) y limita los tooltips de subagentes estrictamente al nombre del subagente; elimina tooltips redundantes en el orbe y encabezado de Progreso de tareas; retira la fila sin uso «Ventana de caché» en Estadísticas de sesión; sustituye la ligadura rota `stop` en los botones «Detener vista previa» por un icono SVG en línea nítido.
- **Fiabilidad del backend y refuerzo de límites de seguridad (incorpora de forma selectiva PR #102, PR #103, PR #105, PR #106; gracias a `@puyialeng233-spec`)**:
  - Establece explícitamente `NODE_USE_ENV_PROXY: "0"` en `sidecar.json` y en los workers de actualización para neutralizar variables de proxy heredadas del host;
  - Reconoce `language_server_windows_*.exe` y `agy.exe` en el reiniciador de Windows con validación `tasklist` fail-closed, preserva `ANTIGRAVITY_USER_DATA_DIR` personalizado, aplica comprobaciones fail-closed de correo en credenciales, actualiza el análisis JSON en Win32 a `.NET JavaScriptSerializer` y añade protecciones estrictas de atribución de cuota multicuenta junto con bloqueos contra cambios simultáneos;
  - Añade la fase `submitting`, un `requestId` monótono y `lastUpdateActionAt` en `sidecar-ui.mjs` para eliminar condiciones de carrera al sondear actualizaciones;
  - Fija las rutas raíz con `realpathSync.native` durante todo el ciclo de actualización (defensa `TOCTOU`) y valida todas las rutas de limpieza y desbloqueo con `assertOwnedPath` en [lifecycle.mjs](../lib/lifecycle.mjs) y [update-manager.mjs](../lib/update-manager.mjs).

<details>
<summary>Ver versiones anteriores (v2.16.4 - v2.16.11)</summary>

### v2.16.11
- **Corrección del cierre inesperado del sidecar con proxies SOCKS5 y mayor fiabilidad del reinicio de proxy (#93, #64)**: Elimina `NODE_USE_ENV_PROXY` (que provoca fallos en Node `fetch` con SOCKS5/SOCKS5H), migra [pricing.mjs](../lib/pricing.mjs) a `createProxyFetcher()`, amplía el tiempo de espera ACK de reinicio en Windows a 6 s limpiando `lastRelaunchAt` ante fallos, activa el reinicio automático cuando cambia la configuración externa del proxy, hace no bloqueante `configureLaunchers()` y preserva el enfriamiento de bloqueo de reinicio de 24 h durante las comprobaciones de puerto de depuración cada 4 s.
- **Corrección de mezcla de credenciales al cambiar entre varias cuentas y decodificación del prefijo de llavero de macOS (#97, #95)**: Añade extracción de `refreshHash` y protección contra colisiones, detiene únicamente los procesos `language_server.exe` del usuario actual antes de la restauración dinámica posterior al cierre y la limpieza de `credential-user-scope` (sin dejar nunca el IDE cerrado ante procesos elevados o errores transitorios), añade verificación `fromLsAddress` con aviso de autorreparación `switchMismatch` y desenvuelve de forma uniforme el prefijo `go-keyring-base64:` de macOS tanto en JS como en C# de Win32.
- **Compatibilidad con puntos de unión NTFS de `.gemini` en Windows y corrección del aviso de instalación atascado en el panel auxiliar (#96, #100)**: Permite enlaces simbólicos o puntos de unión en la raíz `.gemini` dentro de `assertOwnedPath` en [lifecycle.mjs](../lib/lifecycle.mjs) manteniendo el rechazo estricto en subrutas, agrega copia alternativa entre volúmenes para `EXDEV`, muestra los detalles de error de `update.install` en Acerca de y restablece el aviso de instalación del panel auxiliar cuando el estado pasa de `installing` a `idle`.
- **Corrección de grosores de fuente personalizados desiguales y deriva de `font-variation-settings` en `body`**: Introduce una escala monótona `--agy-fw-*` en [native-ui.js](../lib/native-ui.js) que sobrescribe las variables Tailwind `--font-weight-*` del host y restablece `font-variation-settings: normal` en `body`, enrutando los estilos del panel y del monitor lateral a través de `--agy-fw-*` (sin cambios cuando el grosor personalizado está desactivado).
- **Corrección del fallo por corrupción de memoria en Node 24 en Windows al analizar accesos directos binarios `.lnk`**: Sustituye `utf16le.toLowerCase()` en [launcher.mjs](../lib/launcher.mjs) por un escáner de bytes sin asignaciones (`containsFoldedBytes`) compatible con ASCII y desplazamientos UTF-16LE pares e impares.
- **Ampliación del límite de entradas en `custom-i18n.json` e integración de tres PRs de la comunidad (#94, PR #98, PR #86, PR #83; gracias a `@mutezebra`, `@Nazumeki`, `@Hi-Jiajun`)**:
  - Eleva el límite por entrada de `custom-i18n.json` de 400 a 2000 caracteres (#94).
  - Admite navegación `:line[:col]` al final de URLs `file://` en ventanas locales y SSH remotas, gestionando rutas con `#`, nombres POSIX literales `:dígito` e índices `:0` no válidos (PR #98).
  - Adopta el diseño de Configuración ajustado a 12 px sin separadores duplicados y actualiza el borde luminoso lateral y su vista previa a un haz simétrico de 6 colores con difuminado optimizado en modo claro y sincronización en vivo del tono `quota` (PR #86).
  - Incorpora de forma selectiva 400 cadenas estáticas de interfaz en nueve idiomas con protección de títulos `controlOnlyLabels`, correcciones para la tabla de chino tradicional y descripciones emergentes temáticas conscientes del contexto en Resumen (PR #83).

### v2.16.10
- **Corrección del desvío del túnel proxy HTTPS al comprobar actualizaciones (PR #92, #90, gracias a `@qimengdunjia`)**: Usa un `https.Agent` dedicado para el socket TLS en túnel en lugar de `agent: false`, mantiene `AbortSignal` durante la lectura del cuerpo y alinea el tiempo de espera RPC de actualización a 18 s.
- **Corrección del parpadeo del IME de Windows durante secuencias largas de herramientas (#89)**: Limita `composerRingSig` a los campos visibles de los botones mientras los paneles abiertos leen el estado en vivo.
- **Exportación e importación de configuración personal (#88)**: Permite exportar e importar preferencias en JSON omitiendo credenciales de proxy, cuentas y secretos, con recuperación segura ante fuentes no instaladas en otro sistema operativo.

### v2.16.9
- **Reemplazo del reiniciador PowerShell/`.lnk` en Windows por un worker estático de Node.js para eliminar falsos positivos de antivirus/EDR corporativos**: Usa los archivos estáticos verificados `scripts/relaunch-worker.mjs` y `scripts/relaunch-antigravity.cmd` sin PowerShell, sin creación dinámica de `.ps1`/`.lnk`, sin `WScript.Shell`, sin ejecución oculta ni autoeliminación, con prefiltrado `.lnk` en Node puro, verificación real de ACK y aviso limpio de reinicio manual si es bloqueado.
- **Corrección de picos irreales de velocidad (`peakTps`) por respuestas almacenadas en búfer**: Reclasifica colas cortas extremas en búfer (`< 1500 ms`, `< 6 %` de duración, `>= 500` tokens) a velocidad de solicitud completa (incluso en el archivo histórico) y calcula `robustPeakTps` sobre flujos sostenidos con filtro de valores atípicos de Tukey conservando modelos Flash genuinamente rápidos.

### v2.16.8
- **Conversión automática a referencia nativa al soltar archivos mayores de 20 MB en el editor (#46)**: Conserva el límite nativo de 20 MB para archivos normales e inserta los archivos locales mayores de 20 MB como referencias nativas sin leer sus bytes, preservando adjuntos normales en arrastres mixtos y aislando la barra lateral y las ventanas SSH remotas.
- **Protección de contexto para las traducciones del menú de la barra lateral en los nueve idiomas (integra PR #82, gracias a `@statertly-pixel`)**: Restringe `Project`, `Sort Conversations`, `Sort Projects`, `Auto Pin`, `Archived Only`, `Subtitles` y `Decorations` a contextos de menú para no alterar títulos de conversaciones o proyectos con el mismo nombre.

### v2.16.7
- **Localización nativa en nueve idiomas (integra el PR #80 en francés, gracias a `@oxibys`)**: Añade francés, japonés, coreano, alemán, español y ruso mediante paquetes modulares bajo demanda (`lib/locales/` y RPC `i18n.pack`), junto con guías README completas en los nueve idiomas.
- **Traducción completa del menú Opciones de visualización en la barra lateral (#79)**: Añade `Sort Conversations`, `Sort Projects`, `Auto Pin`, `Archived Only`, `Subtitles`, `Decorations` y `Project` en menús sin afectar nombres de proyectos ni bloques de código.
- **Corrección definitiva de la ventana residual de Windows Terminal tras reiniciar en Windows 11 (#61, gracias a `@poneisme`)**: Lanza `Antigravity.exe` a través de un salto CUI sin ventana (`-LaunchOnly`) con `Start-Process` para cortar por completo la herencia de ConPTY sin activar falsos positivos de antivirus.

### v2.16.6
- **Corrección de filas de conversación no clicables en la barra lateral con el borde luminoso activo**: Se eliminó la regla `position: relative` en el elemento hijo que colapsaba el enlace `position: absolute; inset: 0` de Antigravity, restaurando los clics en toda la fila y los botones al pasar el cursor.
- **Ajuste de capas y desvanecimiento lateral del borde luminoso**: Se elevó la capa `pointer-events: none` por encima de la barra de acciones al pasar el cursor (`z-index: 20`) para evitar recortes rectangulares bruscos y se añadieron máscaras de desvanecimiento izquierda/derecha (`.agy-sb-fade`).

### v2.16.5
- **Precisión en cuota semanal y estadísticas de uso (#63)**:
  - `lib/quota.mjs`: Evita que lecturas en cero o regresivas sobrescriban puntos de control válidos y conserva el progreso medido ante regresiones del historial local.
  - `lib/dashboard.mjs`: Evalúa cada solicitud dentro de los límites semanales de su propio grupo de cuota (Gemini / Claude / Argon) en lugar de compartir una sola marca inicial.
  - `lib/analytics.mjs`: Guarda un archivo atómico de uso por perfil (retención de 90 días, hasta 20 000 solicitudes) para que los totales semanales no caigan al purgarse archivos `.db` antiguos.
- **Limpieza de interfaz y traducciones de Configuración**: Se eliminaron tooltips redundantes sobre los anillos de contexto y velocidad (conservando `aria-label`), se simplificó la tarjeta y encabezado de Costo, y se añadieron 5 textos faltantes de Configuración de Antigravity 2.35.2.
- **PRs de la comunidad y mejoras**: Selector local de fuente y grosor (PR #78, gracias a `@awei84`), borde luminoso inferior y grupo En ejecución en la barra lateral (PR #76, gracias a `@whitzard0421`), arrastrar carpetas a la barra lateral para crear proyectos (PR #73, gracias a `@niuanhua-ydy`) y telemetría al pie de cada turno (PR #65, gracias a `@wwwsideexiecom-boop`).

### v2.16.4
- **Corrección de herencia de consola al reiniciar en Windows (#61)** y **escrituras de credenciales OAuth grandes en macOS sin exponer secretos en `argv` (#75)**.
- **Menor sobrecarga en conversaciones largas (#62)** mediante caché de instantáneas en el sidecar (`{ unchanged: true, stateRev }`) y avance local de temporizadores.
- **Corrección de enfriamiento y condiciones de carrera al reiniciar en frío en macOS (#64)**, **atajos y recuperación de borradores en edición en línea (#70)**, **prevención de parpadeo del esquema alternativo al cambiar de chat (#74)** y **personalización de traducciones (`custom-i18n.json`), comandos slash de 2.35 y detección de idioma del SO (#68, #69)**.
- **PRs de la comunidad**: Recuperación en arranque temprano por SSH remoto (PR #67, `@qimengdunjia`), fusión de telemetría de Antigravity CLI y grupo de cuota Argon (PR #71, `@zhangyu-ch`), y barra de encabezado y filtros fija en la página de gestión (PR #72, `@niuanhua-ydy`).

</details>

Para ver el historial completo de versiones anteriores, consulta el [registro de cambios completo](../README_EN.md#changelog).

---

## Licencia y enlaces

- **Licencia**: [MIT License](../LICENSE) (calendario de rango de fechas adaptado de HextaUI con `react-day-picker` y `date-fns`; consulta [lib/vendor/NOTICE.txt](../lib/vendor/NOTICE.txt))
- **Problemas**: [GitHub Issues](https://github.com/WhiteBr1ck/agy-powertools/issues) (incluye sistema operativo, versión de Antigravity y versión del plugin)
- **Comunidad**: [LINUX DO](https://linux.do/)
