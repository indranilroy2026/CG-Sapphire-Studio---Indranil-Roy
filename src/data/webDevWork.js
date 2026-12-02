export const webDevConfig = {
  eyebrow: '04 // WEB DEV',
  heading: 'Web Dev',
  intro:
    'Clean, high-craft digital products across Websites, Web Apps, Frontend Architecture, UI/UX, and Personal Tools.',
  categories: [
    { id: 'all', label: 'All' },
    { id: 'Websites', label: 'Websites' },
    { id: 'Web Apps', label: 'Web Apps' },
    { id: 'Frontend', label: 'Frontend' },
    { id: 'UI/UX', label: 'UI/UX' },
    { id: 'Personal Tools', label: 'Personal Tools' },
  ],
  tags: ['React', 'TypeScript', 'Tailwind CSS', 'Vite', 'Node.js', 'Framer Motion'],
}

export const webDevProjects = [
  {
    id: 'wd-01',
    slug: 'cg-sapphire-editorial-portfolio',
    title: 'CG Sapphire Studio Platform',
    category: 'Websites',
    tags: ['React', 'Tailwind CSS', 'Framer Motion', 'Vite'],
    cardBadges: ['React', 'Tailwind CSS', 'Vite'],
    summary:
      'Multi-discipline studio website pairing ink-wash poster art direction with responsive WebP performance.',
    description:
      'Designed and engineered from scratch to unify post-production, filmmaking, electronics, and web development under a fast, typographically disciplined React + Vite architecture.',
    duration: '01:20',
    thumbnailUrl: '',
    videoUrl: '',
    hoverHighlight: {
      enabled: true,
      previewVideoUrl: '',
      startSeconds: 6,
      endSeconds: 12,
    },
    blocks: [
      {
        id: 'wd-b1',
        type: 'text',
        title: 'Architecture & Performance',
        body: 'Responsive <picture> WebP pipelines cut hero asset payloads by over 97% while keeping crisp editorial typography across mobile and widescreen viewports.',
      },
      {
        id: 'wd-b2',
        type: 'image',
        title: 'Responsive Breakpoint System',
        mediaUrl: '',
        caption: 'Consistent grid alignment across 393px mobile, tablet, and 1920px desktop.',
      },
    ],
    recommendedIds: ['wd-02', 'wd-03', 'wd-04'],
  },
  {
    id: 'wd-02',
    slug: 'studio-asset-pipeline-portal',
    title: 'Studio Asset Pipeline Portal',
    category: 'Web Apps',
    tags: ['React', 'TypeScript', 'Node.js'],
    cardBadges: ['React', 'TypeScript', 'Node.js'],
    summary:
      'Internal shot-tracking, render-queue status, and version-review dashboard for small VFX teams.',
    description:
      'A lightweight production tracker built to replace sprawling spreadsheets with instant shot filtering, render node health indicators, and timecode-linked review notes.',
    duration: '01:55',
    thumbnailUrl: '',
    videoUrl: '',
    hoverHighlight: {
      enabled: true,
      previewVideoUrl: '',
      startSeconds: 10,
      endSeconds: 16,
    },
    blocks: [
      {
        id: 'wd-b3',
        type: 'text',
        title: 'State & Keyboard Navigation',
        body: 'Keyboard-first shot switching allows supervisors to step through daily renders without touching the mouse.',
      },
    ],
    recommendedIds: ['wd-01', 'wd-05', 'wd-06'],
  },
  {
    id: 'wd-03',
    slug: 'frame-accurate-review-player',
    title: 'Frame-Accurate Review Player',
    category: 'Personal Tools',
    tags: ['React', 'TypeScript', 'Tailwind CSS'],
    cardBadges: ['HTML5 Video', 'TypeScript', 'Shortcuts'],
    summary:
      'Browser-based dailies review utility with J/K/L scrubbing, frame stepping, and local JSON note export.',
    description:
      'Built as a zero-dependency personal tool for checking VFX comps and color grades frame-by-frame in the browser with instant A/B loop markers.',
    duration: '01:10',
    thumbnailUrl: '',
    videoUrl: '',
    hoverHighlight: {
      enabled: true,
      previewVideoUrl: '',
      startSeconds: 4,
      endSeconds: 10,
    },
    blocks: [
      {
        id: 'wd-b4',
        type: 'video',
        title: 'Scrubbing & Loop Marker Demo',
        mediaUrl: '',
        caption: 'Frame-accurate stepping at 24fps and 30fps.',
      },
    ],
    recommendedIds: ['wd-02', 'wd-04', 'wd-06'],
  },
  {
    id: 'wd-04',
    slug: 'minimal-design-system-kit',
    title: 'Editorial Design System Kit',
    category: 'UI/UX',
    tags: ['Tailwind CSS', 'React', 'Framer Motion'],
    cardBadges: ['Design Tokens', 'Figma', 'Tailwind'],
    summary:
      'Warm ivory and obsidian component library focused on serif-mono hierarchy and accessible contrast.',
    description:
      'A cohesive UI kit defining typographic scales, pill states, and restrained motion primitives tailored for creative studios and technical portfolios.',
    duration: '00:58',
    thumbnailUrl: '',
    videoUrl: '',
    hoverHighlight: {
      enabled: true,
      previewVideoUrl: '',
      startSeconds: 7,
      endSeconds: 13,
    },
    blocks: [
      {
        id: 'wd-b5',
        type: 'image',
        title: 'Token & Contrast Matrix',
        mediaUrl: '',
        caption: 'WCAG-checked ink pairings on Warm Ivory and Cream Brulee surfaces.',
      },
    ],
    recommendedIds: ['wd-01', 'wd-05', 'wd-03'],
  },
  {
    id: 'wd-05',
    slug: 'interactive-shader-gallery',
    title: 'Interactive WebGL Lookbook',
    category: 'Frontend',
    tags: ['React', 'Framer Motion', 'Vite'],
    cardBadges: ['WebGL', 'GLSL', 'React'],
    summary:
      'Hardware-accelerated image distortion and smooth scroll-linked transitions for an editorial showcase.',
    description:
      'Frontend engineering experiment combining custom GLSL fragment shaders with accessible DOM fallback and 60fps mobile scroll performance.',
    duration: '01:32',
    thumbnailUrl: '',
    videoUrl: '',
    hoverHighlight: {
      enabled: true,
      previewVideoUrl: '',
      startSeconds: 12,
      endSeconds: 18,
    },
    blocks: [
      {
        id: 'wd-b6',
        type: 'text',
        title: 'Graceful Degradation',
        body: 'Respects prefers-reduced-motion automatically and falls back to clean CSS transforms on low-power GPUs.',
      },
    ],
    recommendedIds: ['wd-01', 'wd-04', 'wd-06'],
  },
  {
    id: 'wd-06',
    slug: 'pcb-bom-cost-calculator',
    title: 'PCB BOM & Power Estimator',
    category: 'Personal Tools',
    tags: ['React', 'TypeScript', 'Node.js'],
    cardBadges: ['CSV Parser', 'React', 'Tooling'],
    summary:
      'Quick browser utility to parse KiCad BOM exports, flag missing footprints, and estimate regulator thermals.',
    description:
      'Created to bridge hardware and web workflows—drop a KiCad CSV export to inspect component totals, LDO dissipation, and trace-width recommendations.',
    duration: '01:16',
    thumbnailUrl: '',
    videoUrl: '',
    hoverHighlight: {
      enabled: true,
      previewVideoUrl: '',
      startSeconds: 9,
      endSeconds: 15,
    },
    blocks: [
      {
        id: 'wd-b7',
        type: 'text',
        title: 'Instant Client-Side Parsing',
        body: 'Runs 100% locally in the browser with zero server uploads, keeping proprietary schematics private.',
      },
    ],
    recommendedIds: ['wd-03', 'wd-02', 'wd-01'],
  },
]

