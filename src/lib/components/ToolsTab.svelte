<script lang="ts">
  // Overworld <-> Nether calculator
  let owX = $state(800);
  let owZ = $state(-400);
  let netX = $state(100);
  let netZ = $state(-50);

  function fromOverworld() {
    netX = Math.floor(owX / 8);
    netZ = Math.floor(owZ / 8);
  }

  function fromNether() {
    owX = Math.floor(netX * 8);
    owZ = Math.floor(netZ * 8);
  }

  // Blocks -> Stacks / Shulkers / Double Chests calculator
  let totalBlocks = $state(3456);
  let stackSize = $state<64 | 16>(64);

  const storageBreakdown = $derived.by(() => {
    const n = Math.max(0, Math.floor(Number(totalBlocks) || 0));
    const perShulker = 27 * stackSize;
    const perDoubleChest = 54 * stackSize;

    const doubleChests = Math.floor(n / perDoubleChest);
    const remAfterDc = n % perDoubleChest;
    const shulkers = Math.floor(remAfterDc / perShulker);
    const remAfterSh = remAfterDc % perShulker;
    const stacks = Math.floor(remAfterSh / stackSize);
    const items = remAfterSh % stackSize;

    return {
      totalShulkers: (n / perShulker).toFixed(2),
      totalStacks: (n / stackSize).toFixed(1),
      doubleChests,
      shulkers,
      stacks,
      items,
    };
  });
</script>

<section class="tools-tab">
  <article class="card tool-card">
    <h2>Conversor de Portales Overworld ↔ Nether (1:8)</h2>
    <p class="sub">Enlaza tus portales sin perderte: edita cualquier lado y se recalcula al instante.</p>

    <div class="dual-grid">
      <div class="dim-box">
        <span class="badge badge-emerald">Overworld</span>
        <div class="coord-row">
          <label>
            <span>X</span>
            <input class="input mono" type="number" bind:value={owX} oninput={fromOverworld} />
          </label>
          <label>
            <span>Z</span>
            <input class="input mono" type="number" bind:value={owZ} oninput={fromOverworld} />
          </label>
        </div>
        <div class="chunk-hint mono">
          Chunk: ({Math.floor(owX / 16)}, {Math.floor(owZ / 16)})
        </div>
      </div>

      <div class="dim-box">
        <span class="badge badge-red">Nether</span>
        <div class="coord-row">
          <label>
            <span>X</span>
            <input class="input mono" type="number" bind:value={netX} oninput={fromNether} />
          </label>
          <label>
            <span>Z</span>
            <input class="input mono" type="number" bind:value={netZ} oninput={fromNether} />
          </label>
        </div>
        <div class="chunk-hint mono">
          Chunk: ({Math.floor(netX / 16)}, {Math.floor(netZ / 16)})
        </div>
      </div>
    </div>
  </article>

  <article class="card tool-card">
    <h2>Calculadora de Bloques, Stacks y Shulkers</h2>
    <p class="sub">Calcula exactamente cuántos cofres dobles, cajas de Shulker y stacks ocupa tu proyecto.</p>

    <div class="calc-inputs">
      <label>
        <span>Cantidad total de bloques / ítems</span>
        <input class="input mono" type="number" min="0" bind:value={totalBlocks} />
      </label>
      <label>
        <span>Tamaño de stack</span>
        <select class="select" bind:value={stackSize}>
          <option value={64}>64 ítems (bloques normales)</option>
          <option value={16}>16 ítems (perlas, huevos, nieve)</option>
        </select>
      </label>
    </div>

    <div class="result-grid">
      <div class="res-box">
        <span>Cofres dobles</span>
        <strong class="mono">{storageBreakdown.doubleChests}</strong>
      </div>
      <div class="res-box">
        <span>Shulkers extra</span>
        <strong class="mono">{storageBreakdown.shulkers}</strong>
      </div>
      <div class="res-box">
        <span>Stacks extra</span>
        <strong class="mono">{storageBreakdown.stacks}</strong>
      </div>
      <div class="res-box">
        <span>Ítems sueltos</span>
        <strong class="mono">{storageBreakdown.items}</strong>
      </div>
    </div>

    <p class="sub mono">
      Equivalente total: {storageBreakdown.totalStacks} stacks · {storageBreakdown.totalShulkers} cajas de Shulker
    </p>
  </article>
</section>

<style>
  .tools-tab {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .tool-card {
    padding: 20px;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  h2 {
    font-size: 1.04rem;
    font-weight: 700;
  }

  .sub {
    font-size: 0.83rem;
    color: var(--text-secondary);
  }

  .dual-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
    gap: 14px;
  }

  .dim-box {
    background: var(--bg-base);
    border: 1px solid var(--border-subtle);
    border-radius: 10px;
    padding: 14px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .coord-row,
  .calc-inputs {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }

  label {
    display: flex;
    flex-direction: column;
    gap: 5px;
    font-size: 0.8rem;
    color: var(--text-secondary);
  }

  .chunk-hint {
    font-size: 0.76rem;
    color: var(--text-muted);
  }

  .result-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
    gap: 10px;
  }

  .res-box {
    background: var(--bg-base);
    border: 1px solid var(--border-subtle);
    border-radius: 10px;
    padding: 12px 14px;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .res-box span {
    font-size: 0.74rem;
    color: var(--text-muted);
    text-transform: uppercase;
  }

  .res-box strong {
    font-size: 1.3rem;
    color: #34d399;
  }
</style>
