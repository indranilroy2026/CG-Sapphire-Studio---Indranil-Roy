import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Download, ExternalLink, FileText, X } from 'lucide-react'
import {
  CV_UPDATED_EVENT,
  getCvDocuments,
  saveCvDocuments,
} from '../data/cvDocuments'
import { supabase } from '../lib/supabaseClient'

const EASE_OUT = [0.22, 1, 0.36, 1]

export default function CvModal({ isOpen, onClose }) {
  const [documents, setDocuments] = useState(() => getCvDocuments())
  const [availabilityMap, setAvailabilityMap] = useState({})

  useEffect(() => {
    const syncDocs = () => setDocuments(getCvDocuments())
    syncDocs()
    window.addEventListener(CV_UPDATED_EVENT, syncDocs)
    window.addEventListener('storage', syncDocs)

    if (supabase) {
      supabase
        .from('studio_settings')
        .select('value')
        .eq('key', 'cv_documents')
        .maybeSingle()
        .then(({ data }) => {
          if (Array.isArray(data?.value) && data.value.length > 0) {
            saveCvDocuments(data.value)
          }
        })
        .catch(() => {})
    }

    return () => {
      window.removeEventListener(CV_UPDATED_EVENT, syncDocs)
      window.removeEventListener('storage', syncDocs)
    }
  }, [isOpen])

  useEffect(() => {
    if (!isOpen) return
    let active = true

    const checkFiles = async () => {
      const results = {}
      await Promise.all(
        documents.map(async (doc) => {
          const url = doc.pdfUrl?.trim()
          if (!url) {
            results[doc.id] = false
            return
          }
          if (url.startsWith('blob:') || url.startsWith('data:') || url.startsWith('http')) {
            results[doc.id] = true
            return
          }
          try {
            const res = await fetch(url, { method: 'HEAD' })
            const ct = res.headers.get('content-type') || ''
            results[doc.id] = res.ok && ct.toLowerCase().includes('pdf')
          } catch {
            results[doc.id] = false
          }
        })
      )
      if (active) setAvailabilityMap(results)
    }

    checkFiles()
    return () => {
      active = false
    }
  }, [isOpen, documents])

  useEffect(() => {
    if (!isOpen) return

    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose()
    }

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKeyDown)

    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [isOpen, onClose])

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cv-modal-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#111114]/60 p-4 backdrop-blur-xs sm:p-6"
        >
          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={{ duration: 0.25, ease: EASE_OUT }}
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#111114]/15 bg-[#F5F2EB] p-6 text-[#111114] shadow-[0_24px_60px_rgba(17,17,20,0.28)] sm:p-8"
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-4 border-b border-[#111114]/15 pb-5">
              <div>
                <p className="font-mono-label text-[11px] tracking-[0.22em] text-[#785308] uppercase">
                  CURRICULUM VITAE // INDRANIL ROY
                </p>
                <h2
                  id="cv-modal-title"
                  className="font-editorial mt-2 text-3xl leading-[1.08] font-medium text-[#111114] sm:text-4xl"
                >
                  Download CV
                </h2>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close CV modal"
                className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#111114]/15 bg-[#FFF6DD] text-[#111114] transition-colors hover:bg-[#FFE7A0]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* CV List */}
            <div className="mt-6 space-y-4">
              {documents
                .filter((doc) => doc.active !== false)
                .map((doc) => {
                const metaParts = [doc.fileSize, doc.updatedAt].filter(Boolean)
                const isAvailable = availabilityMap[doc.id] !== false

                return (
                  <div
                    key={doc.id}
                    className="rounded-xl border border-[#111114]/12 bg-[#FFF6DD] p-5 transition-colors hover:border-[#111114]/25"
                  >
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <FileText className="h-4 w-4 shrink-0 text-[#785308]" strokeWidth={1.6} />
                          <h3 className="text-base font-semibold text-[#111114] sm:text-lg">
                            {doc.title}
                          </h3>
                          {doc.featured && (
                            <span className="font-mono-label rounded-full bg-[#FFECB5] px-2.5 py-0.5 text-[10px] font-medium tracking-[0.12em] text-[#111114] uppercase">
                              Primary
                            </span>
                          )}
                        </div>

                        {doc.roleFocus && (
                          <p className="mt-2 text-sm leading-relaxed text-[#3F3F46]">
                            {doc.roleFocus}
                          </p>
                        )}

                        <p className="font-mono-label mt-2.5 text-[11px] tracking-[0.06em] text-[#785308]">
                          {doc.fileName}
                          {metaParts.length > 0 && ` • ${metaParts.join(' • ')}`}
                        </p>
                      </div>

                      {isAvailable ? (
                        <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-col sm:items-end">
                          <a
                            href={doc.pdfUrl}
                            download={doc.fileName}
                            className="inline-flex items-center gap-2 rounded-full bg-[#FFE7A0] px-4 py-2 text-xs font-medium text-[#111114] shadow-[0_3px_10px_rgba(217,165,58,0.22)] transition-colors hover:bg-[#FFECB5]"
                          >
                            <Download className="h-3.5 w-3.5" />
                            <span>Download PDF</span>
                          </a>

                          <a
                            href={doc.pdfUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-full border border-[#111114]/15 bg-[#F5F2EB] px-3.5 py-1.5 text-xs font-medium text-[#111114] transition-colors hover:bg-[#FFECB5]"
                          >
                            <ExternalLink className="h-3 w-3" />
                            <span>Preview</span>
                          </a>
                        </div>
                      ) : (
                        <div className="flex shrink-0 items-center sm:items-end">
                          <span className="font-mono-label rounded-full border border-[#111114]/15 bg-[#F5F2EB] px-3.5 py-2 text-[11px] font-medium text-[#785308]">
                            PDF Pending Upload
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
