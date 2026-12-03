import { useRef, useState } from 'react'
import { Upload } from 'lucide-react'

export default function UploadDropzone({
  accept,
  disabled = false,
  uploading = false,
  label = 'Upload File',
  hint = 'Drag & drop or click to browse',
  compact = false,
  className = '',
  onFileSelect,
}) {
  const [isDragging, setIsDragging] = useState(false)
  const inputRef = useRef(null)

  const handleFiles = (files) => {
    const file = files?.[0]
    if (!file || disabled || uploading) return
    onFileSelect?.(file)
  }

  const handleDragOver = (e) => {
    e.preventDefault()
    e.stopPropagation()
    if (!disabled && !uploading) {
      setIsDragging(true)
    }
  }

  const handleDragLeave = (e) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
  }

  const handleDrop = (e) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
    handleFiles(e.dataTransfer?.files)
  }

  return (
    <div
      role="button"
      tabIndex={disabled || uploading ? -1 : 0}
      onClick={() => !disabled && !uploading && inputRef.current?.click()}
      onKeyDown={(e) => {
        if ((e.key === 'Enter' || e.key === ' ') && !disabled && !uploading) {
          e.preventDefault()
          inputRef.current?.click()
        }
      }}
      onDragEnter={handleDragOver}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`transition-colors ${
        disabled || uploading ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
      } ${
        compact
          ? `inline-flex items-center gap-1.5 rounded-full border border-dashed px-3.5 py-1.5 text-xs font-medium ${
              isDragging
                ? 'border-[#785308] bg-[#FFECB5] text-[#111114]'
                : 'border-[#111114]/25 bg-[#FFE7A0] text-[#111114] hover:bg-[#FFECB5]'
            }`
          : `flex flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed px-4 py-3 text-center ${
              isDragging
                ? 'border-[#785308] bg-[#FFECB5]/80 text-[#111114]'
                : 'border-[#111114]/20 bg-[#FFFDF9]/80 text-[#111114] hover:border-[#785308]/50 hover:bg-[#FFF6DD]'
            }`
      } ${className}`}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        disabled={disabled || uploading}
        onChange={(e) => {
          handleFiles(e.target.files)
          e.target.value = ''
        }}
        className="hidden"
      />
      <div className="flex items-center gap-1.5 text-xs font-medium">
        <Upload className="h-3.5 w-3.5 shrink-0" />
        <span>{uploading ? 'Uploading...' : label}</span>
      </div>
      {!compact && hint && (
        <span className="text-[11px] text-[#52525B]">
          {isDragging ? 'Drop file to upload' : hint}
        </span>
      )}
    </div>
  )
}

