<script lang="ts">
  interface ColorDef {
    code: string;
    name: string;
    hex: string;
  }

  const COLORS: ColorDef[] = [
    { code: "0", name: "Negro", hex: "#000000" },
    { code: "1", name: "Azul oscuro", hex: "#0000AA" },
    { code: "2", name: "Verde oscuro", hex: "#00AA00" },
    { code: "3", name: "Aguamarina", hex: "#00AAAA" },
    { code: "4", name: "Rojo oscuro", hex: "#AA0000" },
    { code: "5", name: "Púrpura", hex: "#AA00AA" },
    { code: "6", name: "Oro", hex: "#FFAA00" },
    { code: "7", name: "Gris", hex: "#AAAAAA" },
    { code: "8", name: "Gris oscuro", hex: "#555555" },
    { code: "9", name: "Azul", hex: "#5555FF" },
    { code: "a", name: "Verde", hex: "#55FF55" },
    { code: "b", name: "Cian", hex: "#55FFFF" },
    { code: "c", name: "Rojo", hex: "#FF5555" },
    { code: "d", name: "Rosa", hex: "#FF55FF" },
    { code: "e", name: "Amarillo", hex: "#FFFF55" },
    { code: "f", name: "Blanco", hex: "#FFFFFF" },
  ];

  const COLOR_MAP = Object.fromEntries(COLORS.map((c) => [c.code, c.hex]));

  let line1 = $state("§a§lAmoraServer §8| §fSurvival 1.21.4");
  let line2 = $state("§7Sin lag · §b20 TPS §7· §e¡Entra con tus amigos!");
  let activeLine = $state<1 | 2>(1);
  let copiedKind = $state("");

  interface Span {
    text: string;
    color: string;
    bold: boolean;
    italic: boolean;
    underline: boolean;
  }

  function parseMcLine(raw: string): Span[] {
    const spans: Span[] = [];
    let color = "#AAAAAA";
    let bold = false;
    let italic = false;
    let underline = false;
    let buf = "";

    const flush = () => {
      if (buf) {
        spans.push({ text: buf, color, bold, italic, underline });
        buf = "";
      }
    };

    for (let i = 0; i < raw.length; i++) {
      if ((raw[i] === "§" || raw[i] === "&") && i + 1 < raw.length) {
        const code = raw[i + 1].toLowerCase();
        if (COLOR_MAP[code]) {
          flush();
          color = COLOR_MAP[code];
          bold = false;
          italic = false;
          underline = false;
          i++;
          continue;
        }
        if (code === "l") {
          flush();
          bold = true;
          i++;
          continue;
        }
        if (code === "o") {
          flush();
          italic = true;
          i++;
          continue;
        }
        if (code === "n") {
          flush();
          underline = true;
          i++;
          continue;
        }
        if (code === "r") {
          flush();
          color = "#AAAAAA";
          bold = false;
          italic = false;
          underline = false;
          i++;
          continue;
        }
      }
      buf += raw[i];
    }
    flush();
    return spans;
  }

  function insertCode(code: string) {
    const token = `§${code}`;
    if (activeLine === 1) line1 += token;
    else line2 += token;
  }

  const propertiesOutput = $derived(
    `motd=${`${line1}\\n${line2}`.replace(/§/g, "\\u00A7").replace(/&([0-9a-flnor])/gi, "\\u00A7$1")}`,
  );

  const rawOutput = $derived(`${line1}\n${line2}`);

  async function copy(text: string, kind: string) {
    await navigator.clipboard.writeText(text);
    copiedKind = kind;
    setTimeout(() => (copiedKind = ""), 2000);
  }
</script>

<section class="motd-tab">
  <div class="card preview-card">
    <span class="k">Vista previa real en la lista de servidores de Minecraft</span>
    <div class="mc-row">
      <div class="mc-icon">AS</div>
      <div class="mc-body">
        <div class="mc-top">
          <strong>Mi Servidor Amora</strong>
          <span class="mc-players mono">12/20 ▂▄▆█</span>
        </div>
        <div class="mc-line mono">
          {#each parseMcLine(line1) as sp}
            <span
              style="color:{sp.color}; font-weight:{sp.bold ? 700 : 400}; font-style:{sp.italic ? 'italic' : 'normal'}; text-decoration:{sp.underline ? 'underline' : 'none'};"
            >{sp.text}</span>
          {/each}
        </div>
        <div class="mc-line mono">
          {#each parseMcLine(line2) as sp}
            <span
              style="color:{sp.color}; font-weight:{sp.bold ? 700 : 400}; font-style:{sp.italic ? 'italic' : 'normal'}; text-decoration:{sp.underline ? 'underline' : 'none'};"
            >{sp.text}</span>
          {/each}
        </div>
      </div>
    </div>
  </div>

  <div class="card editor-card">
    <div class="palette">
      {#each COLORS as c (c.code)}
        <button
          type="button"
          class="swatch"
          title={`${c.name} (§${c.code})`}
          style="background:{c.hex};"
          onclick={() => insertCode(c.code)}
        ></button>
      {/each}
      <button type="button" class="btn fmt" onclick={() => insertCode("l")}><strong>B</strong></button>
      <button type="button" class="btn fmt" onclick={() => insertCode("o")}><em>I</em></button>
      <button type="button" class="btn fmt" onclick={() => insertCode("n")}><u>U</u></button>
      <button type="button" class="btn fmt" onclick={() => insertCode("r")}>Reset</button>
    </div>

    <label>
      <span>Línea 1</span>
      <input
        class="input mono"
        bind:value={line1}
        onfocus={() => (activeLine = 1)}
      />
    </label>

    <label>
      <span>Línea 2</span>
      <input
        class="input mono"
        bind:value={line2}
        onfocus={() => (activeLine = 2)}
      />
    </label>

    <div class="out-box">
      <div class="out-head">
        <span class="k">Listo para server.properties (AmoraServer)</span>
        <div class="out-btns">
          <button type="button" class="btn btn-primary" onclick={() => copy(propertiesOutput, "props")}>
            {copiedKind === "props" ? "Copiado" : "Copiar server.properties"}
          </button>
          <button type="button" class="btn" onclick={() => copy(rawOutput, "raw")}>
            {copiedKind === "raw" ? "Copiado" : "Copiar texto §"}
          </button>
        </div>
      </div>
      <pre class="code mono">{propertiesOutput}</pre>
    </div>
  </div>
</section>

<style>
  .motd-tab {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .preview-card,
  .editor-card {
    padding: 18px 20px;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .k {
    font-size: 0.74rem;
    text-transform: uppercase;
    color: var(--text-muted);
    letter-spacing: 0.04em;
  }

  .mc-row {
    background: #141414;
    border: 2px solid #2a2a2a;
    border-radius: 10px;
    padding: 12px 14px;
    display: flex;
    gap: 14px;
    align-items: center;
  }

  .mc-icon {
    width: 64px;
    height: 64px;
    border-radius: 6px;
    background: linear-gradient(135deg, #10b981, #059669);
    color: #03150e;
    font-weight: 900;
    font-size: 1.4rem;
    display: grid;
    place-items: center;
    flex-shrink: 0;
  }

  .mc-body {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 3px;
  }

  .mc-top {
    display: flex;
    justify-content: space-between;
    font-size: 0.92rem;
  }

  .mc-players {
    color: #aaaaaa;
    font-size: 0.82rem;
  }

  .mc-line {
    font-size: 0.88rem;
    min-height: 1.3em;
    white-space: pre-wrap;
  }

  .palette {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
    align-items: center;
  }

  .swatch {
    width: 24px;
    height: 24px;
    border-radius: 6px;
    border: 1px solid rgba(255, 255, 255, 0.25);
    cursor: pointer;
  }

  .fmt {
    padding: 4px 10px;
    font-size: 0.78rem;
  }

  label {
    display: flex;
    flex-direction: column;
    gap: 5px;
    font-size: 0.82rem;
    color: var(--text-secondary);
  }

  .out-box {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding-top: 8px;
    border-top: 1px solid var(--border-subtle);
  }

  .out-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
  }

  .out-btns {
    display: flex;
    gap: 8px;
  }

  .code {
    background: var(--bg-base);
    border: 1px solid var(--border-subtle);
    border-radius: 8px;
    padding: 12px;
    font-size: 0.8rem;
    color: #6ee7b7;
    overflow-x: auto;
  }
</style>
