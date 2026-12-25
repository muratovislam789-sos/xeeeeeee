import { tr } from '@/i18n'
import { Wifi, Armchair, WashingMachine, Refrigerator, Snowflake, Trees, Car } from 'lucide-react'
import type { Amenities } from '@/types'

export const AMENITIES = [
  { k: 'wifi', l: 'Wi-Fi', Icon: Wifi },
  { k: 'furniture', l: 'Мебель', Icon: Armchair },
  { k: 'washer', l: 'Стиральная машина', Icon: WashingMachine },
  { k: 'fridge', l: 'Холодильник', Icon: Refrigerator },
  { k: 'ac', l: 'Кондиционер', Icon: Snowflake },
  { k: 'balcony', l: 'Балкон', Icon: Trees },
  { k: 'parking', l: 'Парковка', Icon: Car },
] as const

export function AmenityTags({ values }: { values: Partial<Amenities> }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {AMENITIES.filter(({ k }) => values?.[k]).map(({ k, l, Icon }) => (
        <span key={k} className="tag">
          <Icon aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-primary-600" />
          {tr(l)}
        </span>
      ))}
    </div>
  )
}
