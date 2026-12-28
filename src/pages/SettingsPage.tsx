import { useRef, useState } from 'react'
import { AlertTriangle, BookOpen, Download, Keyboard, Sparkles, Trash2, Upload, Volume2 } from 'lucide-react'
import { Modal } from '@/components/common/Modal'
import { usePageMeta } from '@/hooks/usePageMeta'
import { cn } from '@/lib/cn'
import { exportSaveJson, parseImportJson } from '@/lib/storage'
import { store, storageInfo, useSave } from '@/lib/store'
import { toast } from '@/components/progression/Toasts'

function Toggle({
  checked,
  onChange,
  label,
  description,
  icon,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  label: string
  description: string
  icon: React.ReactNode
}) {
  return (
    <label className="flex items-center gap-4 rounded-2xl bg-white/[0.03] border border-white/[0.06] px-4 py-3.5 cursor-pointer">
      <span className="size-10 rounded-xl bg-white/[0.06] flex items-center justify-center text-ink-200 shrink-0">{icon}</span>
      <span className="flex-1 min-w-0">
        <span className="block font-display font-semibold text-white">{label}</span>
        <span className="block text-sm text-ink-300">{description}</span>
      </span>
      <span className="relative inline-flex shrink-0">
        <input type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <span className="w-12 h-7 rounded-full bg-white/10 peer-checked:bg-gradient-to-r peer-checked:from-violet-500 peer-checked:to-cyan-500 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-cyan-400" />
        <span
          className={cn(
            'absolute top-1 left-1 size-5 rounded-full bg-white shadow transition-transform duration-300 ease-[var(--ease-spring)] [label:active_&]:scale-x-125',
            checked ? 'translate-x-5 origin-right' : 'origin-left',
          )}
        />
      </span>
    </label>
  )
}

export function SettingsPage() {
  usePageMeta({ title: 'Settings', description: 'Sound, motion, and data settings for Mindlands.', path: '/settings', noIndex: true })
  const save = useSave()
  const [confirmReset, setConfirmReset] = useState(false)
  const [importError, setImportError] = useState<string | null>(null)
  const [pendingImport, setPendingImport] = useState<ReturnType<typeof parseImportJson> | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const exportJson = () => {
    const blob = new Blob([exportSaveJson(save)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `mindlands-progress-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const onFile = async (file: File | undefined) => {
    setImportError(null)
    if (!file) return
    try {
      const text = await file.text()
      setPendingImport(parseImportJson(text))
    } catch (e) {
      setImportError(e instanceof Error ? e.message : 'Could not read that file.')
    } finally {
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  return (
    <div className="grid gap-6 max-w-3xl">
      <header>
        <div className="label">Settings</div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-white">Preferences & data</h1>
      </header>

      <section className="grid gap-2.5">
        <h2 className="label">Experience</h2>
        <Toggle
          checked={save.preferences.sound}
          onChange={(v) => store.setPreferences({ sound: v })}
          label="Sound effects"
          description="Short synthesised blips for taps, hits and unlocks. Off by default."
          icon={<Volume2 size={18} />}
        />
        <Toggle
          checked={save.preferences.reduceMotion}
          onChange={(v) => store.setPreferences({ reduceMotion: v })}
          label="Reduce motion"
          description="Minimises animations and disables confetti. Also follows your system setting automatically."
          icon={<Sparkles size={18} />}
        />
        <Toggle
          checked={save.preferences.skipSeenIntros}
          onChange={(v) => store.setPreferences({ skipSeenIntros: v })}
          label="Skip instructions for games I've played"
          description="Go straight to the countdown. A help button in the game always shows the rules again."
          icon={<BookOpen size={18} />}
        />
        <Toggle
          checked={save.preferences.showKeyboardHints}
          onChange={(v) => store.setPreferences({ showKeyboardHints: v })}
          label="Keyboard hints"
          description="Show keyboard shortcuts on game instruction screens (desktop only)."
          icon={<Keyboard size={18} />}
        />
      </section>

      <section className="card p-5 sm:p-6">
        <h2 className="label mb-1">Your data</h2>
        <p className="text-sm text-ink-300">
          Mindlands stores progress in this browser's local storage — nothing is sent to a server, and it won't sync between devices or browsers. Export a
          backup to move it yourself.
        </p>
        {!storageInfo.available && (
          <div className="mt-3 rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-sm text-amber-200 flex gap-2">
            <AlertTriangle size={16} className="shrink-0 mt-0.5" /> Local storage is unavailable (private mode or blocked). Progress will be lost when you close
            this tab.
          </div>
        )}
        {storageInfo.recovered && (
          <div className="mt-3 rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-sm text-amber-200 flex gap-2">
            <AlertTriangle size={16} className="shrink-0 mt-0.5" /> Your previous save could not be read and was reset. A copy of the raw data was kept in local
            storage.
          </div>
        )}
        <div className="mt-4 flex flex-wrap gap-2.5">
          <button type="button" className="btn-secondary" onClick={exportJson}>
            <Download size={16} /> Export JSON
          </button>
          <button type="button" className="btn-secondary" onClick={() => fileRef.current?.click()}>
            <Upload size={16} /> Import JSON
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="sr-only"
            onChange={(e) => onFile(e.target.files?.[0])}
            aria-label="Import progress file"
          />
          <button
            type="button"
            className="btn text-coral-300 border border-coral-400/30 bg-coral-400/10 hover:bg-coral-400/20"
            onClick={() => setConfirmReset(true)}
          >
            <Trash2 size={16} /> Reset progress
          </button>
        </div>
        {importError && <div className="mt-3 text-sm text-coral-300">{importError}</div>}
        <dl className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
          <div className="rounded-xl bg-white/[0.03] p-3">
            <dt className="text-ink-400 text-xs">Save created</dt>
            <dd className="text-white font-semibold">{new Date(save.createdAt).toLocaleDateString()}</dd>
          </div>
          <div className="rounded-xl bg-white/[0.03] p-3">
            <dt className="text-ink-400 text-xs">Total plays</dt>
            <dd className="text-white font-semibold">{save.stats.totalPlays}</dd>
          </div>
          <div className="rounded-xl bg-white/[0.03] p-3">
            <dt className="text-ink-400 text-xs">Total XP</dt>
            <dd className="text-white font-semibold">{save.stats.totalXp}</dd>
          </div>
          <div className="rounded-xl bg-white/[0.03] p-3">
            <dt className="text-ink-400 text-xs">Schema</dt>
            <dd className="text-white font-semibold">v{save.version}</dd>
          </div>
        </dl>
      </section>

      <Modal open={confirmReset} onClose={() => setConfirmReset(false)} title="Reset all progress?">
        <p className="text-ink-300 mb-6">
          This deletes your XP, levels, stars, achievements, daily history and game history from this browser. Preferences are kept. This cannot be undone —
          export a backup first if you want one.
        </p>
        <div className="grid grid-cols-2 gap-2.5">
          <button type="button" className="btn-secondary" onClick={() => setConfirmReset(false)}>
            Cancel
          </button>
          <button
            type="button"
            className="btn-coral"
            onClick={() => {
              store.reset()
              setConfirmReset(false)
              toast.push({ kind: 'info', title: 'Progress reset', body: 'Fresh start. Good luck!' })
            }}
          >
            Yes, reset
          </button>
        </div>
      </Modal>

      <Modal open={pendingImport !== null} onClose={() => setPendingImport(null)} title="Import this save?">
        {pendingImport && (
          <>
            <p className="text-ink-300 mb-4">This will replace your current progress with the imported file.</p>
            <ul className="text-sm text-ink-200 space-y-1 mb-6">
              <li>
                <span className="text-ink-400">Total XP:</span> {pendingImport.stats.totalXp}
              </li>
              <li>
                <span className="text-ink-400">Plays:</span> {pendingImport.stats.totalPlays}
              </li>
              <li>
                <span className="text-ink-400">Achievements:</span> {Object.keys(pendingImport.achievements).length}
              </li>
              <li>
                <span className="text-ink-400">Created:</span> {new Date(pendingImport.createdAt).toLocaleDateString()}
              </li>
            </ul>
            <div className="grid grid-cols-2 gap-2.5">
              <button type="button" className="btn-secondary" onClick={() => setPendingImport(null)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={() => {
                  store.replace(pendingImport)
                  setPendingImport(null)
                  toast.push({ kind: 'info', title: 'Import complete', body: 'Your progress has been restored.' })
                }}
              >
                Import
              </button>
            </div>
          </>
        )}
      </Modal>
    </div>
  )
}
