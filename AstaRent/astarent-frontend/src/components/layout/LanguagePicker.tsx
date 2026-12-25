import { Globe2 } from 'lucide-react'
import { tr, useLanguage, type Language } from '@/i18n'

export default function LanguagePicker() {
  const { language, change } = useLanguage()
  return (
    <label className="relative inline-flex items-center justify-center gap-1 rounded-xl h-10 px-2 border border-border text-sm font-semibold hover:bg-gray-100 focus-within:ring-2 focus-within:ring-primary-500">
      <Globe2 className="hidden sm:block" size={16} aria-hidden="true" />
      <span aria-hidden="true">{language === 'kk' ? 'ҚАЗ' : language.toUpperCase()}</span>
      <select
        value={language}
        onChange={(e) => change(e.target.value as Language)}
        aria-label={tr('Язык')}
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
      >
        <option lang="ru" value="ru">
          Русский
        </option>
        <option lang="kk" value="kk">
          Қазақша
        </option>
        <option lang="en" value="en">
          English
        </option>
      </select>
    </label>
  )
}
