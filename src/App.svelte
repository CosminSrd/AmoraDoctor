<script lang="ts">
  import CrashTab from "./lib/components/CrashTab.svelte";
  import ModpackTab from "./lib/components/ModpackTab.svelte";
  import JvmTab from "./lib/components/JvmTab.svelte";
  import MotdTab from "./lib/components/MotdTab.svelte";
  import ToolsTab from "./lib/components/ToolsTab.svelte";

  type Tab = "crash" | "modpack" | "jvm" | "motd" | "tools";
  let activeTab = $state<Tab>("crash");
</script>

<div class="shell">
  <header class="topbar">
    <div class="brand">
      <div class="logo-mark" aria-hidden="true">+</div>
      <div>
        <h1>AmoraDoctor</h1>
        <p class="tagline">Diagnóstico Minecraft ultrarrápido · 100% local en tu navegador</p>
      </div>
    </div>

    <div class="meta-links">
      <span class="badge badge-emerald">Privacidad Total · Sin servidor</span>
      <a href="https://cosminsrd.github.io/AmoraHub/" target="_blank" rel="noreferrer">AmoraHub</a>
      <a href="https://github.com/CosminSrd/AmoraLauncher" target="_blank" rel="noreferrer">AmoraLauncher</a>
      <a href="https://github.com/CosminSrd/AmoraServer" target="_blank" rel="noreferrer">AmoraServer</a>
    </div>
  </header>

  <nav class="tabs" aria-label="Herramientas de AmoraDoctor">
    <button
      class="tab-btn"
      class:active={activeTab === "crash"}
      onclick={() => (activeTab = "crash")}
    >
      Crashes y Logs
    </button>
    <button
      class="tab-btn"
      class:active={activeTab === "modpack"}
      onclick={() => (activeTab = "modpack")}
    >
      Modpacks .mrpack
    </button>
    <button
      class="tab-btn"
      class:active={activeTab === "jvm"}
      onclick={() => (activeTab = "jvm")}
    >
      Flags JVM
    </button>
    <button
      class="tab-btn"
      class:active={activeTab === "motd"}
      onclick={() => (activeTab = "motd")}
    >
      Diseñador MOTD
    </button>
    <button
      class="tab-btn"
      class:active={activeTab === "tools"}
      onclick={() => (activeTab = "tools")}
    >
      Calculadoras
    </button>
  </nav>

  <main class="content">
    {#if activeTab === "crash"}
      <CrashTab />
    {:else if activeTab === "modpack"}
      <ModpackTab />
    {:else if activeTab === "jvm"}
      <JvmTab />
    {:else if activeTab === "motd"}
      <MotdTab />
    {:else}
      <ToolsTab />
    {/if}
  </main>

  <footer class="footer">
    <span>Ecosistema <strong>Amora</strong> · Todo el análisis ocurre en tu dispositivo con Web APIs nativas.</span>
    <a href="https://github.com/CosminSrd/AmoraDoctor" target="_blank" rel="noreferrer">Código abierto en GitHub</a>
  </footer>
</div>

<style>
  .shell {
    max-width: 1120px;
    margin: 0 auto;
    padding: 24px 20px 44px;
    display: flex;
    flex-direction: column;
    gap: 20px;
  }

  .topbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    flex-wrap: wrap;
  }

  .brand {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .logo-mark {
    width: 42px;
    height: 42px;
    border-radius: 11px;
    background: linear-gradient(135deg, #10b981, #059669);
    color: #03150e;
    font-size: 1.65rem;
    font-weight: 900;
    display: grid;
    place-items: center;
    box-shadow: 0 0 24px rgba(16, 185, 129, 0.25);
  }

  h1 {
    font-size: 1.35rem;
    font-weight: 800;
    letter-spacing: -0.02em;
  }

  .tagline {
    font-size: 0.82rem;
    color: var(--text-secondary);
  }

  .meta-links {
    display: flex;
    align-items: center;
    gap: 14px;
    flex-wrap: wrap;
  }

  .meta-links a {
    color: var(--text-secondary);
    text-decoration: none;
    font-size: 0.83rem;
    font-weight: 600;
  }

  .meta-links a:hover {
    color: var(--text-primary);
  }

  .tabs {
    display: flex;
    gap: 8px;
    background: var(--bg-surface);
    padding: 6px;
    border-radius: 12px;
    border: 1px solid var(--border-subtle);
    flex-wrap: wrap;
  }

  .tab-btn {
    flex: 1 1 200px;
    padding: 10px 14px;
    border: none;
    border-radius: 8px;
    background: transparent;
    color: var(--text-secondary);
    font-size: 0.88rem;
    font-weight: 600;
    cursor: pointer;
    transition: background 0.15s ease, color 0.15s ease;
  }

  .tab-btn:hover {
    color: var(--text-primary);
    background: rgba(255, 255, 255, 0.04);
  }

  .tab-btn.active {
    background: var(--accent-emerald-soft);
    color: #34d399;
  }

  .content {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .footer {
    margin-top: 12px;
    padding-top: 16px;
    border-top: 1px solid var(--border-subtle);
    display: flex;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
    font-size: 0.8rem;
    color: var(--text-muted);
  }

  .footer a {
    color: var(--text-secondary);
    text-decoration: none;
  }
</style>
