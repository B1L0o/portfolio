// Contenu du portfolio (tiré de CV.pdf) : modifier ici sans toucher au moteur
export const CV = {
  name: 'Robin Paulik',
  tagline: 'Quantum computing & AI engineering student',
  location: 'Paris, France · Relocating to Boston, MA',
  summary: 'Engineering student in quantum computing at EPITA, starting an M.S. in Computer Science (AI & Machine Learning) at Boston University in January 2027. I work across quantum algorithms, systems programming and cloud infrastructure.',
  contact: {
    email: 'robinplk@bu.edu',
    linkedin: 'https://linkedin.com/in/robin-paulik',
    github: 'https://github.com/B1L0o'
  },

  education: [
    {
      short: 'EPITA', school: 'EPITA', logo: 'epita.png', logoAspect: 542 / 369, place: 'Paris, France', dates: '2022 – 2028 (expected)',
      degree: 'Engineer’s Degree (M.S. equivalent), Quantum Computing & Quantum Technologies',
      points: [
        'Coursework: Quantum Error Correction, Quantum Algorithms, Tensor Networks, Post-Quantum Cryptography',
        'Core CS curriculum: Algorithms, Compilers, Operating Systems, Graph Theory, Machine Learning'
      ]
    },
    {
      short: 'Boston University', logo: 'bu.png', logoAspect: 1000 / 607, school: 'Boston University (Metropolitan College)', place: 'Boston, MA, USA', dates: 'Jan. 2027 – Aug. 2027 (expected)',
      degree: 'M.S. in Computer Science, AI & Machine Learning Concentration',
      points: ['Planned coursework: Advanced ML & Neural Networks, Generative AI, Deep Reinforcement Learning']
    },
    {
      short: 'Hawaii Pacific University', logo: 'hpu.png', logoAspect: 2400 / 1224, school: 'Hawaii Pacific University', place: 'Honolulu, HI, USA', dates: 'Jan. 2024 – May 2024',
      degree: 'Exchange Semester in Computer Science',
      points: []
    }
  ],

  experience: [
    {
      short: 'Sopra Steria', logo: 'sopra.png', role: 'R&D Student Researcher (Capstone)', org: 'Sopra Steria', place: 'Paris, France', dates: 'Jun. 2026 – Present',
      points: [
        'Solving energy-network QUBOs with variational/hybrid quantum algorithms (QAOA, QIPM, ADMM)',
        'Benchmarking results against a classical CVXPY baseline and measuring noise impact on Quobly’s emulator'
      ],
      tags: ['QAOA', 'QUBO', 'CVXPY', 'Hybrid algorithms']
    },
    {
      short: 'EPITA', logo: 'epita.png', role: 'Teaching Assistant, SQL Project Lead', org: 'EPITA', place: 'Paris, France', dates: 'Jan. 2026 – Present',
      points: [
        'Lead the SQL project for 600+ students: maintain 20+ exercises and authored 10+ new ones, with automated test suites and reference solutions, using SQLAlchemy and Nix',
        'Support students as part of a TA team (approx. 200 hours) on C, C++, Java, JavaScript and SQL projects: memory management, OOP design patterns, RAII, debugging with GDB and Valgrind'
      ],
      tags: ['SQL', 'SQLAlchemy', 'Nix', 'C / C++', 'Teaching']
    },
    {
      short: 'Space Apps', logo: 'spaceapps.png', role: 'Software Engineer Intern', org: 'Space Applications Services NV/SA', place: 'Brussels, Belgium', dates: 'Sep. 2025 – Jan. 2026',
      points: [
        'Built an async Rust (Tokio) service parsing UDP telemetry from a satellite simulator into Apache Kafka topics',
        'Containerized Yamcs SaaS services (cloud mission control) with Docker, wrote Helm charts and debugged deployments on Kubernetes',
        'Delivered a full-stack role-management feature end to end: React admin page, Django REST Framework APIs and Keycloak integration, implementing 10 RBAC roles from product mockups'
      ],
      tags: ['Rust', 'Tokio', 'Kafka', 'Docker', 'Kubernetes', 'Helm', 'React', 'Django']
    }
  ],

  projects: [
    {
      short: 'Surface Code · IQM', logo: 'iqm.png', name: 'Surface Code on IQM Hardware', badge: '1st place, IQM QEC Challenge',
      team: 'Team of four', dates: 'Nov. 2026', stack: ['Stim', 'Qiskit'],
      points: ['Ran a surface-code memory experiment on IQM’s 54-qubit QPU (400k shots) and compared several decoders']
    },
    {
      short: 'Shor · Discrete Log', name: 'Shor’s Algorithm for Discrete Logarithm', badge: '',
      team: 'Team of three', dates: 'May 2026', stack: ['Q#'],
      points: ['Implemented Shor’s discrete-log algorithm: modular arithmetic and semiclassical (iterative) phase estimation']
    },
    {
      short: 'Tiger Compiler', name: 'Tiger Compiler Frontend', badge: '',
      team: 'Team of three', dates: 'Mar. 2025 – Apr. 2025', stack: ['C++'],
      points: ['Co-developed the frontend of a compiler for the Tiger language: scanner, parser and abstract syntax tree']
    },
    {
      short: '42sh', name: '42sh – POSIX Shell', badge: '',
      team: 'Team of four', dates: 'Jan. 2025', stack: ['C'],
      points: ['Built a POSIX-compliant shell from scratch: parsing, pipelines, redirections and process management (fork/exec)']
    }
  ],

  skills: {
    Quantum: ['Qiskit', 'Q#', 'MPQP', 'Pulser', 'SpinPulse', 'QAOA / VQA', 'QEC fundamentals'],
    Proficient: ['C', 'Python', 'C++', 'Java', 'SQL (PostgreSQL)', 'JavaScript'],
    Familiar: ['Rust', 'React', 'Bash', 'x86 assembly', 'PyTorch', 'OpenCV'],
    'Tools & Infrastructure': ['Git', 'Linux', 'Docker', 'Kubernetes', 'Helm', 'Apache Kafka', 'GitLab CI/CD', 'GDB']
  },

  awards: [
    { name: 'ICPC Pacific Northwest Regional', detail: '2nd place, Hawaii site (Division 1), Silver Medal', dates: 'Apr. 2024' }
  ],
  languages: ['French (native)', 'English (fluent, TOEFL iBT 110/120)'],
  interests: ['Tennis', 'Bass', 'Guitar', 'FPV drones']
};
