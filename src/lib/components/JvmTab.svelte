<script lang="ts">
  import {
    generateJvmFlags,
    type JavaMajor,
    type TargetType,
    type WorkloadProfile,
  } from "../jvmGenerator";

  let target = $state<TargetType>("client");
  let javaVersion = $state<JavaMajor>(21);
  let ramGb = $state(4);
  let profile = $state<WorkloadProfile>("light-mods");
  let preferZgc = $state(true);
  let copied = $state(false);

  const result = $derived(
    generateJvmFlags({
      target,
      javaVersion,
      ramGb,
      profile,
      preferZgc,
    }),
  );

  async function copyFlags() {
    await navigator.clipboard.writeText(result.commandLine);
    copied = true;
    setTimeout(() => (copied = false), 2200);
  }
</script>

<section class="jvm-tab">
  <div class="card config-card">
    <h2>Generador Inteligente de Flags JVM</h2>
    <p class="sub">
      Ajusta el Garbage Collector de Java para eliminar tirones de FPS en el cliente o caídas de TPS en tu servidor.
    </p>

    <div class="grid">
      <label>
        <span>¿Dónde los vas a usar?</span>
        <select class="select" bind:value={target}>
          <option value="client">Cliente (AmoraLauncher / Minecraft)</option>
          <option value="server">Servidor (AmoraServer / Paper / Purpur / Fabric)</option>
        </select>
      </label>

      <label>
        <span>Versión de Java</span>
        <select class="select" bind:value={javaVersion}>
          <option value={25}>Java 25 (Minecraft 26.x+)</option>
          <option value={21}>Java 21 (Minecraft 1.20.5 – 1.21.x)</option>
          <option value={17}>Java 17 (Minecraft 1.17 – 1.20.4)</option>
          <option value={8}>Java 8 (Minecraft 1.8.9 – 1.16.5)</option>
        </select>
      </label>

      <label>
        <span>Memoria RAM asignada: <strong class="mono">{ramGb} GB</strong></span>
        <input type="range" min="2" max="24" step="1" bind:value={ramGb} />
      </label>

      {#if target === "client"}
        <label>
          <span>Tipo de perfil</span>
          <select class="select" bind:value={profile}>
            <option value="vanilla">Vanilla / PvP / FPS altos</option>
            <option value="light-mods">Modpack ligero / Optimización</option>
            <option value="heavy-modpack">Modpack pesado + Shaders</option>
          </select>
        </label>
      {/if}
    </div>

    {#if javaVersion >= 21}
      <label class="chk">
        <input type="checkbox" bind:checked={preferZgc} />
        <span>
          <strong>Usar ZGC Generacional</strong> — Recomendado en Java 21/25 para micro-pausas menores a 1 ms
        </span>
      </label>
    {/if}
  </div>

  {#if result.warning}
    <div class="card warn-box">{result.warning}</div>
  {/if}

  <div class="card output-card">
    <div class="out-head">
      <div>
        <span class="badge badge-emerald">{result.presetName}</span>
        <h3>{target === "server" ? "Comando de inicio completo" : "Argumentos JVM listos para pegar"}</h3>
      </div>
      <button class="btn btn-primary" onclick={copyFlags}>
        {copied ? "Copiado al portapapeles" : "Copiar flags"}
      </button>
    </div>

    <pre class="code-box mono">{result.commandLine}</pre>

    <div class="explanations">
      {#each result.explanations as exp}
        <div class="exp-row">
          <code class="mono">{exp.flag}</code>
          <span>{exp.reason}</span>
        </div>
      {/each}
    </div>
  </div>
</section>

<style>
  .jvm-tab {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .config-card,
  .output-card {
    padding: 20px;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  h2 {
    font-size: 1.05rem;
    font-weight: 700;
  }

  .sub {
    font-size: 0.84rem;
    color: var(--text-secondary);
  }

  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    gap: 14px;
  }

  label {
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-size: 0.82rem;
    color: var(--text-secondary);
  }

  input[type="range"] {
    accent-color: var(--accent-emerald);
    margin-top: 8px;
  }

  .chk {
    flex-direction: row;
    align-items: center;
    gap: 10px;
    color: var(--text-primary);
    cursor: pointer;
    padding-top: 6px;
  }

  .chk input {
    width: 17px;
    height: 17px;
    accent-color: var(--accent-emerald);
  }

  .warn-box {
    padding: 13px 16px;
    border-color: rgba(245, 158, 11, 0.45);
    background: rgba(245, 158, 11, 0.08);
    color: #fcd34d;
    font-size: 0.85rem;
  }

  .out-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
  }

  .out-head h3 {
    margin-top: 6px;
    font-size: 0.98rem;
  }

  .code-box {
    background: var(--bg-base);
    border: 1px solid var(--border-subtle);
    border-radius: 9px;
    padding: 14px;
    font-size: 0.81rem;
    color: #6ee7b7;
    white-space: pre-wrap;
    word-break: break-word;
  }

  .explanations {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .exp-row {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 10px 12px;
    background: var(--bg-base);
    border-radius: 8px;
    border: 1px solid var(--border-subtle);
    font-size: 0.82rem;
  }

  .exp-row code {
    color: #7dd3fc;
    font-size: 0.78rem;
  }

  .exp-row span {
    color: var(--text-secondary);
  }
</style>
