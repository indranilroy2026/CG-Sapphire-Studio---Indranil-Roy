import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowRight } from 'lucide-react'

const EASE_OUT = [0.22, 1, 0.36, 1]

export default function CvStrip({ onOpenCv }) {
  return (
    <section
      id="cv-strip"
      aria-label="CV and Documents"
      className="border-t border-black/10 bg-[#F5F2EB] py-16 text-[#111114] md:py-20"
    >
      <div className="mx-auto max-w-[1440px] px-6 md:px-14">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.6, ease: EASE_OUT }}
          className="flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between lg:gap-12"
        >
          {/* Left Column */}
          <div>
            <p className="font-mono-label text-xs tracking-[0.22em] text-[#991B1B] uppercase">
              02 // CV &amp; DOCUMENTS
            </p>
            <h2 className="font-editorial mt-3 text-3xl leading-[1.12] font-medium md:text-4xl lg:text-[42px]">
              Credentials, experience &amp;
              <br />
              <span className="italic">technical documentation</span>
              <span className="text-[#991B1B]">.</span>
            </h2>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#52525B] md:text-base">
              Access Indranil Roy’s curriculum vitae, CG Sapphire Studio overview, and discipline
              documentation across CGI/VFX, production, electronics, and web development.
            </p>
          </div>

          {/* Right Column */}
          <div className="flex flex-col items-start gap-3 lg:items-end">
            <span className="font-mono-label text-xs tracking-[0.16em] text-[#52525B] uppercase">
              CV · DOSSIER · CAPABILITIES
            </span>
            {onOpenCv ? (
              <button
                type="button"
                onClick={onOpenCv}
                className="group inline-flex shrink-0 cursor-pointer items-center gap-2.5 rounded-[4px] bg-[#18181B] px-6 py-3 text-sm font-medium whitespace-nowrap text-white transition-colors duration-300 hover:bg-[#991B1B]"
              >
                <span>Open CV &amp; Documents</span>
                <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
              </button>
            ) : (
              <Link
                to="/cv-documents"
                className="group inline-flex shrink-0 items-center gap-2.5 rounded-[4px] bg-[#18181B] px-6 py-3 text-sm font-medium whitespace-nowrap text-white transition-colors duration-300 hover:bg-[#991B1B]"
              >
                <span>Open CV &amp; Documents</span>
                <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
              </Link>
            )}
          </div>
        </motion.div>
      </div>
    </section>
  )
}

