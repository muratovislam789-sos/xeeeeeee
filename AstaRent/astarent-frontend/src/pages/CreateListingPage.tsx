import { tr } from '@/i18n'
import { photoUrl } from '@/components/listings/ListingPhotos'
import AddressInput, { fullAddress } from '@/components/AddressInput'
import type { AddressPlace } from '@/types'
import AstaMap from '@/components/AstaMap'
import React, { useState, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { AMENITIES } from '@/components/listings/amenities'
import { Upload, X } from 'lucide-react'
import { listingsApi } from '@/api'

const DISTRICTS = ['Есиль', 'Алматы', 'Сарыарка', 'Байконур', 'Нура', 'Другой']
const ROOM_TYPES = [
  { v: 'studio', l: 'Студия' },
  { v: '1', l: '1 комната' },
  { v: '2', l: '2 комнаты' },
  { v: '3', l: '3 комнаты' },
  { v: '4+', l: '4+' },
]

export default function CreateListingPage() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const isEdit = !!id
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [photos, setPhotos] = useState<Array<{ src: string; file?: File; original?: string }>>([])
  const [processing, setProcessing] = useState(false)
  const [ready, setReady] = useState(!isEdit)
  const temporary = React.useRef(new Set<string>())
  useEffect(
    () => () => {
      temporary.current.forEach((url) => URL.revokeObjectURL(url))
      temporary.current.clear()
    },
    [],
  )
  const [coverIndex, setCoverIndex] = useState(0)
  const fileInput = React.useRef<HTMLInputElement>(null)
  const [photoError, setPhotoError] = useState('')
  const [street, setStreet] = useState<AddressPlace>()
  const [pin, setPin] = useState<{ latitude: number; longitude: number } | null>(null)
  const [form, setForm] = useState({
    title: '',
    description: '',
    price: '',
    depositAmount: '0',
    district: 'Есиль',
    complexName: '',
    address: '',
    rooms: 'studio',
    floor: '1',
    totalFloors: '9',
    area: '',
    amenities: {
      wifi: false,
      furniture: false,
      washer: false,
      fridge: false,
      ac: false,
      balcony: false,
      parking: false,
    },
  })

  useEffect(() => {
    if (isEdit && id) {
      listingsApi
        .getById(id)
        .then((r) => {
          const l = r.data.data
          if (l.mapAddress)
            setStreet({
              address: l.address,
              city: l.addressCity,
              latitude: l.latitude,
              longitude: l.longitude,
              kind: 'house',
            })
          else if (l.latitude != null && l.longitude != null)
            setPin({ latitude: l.latitude, longitude: l.longitude })
          setForm({
            title: l.title,
            description: l.description,
            price: String(l.price),
            depositAmount: String(l.depositAmount || 0),
            district: l.district,
            complexName: l.complexName || '',
            address: l.address,
            rooms: l.rooms,
            floor: String(l.floor),
            totalFloors: String(l.totalFloors),
            area: String(l.area),
            amenities: l.amenities,
          })
          setPhotos(
            (l.photos || [])
              .filter(Boolean)
              .map((original: string) => ({ original, src: photoUrl(original) })),
          )
          setReady(true)
        })
        .catch(() => setError(tr('Не удалось открыть объявление. Обновите страницу.')))
    }
  }, [id])

  const addPhotos = async (files: File[]) => {
    if (processing || loading || !ready) return
    setProcessing(true)
    setPhotoError(
      files.length + photos.length > 10 ? tr('Допустимо до 10 фотографий. Лишние файлы пропущены.') : '',
    )
    const selected = files.slice(0, 10 - photos.length)
    try {
      for (const file of selected) {
        if (!file.type.startsWith('image/')) {
          setPhotoError(tr('Можно загружать только изображения.'))
          continue
        }
        try {
          const source = await new Promise<string>((resolve, reject) => {
            const r = new FileReader()
            r.onload = () => resolve(String(r.result))
            r.onerror = reject
            r.readAsDataURL(file)
          })
          const image = new Image()
          await new Promise((resolve, reject) => {
            image.onload = resolve
            image.onerror = reject
            image.src = source
          })
          const scale = Math.min(1, 1600 / Math.max(image.width, image.height))
          const canvas = document.createElement('canvas')
          canvas.width = Math.round(image.width * scale)
          canvas.height = Math.round(image.height * scale)
          const context = canvas.getContext('2d')
          if (!context) throw new Error(tr('Не удалось открыть фото'))
          context.drawImage(image, 0, 0, canvas.width, canvas.height)
          const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.82))
          if (!blob) throw new Error(tr('Не удалось обработать фото'))
          const optimized = new File([blob], file.name.replace(/\.[^.]+$/, '.jpg'), { type: 'image/jpeg' })
          const src = URL.createObjectURL(optimized)
          temporary.current.add(src)
          setPhotos((items) => [...items, { src, file: optimized }])
        } catch {
          setPhotoError(
            tr('Фото «') + file.name + tr('» не открылось. Попробуйте сохранить его в JPEG, PNG или WebP.'),
          )
        }
      }
    } finally {
      setProcessing(false)
    }
  }

  const removePhoto = (i: number) => {
    if (temporary.current.delete(photos[i].src)) URL.revokeObjectURL(photos[i].src)
    setPhotos((items) => items.filter((_, idx) => idx !== i))
    setCoverIndex((current) => (current === i ? 0 : current > i ? current - 1 : current))
  }

  const movePhoto = (index: number, direction: -1 | 1) => {
    const next = index + direction
    if (next < 0 || next >= photos.length) return
    setPhotos((items) => {
      const copy = [...items]
      ;[copy[index], copy[next]] = [copy[next], copy[index]]
      return copy
    })
    setCoverIndex((i) => (i === index ? next : i === next ? index : i))
  }

  const setField =
    (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      setForm((f) => ({ ...f, [k]: e.target.value }))

  const toggleAmenity = (k: string) =>
    setForm((f) => ({
      ...f,
      amenities: { ...f.amenities, [k]: !f.amenities[k as keyof typeof f.amenities] },
    }))

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (processing || !ready || loading) return
    if (!photos.length && !window.confirm(tr('У объявления нет фотографий. Сохранить его без фото?'))) return
    setError('')
    setLoading(true)
    try {
      const fd = new FormData()
      fd.append('latitude', String(pin?.latitude ?? ''))
      fd.append('longitude', String(pin?.longitude ?? ''))
      Object.entries(form).forEach(([k, v]) => {
        if (k === 'amenities') fd.append(k, JSON.stringify(v))
        else fd.append(k, String(v))
      })
      const ordered = photos.length ? [photos[coverIndex], ...photos.filter((_, i) => i !== coverIndex)] : []
      let uploaded = 0
      const order = ordered.map((item) => {
        if (item.file) {
          fd.append('photos', item.file)
          return uploaded++
        }
        return item.original
      })
      fd.append('photoCount', String(uploaded))
      if (isEdit) fd.append('photoOrder', JSON.stringify(order))
      if (isEdit && id) await listingsApi.update(id, fd)
      else await listingsApi.create(fd)
      navigate('/my-listings')
    } catch (err: any) {
      setError(err?.response?.data?.error || tr('Ошибка при сохранении'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-6">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">
        {isEdit ? tr('Редактировать объявление') : tr('Создать объявление')}
      </h1>

      {error && (
        <div className="bg-red-50 border border-red-200 text-error text-sm px-4 py-3 rounded-xl mb-5">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Photos */}
        <div className="card p-6">
          <h2 className="font-semibold text-gray-900 mb-4">
            {tr('Фотографии')}{' '}
            <span className="text-text font-normal text-sm" aria-live="polite">
              {photos.length} {tr('из 10')}
            </span>
          </h2>
          <button
            type="button"
            disabled={processing || loading || !ready || photos.length >= 10}
            onClick={() => fileInput.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault()
              void addPhotos(Array.from(e.dataTransfer.files))
            }}
            className="w-full mb-4 hover:border-primary-500 disabled:opacity-60 rounded-2xl border-2 border-dashed border-primary-200 bg-primary-50/60 p-6 text-center"
          >
            <Upload className="mx-auto mb-2 h-6 w-6 text-primary-600" />
            <p className="text-sm font-medium text-gray-800">
              {photos.length >= 10
                ? tr('Добавлено 10 фотографий')
                : tr('Выберите фотографии или перетащите их сюда')}
            </p>
            <p className="mt-1 text-xs text-gray-500">
              {tr('Можно выбрать несколько файлов сразу. Первое фото станет обложкой, её можно поменять.')}
            </p>
          </button>
          {processing && (
            <p className="mb-3 text-sm text-text" role="status">
              {tr('Обрабатываем фотографии…')}
            </p>
          )}
          {photoError && (
            <p role="alert" className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {photoError}
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            {photos.map(({ src }, i) => (
              <div key={i} className="relative w-32 h-28 rounded-xl overflow-hidden group">
                <img src={src} alt={tr('Фото ') + (i + 1)} className="w-full h-full object-cover" />
                <button
                  type="button"
                  aria-pressed={coverIndex === i}
                  aria-label={tr('Сделать обложкой фото ') + (i + 1)}
                  onClick={() => setCoverIndex(i)}
                  className={`absolute bottom-1 left-1 rounded px-1.5 py-0.5 text-[10px] font-semibold ${coverIndex === i ? 'bg-primary-600 text-white' : 'bg-white/90 text-gray-700'}`}
                >
                  {coverIndex === i ? tr('Обложка') : tr('Сделать обложкой')}
                </button>
                <div className="absolute top-1 left-1 flex gap-1 md:opacity-0 md:group-hover:opacity-100 focus-within:opacity-100">
                  <button
                    type="button"
                    aria-label={tr('Переместить влево')}
                    onClick={() => movePhoto(i, -1)}
                    className="h-5 w-5 rounded-full bg-white text-gray-800"
                  >
                    ‹
                  </button>
                  <button
                    type="button"
                    aria-label={tr('Переместить вправо')}
                    onClick={() => movePhoto(i, 1)}
                    className="h-5 w-5 rounded-full bg-white text-gray-800"
                  >
                    ›
                  </button>
                </div>
                <button
                  type="button"
                  aria-label={tr('Удалить фотографию')}
                  onClick={() => removePhoto(i)}
                  className="absolute top-1 right-1 w-5 h-5 bg-black/60 rounded-full flex items-center justify-center md:opacity-0 md:group-hover:opacity-100 focus:opacity-100 transition-opacity"
                >
                  <X className="w-3 h-3 text-white" />
                </button>
              </div>
            ))}
            {photos.length < 10 && (
              <label className="w-24 h-24 rounded-xl border-2 border-dashed border-border flex flex-col items-center justify-center cursor-pointer hover:border-primary-400 hover:bg-primary-50 transition-all">
                <Upload className="w-5 h-5 text-gray-400 mb-1" />
                <span className="text-xs text-gray-400">{tr('Добавить')}</span>
                <input
                  ref={fileInput}
                  type="file"
                  accept="image/*"
                  multiple
                  disabled={processing || loading || !ready}
                  onChange={(e) => {
                    void addPhotos(Array.from(e.target.files || []))
                    e.target.value = ''
                  }}
                  className="hidden"
                />
              </label>
            )}
          </div>
        </div>

        {/* Main info */}
        <div className="card p-6 space-y-4">
          <h2 className="font-semibold text-gray-900">{tr('Основная информация')}</h2>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">{tr('Заголовок *')}</label>
            <input
              type="text"
              value={form.title}
              onChange={setField('title')}
              required
              placeholder={tr('Напр: Уютная 2-комн. квартира в Есильском районе')}
              className="input-default"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">{tr('Описание')}</label>
            <textarea
              value={form.description}
              onChange={setField('description')}
              rows={4}
              placeholder={tr('Подробное описание жилья...')}
              className="input-default resize-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                {tr('Цена за ночь (₸) *')}
              </label>
              <input
                type="number"
                value={form.price}
                onChange={setField('price')}
                required
                min="1"
                placeholder="25000"
                className="input-default"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">{tr('Площадь (м²) *')}</label>
              <input
                type="number"
                value={form.area}
                onChange={setField('area')}
                required
                min="1"
                placeholder="60"
                className="input-default"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">{tr('Залог (₸)')}</label>
            <input
              type="number"
              value={form.depositAmount}
              onChange={setField('depositAmount')}
              min="0"
              placeholder="0"
              className="input-default"
            />
            <p className="mt-1 text-xs text-gray-500">
              {tr('Сумма залога отслеживается в брони; фактический перевод через сайт пока не подключён.')}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">{tr('Район *')}</label>
              <select value={form.district} onChange={setField('district')} className="input-default">
                {DISTRICTS.map((d) => (
                  <option key={d} value={d}>
                    {tr(d)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">{tr('Тип жилья *')}</label>
              <select value={form.rooms} onChange={setField('rooms')} className="input-default">
                {ROOM_TYPES.map((r) => (
                  <option key={r.v} value={r.v}>
                    {tr(r.l)}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5" htmlFor="complexName">
              {tr('Жилой комплекс')}
            </label>
            <input
              id="complexName"
              className="input-default"
              maxLength={120}
              value={form.complexName}
              onChange={setField('complexName')}
              placeholder={tr('Например, Green Park')}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">{tr('Адрес *')}</label>
            <AddressInput
              value={form.address}
              onChange={(address) => {
                setPin(null)
                setStreet(undefined)
                setForm((prev) => ({ ...prev, address }))
              }}
              onSelect={(p) => {
                const house = p.kind === 'house'
                setForm((prev) => ({
                  ...prev,
                  address: house ? fullAddress(p) : p.city + ', ' + p.address + ', ',
                  district: p.city === 'Алматы' ? 'Другой' : prev.district,
                }))
                setPin(house ? { latitude: p.latitude, longitude: p.longitude } : null)
                setStreet(house ? undefined : p)
              }}
              required
              placeholder={tr('Улица и дом, например Сыганак, 10/3')}
              className="input-default"
            />
            <p className="my-3 text-sm">
              {tr(
                'Выберите дом из подсказок или нажмите на карту. Если адрес распознан, дом появится на карте объявления автоматически.',
              )}
            </p>
            <AstaMap
              target={street}
              point={pin}
              onPick={(latitude, longitude) => {
                setStreet(undefined)
                setPin({ latitude, longitude })
              }}
              height="320px"
            />
            {pin && (
              <button type="button" className="btn-text mt-2" onClick={() => setPin(null)}>
                {tr('Сбросить метку и искать по адресу')}
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">{tr('Этаж')}</label>
              <input
                type="number"
                value={form.floor}
                onChange={setField('floor')}
                min="1"
                className="input-default"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">{tr('Этажей в доме')}</label>
              <input
                type="number"
                value={form.totalFloors}
                onChange={setField('totalFloors')}
                min="1"
                className="input-default"
              />
            </div>
          </div>
        </div>

        {/* Amenities */}
        <div className="card p-6">
          <h2 className="font-semibold text-gray-900 mb-4">{tr('Удобства')}</h2>
          <div className="flex flex-wrap gap-2">
            {AMENITIES.map((a) => (
              <button
                key={a.k}
                type="button"
                onClick={() => toggleAmenity(a.k)}
                className={`px-4 py-2 rounded-xl border text-sm font-medium transition-all ${form.amenities[a.k as keyof typeof form.amenities] ? 'bg-primary-600 text-white border-primary-600' : 'border-border text-gray-700 hover:border-primary-300'}`}
              >
                {tr(a.l)}
              </button>
            ))}
          </div>
        </div>

        <div className="flex gap-3">
          <button type="button" onClick={() => navigate(-1)} className="btn-outline flex-1">
            {tr('Отмена')}
          </button>
          <button
            type="submit"
            disabled={loading || processing || !ready}
            className="btn-primary flex-1 py-3"
          >
            {processing
              ? tr('Обрабатываем фото…')
              : loading
                ? tr('Сохраняем...')
                : isEdit
                  ? tr('Сохранить изменения')
                  : tr('Опубликовать')}
          </button>
        </div>
      </form>
    </div>
  )
}
