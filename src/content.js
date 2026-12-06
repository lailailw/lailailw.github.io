// All copy lives here.
// Windows are chapter-local: { ch, from, to } with from/to in 0..1 of that chapter (see src/scene/timeline.js).
export const content = {
  name: 'Lai Liang Wei',
  role: 'Software Engineer',
  location: 'Kuala Lumpur, Malaysia',
  resumeUrl: '/resume.pdf',
  contact: [
    { label: 'Email', value: 'liangwei261@gmail.com', href: 'mailto:liangwei261@gmail.com' },
    { label: 'LinkedIn', value: 'linkedin.com/in/liang-wei-lai', href: 'https://www.linkedin.com/in/liang-wei-lai-4b2444116/' },
  ],

  contactLine: 'Rain or not, I usually reply within a day.',

  // AI songs. Played in the AFK room; Sound toggle works anywhere.
  songs: [
    { title: 'Black in the Smoke', src: '/audio/song1.mp3', cover: '/audio/song1.jpg' },
    { title: 'Midnight Pulse', src: '/audio/song2.mp3', cover: '/audio/song2.jpg' },
    { title: 'Midnight Pulse (Remix)', src: '/audio/song3.mp3', cover: '/audio/song3.jpg' },
  ],
  songCredit: 'by lw - made by SUNO',

  // ---------- city ----------
  hero: { ch: 'city', from: -1, to: 0.092 },
  captions: [
    { ch: 'city', from: 0.184, to: 0.316, text: 'It always rains in this city.' },
    { ch: 'city', from: 0.368, to: 0.5, text: 'Everyone walks past. Nobody looks up.' },
    { ch: 'city', from: 0.539, to: 0.658, text: 'So I kept building, quietly.' },
  ],
  about: {
    ch: 'city',
    from: 0.697,
    to: 0.974,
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

  // ---------- lighter + exhale ----------
  experienceLabel: { from: ['lighter', 0.34], to: ['exhale', 0.66] },
  experience: [
    {
      ch: 'lighter',
      from: 0.386,
      to: 0.955,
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
      ch: 'exhale',
      from: 0.06,
      to: 0.26,
      period: 'Apr 2019 — Jun 2023',
      role: 'Software Engineer',
      company: 'iMocha Sdn Bhd',
      project: 'Insurance Agent App · iOS / Backend',
      points: [
        'Built and maintained the iOS agent app in Objective-C and CoreData.',
        'Built the backend in Grails on Oracle DB, deployed on JBoss: APIs and SQL for insurance modules, reporting and data housekeeping.',
        'Production support: traced app, API and database issues to root cause and shipped fixes.',
      ],
    },
    {
      ch: 'exhale',
      from: 0.28,
      to: 0.46,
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
      ch: 'exhale',
      from: 0.48,
      to: 0.64,
      period: '2025',
      role: 'WorkSight',
      company: 'Great AI Hackathon',
      project: 'Achievement',
      points: ['An AI-powered tool that tracks working time, so teams can focus on real work, not timesheets.'],
    },
  ],
  resumeCta: { ch: 'exhale', from: 0.66, to: 0.875, title: 'The rest is on paper.', button: 'Download résumé' },

  // ---------- desk: projects ----------
  // TODO(user): replace links / blurbs with your real demos. url: null = private (shown as "Private · NDA").
  projectsLabels: [
    { ch: 'desk', from: 0.05, to: 0.86 },
    { ch: 'still', from: 0.06, to: 0.84 },
  ],
  projects: [
    {
      ch: 'desk',
      from: 0.08,
      to: 0.48,
      name: 'WorkSight',
      kind: 'Great AI Hackathon 2025',
      stack: 'AI · Web',
      blurb: 'Tracks working time automatically, so teams focus on real work instead of timesheets.',
      url: '#',
      code: ['const session = await worksight.track(user)', 'session.on("idle", pause)', 'session.on("focus", resume)', 'report.weekly({ team, noTimesheets: true })'],
    },
    {
      ch: 'desk',
      from: 0.5,
      to: 0.84,
      name: 'Wallet Super-App',
      kind: 'Soft Space · Android / iOS',
      stack: 'Kotlin · Swift · MVVM',
      blurb: 'Payments, mini-services and partner SDKs inside one native wallet, shipped on both platforms.',
      url: null,
      code: ['class PayViewModel(', '  private val repo: WalletRepo', ') : ViewModel() {', '  val state = repo.balance().stateIn(scope)', '  fun pay(qr: Qr) = launch { repo.pay(qr) }', '}'],
    },
    {
      ch: 'still',
      from: 0.1,
      to: 0.48,
      name: 'Insurance Agent App',
      kind: 'iMocha · iOS / Backend',
      stack: 'Objective-C · CoreData · Grails · Oracle DB · JBoss',
      blurb: 'The field app agents use to quote, submit and track policies, plus the APIs behind it.',
      url: null,
      code: ['- (void)syncPolicies {', '  NSFetchRequest *req = [Policy fetchRequest];', '  [self.api upload:[ctx executeFetchRequest:req]];', '}', 'SELECT agent_id, COUNT(*) FROM policy GROUP BY 1;'],
    },
    {
      ch: 'still',
      from: 0.5,
      to: 0.82,
      name: 'Comic-Panel Portfolio',
      kind: 'Personal · Web',
      stack: 'GSAP · Lenis · HTML/CSS',
      blurb: 'My first playground: a scroll-driven comic with a music video and a phone that plays my AI songs.',
      url: 'https://dummyjj.github.io',
      code: ['gsap.timeline({ scrollTrigger: panel })', '  .to(".title", { autoAlpha: 0 })', '  .fromTo(camera, { zoom: 1 }, { zoom: 6 })', 'player.load(songs[0])'],
    },
  ],

  // ---------- room: AFK space ----------
  room: {
    hint: 'Stay a while. Click around.',
    // lines he mumbles when clicked
    lines: [
      'Just one more bug. Then I sleep.',
      'The rain sounds better than any playlist. Almost.',
      'Ship it. We will fix it on Monday.',
      'Some nights the code compiles on the first try. Not tonight.',
      'Stay as long as you like.',
    ],
    hotspots: {
      monitor: 'Projects',
      lamp: 'Lamp',
      window: 'Window',
      man: 'Him',
      music: 'Music',
      contact: 'Contact',
    },
  },
}
