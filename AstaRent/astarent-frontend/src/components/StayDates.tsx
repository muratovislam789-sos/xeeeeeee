import { tr, locale } from '@/i18n'
export const countLabel = (n: number) =>
  n +
  ' ' +
  ({ one: tr('объявление'), few: tr('объявления'), many: tr('объявлений') }[
    new Intl.PluralRules(locale()).select(n)
  ] || tr('объявлений'))
export default function StayDates({
  start,
  end,
  change,
}: {
  start: string
  end: string
  change: (a: string, b: string) => void
}) {
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Almaty' }).format(new Date())
  const next =
    start && Number.isFinite(Date.parse(start))
      ? new Date(Date.parse(start) + 86400000).toISOString().slice(0, 10)
      : today
  return (
    <div className="grid grid-cols-2 gap-2 text-left text-gray-700 text-xs font-semibold">
      <label>
        {tr('Заезд')}
        <input
          type="date"
          className="block bg-transparent w-full min-w-0 py-1 font-normal text-sm disabled:opacity-60"
          min={today}
          value={start}
          onChange={(e) => change(e.target.value, e.target.value && e.target.value < end ? end : '')}
        />
      </label>
      <label>
        {tr('Выезд')}
        <input
          type="date"
          className="block bg-transparent w-full min-w-0 py-1 font-normal text-sm disabled:opacity-60"
          min={next}
          disabled={!start}
          value={end}
          onChange={(e) => change(start, e.target.value > start ? e.target.value : '')}
        />
      </label>
    </div>
  )
}
