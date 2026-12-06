import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'

export const PORTFOLIO_STORAGE_KEY = 'cgsapphire_portfolio_projects'
export const PORTFOLIO_UPDATED_EVENT = 'portfolio-projects-updated'

export const DISCIPLINE_KEYS = [
  { id: 'post-production', label: 'Post Production', basePath: '/post-production' },
  { id: 'production', label: 'Production', basePath: '/production' },
  { id: 'electronics', label: 'Electronics', basePath: '/electronics' },
  { id: 'web-dev', label: 'Web Dev', basePath: '/web-development' },
]

export function getDefaultPortfolioMap() {
  return {
    'post-production': [],
    production: [],
    electronics: [],
    'web-dev': [],
  }
}

export function getPortfolioMap() {
  const defaults = getDefaultPortfolioMap()
  if (typeof window === 'undefined') return defaults

  try {
    const raw = window.localStorage.getItem(PORTFOLIO_STORAGE_KEY)
    if (!raw) return defaults
    const parsed = JSON.parse(raw)
    return {
      'post-production': Array.isArray(parsed['post-production']) ? parsed['post-production'] : [],
      production: Array.isArray(parsed.production) ? parsed.production : [],
      electronics: Array.isArray(parsed.electronics) ? parsed.electronics : [],
      'web-dev': Array.isArray(parsed['web-dev']) ? parsed['web-dev'] : [],
    }
  } catch {
    return defaults
  }
}

export function savePortfolioMap(nextMap) {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(PORTFOLIO_STORAGE_KEY, JSON.stringify(nextMap))
  window.dispatchEvent(new CustomEvent(PORTFOLIO_UPDATED_EVENT))
}

export function rowToProject(row) {
  const tags = Array.isArray(row.tags) ? row.tags : []
  const visibility = row.visibility || 'published'
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    category: row.category || 'General',
    tags,
    cardBadges: tags.slice(0, 3),
    summary: row.summary || '',
    description: row.description || '',
    thumbnailUrl: row.thumbnail_url || '',
    videoUrl: row.video_url || '',
    duration: row.duration || '01:00',
    year: row.year || '2026',
    client: row.client || '',
    featured: Boolean(row.featured),
    visibility,
    published: visibility === 'published',
    order: row.sort_order ?? 1,
    blocks: Array.isArray(row.blocks) ? row.blocks : [],
    hoverHighlight: {
      enabled: true,
      previewVideoUrl: row.video_url || '',
      startSeconds: 0,
      endSeconds: 6,
    },
  }
}

export function projectToRow(discipline, project, fallbackOrder = 1) {
  const stripBlob = (u) => (u && u.startsWith('blob:') ? '' : u || '')
  const visibility =
    project.visibility || (project.published === false ? 'draft' : 'published')

  return {
    id: project.id,
    slug: project.slug,
    title: project.title,
    discipline,
    category: project.category || 'General',
    tags: Array.isArray(project.tags) ? project.tags : [],
    summary: project.summary || '',
    description: project.description || '',
    thumbnail_url: stripBlob(project.thumbnailUrl),
    video_url: stripBlob(project.videoUrl),
    duration: project.duration || '01:00',
    year: project.year || '2026',
    client: project.client || '',
    featured: Boolean(project.featured),
    visibility,
    sort_order: project.order ?? fallbackOrder,
    blocks: Array.isArray(project.blocks)
      ? project.blocks.map((b) => ({
          ...b,
          mediaUrl: b.mediaUrl ? stripBlob(b.mediaUrl) : b.mediaUrl,
          secondaryMediaUrl: b.secondaryMediaUrl
            ? stripBlob(b.secondaryMediaUrl)
            : b.secondaryMediaUrl,
        }))
      : [],
    updated_at: new Date().toISOString(),
  }
}

export async function fetchPortfolioFromSupabase() {
  if (!supabase) return { map: null, error: null }
  const { data, error } = await supabase
    .from('portfolio_projects')
    .select('*')
    .order('sort_order', { ascending: true })

  if (error) {
    return { map: null, error }
  }

  const grouped = getDefaultPortfolioMap()

  if (Array.isArray(data)) {
    for (const row of data) {
      if (grouped[row.discipline]) {
        grouped[row.discipline].push(rowToProject(row))
      }
    }
  }

  savePortfolioMap(grouped)
  return { map: grouped, error: null }
}

export async function upsertProjectInSupabase(discipline, project) {
  if (!supabase) return { data: null, error: null }
  const row = projectToRow(discipline, project)
  return supabase
    .from('portfolio_projects')
    .upsert(row, { onConflict: 'id' })
    .select()
    .single()
}

export async function upsertDisciplineProjectsInSupabase(discipline, list) {
  if (!supabase) return { data: null, error: null }
  const rows = list.map((p, idx) => projectToRow(discipline, p, idx + 1))
  return supabase.from('portfolio_projects').upsert(rows, { onConflict: 'id' }).select()
}

export async function deleteProjectInSupabase(id) {
  if (!supabase) return { error: null }
  return supabase.from('portfolio_projects').delete().eq('id', id)
}

function filterProjects(list, { includeUnlisted = false, includeDrafts = false } = {}) {
  return list.filter((p) => {
    const vis = p.visibility || (p.published === false ? 'draft' : 'published')
    if (vis === 'draft' && !includeDrafts) return false
    if (vis === 'unlisted' && !includeUnlisted) return false
    return true
  })
}

export function usePortfolioProjects(
  disciplineKey,
  { includeUnlisted = false, includeDrafts = false } = {}
) {
  const [projects, setProjects] = useState(() =>
    filterProjects(getPortfolioMap()[disciplineKey] || [], {
      includeUnlisted,
      includeDrafts,
    })
  )

  useEffect(() => {
    const syncLocal = () => {
      const list = getPortfolioMap()[disciplineKey] || []
      setProjects(filterProjects(list, { includeUnlisted, includeDrafts }))
    }

    syncLocal()
    window.addEventListener(PORTFOLIO_UPDATED_EVENT, syncLocal)
    window.addEventListener('storage', syncLocal)

    fetchPortfolioFromSupabase().catch(() => {})

    return () => {
      window.removeEventListener(PORTFOLIO_UPDATED_EVENT, syncLocal)
      window.removeEventListener('storage', syncLocal)
    }
  }, [disciplineKey, includeUnlisted, includeDrafts])

  return projects
}
