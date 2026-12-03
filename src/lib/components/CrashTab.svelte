<script lang="ts">
  import {
    analyzeCrashLog,
    SAMPLE_CRASH_LOG,
    type CrashAnalysisReport,
  } from "../crashAnalyzer";

  let rawText = $state("");
  let report = $state<CrashAnalysisReport | null>(null);
  let fileName = $state("");
  let dragOver = $state(false);
  let copied = $state(false);
  let logFilter = $state<"ALL" | "ERROR" | "WARN">("ALL");

  function runAnalysis() {
    if (!rawText.trim()) {
      report = null;
      return;
    }
    report = analyzeCrashLog(rawText);
  }

  async function handleFiles(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    fileName = file.name;
    rawText = await file.text();
    runAnalysis();
  }

  function handleDrop(e: DragEvent) {
    e.preventDefault();
    dragOver = false;
    handleFiles(e.dataTransfer?.files ?? null);
  }

  function loadSample() {
    fileName = "crash-2026-12-03_sample.txt";
    rawText = SAMPLE_CRASH_LOG;
    runAnalysis();
  }

  async function copyDiscordSummary() {
    if (!report) return;
    await navigator.clipboard.writeText(report.markdownSummary);
    copied = true;
    setTimeout(() => (copied = false), 2200);
  }

  const visibleLogs = $derived.by(() => {
    if (!report) return [];
    if (logFilter === "ALL") return report.filteredLogs;
    if (logFilter === "ERROR") {
      return report.filteredLogs.filter((l) => l.level === "ERROR" || l.level === "FATAL");
    }
    return report.filteredLogs.filter((l) => l.level === "WARN");
  });
</script>

<section class="crash-tab">
  <div
    class="dropzone card"
    class:dragover={dragOver}
    role="region"
    aria-label="Subir o pegar crash report"
    ondragover={(e) => {
      e.preventDefault();
      dragOver = true;
    }}
    ondragleave={() => (dragOver = false)}
    ondrop={handleDrop}
  >
    <div class="drop-header">
      <div>
        <h2>Arrastra un <code>crash-report.txt</code>, <code>latest.log</code> o <code>hs_err_pid.log</code></h2>
        <p class="sub">
          Todo se analiza en tu CPU en milisegundos. Ningún archivo sale de tu equipo.
        </p>
      </div>
      <div class="drop-actions">
        <label class="btn">
          Elegir archivo
          <input
            type="file"
            accept=".txt,.log,.crash"
            hidden
            onchange={(e) => handleFiles((e.currentTarget as HTMLInputElement).files)}
          />
        </label>
        <button class="btn" onclick={loadSample}>Probar ejemplo</button>
        {#if rawText}
          <button
            class="btn"
            onclick={() => {
              rawText = "";
              fileName = "";
              report = null;
            }}
          >
            Limpiar
          </button>
        {/if}
      </div>
    </div>

    <textarea
      class="textarea mono"
      rows="6"
      placeholder="O pega aquí directamente tu crash-report o latest.log..."
      bind:value={rawText}
      oninput={runAnalysis}
    ></textarea>

    {#if fileName}
      <div class="file-pill">Archivo cargado: <span class="mono">{fileName}</span></div>
    {/if}
  </div>

  {#if report}
    <div class="meta-grid">
      <div class="card stat">
        <span class="k">Minecraft</span>
        <strong class="v mono">{report.metadata.minecraftVersion ?? "Desconocida"}</strong>
      </div>
      <div class="card stat">
        <span class="k">Loader</span>
        <strong class="v">{report.metadata.loader ?? "Desconocido"}</strong>
      </div>
      <div class="card stat">
        <span class="k">Java</span>
        <strong class="v mono">{report.metadata.javaVersion ?? "Desconocido"}</strong>
      </div>
      <div class="card stat">
        <span class="k">RAM / Líneas</span>
        <strong class="v mono">
          {report.metadata.allocatedRam ?? "N/A"} · {report.metadata.lineCount} ln
        </strong>
      </div>
    </div>

    {#if report.metadata.suspectedMods.length > 0}
      <div class="card mods-box">
        <span class="k">Mods mencionados en el error:</span>
        <div class="chips">
          {#each report.metadata.suspectedMods as mod}
            <span class="badge badge-amber mono">{mod}</span>
          {/each}
        </div>
      </div>
    {/if}

    <div class="findings-header">
      <h3>Diagnóstico ({report.findings.length})</h3>
      <button class="btn btn-primary" onclick={copyDiscordSummary}>
        {copied ? "Copiado para Discord" : "Copiar diagnóstico para Discord"}
      </button>
    </div>

    <div class="findings">
      {#each report.findings as item (item.id)}
        <article class="card finding" class:critical={item.severity === "critical"} class:warning={item.severity === "warning"}>
          <div class="finding-top">
            <span
              class="badge"
              class:badge-red={item.severity === "critical"}
              class:badge-amber={item.severity === "warning"}
              class:badge-sky={item.severity === "info"}
            >
              {item.severity === "critical" ? "CRÍTICO" : item.severity === "warning" ? "AVISO" : "INFO"}
            </span>
            <h4>{item.title}</h4>
          </div>
          <p class="explain">{item.explanation}</p>
          <ul class="solutions">
            {#each item.solution as step}
              <li>{step}</li>
            {/each}
          </ul>
          {#if item.evidence}
            <pre class="evidence mono">{item.evidence}</pre>
          {/if}
        </article>
      {/each}
    </div>

    {#if report.filteredLogs.length > 0}
      <div class="card log-panel">
        <div class="log-head">
          <h4>Líneas relevantes del log ({visibleLogs.length})</h4>
          <div class="filter-pills">
            <button class="pill" class:active={logFilter === "ALL"} onclick={() => (logFilter = "ALL")}>
              Todas ({report.filteredLogs.length})
            </button>
            <button class="pill" class:active={logFilter === "ERROR"} onclick={() => (logFilter = "ERROR")}>
              Errores ({report.metadata.errorLines})
            </button>
            <button class="pill" class:active={logFilter === "WARN"} onclick={() => (logFilter = "WARN")}>
              Avisos ({report.metadata.warnLines})
            </button>
          </div>
        </div>

        <div class="log-list mono">
          {#each visibleLogs as row}
            <div class="log-row" class:err={row.level !== "WARN"} class:warn={row.level === "WARN"}>
              <span class="ln">L{row.lineNumber}</span>
              <span class="txt">{row.text}</span>
              {#if row.repeatCount > 1}
                <span class="rep">×{row.repeatCount}</span>
              {/if}
            </div>
          {/each}
        </div>
      </div>
    {/if}
  {/if}
</section>

<style>
  .crash-tab {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .dropzone {
    padding: 18px;
    display: flex;
    flex-direction: column;
    gap: 14px;
    border-style: dashed;
    border-width: 1.5px;
    transition: border-color 0.15s ease, background 0.15s ease;
  }

  .dropzone.dragover {
    border-color: var(--accent-emerald);
    background: rgba(16, 185, 129, 0.08);
  }

  .drop-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 12px;
    flex-wrap: wrap;
  }

  h2 {
    font-size: 1.02rem;
    font-weight: 700;
  }

  h2 code {
    color: #34d399;
    font-family: var(--font-mono);
    font-size: 0.92rem;
  }

  .sub {
    font-size: 0.83rem;
    color: var(--text-secondary);
    margin-top: 2px;
  }

  .drop-actions {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
  }

  .file-pill {
    font-size: 0.8rem;
    color: var(--text-secondary);
  }

  .meta-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
    gap: 12px;
  }

  .stat {
    padding: 14px 16px;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .k {
    font-size: 0.75rem;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: var(--text-muted);
  }

  .v {
    font-size: 0.95rem;
    color: var(--text-primary);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .mods-box {
    padding: 14px 16px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .chips {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
  }

  .findings-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
  }

  .findings {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .finding {
    padding: 16px 18px;
    display: flex;
    flex-direction: column;
    gap: 10px;
    border-left: 3px solid var(--accent-sky);
  }

  .finding.critical {
    border-left-color: var(--accent-red);
  }

  .finding.warning {
    border-left-color: var(--accent-amber);
  }

  .finding-top {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
  }

  .finding-top h4 {
    font-size: 1rem;
    font-weight: 700;
  }

  .explain {
    font-size: 0.88rem;
    color: var(--text-secondary);
  }

  .solutions {
    padding-left: 18px;
    font-size: 0.86rem;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .evidence {
    background: var(--bg-base);
    border: 1px solid var(--border-subtle);
    border-radius: 8px;
    padding: 10px 12px;
    font-size: 0.77rem;
    color: #fca5a5;
    overflow-x: auto;
    white-space: pre-wrap;
    word-break: break-word;
  }

  .log-panel {
    padding: 16px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .log-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
  }

  .filter-pills {
    display: flex;
    gap: 6px;
  }

  .pill {
    background: var(--bg-base);
    color: var(--text-secondary);
    border: 1px solid var(--border-subtle);
    border-radius: 999px;
    padding: 4px 11px;
    font-size: 0.76rem;
    font-weight: 600;
    cursor: pointer;
  }

  .pill.active {
    background: var(--accent-emerald-soft);
    color: #34d399;
    border-color: rgba(16, 185, 129, 0.35);
  }

  .log-list {
    max-height: 320px;
    overflow-y: auto;
    background: var(--bg-base);
    border: 1px solid var(--border-subtle);
    border-radius: 8px;
    padding: 8px;
    font-size: 0.76rem;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .log-row {
    display: flex;
    gap: 8px;
    align-items: baseline;
    padding: 3px 6px;
    border-radius: 5px;
  }

  .log-row.err {
    color: #fca5a5;
    background: rgba(239, 68, 68, 0.08);
  }

  .log-row.warn {
    color: #fcd34d;
    background: rgba(245, 158, 11, 0.07);
  }

  .ln {
    color: var(--text-muted);
    min-width: 44px;
    flex-shrink: 0;
  }

  .txt {
    word-break: break-word;
    flex: 1;
  }

  .rep {
    background: rgba(255, 255, 255, 0.12);
    color: var(--text-primary);
    border-radius: 999px;
    padding: 1px 7px;
    font-size: 0.7rem;
  }
</style>
