export const postProductionConfig = {
  eyebrow: '01 // POST PRODUCTION',
  heading: 'Post Production',
  intro:
    'Selected finishing, simulation, and visual storytelling across CGI, VFX, 3D Animation, Architectural Visualization, and Video Editing.',
  categories: [
    { id: 'all', label: 'All' },
    { id: 'CGI', label: 'CGI' },
    { id: 'VFX', label: 'VFX' },
    { id: '3D Animation', label: '3D Animation' },
    { id: 'Architectural Visualization', label: 'Architectural Visualization' },
    { id: 'Video Editing', label: 'Video Editing' },
  ],
  tags: ['Houdini', 'Nuke', 'Unreal Engine', 'Maya', 'Blender', 'DaVinci Resolve'],
}

export const postProductionProjects = [
  {
    id: 'pp-01',
    slug: 'procedural-urban-destruction',
    title: 'Procedural Urban Destruction',
    category: 'VFX',
    tags: ['Houdini', 'Nuke', 'DaVinci Resolve'],
    cardBadges: ['Houdini', 'Nuke', 'Resolve'],
    summary:
      'Full-CG structural collapse and volumetric dust simulation composited in multi-pass EXR for dramatic architectural impact.',
    description:
      'A high-resolution rigid-body and pyroclastic dust simulation built procedurally in Houdini. Concrete fracture constraints, rebar bending, and secondary debris layers were cached and lit in Karma XPU before multi-pass deep compositing in Nuke.',
    duration: '01:45',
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
        id: 'b-01',
        type: 'text',
        title: 'Simulation & Pipeline Notes',
        body: 'Fracture geometry was pre-clustered into primary concrete slabs and fine mortar dust emitters, allowing rapid art-direction iterations without re-simulating the entire city block.',
      },
      {
        id: 'b-02',
        type: 'image',
        title: 'Pre-Fracture Wireframe & Pyro Density Pass',
        mediaUrl: '',
        caption: 'RBD constraint network overlaid with sparse pyroclastic density fields.',
      },
    ],
    recommendedIds: ['pp-02', 'pp-03', 'pp-04'],
  },
  {
    id: 'pp-02',
    slug: 'brutalist-concrete-pavilion',
    title: 'Brutalist Concrete Pavilion',
    category: 'Architectural Visualization',
    tags: ['Blender', 'Cycles', 'DaVinci Resolve'],
    cardBadges: ['Blender', 'Cycles', 'ACES'],
    summary:
      'Photorealistic architectural daylight study exploring raw board-formed concrete, weathered brass, and shallow water caustics.',
    description:
      'An architectural visualization film studying how low-angle afternoon sunlight interacts with cast-in-place concrete, weathered brass fixtures, and a shallow reflecting pool. Textured procedurally with custom displacement maps and graded in ACES.',
    duration: '01:18',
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
        id: 'b-03',
        type: 'text',
        title: 'Material & Daylight Calibration',
        body: 'Measured physical sky angles were paired with subtle atmospheric haze to preserve highlight roll-off across bright concrete soffits.',
      },
      {
        id: 'b-04',
        type: 'image',
        title: 'Courtyard Reflection Study',
        mediaUrl: '',
        caption: 'Still frame rendered at 4K with denoised indirect caustic bounces.',
      },
    ],
    recommendedIds: ['pp-01', 'pp-05', 'pp-06'],
  },
  {
    id: 'pp-03',
    slug: 'orbital-chassis-assembly',
    title: 'Orbital Chassis Assembly',
    category: 'CGI',
    tags: ['Maya', 'Unreal Engine', 'Nuke'],
    cardBadges: ['Maya', 'Unreal Engine', 'Nuke'],
    summary:
      'Hard-surface mechanical lookdev and real-time raytraced sequence crafted for an aerospace propulsion concept.',
    description:
      'Hard-surface CAD cleanup, procedural anodized aluminum wear, and thermal foil shading brought into Unreal Engine 5 Lumen/Path Tracer for rapid editorial camera blocking and final frame delivery.',
    duration: '00:52',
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
        id: 'b-05',
        type: 'text',
        title: 'Real-Time Lookdev Workflow',
        body: 'Using USD stage assembly allowed lighting tweaks to propagate simultaneously between offline path-traced stills and real-time camera previs.',
      },
      {
        id: 'b-06',
        type: 'video',
        title: 'Turntable & Shader Breakdown',
        mediaUrl: '',
        caption: 'Anisotropic brushed metal and carbon-weave roughness pass comparison.',
      },
    ],
    recommendedIds: ['pp-01', 'pp-04', 'pp-06'],
  },
  {
    id: 'pp-04',
    slug: 'kinetic-type-title-sequence',
    title: 'Kinetic Monolith — Title Sequence',
    category: '3D Animation',
    tags: ['Maya', 'Houdini', 'Nuke'],
    cardBadges: ['Maya', 'Bifrost', 'Arnold'],
    summary:
      'Procedural stone-and-ink title sequence driven by audio-reactive keyframe curves and optical film halation.',
    description:
      'A 3D animated opening title sequence blending crisp typographic geometry with sumi-ink fluid reveals. Camera moves were choreographed on bezier rigs and finished with subtle optical halation and film grain in Nuke.',
    duration: '01:12',
    thumbnailUrl: '',
    videoUrl: '',
    hoverHighlight: {
      enabled: true,
      previewVideoUrl: '',
      startSeconds: 15,
      endSeconds: 21,
    },
    blocks: [
      {
        id: 'b-07',
        type: 'text',
        title: 'Choreography & Timing',
        body: 'Every camera cut lands on percussive transients, keeping the pacing tight across a continuous 72-second editorial arc.',
      },
    ],
    recommendedIds: ['pp-03', 'pp-06', 'pp-01'],
  },
  {
    id: 'pp-05',
    slug: 'monsoon-courtyard-rain-vfx',
    title: 'Monsoon Courtyard — Set Extension',
    category: 'VFX',
    tags: ['Nuke', 'Houdini', 'Maya'],
    cardBadges: ['Nuke', 'Houdini', 'Matchmove'],
    summary:
      '3D camera matchmove, wet-surface shader replacement, and multi-layered rain compositing for a live-action plate.',
    description:
      'Live-action plate extension transforming a dry midday courtyard shoot into a moody monsoon evening. Included 3D camera solving, clean-plate paint-out, CG roof extensions, and foreground rain-streak particle passes.',
    duration: '02:18',
    thumbnailUrl: '',
    videoUrl: '',
    hoverHighlight: {
      enabled: true,
      previewVideoUrl: '',
      startSeconds: 20,
      endSeconds: 26,
    },
    blocks: [
      {
        id: 'b-08',
        type: 'image',
        title: 'Plate vs. Final Composite',
        mediaUrl: '',
        caption: 'Day-for-night relighting with wet specular puddle reflections.',
      },
    ],
    recommendedIds: ['pp-01', 'pp-02', 'pp-06'],
  },
  {
    id: 'pp-06',
    slug: 'night-shift-editorial-cut',
    title: 'Night Shift — Director’s Cut',
    category: 'Video Editing',
    tags: ['DaVinci Resolve', 'Nuke'],
    cardBadges: ['DaVinci Resolve', 'Color', 'Sound'],
    summary:
      'Narrative rhythm edit, 2383 film-print color grade, and spatial sound mix for a nocturnal short drama.',
    description:
      'Full offline and online editorial assembly for a nocturnal short film. Structured pacing around ambient room tone and practical street-light transitions, followed by a custom 2383-inspired color grade.',
    duration: '03:05',
    thumbnailUrl: '',
    videoUrl: '',
    hoverHighlight: {
      enabled: true,
      previewVideoUrl: '',
      startSeconds: 30,
      endSeconds: 37,
    },
    blocks: [
      {
        id: 'b-09',
        type: 'text',
        title: 'Editorial & Color Approach',
        body: 'Cut with long overlapping L-cuts to maintain tension while preserving natural actor cadence across handheld night exteriors.',
      },
    ],
    recommendedIds: ['pp-04', 'pp-05', 'pp-02'],
  },
]
