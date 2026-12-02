export const productionConfig = {
  eyebrow: '02 // PRODUCTION',
  heading: 'Production',
  intro:
    'On-set visual capture and lighting direction across Cinematography, Videography, and Editorial Photography.',
  categories: [
    { id: 'all', label: 'All' },
    { id: 'Cinematography', label: 'Cinematography' },
    { id: 'Videography', label: 'Videography' },
    { id: 'Photography', label: 'Photography' },
  ],
  tags: ['RED Komodo', 'Anamorphic', 'Gimbal', 'Studio Lighting', 'DaVinci Resolve', '35mm'],
}

export const productionProjects = [
  {
    id: 'pr-01',
    slug: 'night-shift-anamorphic-reel',
    title: 'Night Shift — Short Film',
    category: 'Cinematography',
    tags: ['RED Komodo', 'Anamorphic', 'DaVinci Resolve'],
    cardBadges: ['RED Komodo', 'Anamorphic', 'Tungsten'],
    summary:
      'Low-light narrative cinematography shot on location with practical tungsten fixtures and vintage anamorphic glass.',
    description:
      'Principal photography for an urban nocturnal drama. Lit almost entirely with motivated sodium-vapor street practicals and dimmable tungsten tubes to retain rich shadow density and natural skin separation.',
    duration: '02:34',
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
        id: 'pr-b1',
        type: 'text',
        title: 'Lighting & Lens Package',
        body: 'Paired 2x anamorphic primes with 1/8 black mist filtration to soften practical speculars without washing out night contrast.',
      },
      {
        id: 'pr-b2',
        type: 'image',
        title: 'Location Lighting Diagram & Still',
        mediaUrl: '',
        caption: 'Overhead key placement using diffused tungsten bounce.',
      },
    ],
    recommendedIds: ['pr-02', 'pr-03', 'pr-04'],
  },
  {
    id: 'pr-02',
    slug: 'kinetic-workshop-docu',
    title: 'Workshop in Motion',
    category: 'Videography',
    tags: ['Gimbal', 'Studio Lighting', 'DaVinci Resolve'],
    cardBadges: ['Gimbal', '4K 60fps', 'Natural Light'],
    summary:
      'Single-operator documentary piece capturing precision fabrication, CNC machining, and studio assembly workflows.',
    description:
      'A fast-paced commercial profile filmed inside an active prototyping workshop. Hand-held and gimbal tracking shots follow raw aluminum stock from CAD setup through final surface finishing.',
    duration: '01:52',
    thumbnailUrl: '',
    videoUrl: '',
    hoverHighlight: {
      enabled: true,
      previewVideoUrl: '',
      startSeconds: 8,
      endSeconds: 14,
    },
    blocks: [
      {
        id: 'pr-b3',
        type: 'text',
        title: 'Camera Movement',
        body: 'Compact gimbal rigging allowed tight clearances around active machinery while keeping mechanical motion fluid.',
      },
    ],
    recommendedIds: ['pr-01', 'pr-05', 'pr-06'],
  },
  {
    id: 'pr-03',
    slug: 'monolith-editorial-portraits',
    title: 'Monolith Editorial Series',
    category: 'Photography',
    tags: ['Studio Lighting', '35mm', 'DaVinci Resolve'],
    cardBadges: ['Medium Format', 'Strobe', 'Monochrome'],
    summary:
      'Controlled studio and architectural portrait series shaped with hard modifiers and warm filmic contrast.',
    description:
      'An editorial portrait study balancing sculpted single-source key light against raw concrete backdrops. Delivered as high-resolution print-ready plates with subtle silver-halide grain.',
    duration: '00:48',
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
        id: 'pr-b4',
        type: 'image',
        title: 'Contact Sheet & Key Light Ratio',
        mediaUrl: '',
        caption: 'Single parabolic modifier feathered for crisp jawline falloff.',
      },
    ],
    recommendedIds: ['pr-01', 'pr-04', 'pr-06'],
  },
  {
    id: 'pr-04',
    slug: 'rain-alley-spec-commercial',
    title: 'Rain Alley — Spec Commercial',
    category: 'Cinematography',
    tags: ['RED Komodo', 'Anamorphic', 'Gimbal'],
    cardBadges: ['RED Komodo', 'Rain Rig', 'Anamorphic'],
    summary:
      'High-contrast automotive and footwear spec spot filmed at 120fps under controlled overhead rain towers.',
    description:
      'Designed around crisp rim lighting and backlit rain sheets to isolate subject silhouettes against wet asphalt reflections.',
    duration: '01:05',
    thumbnailUrl: '',
    videoUrl: '',
    hoverHighlight: {
      enabled: true,
      previewVideoUrl: '',
      startSeconds: 14,
      endSeconds: 20,
    },
    blocks: [
      {
        id: 'pr-b5',
        type: 'video',
        title: 'Behind-the-Scenes Rain Rig Test',
        mediaUrl: '',
        caption: 'Backlight angle calibration at 120fps shutter.',
      },
    ],
    recommendedIds: ['pr-01', 'pr-02', 'pr-05'],
  },
  {
    id: 'pr-05',
    slug: 'acoustic-session-live-capture',
    title: 'Acoustic Session — Live Capture',
    category: 'Videography',
    tags: ['Studio Lighting', 'Gimbal', 'DaVinci Resolve'],
    cardBadges: ['Dual Cam', 'Live Audio', 'Warm Key'],
    summary:
      'Multi-camera live performance session recorded in an intimate timber-lined studio space.',
    description:
      'Synchronized dual-camera coverage with timecode-locked field audio, combining locked master framing with subtle slider push-ins.',
    duration: '03:40',
    thumbnailUrl: '',
    videoUrl: '',
    hoverHighlight: {
      enabled: true,
      previewVideoUrl: '',
      startSeconds: 22,
      endSeconds: 28,
    },
    blocks: [
      {
        id: 'pr-b6',
        type: 'text',
        title: 'Sync & Multi-Cam Flow',
        body: 'Timecode jamming across both bodies kept editorial turnarounds fast with zero drift over 40-minute takes.',
      },
    ],
    recommendedIds: ['pr-02', 'pr-04', 'pr-06'],
  },
  {
    id: 'pr-06',
    slug: 'brutalist-forms-stills',
    title: 'Brutalist Forms — Architecture',
    category: 'Photography',
    tags: ['35mm', 'Studio Lighting'],
    cardBadges: ['Tilt-Shift', 'Daylight', 'Editorial'],
    summary:
      'Perspective-corrected architectural photography documenting geometric shadow play across raw concrete facades.',
    description:
      'Shot at dawn and late afternoon using tilt-shift optics to maintain strict vertical lines and clean geometric compositions.',
    duration: '00:55',
    thumbnailUrl: '',
    videoUrl: '',
    hoverHighlight: {
      enabled: true,
      previewVideoUrl: '',
      startSeconds: 5,
      endSeconds: 11,
    },
    blocks: [
      {
        id: 'pr-b7',
        type: 'image',
        title: 'Facade Geometry Study',
        mediaUrl: '',
        caption: 'Zero-distortion vertical framing with natural raking light.',
      },
    ],
    recommendedIds: ['pr-03', 'pr-01', 'pr-02'],
  },
]

