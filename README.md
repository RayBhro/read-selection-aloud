# Read Selection Aloud — a Claude mod

A mod for the Claude desktop app (Code tab) on Windows that reads the text you highlight in a reply aloud, using the natural-sounding [Kokoro](https://github.com/hexgrad/kokoro) voice, fully offline.

- Highlight text in a reply, right-click it and choose **🔊 Read aloud**. Right-click again for **⏹ Stop reading**.
- **Reading speed** in the same menu steps through 0.75× to 2.5×, or type `/read-speed 1.5`.
- `/read-voice` picks a voice: `af_heart` (default), `af_bella`, `af_nicole`, `af_sarah`, `bf_emma`, `am_michael`, `am_fenrir`, `bm_george`.
- Your speed and voice are remembered.

## Install

**1. Install the Kokoro voice (once).** Needs Python 3.10–3.13 with the `py` launcher. In PowerShell:

```powershell
irm https://raw.githubusercontent.com/RayBhro/read-selection-aloud/main/setup.ps1 | iex
```

This puts a private Python environment, the Kokoro package and the voice model (about 155 MB) in `%USERPROFILE%\.claude\read-aloud`, then says "Read aloud is ready."

**2. Install the mod.** At the prompt of a Claude Code terminal session:

```
/plugin install read-aloud --marketplace RayBhro/read-selection-aloud
```

Answer `y` to add the marketplace, then pick a scope (user scope makes it load in every session, including the desktop app's Code tab).

From a shell:

```powershell
claude plugin install read-aloud --marketplace RayBhro/read-selection-aloud
```

In the desktop app, where `/plugin` does not run: click **+** next to the prompt box, then **Plugins**, **Add marketplace** with `RayBhro/read-selection-aloud`, then **Add plugin**.

## Credits

Voice: Kokoro-82M (Apache 2.0) via [kokoro-onnx](https://github.com/thewh1teagle/kokoro-onnx) (MIT).
