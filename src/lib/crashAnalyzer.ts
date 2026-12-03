export type Severity = "critical" | "warning" | "info";

export interface CrashFinding {
  id: string;
  severity: Severity;
  title: string;
  explanation: string;
  solution: string[];
  evidence?: string;
}

export interface CrashMetadata {
  minecraftVersion: string | null;
  loader: string | null;
  javaVersion: string | null;
  os: string | null;
  allocatedRam: string | null;
  lineCount: number;
  errorLines: number;
  warnLines: number;
  suspectedMods: string[];
}

export interface FilteredLogLine {
  lineNumber: number;
  level: "ERROR" | "WARN" | "FATAL";
  text: string;
  repeatCount: number;
}

export interface CrashAnalysisReport {
  metadata: CrashMetadata;
  findings: CrashFinding[];
  filteredLogs: FilteredLogLine[];
  markdownSummary: string;
}

const CLASS_FILE_TO_JAVA: Record<number, string> = {
  52: "Java 8",
  55: "Java 11",
  60: "Java 16",
  61: "Java 17",
  65: "Java 21",
  69: "Java 25",
};

function firstMatch(text: string, regex: RegExp): string | null {
  const m = text.match(regex);
  return m?.[1]?.trim() ?? null;
}

function extractEvidence(text: string, regex: RegExp): string | undefined {
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    if (regex.test(lines[i])) {
      return lines
        .slice(Math.max(0, i - 1), Math.min(lines.length, i + 4))
        .join("\n")
        .trim();
    }
  }
  return undefined;
}

function extractSuspectedMods(text: string): string[] {
  const found = new Set<string>();
  const patterns = [
    /from mod ([a-z0-9_.-]+)/gi,
    /Mod ID:\s*'([^']+)'/gi,
    /Mod File:\s*([A-Za-z0-9_.+-]+\.jar)/gi,
    /Mixin apply for mod ([a-z0-9_.-]+)/gi,
    /Caused by:.*?\(([a-z0-9_-]+\.jar)\)/gi,
  ];
  for (const re of patterns) {
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      const candidate = m[1]?.trim();
      if (
        candidate &&
        candidate.length >= 2 &&
        !["minecraft", "java", "fabricloader", "forge", "neoforge"].includes(
          candidate.toLowerCase(),
        )
      ) {
        found.add(candidate);
      }
    }
  }
  return Array.from(found).slice(0, 12);
}

export function analyzeCrashLog(raw: string): CrashAnalysisReport {
  const text = raw.trim();
  const lines = text.split(/\r?\n/);

  const minecraftVersion =
    firstMatch(text, /Minecraft Version:\s*([^\r\n]+)/i) ??
    firstMatch(text, /Loading Minecraft\s+([0-9.]+(?:-[a-z0-9]+)?)/i) ??
    firstMatch(text, /--version\s+([0-9.]+)/i);

  let loader: string | null = null;
  if (/neoforge/i.test(text)) loader = "NeoForge";
  else if (/fabric\s*loader|net\.fabricmc/i.test(text)) loader = "Fabric";
  else if (/purpur/i.test(text)) loader = "Purpur (Servidor)";
  else if (/paper(?:mc)?|io\.papermc/i.test(text)) loader = "Paper (Servidor)";
  else if (/minecraftforge|fml\.loading/i.test(text)) loader = "Forge";
  else if (minecraftVersion) loader = "Vanilla / Desconocido";

  const javaVersion =
    firstMatch(text, /Java Version:\s*([^\r\n]+)/i) ??
    firstMatch(text, /JRE version:\s*([^\r\n]+)/i) ??
    firstMatch(text, /Java VM Version:\s*([^\r\n]+)/i);

  const os =
    firstMatch(text, /Operating System:\s*([^\r\n]+)/i) ??
    firstMatch(text, /OS:\s*([^\r\n]+)/i);

  const allocatedRam =
    firstMatch(text, /Memory:.*?\/\s*([0-9]+\s*(?:MB|GB|bytes))/i) ??
    firstMatch(text, /-Xmx([0-9]+[GMKgm])/);

  const suspectedMods = extractSuspectedMods(text);

  const findings: CrashFinding[] = [];

  // 1. Java class file version mismatch
  const classVerMatch = text.match(/class file version\s+(\d+)(?:\.\d+)?/i);
  if (/UnsupportedClassVersionError|has been compiled by a more recent version of the Java Runtime/i.test(text)) {
    const classNum = classVerMatch ? Number(classVerMatch[1]) : 0;
    const neededJava = CLASS_FILE_TO_JAVA[classNum] ?? (classNum > 65 ? "Java 25" : "Java 21");
    findings.push({
      id: "java-version-mismatch",
      severity: "critical",
      title: `Versión de Java incompatible (se requiere ${neededJava})`,
      explanation: `Minecraft o uno de tus mods fue compilado con ${neededJava}${classNum ? ` (bytecode ${classNum})` : ""}, pero el juego se está lanzando con una versión más antigua.`,
      solution: [
        `Instala o selecciona ${neededJava} (Adoptium Temurin recomendado).`,
        "En AmoraLauncher o AmoraServer, deja el selector de Java en Automático para que descargue la versión exacta.",
      ],
      evidence: extractEvidence(text, /UnsupportedClassVersionError|class file version/i),
    });
  }

  // 2. OutOfMemoryError
  if (/java\.lang\.OutOfMemoryError/i.test(text)) {
    const isMeta = /Metaspace/i.test(text);
    findings.push({
      id: "oom",
      severity: "critical",
      title: isMeta
        ? "Sin memoria Metaspace (OutOfMemoryError: Metaspace)"
        : "Sin memoria RAM asignada (OutOfMemoryError: Java heap space)",
      explanation: isMeta
        ? "Java se quedó sin espacio para cargar clases de mods en Metaspace."
        : "El juego o servidor superó el límite de RAM configurado (-Xmx). Suele pasar con modpacks grandes o shaders exigentes.",
      solution: [
        isMeta
          ? "Añade -XX:MaxMetaspaceSize=512M (o elimina el límite si lo fijaste manualmente)."
          : "Sube la RAM asignada (4–6 GB para modpacks normales, 6–8 GB para modpacks pesados; nunca más del 70% de tu RAM total).",
        "Usa el Generador de Flags JVM de AmoraDoctor para activar G1GC o ZGC Generacional.",
      ],
      evidence: extractEvidence(text, /OutOfMemoryError/i),
    });
  }

  // 3. Fabric / Forge / NeoForge missing dependency
  if (
    /ModResolutionException|Missing or unsupported mandatory dependencies|Requires version|requires any version of/i.test(
      text,
    )
  ) {
    findings.push({
      id: "missing-dependency",
      severity: "critical",
      title: "Falta una librería o dependencia de un mod",
      explanation:
        "Uno o más mods requieren otro mod auxiliar (por ejemplo Fabric API, GeckoLib, Cloth Config, Architectury o Kotlin) o una versión distinta de Minecraft.",
      solution: [
        "Revisa el bloque de evidencia abajo para ver exactamente qué Mod ID y versión pide.",
        "Descarga la dependencia faltante para tu versión exacta de Minecraft y Modloader.",
      ],
      evidence: extractEvidence(
        text,
        /ModResolutionException|Missing or unsupported mandatory dependencies|Requires version|requires any version of/i,
      ),
    });
  }

  // 4. Duplicate mods
  if (/DuplicateModsFoundException|Found duplicate mods|Duplicate mod/i.test(text)) {
    findings.push({
      id: "duplicate-mods",
      severity: "critical",
      title: "Mods duplicados en la carpeta mods/",
      explanation:
        "Tienes dos archivos .jar del mismo mod (normalmente dos versiones distintas) dentro de la misma carpeta mods/.",
      solution: [
        "Abre tu carpeta mods/ y borra la versión duplicada o más antigua.",
      ],
      evidence: extractEvidence(text, /DuplicateModsFoundException|Found duplicate mods|Duplicate mod/i),
    });
  }

  // 5. Fabric vs Forge mixed mods
  if (
    (/fabric/i.test(text) && /META-INF\/mods\.toml|net\.minecraftforge/i.test(text)) ||
    (/forge/i.test(text) && /fabric\.mod\.json|net\.fabricmc\.api/i.test(text))
  ) {
    findings.push({
      id: "mixed-loaders",
      severity: "critical",
      title: "Mezcla de mods de Fabric y Forge/NeoForge",
      explanation:
        "Se detectaron referencias de Fabric y Forge/NeoForge mezcladas en la misma instancia. Los mods de un cargador no funcionan directamente en el otro.",
      solution: [
        "Separa tus mods de Fabric y Forge en carpetas o perfiles distintos.",
        "En AmoraLauncher v0.2.3+ el aislamiento por Modloader es automático al cambiar de cargador.",
      ],
      evidence: extractEvidence(text, /fabric\.mod\.json|mods\.toml|net\.fabricmc\.api|net\.minecraftforge/i),
    });
  }

  // 6. Mixin error
  if (/MixinTransformerError|InvalidInjectionException|MixinApplyError/i.test(text)) {
    findings.push({
      id: "mixin-crash",
      severity: "critical",
      title: "Conflicto de Mixin entre mods",
      explanation:
        "Un mod intentó inyectar código en una clase de Minecraft que otro mod modificó o que cambió en esta versión del juego.",
      solution: [
        suspectedMods.length > 0
          ? `Mods implicados detectados: ${suspectedMods.slice(0, 5).join(", ")}. Prueba actualizando o desactivando el primero.`
          : "Comprueba que todos los mods coincidan con tu subversión exacta de Minecraft (ej. 1.21.1 vs 1.21.4).",
        "Si usas Sodium/Iris junto a OptiFine o mods de renderizado antiguos, deja solo Sodium + Iris.",
      ],
      evidence: extractEvidence(text, /MixinTransformerError|InvalidInjectionException|MixinApplyError/i),
    });
  }

  // 7. NoSuchMethodError / ClassNotFoundException / NoClassDefFoundError
  if (/NoSuchMethodError|NoClassDefFoundError|ClassNotFoundException/i.test(text)) {
    findings.push({
      id: "binary-incompatibility",
      severity: "critical",
      title: "Incompatibilidad de versión entre mod y Minecraft/librería",
      explanation:
        "Un mod está llamando a una clase o método que no existe en tu versión actual de Minecraft o de una librería instalada.",
      solution: [
        "Actualiza tus librerías base (Fabric API, Cloth Config, Architectury, Moonlight, etc.).",
        "Verifica que ningún mod sea de una versión distinta de Minecraft (ej. 1.20.1 en 1.21.1).",
      ],
      evidence: extractEvidence(text, /NoSuchMethodError|NoClassDefFoundError|ClassNotFoundException/i),
    });
  }

  // 8. GPU / OpenGL / Native crash (hs_err_pid)
  if (
    /GLFW error 65542|WGL: The driver does not appear to support OpenGL|EXCEPTION_ACCESS_VIOLATION|nvoglv64\.dll|atio6axx\.dll|ig75icd64\.dll/i.test(
      text,
    )
  ) {
    findings.push({
      id: "gpu-driver-crash",
      severity: "critical",
      title: "Error nativo de tarjeta gráfica / drivers OpenGL",
      explanation:
        "El controlador de tu GPU (NVIDIA, AMD o Intel) falló al inicializar OpenGL o durante el renderizado.",
      solution: [
        "Actualiza los drivers de tu gráfica desde la web oficial de NVIDIA / AMD / Intel.",
        "Si tienes portátil con gráfica híbrida, fuerza que javaw.exe use la GPU dedicada en Configuración de Gráficos de Windows.",
        "Desactiva overlays agresivos (RivaTuner, Discord Overlay, Overwolf) si el crash ocurre al abrir.",
      ],
      evidence: extractEvidence(
        text,
        /GLFW error 65542|support OpenGL|EXCEPTION_ACCESS_VIOLATION|nvoglv64|atio6axx|ig75icd64/i,
      ),
    });
  }

  // 9. Ticking entity / block entity
  if (/Ticking entity|Ticking block entity/i.test(text)) {
    const coords = firstMatch(text, /(?:Entity's Exact location|Block location):\s*([^\r\n]+)/i);
    findings.push({
      id: "ticking-entity",
      severity: "critical",
      title: "Entidad o bloque corrupto en el mundo (Ticking Entity)",
      explanation: `Una entidad o bloque del mapa está provocando un error cada tick al intentar actualizarse${coords ? ` en las coordenadas ${coords}` : ""}.`,
      solution: [
        "Haz una copia de seguridad del mundo antes de tocar nada.",
        "Si es un servidor Forge/NeoForge, activa removeErroringEntities=true / removeErroringBlockEntities=true en forge-server.toml temporalmente.",
        "Como alternativa, elimina la entidad o el chunk dañado con MCA Selector o Amulet.",
      ],
      evidence: extractEvidence(text, /Ticking entity|Ticking block entity/i),
    });
  }

  // 10. Server Watchdog hang
  if (/Watching Server|ServerHangWatchdog|A single server tick took/i.test(text)) {
    findings.push({
      id: "server-watchdog",
      severity: "critical",
      title: "El servidor se congeló por exceso de lag (Watchdog)",
      explanation:
        "Un solo tick del servidor tardó más de 60 segundos y el Watchdog detuvo el proceso para evitar corrupción.",
      solution: [
        "Instala Spark en el servidor y ejecuta /spark profiler para ver qué plugin, mod o granja de entidades consume el 100% del tick.",
        "Reduce view-distance (6–10) y simulation-distance (6–8) en server.properties.",
      ],
      evidence: extractEvidence(text, /Watching Server|ServerHangWatchdog|A single server tick took/i),
    });
  }

  // 11. Shader / Iris / OptiFine conflict
  if (/net\.irisshaders|optifine/i.test(text) && /Shader|GL_INVALID|Program.*failed/i.test(text)) {
    findings.push({
      id: "shader-error",
      severity: "warning",
      title: "Error de Shaders (Iris / OptiFine)",
      explanation:
        "El shader pack seleccionado falló al compilarse o es incompatible con tu GPU o versión de Iris/Sodium.",
      solution: [
        "Prueba un shader liviano compatible con tu GPU (MakeUp Ultra Fast, Complementary Unbound o BSL).",
        "Actualiza Iris y Sodium a la misma generación de versiones.",
      ],
      evidence: extractEvidence(text, /net\.irisshaders|optifine|Shader/i),
    });
  }

  // 12. Port already in use (servers)
  if (/FAILED TO BIND TO PORT|Address already in use/i.test(text)) {
    findings.push({
      id: "port-in-use",
      severity: "critical",
      title: "Puerto del servidor ya ocupado (FAILED TO BIND TO PORT)",
      explanation:
        "Otro proceso de Java o servidor ya está escuchando en el mismo puerto (por defecto 25565).",
      solution: [
        "Cierra cualquier otro servidor de Minecraft abierto (revisa java.exe en el Administrador de tareas).",
        "O cambia server-port en server.properties (por ejemplo a 25566).",
      ],
      evidence: extractEvidence(text, /FAILED TO BIND TO PORT|Address already in use/i),
    });
  }

  // Fallback if nothing matched
  if (findings.length === 0) {
    findings.push({
      id: "generic",
      severity: "info",
      title: "No se detectó un patrón de crash clásico automático",
      explanation:
        "El archivo no contiene una firma de error estándar conocida, o puede ser un log informativo sin fallo crítico.",
      solution: [
        "Revisa la pestaña de Errores y Avisos filtrados abajo para inspeccionar las últimas líneas [ERROR] o [FATAL].",
        "Asegúrate de pegar el crash-report completo o el latest.log entero.",
      ],
    });
  }

  // Filter ERROR / WARN / FATAL lines and collapse consecutive repeats
  const filteredLogs: FilteredLogLine[] = [];
  let errorLines = 0;
  let warnLines = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    let level: "ERROR" | "WARN" | "FATAL" | null = null;
    if (/\/FATAL\]|FATAL:|Exception in thread|Caused by:/i.test(line)) {
      level = "FATAL";
      errorLines++;
    } else if (/\/ERROR\]|ERROR:|Exception:|Error:/i.test(line)) {
      level = "ERROR";
      errorLines++;
    } else if (/\/WARN\]|WARN:/i.test(line)) {
      level = "WARN";
      warnLines++;
    }

    if (level) {
      const normalized = line.replace(/^\[\d{2}:\d{2}:\d{2}\]\s*/, "");
      const prev = filteredLogs[filteredLogs.length - 1];
      if (prev && prev.level === level && prev.text.replace(/^\[\d{2}:\d{2}:\d{2}\]\s*/, "") === normalized) {
        prev.repeatCount++;
      } else if (filteredLogs.length < 300) {
        filteredLogs.push({
          lineNumber: i + 1,
          level,
          text: line,
          repeatCount: 1,
        });
      }
    }
  }

  const metadata: CrashMetadata = {
    minecraftVersion,
    loader,
    javaVersion,
    os,
    allocatedRam,
    lineCount: lines.length,
    errorLines,
    warnLines,
    suspectedMods,
  };

  const mdLines = [
    "## 🩺 Diagnóstico AmoraDoctor",
    `- **Minecraft:** ${minecraftVersion ?? "Desconocida"} | **Loader:** ${loader ?? "Desconocido"}`,
    `- **Java:** ${javaVersion ?? "Desconocido"} | **RAM:** ${allocatedRam ?? "N/A"}`,
    suspectedMods.length > 0 ? `- **Mods implicados:** \`${suspectedMods.join("`, `")}\`` : "",
    "",
    "### Hallazgos:",
    ...findings.map(
      (f) =>
        `- **${f.title}**\n  - ${f.explanation}\n  - Solución: ${f.solution.join(" ")}`,
    ),
  ].filter(Boolean);

  return {
    metadata,
    findings,
    filteredLogs,
    markdownSummary: mdLines.join("\n"),
  };
}

export const SAMPLE_CRASH_LOG = `---- Minecraft Crash Report ----
// Why did you do that?

Time: 2026-12-03 19:42:11
Description: Initializing game

java.lang.UnsupportedClassVersionError: net/minecraft/client/main/Main has been compiled by a more recent version of the Java Runtime (class file version 69.0), this version of the Java Runtime only recognizes class file versions up to 65.0
	at java.base/java.lang.ClassLoader.defineClass1(Native Method)

-- System Details --
Details:
	Minecraft Version: 26.3
	Operating System: Windows 11 (amd64) version 10.0
	Java Version: 21.0.5, Eclipse Adoptium
	Memory: 512 MB / 4096 MB
	ModLauncher: Fabric Loader 0.20.1
	JVM Flags: -Xmx4G -XX:+UseG1GC
[19:42:10] [main/WARN]: Mixin apply for mod sodium-extra could not find target
[19:42:11] [main/ERROR]: Failed to start Minecraft client`;
