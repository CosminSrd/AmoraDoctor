import { unzipSync, strFromU8 } from "fflate";

export type PackFormat = "modrinth-mrpack" | "curseforge-zip";

export interface ModpackEntry {
  name: string;
  path: string;
  category: "mod" | "shader" | "resourcepack" | "datapack" | "config" | "other";
  sizeBytes: number;
  clientSide: string;
  serverSide: string;
  downloadUrl?: string;
}

export interface ModpackReport {
  format: PackFormat;
  name: string;
  version: string;
  summary?: string;
  minecraftVersion: string;
  loader: string;
  totalFiles: number;
  totalDownloadBytes: number;
  overrideCount: number;
  entries: ModpackEntry[];
}

function classifyPath(path: string): ModpackEntry["category"] {
  const p = path.toLowerCase();
  if (p.startsWith("mods/") || p.endsWith(".jar")) return "mod";
  if (p.startsWith("shaderpacks/")) return "shader";
  if (p.startsWith("resourcepacks/")) return "resourcepack";
  if (p.startsWith("datapacks/")) return "datapack";
  if (p.startsWith("config/")) return "config";
  return "other";
}

export function formatBytes(bytes: number): string {
  if (bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  let val = bytes;
  let i = 0;
  while (val >= 1024 && i < units.length - 1) {
    val /= 1024;
    i++;
  }
  return `${val.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

export async function inspectModpackFile(file: File): Promise<ModpackReport> {
  const buf = new Uint8Array(await file.arrayBuffer());
  const files = unzipSync(buf);

  // 1. Modrinth .mrpack (modrinth.index.json)
  if (files["modrinth.index.json"]) {
    const raw = strFromU8(files["modrinth.index.json"]);
    const index = JSON.parse(raw) as {
      name?: string;
      versionId?: string;
      summary?: string;
      dependencies?: Record<string, string>;
      files?: Array<{
        path: string;
        fileSize?: number;
        env?: { client?: string; server?: string };
        downloads?: string[];
      }>;
    };

    const deps = index.dependencies ?? {};
    const mcVer = deps.minecraft ?? "Desconocida";
    let loader = "Vanilla";
    if (deps["fabric-loader"]) loader = `Fabric ${deps["fabric-loader"]}`;
    else if (deps.neoforge) loader = `NeoForge ${deps.neoforge}`;
    else if (deps.forge) loader = `Forge ${deps.forge}`;
    else if (deps["quilt-loader"]) loader = `Quilt ${deps["quilt-loader"]}`;

    const entries: ModpackEntry[] = (index.files ?? []).map((f) => {
      const name = f.path.split("/").pop() ?? f.path;
      return {
        name,
        path: f.path,
        category: classifyPath(f.path),
        sizeBytes: f.fileSize ?? 0,
        clientSide: f.env?.client ?? "required",
        serverSide: f.env?.server ?? "required",
        downloadUrl: f.downloads?.[0],
      };
    });

    const overrideCount = Object.keys(files).filter(
      (k) => (k.startsWith("overrides/") || k.startsWith("client-overrides/")) && !k.endsWith("/"),
    ).length;

    const totalDownloadBytes = entries.reduce((sum, e) => sum + e.sizeBytes, 0);

    return {
      format: "modrinth-mrpack",
      name: index.name ?? file.name,
      version: index.versionId ?? "1.0.0",
      summary: index.summary,
      minecraftVersion: mcVer,
      loader,
      totalFiles: entries.length,
      totalDownloadBytes,
      overrideCount,
      entries,
    };
  }

  // 2. CurseForge .zip (manifest.json)
  if (files["manifest.json"]) {
    const raw = strFromU8(files["manifest.json"]);
    const manifest = JSON.parse(raw) as {
      name?: string;
      version?: string;
      author?: string;
      minecraft?: {
        version?: string;
        modLoaders?: Array<{ id: string; primary?: boolean }>;
      };
      files?: Array<{ projectID: number; fileID: number; required?: boolean }>;
    };

    const primaryLoader =
      manifest.minecraft?.modLoaders?.find((l) => l.primary)?.id ??
      manifest.minecraft?.modLoaders?.[0]?.id ??
      "Desconocido";

    const entries: ModpackEntry[] = (manifest.files ?? []).map((f) => ({
      name: `CurseForge Project #${f.projectID} (File #${f.fileID})`,
      path: `mods/cf-${f.projectID}-${f.fileID}.jar`,
      category: "mod",
      sizeBytes: 0,
      clientSide: f.required === false ? "optional" : "required",
      serverSide: f.required === false ? "optional" : "required",
      downloadUrl: `https://www.curseforge.com/projects/${f.projectID}`,
    }));

    const overrideCount = Object.keys(files).filter(
      (k) => k.startsWith("overrides/") && !k.endsWith("/"),
    ).length;

    return {
      format: "curseforge-zip",
      name: manifest.name ?? file.name,
      version: manifest.version ?? "1.0.0",
      summary: manifest.author ? `Autor: ${manifest.author}` : undefined,
      minecraftVersion: manifest.minecraft?.version ?? "Desconocida",
      loader: primaryLoader,
      totalFiles: entries.length,
      totalDownloadBytes: 0,
      overrideCount,
      entries,
    };
  }

  throw new Error(
    "No se encontró modrinth.index.json ni manifest.json dentro del archivo. Asegúrate de subir un .mrpack de Modrinth o un .zip de CurseForge.",
  );
}

export function exportModpackMarkdown(report: ModpackReport): string {
  const header = [
    `# ${report.name} (${report.version})`,
    `- **Minecraft:** ${report.minecraftVersion}`,
    `- **Loader:** ${report.loader}`,
    `- **Archivos:** ${report.totalFiles} (${formatBytes(report.totalDownloadBytes)}) | **Overrides:** ${report.overrideCount}`,
    "",
    "| Archivo | Categoría | Cliente | Servidor | Tamaño |",
    "| --- | --- | --- | --- | --- |",
  ];
  const rows = report.entries.map(
    (e) =>
      `| ${e.name} | ${e.category} | ${e.clientSide} | ${e.serverSide} | ${e.sizeBytes ? formatBytes(e.sizeBytes) : "—"} |`,
  );
  return [...header, ...rows].join("\n");
}
