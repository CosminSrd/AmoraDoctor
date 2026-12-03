export type TargetType = "client" | "server";
export type WorkloadProfile = "vanilla" | "light-mods" | "heavy-modpack" | "paper-server";
export type JavaMajor = 8 | 17 | 21 | 25;

export interface JvmConfigInput {
  target: TargetType;
  javaVersion: JavaMajor;
  ramGb: number;
  profile: WorkloadProfile;
  preferZgc: boolean;
}

export interface JvmFlagExplanation {
  flag: string;
  reason: string;
}

export interface JvmGeneratorResult {
  presetName: string;
  commandLine: string;
  flags: string[];
  explanations: JvmFlagExplanation[];
  warning?: string;
}

export function generateJvmFlags(input: JvmConfigInput): JvmGeneratorResult {
  const { target, javaVersion, ramGb, profile, preferZgc } = input;
  const clampedRam = Math.max(1, Math.min(32, Math.round(ramGb)));
  const ramMb = clampedRam * 1024;
  const minRamMb = target === "server" ? ramMb : Math.min(ramMb, Math.max(1024, Math.round(ramMb * 0.5)));

  const flags: string[] = [`-Xms${minRamMb}M`, `-Xmx${ramMb}M`];
  const explanations: JvmFlagExplanation[] = [
    {
      flag: `-Xms${minRamMb}M -Xmx${ramMb}M`,
      reason:
        target === "server"
          ? "Fija memoria inicial y máxima iguales para evitar pausas al redimensionar el heap en el servidor."
          : "Reserva memoria inicial rápida sin acaparar toda tu RAM desde el primer segundo.",
    },
  ];

  let presetName = "G1GC Optimizado";
  let warning: string | undefined;

  if (target === "client" && clampedRam > 10) {
    warning =
      "Asignar más de 10 GB al cliente de Minecraft suele empeorar los tirones del Garbage Collector. 4–8 GB es el punto dulce.";
  }

  // Generational ZGC on Java 21 / 25
  if (preferZgc && javaVersion >= 21) {
    presetName = "Generational ZGC (Micro-pausas < 1 ms)";
    flags.push("-XX:+UseZGC");
    if (javaVersion === 21) {
      flags.push("-XX:+ZGenerational");
    }
    flags.push("-XX:+AlwaysPreTouch", "-XX:+DisableExplicitGC");
    explanations.push({
      flag: javaVersion === 21 ? "-XX:+UseZGC -XX:+ZGenerational" : "-XX:+UseZGC",
      reason:
        "Activa ZGC Generacional: elimina casi por completo los tirones de lag al limpiar memoria (en Java 25 ya es generacional por defecto).",
    });
    explanations.push({
      flag: "-XX:+AlwaysPreTouch -XX:+DisableExplicitGC",
      reason:
        "Pre-asigna páginas de RAM al iniciar e impide que mods/plugins fuercen pausas completas con System.gc().",
    });
  } else if (target === "server") {
    // Aikar's Flags for Paper / Purpur / Fabric servers
    presetName = "Aikar's Flags (Estándar para Servidores)";
    const largeHeap = clampedRam >= 12;
    flags.push(
      "-XX:+UseG1GC",
      "-XX:+ParallelRefProcEnabled",
      "-XX:MaxGCPauseMillis=200",
      "-XX:+UnlockExperimentalVMOptions",
      "-XX:+DisableExplicitGC",
      "-XX:+AlwaysPreTouch",
      `-XX:G1NewSizePercent=${largeHeap ? 40 : 30}`,
      `-XX:G1MaxNewSizePercent=${largeHeap ? 50 : 40}`,
      `-XX:G1HeapRegionSize=${largeHeap ? "16M" : "8M"}`,
      `-XX:G1ReservePercent=${largeHeap ? 15 : 20}`,
      "-XX:G1HeapWastePercent=5",
      "-XX:G1MixedGCCountTarget=4",
      `-XX:InitiatingHeapOccupancyPercent=${largeHeap ? 20 : 15}`,
      "-XX:G1MixedGCLiveThresholdPercent=90",
      "-XX:G1RSetUpdatingPauseTimePercent=5",
      "-XX:SurvivorRatio=32",
      "-XX:+PerfDisableSharedMem",
      "-XX:MaxTenuringThreshold=1",
    );
    explanations.push({
      flag: "-XX:+UseG1GC + ajuste de generación joven",
      reason:
        "Optimiza G1GC específicamente para el patrón de objetos efímeros de Minecraft (chunks, paquetes, entidades).",
    });
    explanations.push({
      flag: "-XX:+PerfDisableSharedMem -XX:MaxTenuringThreshold=1",
      reason:
        "Evita bloqueos de disco por estadísticas JVM y recicla objetos temporales antes de que pasen a memoria antigua.",
    });
  } else {
    // Client G1GC tuned by profile
    presetName =
      profile === "heavy-modpack"
        ? "Cliente Modpack Pesado + Shaders (G1GC)"
        : "Cliente Ultra-Ligero (G1GC)";
    flags.push(
      "-XX:+UseG1GC",
      "-XX:+UnlockExperimentalVMOptions",
      "-XX:G1NewSizePercent=20",
      "-XX:G1ReservePercent=20",
      "-XX:MaxGCPauseMillis=50",
      "-XX:G1HeapRegionSize=32M",
      "-XX:+DisableExplicitGC",
    );
    if (javaVersion >= 17) {
      flags.push("-XX:+UseStringDeduplication");
      explanations.push({
        flag: "-XX:+UseStringDeduplication",
        reason:
          "Deduplica textos repetidos en RAM (muy útil en modpacks con cientos de mods para ahorrar cientos de MB).",
      });
    }
    explanations.push({
      flag: "-XX:MaxGCPauseMillis=50 -XX:G1HeapRegionSize=32M",
      reason: "Mantiene las pausas de recolección por debajo de 50 ms para FPS estables sin tirones.",
    });
  }

  const commandLine =
    target === "server"
      ? `java ${flags.join(" ")} -jar server.jar --nogui`
      : flags.join(" ");

  return {
    presetName,
    commandLine,
    flags,
    explanations,
    warning,
  };
}
