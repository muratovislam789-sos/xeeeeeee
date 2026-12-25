import { tr } from '@/i18n'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Sun, Moon, Monitor, Check } from 'lucide-react'

const key = 'astarent.theme'
const choices = {
  system: { label: 'Как в системе', icon: Monitor },
  light: { label: 'Светлая', icon: Sun },
  dark: { label: 'Тёмная', icon: Moon },
}
type Mode = keyof typeof choices
function readMode(): Mode {
  try {
    const saved = localStorage.getItem(key)
    if (saved === 'light' || saved === 'dark') return saved
  } catch {
    /* Private browsing may block storage. */
  }
  return 'system'
}

export default function ThemePicker() {
  const [mode, setMode] = useState(readMode)
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const Icon = choices[mode].icon

  useLayoutEffect(() => {
    const system = window.matchMedia?.('(prefers-color-scheme: dark)')
    const apply = () => {
      const dark = mode === 'dark' || (mode === 'system' && system?.matches)
      const palette = dark ? 'dark' : 'light'
      document.documentElement.dataset.theme = palette
      document.documentElement.style.colorScheme = palette
      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute('content', dark ? '#0d1421' : '#f5f7fb')
    }
    apply()
    if (mode !== 'system') return
    system?.addEventListener?.('change', apply)
    return () => system?.removeEventListener?.('change', apply)
  }, [mode])

  useEffect(() => {
    function sync(event: StorageEvent) {
      if (event.key === key || event.key === null) setMode(readMode())
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])

  useEffect(() => {
    if (!open) return
    function outside(event: PointerEvent) {
      if (!box.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open])

  function close() {
    setOpen(false)
    trigger.current?.focus()
  }

  function select(choice: Mode) {
    setMode(choice)
    try {
      localStorage.setItem(key, choice)
    } catch {
      /* Keep the session preference. */
    }
    close()
  }

  return (
    <div
      className="relative"
      ref={box}
      onKeyDown={(e) => {
        if (open && e.key === 'Escape') close()
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false)
      }}
    >
      <button
        type="button"
        ref={trigger}
        onClick={() => setOpen(!open)}
        aria-label={tr('Тема оформления, ') + tr(choices[mode].label)}
        aria-expanded={open}
        aria-controls={open ? 'theme-options' : undefined}
        title={tr('Сменить тему')}
        className="flex h-10 min-w-10 items-center justify-center gap-2 rounded-xl border border-border px-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
      >
        <Icon size={18} aria-hidden="true" />
        <span className="hidden xl:inline">{tr('Тема')}</span>
      </button>
      {open && (
        <div
          id="theme-options"
          role="group"
          aria-label={tr('Тема оформления')}
          className="absolute right-0 top-full mt-2 w-52 rounded-2xl border border-border bg-white p-1.5 shadow-lg"
        >
          {(Object.keys(choices) as Mode[]).map((value) => {
            const { label, icon: Option } = choices[value]
            return (
              <button
                type="button"
                key={value}
                aria-pressed={mode === value}
                onClick={() => select(value)}
                className={
                  'flex w-full items-center gap-3 px-3 py-3 text-sm font-medium text-left rounded-xl ' +
                  (mode === value ? 'bg-primary-50 text-primary-700' : 'text-gray-700 hover:bg-gray-50')
                }
              >
                <Option size={17} aria-hidden="true" />
                {tr(label)}
                {mode === value && <Check className="ml-auto" size={16} aria-hidden="true" />}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
