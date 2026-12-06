import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowRight, ArrowUpRight, Camera, Code2, Cpu, Film } from 'lucide-react'
import { useSiteSettings } from '../data/siteSettingsStore'

const PILLARS = [
  {
    num: '01',
    title: 'Post Production',
    to: '/post-production',
    Icon: Film,
    items: 'CGI · VFX · 3D Animation · ArchViz · Video Editing',
  },
  {
    num: '02',
    title: 'Production',
    to: '/production',
    Icon: Camera,
    items: 'Cinematography · Videography · Photography',
  },
  {
    num: '03',
    title: 'Electronics',
    to: '/electronics',
    settingKey: 'showElectronics',
    Icon: Cpu,
    items: 'Embedded Systems · Robotics · UAV / Drones · PCB · CAD & 3D Printing',
  },
  {
    num: '04',
    title: 'Web Development',
    to: '/web-development',
    settingKey: 'showWebDev',
    Icon: Code2,
    items: 'Websites · Web Apps · Frontend · UI/UX · Personal Tools',
  },
]

const EASE_OUT = [0.22, 1, 0.36, 1]

export default function About() {
  const { home_content: homeContent } = useSiteSettings()
  const visiblePillars = PILLARS.filter(
    (item) => !item.settingKey || homeContent?.[item.settingKey] !== false
  )

  return (
    <section
      id="about"
      aria-label="About Indranil Roy and CG Sapphire Studio"
      className="scroll-mt-24 border-t border-black/10 bg-[#F5F2EB] py-24 text-[#111114] md:py-32"
    >
      <div className="mx-auto max-w-[1440px] px-6 md:px-14">
        {/* Top Editorial Split */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.65, ease: EASE_OUT }}
          className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12"
        >
          {/* Left Column */}
          <div className="lg:col-span-5">
            <p className="font-mono-label text-xs tracking-[0.22em] text-[#991B1B] uppercase">
              00 // ABOUT &amp; STUDIO LEAD
            </p>

            <h2 className="font-editorial mt-4 text-4xl leading-[1.08] font-medium md:text-5xl lg:text-[52px]">
              Make it visual, make it physical.
              <br />
              <span className="italic">Keep it all in one place</span>
              <span className="text-[#991B1B]">.</span>
            </h2>

            <p className="font-mono-label mt-5 text-xs tracking-[0.18em] text-[#52525B] uppercase">
              INDRANIL ROY — FOUNDER, CG SAPPHIRE STUDIO
            </p>
          </div>

          {/* Right Column */}
          <div className="lg:col-span-7 lg:pt-8">
            <p className="text-xl leading-[1.58] font-normal text-[#18181B] md:text-2xl lg:text-[24px]">
              I’m Indranil Roy, leading CG Sapphire Studio across visual storytelling and practical
              engineering. With half a decade of experience in CGI and VFX — and a hands-on
              electronics and hardware hobby from childhood — I bridge digital craft, filmmaking,
              hardware builds, and web development under one roof.
            </p>

            <Link
              to="/contact"
              className="group mt-7 inline-flex items-center gap-2 text-sm font-medium text-[#111114] transition-colors duration-200 hover:text-[#991B1B]"
            >
              <span>Start a conversation</span>
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
            </Link>
          </div>
        </motion.div>

        {/* Bottom 4-Column Discipline Pillars Strip */}
        <div className="mt-16 border-t border-black/10 pt-12">
          <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-10">
            {visiblePillars.map(({ num, title, to, Icon, items }, idx) => (
              <motion.div
                key={num}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{
                  duration: 0.55,
                  delay: idx * 0.08,
                  ease: EASE_OUT,
                }}
              >
                <Link
                  to={to}
                  className="group block border-t border-black/15 pt-5 transition-colors duration-300 hover:border-[#B91C1C]"
                >
                  <div className="mb-4 flex items-center justify-between">
                    <span className="font-mono-label text-xs font-medium tracking-[0.16em] text-[#991B1B]">
                      {num}
                    </span>
                    <Icon
                      className="h-4 w-4 text-[#52525B] transition-colors duration-300 group-hover:text-[#991B1B]"
                      strokeWidth={1.5}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-lg font-medium tracking-tight text-[#111114] transition-colors duration-200 group-hover:text-[#991B1B]">
                      {title}
                    </h3>
                    <ArrowUpRight className="h-4 w-4 shrink-0 text-[#52525B] transition-all duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#991B1B]" />
                  </div>

                  <p className="mt-2.5 text-sm leading-relaxed text-[#52525B]">
                    {items}
                  </p>
                </Link>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

