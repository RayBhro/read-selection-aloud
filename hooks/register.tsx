import type { EngineInterface, Register } from 'claude-code'

// Speeds offered, as multiples of normal; Kokoro takes them directly.
const SPEEDS = [0.75, 1, 1.25, 1.5, 1.75, 2, 2.5]

// Kokoro (offline neural voice) lives in %USERPROFILE%\.claude\read-aloud:
// its own Python, model and speak.py, put there by setup.ps1. The folder is
// looked up the first time it reads.
let kokoro = ''
const VOICES = ['af_heart', 'af_bella', 'af_nicole', 'af_sarah', 'bf_emma', 'am_michael', 'am_fenrir', 'bm_george']

// The running speech, so the same control can stop it.
let current: AsyncIterator<unknown> | undefined
// The chosen speed, kept in memory so the right-click menu answers instantly
// (the menu opens without waiting for slow answers). Saved in $.store too.
let speedNow = 1
let voiceNow = 'af_heart'

function stopReading(): void {
  const it = current
  current = undefined
  void it?.return?.(undefined)
}

async function setSpeed($: EngineInterface, v: number): Promise<void> {
  speedNow = v
  await $.store.set('speed', v)
}

async function speak($: EngineInterface, text: string): Promise<void> {
  stopReading()
  const clean = text.replace(/[`*_#>|~]/g, ' ').replace(/\s+/g, ' ').trim()
  if (!clean) return
  const speed = speedNow
  if (!kokoro) {
    const { stdout } = await $.process.run(['cmd.exe', '/d', '/c', 'echo %USERPROFILE%'])
    kokoro = `${stdout.trim()}\\.claude\\read-aloud`
  }
  const child = $.process.spawn({
    argv: [`${kokoro}\\venv\\Scripts\\python.exe`, `${kokoro}\\speak.py`, voiceNow, String(speed)],
    input: clean,
  })
  const it = child[Symbol.asyncIterator]() as AsyncIterator<unknown>
  current = it
  $.ui.status(`🔊 Reading aloud at ${speed}×`)
  try {
    while (!(await it.next()).done) {
      /* wait for the voice to finish */
    }
  } catch {
    if (current === it) {
      $.ui.toast('Read aloud could not start the Kokoro voice. Run setup.ps1 from the mod first.')
    }
  }
  if (current === it) current = undefined
  if (current === undefined) $.ui.status(undefined)
}

export const register: Register = on => {
  // Right-click menu in the desktop app: read the highlighted text, stop, or change speed.
  on('ui.render', { component: 'ContextMenu' }, ($, e, next) => {
    const selected = e.props.selection?.text?.trim() ?? ''
    if (!selected && current === undefined) return next(e)

    const { Box, Button, Text } = $.ui.resolve(e)
    const speed = speedNow
    const nextSpeed = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]

    return (
      <Box flexDirection="column">
        {current !== undefined ? (
          <Button
            key="read-aloud-stop"
            onPress={() => {
              stopReading()
              $.ui.status(undefined)
            }}
          >
            ⏹ Stop reading
          </Button>
        ) : (
          <Button key="read-aloud-start" onPress={() => void speak($, selected)}>
            🔊 Read aloud <Text dimColor>{speed}×</Text>
          </Button>
        )}
        <Button
          key="read-aloud-speed"
          onPress={async () => {
            await setSpeed($, nextSpeed)
            $.ui.toast(`Read-aloud speed: ${nextSpeed}×`)
          }}
        >
          Reading speed {speed}× <Text dimColor>→ {nextSpeed}×</Text>
        </Button>
      </Box>
    )
  })

  // /read reads the current highlight, or stops if already reading.
  // /read-speed 1.5 sets the speed.
  on('session.start', async ($, e, next) => {
    const started = await next(e)
    const saved = Number(await $.store.get('speed'))
    if (SPEEDS.includes(saved)) speedNow = saved
    const savedVoice = String(await $.store.get('voice'))
    if (VOICES.includes(savedVoice)) voiceNow = savedVoice
    await $.command.register({
      name: 'read-voice',
      description: `Set read-aloud voice (${VOICES.join(', ')}).`,
      argumentHint: '<voice>',
    })
    await $.command.register({ name: 'read', description: 'Read the highlighted text aloud; run again to stop.' })
    await $.command.register({
      name: 'read-speed',
      description: `Set read-aloud speed (${SPEEDS.join(', ')}).`,
      argumentHint: '<speed>',
    })
    return started
  })

  on('command.run', { command: 'read' }, async ($, e) => {
    if (current !== undefined) {
      stopReading()
      $.ui.status(undefined)
      return { text: 'Stopped reading.' }
    }
    const sel = await $.ui.selection()
    if (!sel?.text.trim()) return { text: 'Highlight some text in a reply first.' }
    void speak($, sel.text)
    return { text: 'Reading the highlighted text aloud. Run /read again to stop.' }
  })

  on('command.run', { command: 'read-voice' }, async ($, e) => {
    const v = e.args.trim().toLowerCase()
    if (!VOICES.includes(v)) {
      return { text: `Current voice ${voiceNow}. Choose one of: ${VOICES.join(', ')}.` }
    }
    voiceNow = v
    await $.store.set('voice', v)
    return { text: `Read-aloud voice set to ${v}.` }
  })

  on('command.run', { command: 'read-speed' }, async ($, e) => {
    const v = Number(e.args.replace(/x$/i, '').trim())
    if (!SPEEDS.includes(v)) {
      return { text: `Current speed ${speedNow}×. Choose one of: ${SPEEDS.join(', ')}.` }
    }
    await setSpeed($, v)
    return { text: `Read-aloud speed set to ${v}×.` }
  })
}
