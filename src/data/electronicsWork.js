export const electronicsConfig = {
  eyebrow: '03 // ELECTRONICS',
  heading: 'Electronics',
  intro:
    'Custom hardware engineering across Embedded Systems, Robotics, UAV / Drones, PCB Design, and CAD & 3D Printing.',
  categories: [
    { id: 'all', label: 'All' },
    { id: 'Embedded Systems', label: 'Embedded Systems' },
    { id: 'Robotics', label: 'Robotics' },
    { id: 'UAV / Drones', label: 'UAV / Drones' },
    { id: 'PCB', label: 'PCB' },
    { id: 'CAD & 3D Printing', label: 'CAD & 3D Printing' },
  ],
  tags: ['STM32', 'ESP32', 'KiCad', 'ROS2', 'Fusion 360', 'PX4'],
}

export const electronicsProjects = [
  {
    id: 'el-01',
    slug: 'autonomous-carbon-quadrotor',
    title: 'Autonomous Carbon Quadrotor',
    category: 'UAV / Drones',
    tags: ['PX4', 'KiCad', 'Fusion 360'],
    cardBadges: ['PX4', 'KiCad', 'Carbon Frame'],
    summary:
      'Custom carrier PCB, long-range telemetry link, and lightweight carbon-fiber airframe engineered for stable payload flight.',
    description:
      'Designed and assembled an autonomous quadrotor platform featuring a custom power-distribution and flight-controller carrier board, vibration-isolated IMU mounting, and tuned PX4 flight stack.',
    duration: '02:10',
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
        id: 'el-b1',
        type: 'text',
        title: 'Avionics & Power Architecture',
        body: '4-layer carrier PCB separates high-current ESC traces from sensitive barometer and magnetometer buses with dedicated LDO regulation.',
      },
      {
        id: 'el-b2',
        type: 'image',
        title: '4-Layer Carrier PCB Layout',
        mediaUrl: '',
        caption: 'KiCad routing with impedance-controlled telemetry lines.',
      },
    ],
    recommendedIds: ['el-02', 'el-03', 'el-04'],
  },
  {
    id: 'el-02',
    slug: 'three-axis-brushless-gimbal',
    title: '3-Axis Brushless Gimbal Rig',
    category: 'Robotics',
    tags: ['STM32', 'Fusion 360', 'KiCad'],
    cardBadges: ['STM32', 'FOC', 'CAD'],
    summary:
      'Precision brushless actuator assembly with custom 3D-printed structural mounts and closed-loop PID firmware.',
    description:
      'Built a compact 3-axis camera stabilization rig driven by field-oriented control (FOC) motor drivers and magnetic encoders on an STM32 microcontroller.',
    duration: '01:38',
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
        id: 'el-b3',
        type: 'text',
        title: 'Control Loop & Mechanical Stiffness',
        body: '14-bit magnetic encoders feed a 2 kHz PID loop, eliminating horizon drift during rapid pan transitions.',
      },
    ],
    recommendedIds: ['el-01', 'el-05', 'el-06'],
  },
  {
    id: 'el-03',
    slug: 'telemetry-sensor-node-pcb',
    title: 'LoRa Environmental Sensor Node',
    category: 'PCB',
    tags: ['KiCad', 'ESP32'],
    cardBadges: ['KiCad', 'ESP32', 'LoRa'],
    summary:
      'Ultra-low-power 4-layer sensor board with solar MPPT charging and sub-GHz telemetry.',
    description:
      'End-to-end schematic capture, 4-layer PCB layout, and reflow assembly for a field-deployable telemetry node capable of months of autonomous battery operation.',
    duration: '01:14',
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
        id: 'el-b4',
        type: 'image',
        title: 'Assembled Rev-B Board',
        mediaUrl: '',
        caption: 'Reflowed SMD prototype with conformal moisture protection.',
      },
    ],
    recommendedIds: ['el-01', 'el-04', 'el-06'],
  },
  {
    id: 'el-04',
    slug: 'rtos-motor-telemetry-controller',
    title: 'Real-Time Motor Telemetry Unit',
    category: 'Embedded Systems',
    tags: ['STM32', 'KiCad'],
    cardBadges: ['STM32', 'FreeRTOS', 'CAN Bus'],
    summary:
      'Deterministic FreeRTOS firmware reading high-speed Hall sensors, current shunts, and CAN bus frames.',
    description:
      'Embedded firmware and interface board for real-time motor diagnostics, streaming phase current and thermal curves over CAN-FD at 1 kHz.',
    duration: '01:28',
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
        id: 'el-b5',
        type: 'text',
        title: 'Firmware Timing Budget',
        body: 'DMA-backed ADC sampling keeps CPU interrupt overhead under 8%, leaving ample headroom for CAN telemetry.',
      },
    ],
    recommendedIds: ['el-02', 'el-03', 'el-05'],
  },
  {
    id: 'el-05',
    slug: 'modular-camera-cage-cad',
    title: 'Modular Cinema Rig & Enclosure',
    category: 'CAD & 3D Printing',
    tags: ['Fusion 360'],
    cardBadges: ['Fusion 360', 'CF-Nylon', '3D Print'],
    summary:
      'Carbon-reinforced nylon camera accessories and weather-sealed electronics enclosures designed in Fusion 360.',
    description:
      'Parametric CAD assemblies printed in PA12-CF with brass heat-set inserts, built to house custom battery plates and wireless timecode modules on set.',
    duration: '01:02',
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
        id: 'el-b6',
        type: 'image',
        title: 'Exploded CAD Assembly',
        mediaUrl: '',
        caption: 'Snap-fit gasketed housing with captive M3 hardware.',
      },
    ],
    recommendedIds: ['el-02', 'el-01', 'el-06'],
  },
  {
    id: 'el-06',
    slug: 'omnidirectional-rover-platform',
    title: 'ROS2 Omnidirectional Rover',
    category: 'Robotics',
    tags: ['ROS2', 'ESP32', 'Fusion 360'],
    cardBadges: ['ROS2', 'LiDAR', 'Mecanum'],
    summary:
      'Compact indoor SLAM rover integrating 2D LiDAR mapping, mecanum odometry, and wireless teleoperation.',
    description:
      'A custom-built mobile robotics testbed running ROS2 navigation nodes on an onboard SBC paired with an ESP32 low-level wheel controller.',
    duration: '02:04',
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
        id: 'el-b7',
        type: 'video',
        title: 'SLAM Mapping Run',
        mediaUrl: '',
        caption: 'Live occupancy grid generation and waypoint traversal.',
      },
    ],
    recommendedIds: ['el-02', 'el-04', 'el-01'],
  },
]

