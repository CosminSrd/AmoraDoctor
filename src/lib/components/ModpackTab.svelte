<script lang="ts">
  import {
    exportModpackMarkdown,
    formatBytes,
    inspectModpackFile,
    type ModpackReport,
  } from "../modpackInspector";

  let report = $state<ModpackReport | null>(null);
  let error = $state("");
  let loading = $state(false);
  let search = $state("");
  let category = $state<string>("all");
  let copied = $state(false);

  async function handleFile(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    loading = true;
    error = "";
    try {
      report = await inspectModpackFile(file);
    } catch (e) {
      report = null;
      error = e instanceof Error ? e.message : String(e);
    } finally {
      loading = false;
    }
  }

  const filteredEntries = $derived.by(() => {
    if (!report) return [];
    const q = search.trim().toLowerCase();
    return report.entries.filter((entry) => {
      if (category !== "all" && entry.category !== category) return false;
      if (q && !entry.name.toLowerCase().includes(q) && !entry.path.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  });

  async function copyMarkdown() {
    if (!report) return;
    await navigator.clipboard.writeText(exportModpackMarkdown(report));
    copied = true;
    setTimeout(() => (copied = false), 2200);
  }
</script>

<section class="pack-tab">
  <div class="card uploader">
    <div>
      <h2>Inspector de Modpacks <code>.mrpack</code> (Modrinth) y <code>.zip</code> (CurseForge)</h2>
      <p class="sub">
        Descomprime el índice localmente en tu navegador para auditar mods, shaders, peso total y compatibilidad cliente/servidor.
      </p>
    </div>

    <label class="btn btn-primary">
      {loading ? "Analizando archivo..." : "Seleccionar .mrpack o .zip"}
      <input
        type="file"
        accept=".mrpack,.zip"
        hidden
        onchange={(e) => handleFile((e.currentTarget as HTMLInputElement).files)}
      />
    </label>
  </div>

  {#if error}
    <div class="card err-box">{error}</div>
  {/if}

  {#if report}
    <div class="card summary">
      <div class="sum-head">
        <div>
          <h3>{report.name} <span class="ver mono">v{report.version}</span></h3>
          {#if report.summary}
            <p class="sub">{report.summary}</p>
          {/if}
        </div>
        <button class="btn" onclick={copyMarkdown}>
          {copied ? "Tabla Markdown copiada" : "Exportar lista Markdown"}
        </button>
      </div>

      <div class="meta-grid">
        <div class="pill-stat">
          <span>Minecraft</span>
          <strong class="mono">{report.minecraftVersion}</strong>
        </div>
        <div class="pill-stat">
          <span>Loader</span>
          <strong>{report.loader}</strong>
        </div>
        <div class="pill-stat">
          <span>Archivos</span>
          <strong class="mono">{report.totalFiles}</strong>
        </div>
        <div class="pill-stat">
          <span>Peso descargas</span>
          <strong class="mono">
            {report.totalDownloadBytes ? formatBytes(report.totalDownloadBytes) : "No indicado"}
          </strong>
        </div>
        <div class="pill-stat">
          <span>Overrides</span>
          <strong class="mono">{report.overrideCount}</strong>
        </div>
      </div>
    </div>

    <div class="card table-card">
      <div class="controls">
        <input
          class="input"
          placeholder="Buscar mod, shader o archivo..."
          bind:value={search}
        />
        <select class="select" bind:value={category}>
          <option value="all">Todas las categorías</option>
          <option value="mod">Mods</option>
          <option value="shader">Shaders</option>
          <option value="resourcepack">Resource Packs</option>
          <option value="datapack">Datapacks</option>
          <option value="config">Configs</option>
          <option value="other">Otros</option>
        </select>
      </div>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Archivo</th>
              <th>Tipo</th>
              <th>Cliente</th>
              <th>Servidor</th>
              <th>Tamaño</th>
            </tr>
          </thead>
          <tbody>
            {#each filteredEntries as item}
              <tr>
                <td class="mono file-col" title={item.path}>{item.name}</td>
                <td><span class="badge badge-sky">{item.category}</span></td>
                <td>
                  <span
                    class="badge"
                    class:badge-emerald={item.clientSide === "required"}
                    class:badge-amber={item.clientSide === "optional"}
                    class:badge-red={item.clientSide === "unsupported"}
                  >
                    {item.clientSide}
                  </span>
                </td>
                <td>
                  <span
                    class="badge"
                    class:badge-emerald={item.serverSide === "required"}
                    class:badge-amber={item.serverSide === "optional"}
                    class:badge-red={item.serverSide === "unsupported"}
                  >
                    {item.serverSide}
                  </span>
                </td>
                <td class="mono">{item.sizeBytes ? formatBytes(item.sizeBytes) : "—"}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </div>
  {/if}
</section>

<style>
  .pack-tab {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .uploader {
    padding: 20px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    flex-wrap: wrap;
  }

  h2 {
    font-size: 1.02rem;
    font-weight: 700;
  }

  h2 code {
    color: #34d399;
    font-family: var(--font-mono);
  }

  .sub {
    font-size: 0.83rem;
    color: var(--text-secondary);
    margin-top: 3px;
  }

  .err-box {
    padding: 14px 16px;
    border-color: rgba(239, 68, 68, 0.45);
    color: #fca5a5;
    font-size: 0.86rem;
  }

  .summary {
    padding: 18px;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .sum-head {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 12px;
    flex-wrap: wrap;
  }

  .ver {
    font-size: 0.82rem;
    color: var(--text-muted);
    margin-left: 6px;
  }

  .meta-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
    gap: 10px;
  }

  .pill-stat {
    background: var(--bg-base);
    border: 1px solid var(--border-subtle);
    border-radius: 9px;
    padding: 10px 12px;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .pill-stat span {
    font-size: 0.72rem;
    text-transform: uppercase;
    color: var(--text-muted);
  }

  .table-card {
    padding: 16px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .controls {
    display: grid;
    grid-template-columns: 1fr 220px;
    gap: 10px;
  }

  @media (max-width: 640px) {
    .controls {
      grid-template-columns: 1fr;
    }
  }

  .table-wrap {
    overflow-x: auto;
    max-height: 440px;
    overflow-y: auto;
  }

  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.82rem;
  }

  th,
  td {
    text-align: left;
    padding: 9px 10px;
    border-bottom: 1px solid var(--border-subtle);
  }

  th {
    color: var(--text-muted);
    font-size: 0.74rem;
    text-transform: uppercase;
    position: sticky;
    top: 0;
    background: var(--bg-surface);
  }

  .file-col {
    max-width: 340px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
