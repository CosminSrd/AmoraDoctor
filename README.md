# AmoraDoctor

Herramienta web ultrarrápida y **100% privada (client-side)** para diagnosticar crashes de Minecraft, inspeccionar modpacks `.mrpack` / `.zip` y generar flags JVM óptimos para cliente y servidor.

Parte del ecosistema **Amora** junto a [AmoraLauncher](https://github.com/CosminSrd/AmoraLauncher) y [AmoraServer](https://github.com/CosminSrd/AmoraServer).

## Funciones

- **Analizador de Crashes y Logs** (`crash-report-*.txt`, `latest.log`, `hs_err_pid*.log`):
  - Detecta automáticamente incompatibilidades de Java (incluyendo bytecode 69 / Java 25 para MC 26.x), `OutOfMemoryError`, dependencias faltantes de Fabric/Forge/NeoForge, conflictos de Mixin, mezcla de mods Fabric+Forge, errores OpenGL/GPU, `Ticking Entity` con coordenadas, `ServerHangWatchdog` y más.
  - Filtra líneas `[ERROR]`, `[FATAL]` y `[WARN]` colapsando repetidas.
  - Botón de 1 clic para copiar un diagnóstico limpio en Markdown para Discord.
- **Inspector de Modpacks (`.mrpack` y `.zip` de CurseForge)**:
  - Descomprime el archivo en tu navegador usando `fflate`, muestra versión de MC, loader, peso total, overrides y tabla buscable por categoría y soporte cliente/servidor.
- **Generador Inteligente de Flags JVM**:
  - Genera presets optimizados (**Generational ZGC**, **Aikar's Flags**, **G1GC**) para Java 8, 17, 21 y 25 con explicación clara en español.

## Desarrollo local

```bash
pnpm install
pnpm dev
```

## Build estático

```bash
pnpm check && pnpm build
```
