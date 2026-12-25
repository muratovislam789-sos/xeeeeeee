import { tr } from '@/i18n'
import { useEffect, useId, useState } from 'react'
import { MapPin } from 'lucide-react'
import { api } from '@/api'
import type { AddressPlace, Listing } from '@/types'

export const fullAddress = (p: AddressPlace) => p.address + ', ' + p.city
export const listingAddress = (l: Listing) =>
  l.mapAddress || (l.district === 'Другой' ? l.address : tr(l.district) + tr(' район, ') + l.address)
export const externalMap = (address: string) => 'https://2gis.kz/search/' + encodeURIComponent(address)

type Choice = AddressPlace | { kind: 'complex'; address: string }
type Props = {
  onComplex?: (name: string) => void
  value: string
  onChange: (v: string) => void
  onSelect: (p: AddressPlace) => void
  placeholder: string
  required?: boolean
  className?: string
}

export default function AddressInput({
  value,
  onChange,
  onSelect,
  onComplex,
  placeholder,
  required,
  className,
}: Props) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const [choices, setChoices] = useState<Choice[]>([])
  const [message, setMessage] = useState('')
  const q = value.trim()
  useEffect(() => {
    setActive(-1)
    setChoices([])
    setMessage('')
    if (!open || q.length < 2) return
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const { data } = await api.get('/listings/addresses', {
          params: { q, complexes: onComplex ? 1 : undefined },
          signal: controller.signal,
        })
        if (controller.signal.aborted) return
        setChoices(data.data)
        if (!data.data.length && (required || /[0-9]/.test(q)))
          setMessage(
            required
              ? tr('Дом не найден. Уточните адрес или отметьте дом на карте.')
              : tr('Дом не найден. Уточните улицу и номер или нажмите Enter для поиска по объявлениям.'),
          )
      } catch {
        if (!controller.signal.aborted) setMessage(tr('Подсказки недоступны. Можно ввести адрес вручную.'))
      }
    }, 180)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [q, open, required])
  const pick = (place: Choice) => {
    setOpen(false)
    if (place.kind === 'complex') onComplex?.(place.address)
    else onSelect(place)
  }
  const visible = open && choices.length > 0
  return (
    <div
      className="relative flex-1 min-w-0"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false)
      }}
    >
      <input
        type="text"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={visible}
        aria-controls={visible ? id : undefined}
        aria-activedescendant={visible && active >= 0 ? id + '-' + active : undefined}
        aria-label={placeholder}
        placeholder={placeholder}
        autoComplete="off"
        required={required}
        maxLength={160}
        value={value}
        className={
          className || 'w-full min-w-0 text-sm bg-transparent outline-none text-gray-800 placeholder-gray-400'
        }
        onChange={(e) => {
          onChange(e.target.value)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            setOpen(false)
            return
          }
          if (visible && ['ArrowDown', 'ArrowUp'].includes(e.key)) {
            e.preventDefault()
            const idx =
              e.key === 'ArrowDown'
                ? (active + 1) % choices.length
                : active <= 0
                  ? choices.length - 1
                  : active - 1
            setActive(idx)
            document.getElementById(id + '-' + idx)?.scrollIntoView?.({ block: 'nearest' })
          }
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
            if (visible && active >= 0) {
              e.preventDefault()
              pick(choices[Math.max(0, active)])
            } else if (required) e.preventDefault()
            setOpen(false)
          }
        }}
      />
      {open && (visible || message) && (
        <div className="absolute z-40 top-full mt-3 left-0 w-[min(24rem,74vw)] max-h-[min(45vh,22rem)] overflow-y-auto bg-white border border-border rounded-xl shadow-xl text-left text-gray-800">
          {message && (
            <p role="status" className="p-3 text-sm">
              {message}
            </p>
          )}
          {visible && (
            <>
              <div role="listbox" id={id} aria-label={tr('Адреса')}>
                {choices.map((p, i) => (
                  <button
                    key={p.kind === 'complex' ? 'complex-' + p.address : fullAddress(p)}
                    id={id + '-' + i}
                    type="button"
                    role="option"
                    aria-selected={active === i}
                    tabIndex={-1}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pick(p)}
                    className={
                      'flex gap-3 items-center text-left py-2.5 px-3 w-full border-b border-border hover:bg-gray-100 ' +
                      (active === i ? 'bg-gray-100' : '')
                    }
                  >
                    <MapPin size={17} className="text-primary-600 shrink-0" />
                    <span>
                      <span className="block text-sm font-semibold">{p.address}</span>
                      <span className="block text-xs text-slate-500">
                        {p.kind === 'complex' ? (
                          tr('Жилой комплекс')
                        ) : (
                          <>
                            {tr(p.city)} · {p.kind === 'house' ? tr('Дом') : tr('Улица')}
                          </>
                        )}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
              <a
                href="https://www.openstreetmap.org/copyright"
                rel="noreferrer"
                target="_blank"
                className="block text-right text-xs text-slate-500 px-3 py-1.5"
              >
                © OpenStreetMap
              </a>
            </>
          )}
        </div>
      )}
    </div>
  )
}
