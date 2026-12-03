import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { useSiteSettings } from '../data/siteSettingsStore'
import PortfolioCard from './PortfolioCard'

const EASE_OUT = [0.22, 1, 0.36, 1]

export default function DisciplineGallery({ config, projects, basePath }) {
  const [activeCategory, setActiveCategory] = useState('all')
  const [showTags, setShowTags] = useState(false)
  const [activeTag, setActiveTag] = useState(null)
  const settings = useSiteSettings()

  const disciplineKey = basePath === '/web-development' ? 'web-dev' : basePath.replace('/', '')
  const dynamicTax = settings.discipline_taxonomies?.[disciplineKey]

  const categoryChips = useMemo(() => {
    if (!dynamicTax?.categories?.length) return config.categories
    return [
      { id: 'all', label: 'All' },
      ...dynamicTax.categories.map((label) => ({ id: label, label })),
    ]
  }, [dynamicTax?.categories, config.categories])

  const tagList = dynamicTax?.tags?.length ? dynamicTax.tags : config.tags

  const filteredProjects = useMemo(() => {
    return projects.filter((project) => {
      const matchesCategory =
        activeCategory === 'all' || project.category === activeCategory
      const matchesTag = !activeTag || project.tags?.includes(activeTag)
      return matchesCategory && matchesTag
    })
  }, [projects, activeCategory, activeTag])

  const handleCategoryClick = (id) => {
    setActiveCategory(id)
    if (id === 'all') {
      setActiveTag(null)
    }
  }

  return (
    <main className="min-h-screen bg-[#F5F2EB] pt-24 pb-24 text-[#111114] md:pt-28 md:pb-28">
      <div className="w-full px-6 lg:px-10 xl:px-12">
        {/* Header */}
        <motion.header
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: EASE_OUT }}
        >
          <p className="font-mono-label text-[11px] tracking-[0.22em] text-[#8C6218] uppercase md:text-xs">
            {config.eyebrow}
          </p>
          <h1
            title={config.intro}
            className="font-editorial mt-2 text-5xl leading-[1.04] font-medium tracking-tight text-[#111114] md:text-6xl"
          >
            {config.heading}
          </h1>
        </motion.header>

        {/* Horizontal Filter Pill Bar */}
        <div className="mt-7">
          <div
            role="tablist"
            aria-label={`Filter ${config.heading} categories`}
            className="flex flex-wrap items-center gap-2.5"
          >
            {categoryChips.map((chip) => {
              const isActive = activeCategory === chip.id && !activeTag
              return (
                <button
                  key={chip.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => handleCategoryClick(chip.id)}
                  className={`cursor-pointer rounded-full px-5 py-2 text-sm transition-all duration-200 ${
                    isActive
                      ? 'bg-[#FFE7A0] font-medium text-[#111114] shadow-[0_4px_14px_rgba(217,165,58,0.28)]'
                      : 'border border-black/[0.06] bg-[#EAE5DA]/80 text-[#27272A] hover:bg-[#FFF6DD]'
                  }`}
                >
                  {chip.label}
                </button>
              )
            })}

            <button
              type="button"
              aria-expanded={showTags}
              onClick={() => setShowTags((prev) => !prev)}
              className={`cursor-pointer border-0 bg-transparent px-2 py-2 text-sm transition-colors duration-200 ${
                showTags || activeTag
                  ? 'font-medium text-[#111114]'
                  : 'text-[#27272A] hover:text-[#111114]'
              }`}
            >
              Filter
            </button>
          </div>

          {/* Secondary Tag Pills */}
          {showTags && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {tagList.map((tag) => {
                const isSelected = activeTag === tag
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setActiveTag(isSelected ? null : tag)}
                    className={`cursor-pointer rounded-full px-4 py-1.5 text-xs transition-all duration-200 ${
                      isSelected
                        ? 'bg-[#FFE7A0] font-medium text-[#111114] shadow-[0_4px_14px_rgba(217,165,58,0.28)]'
                        : 'border border-black/[0.06] bg-[#FFF6DD] text-[#27272A] hover:bg-[#FFECB5]'
                    }`}
                  >
                    {tag}
                  </button>
                )
              })}
            </div>
          )}
        </div>

        {/* 3-Column 16:9 Widescreen Grid */}
        {filteredProjects.length > 0 ? (
          <div className="mt-10 grid grid-cols-1 gap-x-8 gap-y-12 md:grid-cols-2 lg:grid-cols-3">
            {filteredProjects.map((project) => (
              <PortfolioCard key={project.id} project={project} basePath={basePath} />
            ))}
          </div>
        ) : (
          <div className="mt-12 rounded-lg border border-black/[0.06] bg-[#FFF6DD] px-6 py-12 text-center">
            <p className="text-sm text-[#52525B]">
              {projects.length === 0
                ? 'No projects published in this discipline yet.'
                : 'No projects match this filter yet.'}
            </p>
          </div>
        )}
      </div>
    </main>
  )
}

