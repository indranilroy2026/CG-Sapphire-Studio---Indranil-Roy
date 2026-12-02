export const CV_STORAGE_KEY = 'cgsapphire_cv_documents'
export const CV_UPDATED_EVENT = 'cv-documents-updated'

export const DEFAULT_CV_DOCUMENTS = [
  {
    id: 'cv-generalist',
    title: 'Generalist & Creative Technologist CV',
    roleFocus:
      'Comprehensive overview across CGI/VFX post-production, cinematography, embedded hardware, and web engineering.',
    fileName: 'Indranil_Roy_Creative_Technologist_CV.pdf',
    pdfUrl: '/cvs/Indranil_Roy_Creative_Technologist_CV.pdf',
    fileSize: '1.4 MB',
    updatedAt: 'Dec 2026',
    featured: true,
    order: 1,
  },
  {
    id: 'cv-cgi-vfx',
    title: 'CGI, VFX & 3D Pipeline CV',
    roleFocus:
      'Focused on Houdini simulations, Nuke compositing, lookdev, Unreal Engine, Blender Cycles, and finishing workflows.',
    fileName: 'Indranil_Roy_CGI_VFX_CV.pdf',
    pdfUrl: '/cvs/Indranil_Roy_CGI_VFX_CV.pdf',
    fileSize: '1.1 MB',
    updatedAt: 'Dec 2026',
    featured: false,
    order: 2,
  },
  {
    id: 'cv-engineering',
    title: 'Electronics, Embedded & Web Dev CV',
    roleFocus:
      'Technical resume covering STM32/ESP32 firmware, KiCad PCB layout, UAV/robotics, React, and frontend architecture.',
    fileName: 'Indranil_Roy_Engineering_Web_CV.pdf',
    pdfUrl: '/cvs/Indranil_Roy_Engineering_Web_CV.pdf',
    fileSize: '980 KB',
    updatedAt: 'Dec 2026',
    featured: false,
    order: 3,
  },
]

export function getCvDocuments() {
  if (typeof window === 'undefined') {
    return [...DEFAULT_CV_DOCUMENTS].sort((a, b) => a.order - b.order)
  }

  try {
    const raw = window.localStorage.getItem(CV_STORAGE_KEY)
    if (!raw) {
      return [...DEFAULT_CV_DOCUMENTS].sort((a, b) => a.order - b.order)
    }
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return [...DEFAULT_CV_DOCUMENTS].sort((a, b) => a.order - b.order)
    }
    return [...parsed].sort((a, b) => (a.order ?? 99) - (b.order ?? 99))
  } catch {
    return [...DEFAULT_CV_DOCUMENTS].sort((a, b) => a.order - b.order)
  }
}

export function saveCvDocuments(documents) {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(CV_STORAGE_KEY, JSON.stringify(documents))
  window.dispatchEvent(new CustomEvent(CV_UPDATED_EVENT))
}

