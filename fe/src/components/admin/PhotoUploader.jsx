import { useEffect, useRef, useState } from 'react'
import Icon from '../Icon.jsx'

// Samakan dengan batas di be/src/services/storageService.js dan be/src/routes/products.js
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const MAX_SIZE = 5 * 1024 * 1024
const MAX_FILES = 20

// Layar sentuh tidak bisa menarik file ke area unggah
const isTouch = window.matchMedia('(hover: none)').matches

const fileSize = (bytes) =>
  bytes >= 1024 * 1024
    ? `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`

const isSameFile = (a, b) => a.name === b.name && a.size === b.size && a.lastModified === b.lastModified

export default function PhotoUploader({ images, removedIds, onToggleRemoved, photos, onPhotosChange, disabled }) {
  const [dragging, setDragging] = useState(false)
  const [errors, setErrors] = useState([])
  const photosRef = useRef(photos)

  useEffect(() => {
    photosRef.current = photos
  }, [photos])

  useEffect(() => () => photosRef.current.forEach((photo) => URL.revokeObjectURL(photo.url)), [])

  // Foto yang meleset dari area unggah jangan sampai dibuka browser dan menghilangkan isi form.
  useEffect(() => {
    const ignoreDrop = (event) => event.preventDefault()
    window.addEventListener('dragover', ignoreDrop)
    window.addEventListener('drop', ignoreDrop)
    return () => {
      window.removeEventListener('dragover', ignoreDrop)
      window.removeEventListener('drop', ignoreDrop)
    }
  }, [])

  const addFiles = (fileList) => {
    const accepted = []
    const rejected = []
    for (const file of fileList) {
      if (!ALLOWED_TYPES.includes(file.type)) {
        rejected.push(`${file.name}: format harus JPG, PNG, atau WEBP.`)
      } else if (file.size > MAX_SIZE) {
        rejected.push(`${file.name}: ukuran ${fileSize(file.size)}, maksimal 5 MB.`)
      } else if ([...photos.map((photo) => photo.file), ...accepted].some((other) => isSameFile(other, file))) {
        rejected.push(`${file.name}: sudah dipilih.`)
      } else if (photos.length + accepted.length >= MAX_FILES) {
        rejected.push(`${file.name}: maksimal ${MAX_FILES} foto baru sekali simpan.`)
      } else {
        accepted.push(file)
      }
    }
    setErrors(rejected)
    if (accepted.length) {
      onPhotosChange([...photos, ...accepted.map((file) => ({ file, url: URL.createObjectURL(file) }))])
    }
  }

  const removePhoto = (photo) => {
    URL.revokeObjectURL(photo.url)
    onPhotosChange(photos.filter((item) => item !== photo))
  }

  const keptImages = images.filter((image) => !removedIds.includes(image.id))
  const primaryKey = keptImages[0]?.id ?? photos[0]?.url
  const removedCount = images.length - keptImages.length
  const summary = [
    keptImages.length > 0 && `${keptImages.length} tersimpan`,
    photos.length > 0 && `${photos.length} baru`,
    removedCount > 0 && `${removedCount} akan dihapus`,
  ].filter(Boolean)

  return (
    <div className="photo-uploader" role="group" aria-labelledby="unit-photos-label">
      <div className="photo-heading">
        <span className="form-label" id="unit-photos-label">Foto unit</span>
        {summary.length > 0 && <small aria-live="polite">{summary.join(' · ')}</small>}
      </div>

      <label
        className={`photo-drop ${dragging ? 'is-dragging' : ''} ${disabled ? 'is-disabled' : ''}`}
        onDragOver={(event) => {
          event.preventDefault()
          if (!disabled) setDragging(true)
        }}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setDragging(false)
        }}
        onDrop={(event) => {
          event.preventDefault()
          setDragging(false)
          if (!disabled) addFiles(event.dataTransfer.files)
        }}
      >
        <input
          type="file"
          className="sr-only"
          accept={ALLOWED_TYPES.join(',')}
          multiple
          disabled={disabled}
          aria-label="Pilih foto unit"
          aria-describedby="unit-photos-hint"
          onChange={(event) => {
            addFiles(event.target.files)
            event.target.value = ''
          }}
        />
        <span className="photo-drop-icon"><Icon name="upload" size={22} /></span>
        <span className="photo-drop-text">
          <strong>{dragging ? 'Lepaskan foto di sini' : isTouch ? 'Tambah foto unit' : 'Tarik foto ke sini'}</strong>
          <small id="unit-photos-hint">JPG, PNG, atau WEBP, maksimal 5 MB per foto</small>
        </span>
        <span className="photo-drop-button"><Icon name="plus" size={16} strokeWidth={2.2} /> Pilih Foto</span>
      </label>

      {errors.length > 0 && (
        <ul className="photo-errors" role="alert">
          {errors.map((message, index) => <li key={index}>{message}</li>)}
        </ul>
      )}

      {images.length + photos.length > 0 && (
        <ul className="photo-grid">
          {images.map((image, index) => {
            const removed = removedIds.includes(image.id)
            return (
              <li key={image.id} className={`photo-tile ${removed ? 'is-removed' : ''}`}>
                <div className="photo-frame">
                  <img src={image.image_url} alt={`Foto tersimpan ${index + 1}`} />
                  {image.id === primaryKey && <span className="photo-badge">Utama</span>}
                  {removed && <span className="photo-badge danger">Akan dihapus</span>}
                </div>
                <button
                  type="button"
                  className="photo-action"
                  disabled={disabled}
                  aria-label={removed ? `Batal hapus foto ${index + 1}` : `Hapus foto ${index + 1}`}
                  title={removed ? 'Batal hapus' : 'Hapus foto'}
                  onClick={() => onToggleRemoved(image.id)}
                >
                  <Icon name={removed ? 'undo' : 'trash'} size={16} />
                </button>
              </li>
            )
          })}
          {photos.map((photo) => (
            <li key={photo.url} className="photo-tile is-new">
              <div className="photo-frame">
                <img src={photo.url} alt={`Foto baru ${photo.file.name}`} />
                <span className="photo-badge new">{photo.url === primaryKey ? 'Utama · Baru' : 'Baru'}</span>
              </div>
              <button
                type="button"
                className="photo-action"
                disabled={disabled}
                aria-label={`Batalkan foto ${photo.file.name}`}
                title="Batalkan foto"
                onClick={() => removePhoto(photo)}
              >
                <Icon name="x" size={16} />
              </button>
              <small title={photo.file.name}><span>{photo.file.name}</span>{fileSize(photo.file.size)}</small>
            </li>
          ))}
        </ul>
      )}
      {(photos.length > 0 || removedCount > 0) && (
        <p className="photo-note">Perubahan foto diterapkan setelah Anda menekan Simpan Unit.</p>
      )}
    </div>
  )
}
