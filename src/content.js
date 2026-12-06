// All copy lives here. Progress windows (from/to) are scroll progress 0..1 — see src/scene/timeline.js.
export const content = {
  name: 'Lai Liang Wei',
  role: 'Software Engineer',
  location: 'Kuala Lumpur, Malaysia',
  resumeUrl: '/resume.pdf',
  audio: '/audio/soundtrack.mp3', // drop your AI song here; button hides if missing

  // Film-subtitle captions during the umbrella sweep
  captions: [
    { from: 0.07, to: 0.12, text: 'It always rains in this city.' },
    { from: 0.14, to: 0.19, text: 'Everyone walks past. Nobody looks up.' },
    { from: 0.205, to: 0.25, text: 'So I kept building, quietly.' },
  ],

  about: {
    from: 0.265,
    to: 0.37,
    heading: 'About',
    lines: [
      'Software engineer from Kuala Lumpur, shipping native mobile apps since 2019.',
      'I work across iOS, Android and backend, mostly on payments and insurance products. A team player who likes hard problems, honest code reviews and learning something new every sprint.',
    ],
    facts: [
      ['Years', '7+'],
      ['Focus', 'iOS · Android'],
      ['Stack', 'Swift · Kotlin · Java'],
    ],
  },

  // Scene 4 (lighter) reveals the first entry; scene 5 (smoke) the rest.
  experience: [
    {
      from: 0.465,
      to: 0.59,
      period: 'Aug 2023 — Present',
      role: 'Senior Software Engineer',
      company: 'Soft Space Sdn Bhd',
      project: 'Wallet Super-App · Android / iOS',
      points: [
        'Native Android and iOS features for a wallet super-app: Kotlin, Swift, MVVM, payments and SDK integrations.',
        'Turn business requirements into technical design with BA and UI/UX teams; analyse, estimate, plan delivery.',
        'Peer code reviews and knowledge sharing across the mobile team.',
      ],
    },
    {
      from: 0.635,
      to: 0.73,
      period: 'Apr 2019 — Jun 2023',
      role: 'Software Engineer',
      company: 'iMocha Sdn Bhd',
      project: 'Insurance Agent App · iOS / Backend',
      points: [
        'Built and maintained the iOS agent app in Objective-C and CoreData.',
        'Designed APIs and SQL for insurance modules, reporting and data housekeeping.',
        'Production support: traced app, API and database issues to root cause and shipped fixes.',
      ],
    },
    {
      from: 0.745,
      to: 0.83,
      period: 'Sep 2017 — Dec 2017',
      role: 'Software Tester (Intern)',
      company: 'Hitachi eBworx — Hokenso',
      project: 'Insurance Project · QA',
      points: [
        'Functional and system testing against business requirements.',
        'Tracked defects with the dev team; validated data with SQL.',
      ],
    },
    {
      from: 0.845,
      to: 0.915,
      period: '2025',
      role: 'WorkSight',
      company: 'Great AI Hackathon',
      project: 'Achievement',
      points: ['An AI-powered tool that tracks working time, so teams can focus on real work, not timesheets.'],
    },
  ],

  resumeCta: { from: 0.93, to: 2, title: 'The rest is on paper.', button: 'Download résumé' },
}
