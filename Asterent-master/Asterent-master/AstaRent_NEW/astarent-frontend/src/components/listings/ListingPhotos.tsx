import { tr } from '@/i18n'
import { useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, ImageOff, Maximize2, X } from 'lucide-react'

export function photoUrl(path: string) {
  if (path.startsWith('blob:') || /^https?:\/\//i.test(path)) return path
  const api = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/api\/?$/, '')
  return api + '/' + path.replace(/^\/+/, '')
}

// Switch to the next usable photo if a stored cover no longer loads.
export function usePhotoSequence(sources: string[] = []) {
  const [selected, select] = useState(0)
  const [failed, setFailed] = useState<string[]>([])
  const photos = sources.filter((src) => typeof src === 'string' && src.trim() && !failed.includes(src))
  const index = selected < photos.length ? selected : 0
  const skip = (url: string) => setFailed((current) => (current.includes(url) ? current : [...current, url]))
  const move = (step: number) => {
    if (photos.length) select((index + step + photos.length) % photos.length)
  }
  return {
    photos,
    index,
    move,
    select,
    skip,
    unavailable: !!failed.length && !photos.length,
    retry: () => {
      setFailed([])
      select(0)
    },
  }
}

export function ListingImage({
  src,
  alt,
  onBroken,
  alternatives = [],
  fit = 'cover',
  lazy = false,
}: {
  src?: string
  alternatives?: string[]
  onBroken?: (url: string) => void
  alt: string
  fit?: 'cover' | 'contain'
  lazy?: boolean
}) {
  const [failed, setFailed] = useState<string[]>([])
  const current = [src, ...alternatives].find((value) => value && !failed.includes(value))
  if (!current)
    return (
      <span className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gray-100 text-xs text-text">
        <ImageOff aria-hidden="true" size={24} />
        {src ? tr('Фото недоступно') : tr('Нет фото')}
      </span>
    )
  return (
    <img
      alt={alt}
      src={photoUrl(current)}
      loading={lazy ? 'lazy' : 'eager'}
      onError={() => {
        setFailed((prev) => [...prev, current])
        onBroken?.(current)
      }}
      className={'h-full w-full ' + (fit === 'cover' ? 'object-cover' : 'object-contain')}
    />
  )
}

export default function ListingPhotos({ photos: sources, title }: { photos: string[]; title: string }) {
  const { photos, index, select: setIndex, move, skip, unavailable, retry } = usePhotoSequence(sources)
  const [open, setOpen] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const touch = useRef<number | null>(null)
  const count = photos.length
  if (!count)
    return (
      <div className="flex items-center justify-center gap-3 p-5 bg-gray-100 rounded-xl text-sm text-text">
        <ImageOff size={20} aria-hidden="true" />
        {unavailable ? (
          <>
            <span>{tr('Не удалось загрузить фото.')}</span>
            <button className="btn-text" type="button" onClick={retry}>
              {tr('Повторить')}
            </button>
          </>
        ) : (
          <span>{tr('Владелец пока не добавил фото')}</span>
        )}
      </div>
    )
  const label = title + ' · ' + (index + 1) + ' / ' + count
  const controls = count > 1 && (
    <>
      <button
        type="button"
        className="photo-arrow left-3"
        aria-label={tr('Предыдущее фото')}
        onClick={() => move(-1)}
      >
        <ChevronLeft size={20} />
      </button>
      <button
        type="button"
        className="photo-arrow right-3"
        aria-label={tr('Следующее фото')}
        onClick={() => move(1)}
      >
        <ChevronRight size={20} />
      </button>
      <span
        className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-3 py-1 text-white text-sm"
        aria-live="polite"
      >
        {index + 1} / {count}
      </span>
    </>
  )
  return (
    <>
      <div className="relative h-64 sm:h-80 lg:h-96 rounded-2xl overflow-hidden bg-gray-100">
        <ListingImage key={photos[index]} src={photos[index]} alt={label} onBroken={skip} />
        {count > 0 && (
          <button
            type="button"
            className="absolute inset-0 flex items-start justify-end p-3 cursor-zoom-in"
            aria-label={tr('Открыть фото на весь экран')}
            onClick={() => {
              dialog.current?.showModal()
              setOpen(true)
            }}
          >
            <span className="bg-black/60 text-white p-2.5 rounded-xl">
              <Maximize2 size={17} />
            </span>
          </button>
        )}
        {controls}
      </div>
      {count > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {photos.map((src, i) => (
            <button
              key={i}
              type="button"
              className={
                'shrink-0 w-20 h-14 rounded-lg overflow-hidden border-2 ' +
                (index === i ? 'border-primary-600' : 'border-transparent')
              }
              aria-label={tr('Фото ') + (i + 1)}
              aria-pressed={i === index}
              onClick={() => setIndex(i)}
            >
              <ListingImage src={src} alt="" lazy onBroken={skip} />
            </button>
          ))}
        </div>
      )}
      <dialog
        ref={dialog}
        className="gallery-dialog"
        aria-label={tr('Фотографии · ') + title}
        onClose={() => setOpen(false)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') move(-1)
          if (e.key === 'ArrowRight') move(1)
        }}
        onTouchStart={(e) => {
          touch.current = e.touches.length === 1 ? e.touches[0].clientX : null
        }}
        onTouchEnd={(e) => {
          if (touch.current !== null && count > 1) {
            const dx = e.changedTouches[0].clientX - touch.current
            if (Math.abs(dx) > 60) move(dx > 0 ? -1 : 1)
          }
          touch.current = null
        }}
      >
        {open && (
          <ListingImage key={photos[index]} src={photos[index]} alt={label} fit="contain" onBroken={skip} />
        )}
        {open && controls}
        <button
          type="button"
          className="absolute top-4 right-4 rounded-full p-3 text-white bg-black/60"
          aria-label={tr('Закрыть фото')}
          onClick={() => dialog.current?.close()}
        >
          <X size={21} />
        </button>
      </dialog>
    </>
  )
}
