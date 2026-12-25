import { create } from 'zustand'
import { messages } from './messages'
export type Language = 'ru' | 'kk' | 'en'
const key = 'astarent.language'
function initial(): Language {
  try {
    const stored = localStorage.getItem(key)
    if (stored === 'kk' || stored === 'en') return stored
  } catch {}
  return 'ru'
}
export const useLanguage = create<{ language: Language; change: (lang: Language) => void }>((set) => ({
  language: initial(),
  change: (language) => {
    try {
      localStorage.setItem(key, language)
    } catch {}
    set({ language })
  },
}))
export function tr(value: string): string {
  const language = useLanguage.getState().language
  if (language === 'ru' || !value) return value
  const key = value.trim().replace(/\s+/g, ' ')
  const text = Object.prototype.hasOwnProperty.call(messages, key)
    ? messages[key][language === 'kk' ? 0 : 1]
    : undefined
  return text ? value.replace(value.trim(), text) : value
}
export const locale = () => ({ ru: 'ru-RU', kk: 'kk-KZ', en: 'en-GB' })[useLanguage.getState().language]
function applyLanguage() {
  document.documentElement.lang = useLanguage.getState().language
  document.title = 'AstaRent — ' + tr('Аренда жилья в Астане')
}
useLanguage.subscribe(applyLanguage)
applyLanguage()
