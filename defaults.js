export default {

    ticker: [
      'Student, Developer & Linux Enthusiast', 'I use Arch, btw', '25+ distros hopped',
      'Python', 'JavaScript', 'Web Development', 'Linux', 'Command Line',
      'Git', 'Building for fun', 'Not currently looking for work', 'Chattogram, Bangladesh'
    ],

    journey: [
      {
        yr: '2013 — 2014', datetime: '2013/2014', badge: '◇',
        t: 'Chittagong Ideal School',
        s: 'Primary Education',
        d: 'This is where my journey began as a student, but my family had to relocate for work, so I couldn\'t continue there.',
        tags: ['Beginnings'],
        img: 'images/school-chittagong-ideal-school.webp',
        imgW: 900, imgH: 650,
        imgAlt: 'Chittagong Ideal High School campus building in Chattogram, Bangladesh'
      },
      {
        yr: '2015 — 2016', datetime: '2015/2016', badge: '◈',
        t: 'Cox\'s Bazar Collegiate and KG School',
        s: 'Primary Education',
        d: 'A school in my native village where I made a lot of memories.',
        tags: ['Village school'],
        img: 'images/school-coxs-bazar-collegiate-kg.webp',
        imgW: 900, imgH: 675,
        imgAlt: 'Ahnaf Abrar Musnad receiving an award at Cox’s Bazar Collegiate and KG School'
      },
      {
        yr: '2017 — 2019', datetime: '2017/2019', badge: '✦',
        t: 'West Nasirabad City Corporation Kindergarten School',
        s: 'Primary Education',
        d: 'A phase of dealing with continuous school changes — some friends from here are still with me today.',
        tags: ['Adaptability'],
        img: 'images/school-west-nasirabad-kindergarten.webp',
        imgW: 900, imgH: 884,
        imgAlt: 'Emblem of West Nasirabad Abdul Hakim City Corporation Kindergarten School in Chattogram'
      },
      {
        yr: '2020 — 2026', datetime: '2020/2026', badge: '◉',
        t: 'Government Muslim High School',
        s: 'Middle School / SSC',
        d: 'Took the admission tests, got in, and sat my SSC examination here.',
        tags: ['SSC'],
        img: 'images/school-government-muslim-high.webp',
        imgW: 548, imgH: 438,
        imgAlt: 'Ahnaf Abrar Musnad with classmates at Government Muslim High School in Chattogram'
      }
    ],

    skills: [
      {
        id: 'webdev', icon: '✧', name: 'Web Development', sub: 'Building for the web',
        pct: 85, accent: 'var(--v)',
        axes: [
          ['HTML/CSS', 85], ['JavaScript', 60], ['React', 65],
          ['Vue', 55], ['Tailwind CSS', 75], ['Responsive design', 80]
        ],
        chips: ['React', 'Vue', 'Tailwind CSS', 'JavaScript', 'HTML', 'CSS']
      },
      {
        id: 'python', icon: '⌘', name: 'Python', sub: 'Scripting & automation',
        pct: 80, accent: 'var(--c)',
        axes: [
          ['Core Python', 85], ['Django', 70], ['NumPy', 75],
          ['Pandas', 70], ['Matplotlib', 65], ['Scripting', 85]
        ],
        chips: ['Python', 'Django', 'NumPy', 'Pandas', 'Matplotlib']
      },
      {
        id: 'linux', icon: '◐', name: 'Linux / Systems', sub: 'The terminal is home',
        pct: 88, accent: 'var(--p)',
        axes: [
          ['Arch Linux', 90], ['Command Line', 85], ['System administration', 80],
          ['Package management', 85], ['Shell scripting', 75], ['Troubleshooting', 90]
        ],
        chips: ['Arch Linux', 'Bash', 'Systemd', 'Package management', 'Shell scripting']
      },
      {
        id: 'cli', icon: '▤', name: 'Command Line', sub: 'Faster than GUI',
        pct: 85, accent: 'var(--a)',
        axes: [
          ['Bash', 85], ['Git CLI', 80], ['Text editors (vim/nano)', 75],
          ['Piping & redirection', 85], ['Process management', 80], ['Automation', 75]
        ],
        chips: ['Bash', 'Git', 'Vim', 'Nano', 'Tmux', 'SSH']
      },
      {
        id: 'git', icon: '⚡', name: 'Git', sub: 'Version control',
        pct: 70, accent: 'var(--ok)',
        axes: [
          ['Basic operations', 85], ['Branching', 75], ['Merging', 70],
          ['Rebasing', 60], ['GitHub', 80], ['Collaboration', 65]
        ],
        chips: ['Git', 'GitHub', 'GitLab', 'Version control', 'Branching']
      },
      {
        id: 'javascript', icon: '✦', name: 'JavaScript', sub: 'Web interactivity',
        pct: 60, accent: 'var(--c)',
        axes: [
          ['ES6+', 65], ['DOM manipulation', 70], ['Async/await', 60],
          ['Fetch API', 65], ['Vanilla JS', 70], ['Frameworks', 50]
        ],
        chips: ['JavaScript', 'ES6', 'DOM', 'Fetch API', 'Async/await']
      }
    ],

    cases: [
      {
        year: '2026', client: 'Personal project', kind: 'Portfolio',
        title: 'A portfolio built from scratch, no framework needed',
        desc: 'This is a portfolio built with raw, vanilla web technologies — zero frameworks, zero build step. But I don\'t like Vanilla OS!!',
        kpis: [['0', 'Dependencies'], ['100%', 'Mine'], ['Fast', 'Performance']],
        stack: ['HTML', 'CSS', 'Vanilla JS'],
        img: 'images/project-portfolio-vanilla-web.webp',
        imgW: 960, imgH: 576,
        imgAlt: 'Screenshot of Ahnaf Abrar Musnad’s hand-built vanilla HTML, CSS, and JavaScript portfolio website',
        role: 'Solo build, for fun',
        repo: 'https://github.com/ahnafmusnad/Portfolio',
        repoLabel: 'GitHub',
        problem: 'I wanted a portfolio that was truly mine — every line of code written by me, no frameworks hiding the details, no build step obscuring what\'s actually happening.',
        approach: [
          'Built entirely with vanilla web technologies — animated canvas backdrop, custom smooth-scroll reveal system, an interactive skills radar chart, and a dark/light theme toggle.',
          'All without any frontend framework, just to prove it could be done and to actually understand what libraries like GSAP abstract away.',
          'The radar chart is custom SVG, the backdrop is raw Canvas API, the scroll system is IntersectionObserver — I understand every line because I wrote every line.'
        ],
        outcome: [
          'A site that\'s fast, dependency-free, and fully mine.',
          'I understand every line of it because I wrote every line of it.'
        ]
      },
      {
        year: '2026', client: 'Personal project', kind: 'Full-stack website',
        title: 'The Museum of Almost — a digital museum of near-misses',
        desc: 'A five-wing virtual museum of documented historical near-misses, with a Django backend behind a mood-first, hand-built frontend.',
        kpis: [['Full-stack', 'Django'], ['Editorial', 'Design'], ['Interactive', 'Frontend']],
        stack: ['Python', 'Django', 'HTML', 'CSS', 'Vanilla JS'],
        img: 'images/project-museum-of-almost.webp',
        imgW: 1263, imgH: 656,
        imgAlt: 'The Museum of Almost full-stack Django virtual museum website landing page by Ahnaf Abrar Musnad',
        role: 'Concept, design direction, frontend & backend build',
        repo: 'https://museumofalmost.onrender.com/',
        repoLabel: 'Live site',
        problem: 'In today\'s world, uniqueness is a commodity. I wanted to build a museum that celebrated the almosts — the near-misses, the "what ifs", the historical events that could have gone differently.',
        approach: [
          'Built the frontend from raw HTML/CSS/JS, with a focus on minimalism and uniqueness.',
          'Used Django to handle exhibit storage, the "Submit an Almost" loan-card form, and newsletter signups, replacing the placeholder client-side form handlers with real models and views.',
          'Kept the frontend\'s atmosphere intact, a cursor-following flashlight, day/night toggle, and an ambient Web Audio room tone — while moving content and form handling server-side.'
        ],
        outcome: [
          'A working full-stack site: real submissions land in the database, the newsletter form actually stores addresses, and exhibits can be managed through Django admin rather than hardcoded in JS.',
          'Learned a lot about Django\'s ORM, views, and forms, and how to integrate a backend with a custom frontend without losing the original design intent.'
        ]
      },
      {
        year: '2026', client: 'Personal project', kind: 'Terminal music player',
        title: 'Kobramusic - a terminal based music player that respects your RAM',
        desc: 'A terminal-based music player built on Textual. Plays local files and YouTube in the same queue via libmpv and yt-dlp, with synced lyrics, album artwork and a real audio visualiser — all inside your terminal, at a fraction of the RAM a browser tab running Spotify uses.',
        kpis: [['Light', 'RAM usage'], ['Terminal', 'Native'], ['Python', 'Powered']],
        stack: ['Python', 'Textual', 'libmpv', 'yt-dlp'],
        img: 'images/project-kobramusic-terminal-player.webp',
        imgW: 1280, imgH: 768,
        imgAlt: 'Kobramusic Python Textual terminal music player running on Arch Linux with queue, lyrics, and audio visualiser',
        role: 'Solo build',
        repo: 'https://github.com/ahnafmusnad/kobramusic',
        repoLabel: 'GitHub',
        problem: 'Browser-based music players are resource hogs. I wanted something that lived in the terminal, where I spend most of my time anyway, and didn\'t eat half my RAM just to play audio.',
        approach: [
          'Built around a typed async event bus: the playback engine, library and downloads never touch UI code, which is what makes `--headless` and full headless testing possible.',
          'Playback goes through libmpv with a pluggable backend (a silent `NullBackend` runs the whole app in CI), and remote tracks resolve a fresh signed stream URL right before loading so queued YouTube tracks never expire.',
          'Local files and YouTube live in the same queue, with FTS5 search over 100k+ tracks, smart playlists, lyrics with LRCLIB fallback, and a real-time visualiser.'
        ],
        outcome: [
          'Genuinely my daily driver for music now.',
          'Lighter on system resources than Spotify by a wide margin.'
        ]
      }
    ],

    stackA: [
      ['◆', 'Python'], ['⬡', 'JavaScript'], ['▲', 'React'], ['◈', 'Vue'],
      ['⚡', 'Django'], ['✧', 'Tailwind CSS'], ['◐', 'NumPy'], ['⌁', 'Pandas'],
      ['✳', 'Matplotlib'], ['◇', 'Git'], ['⬢', 'GitHub'], ['◉', 'Bash']
    ],
    stackB: [
      ['✎', 'VS Code'], ['◍', 'Arch Linux'], ['⟡', 'Claude Code'], ['▤', 'Claude Opus'],
      ['⌘', 'Terminal'], ['⬣', 'yt-dlp'], ['⚙', 'Systemd'], ['◎', 'Package managers'],
      ['☁', 'AUR'], ['▶', 'NixOS'], ['⎔', 'Shell scripting'], ['✦', 'SSH']
    ],


    rail: [
      ['hero', 'Intro'], ['about', 'About'], ['principles', 'Principles'],
      ['journey', 'Journey'], ['skills', 'Skills'], ['work', 'Work'],
      ['stack', 'Toolkit'], ['process', 'Process'], ['interests', 'Interests'],
      ['community', 'Community'], ['milestones', 'Milestones'],
      ['blogs', 'Blogs'], ['contact', 'Contact']
    ]
  };