export interface JournalOption {
  slug: string;
  name: string;
  shortName: string;
  focus: string;
  featured?: boolean;
}

export const JOURNALS: JournalOption[] = [
  {
    slug: "innovation-astronomy",
    name: "The Innovation Astronomy",
    shortName: "Astronomy",
    focus: "Astrophysics, cosmology, planetary science, and instrumentation",
    featured: true,
  },
  {
    slug: "the-innovation",
    name: "The Innovation",
    shortName: "Flagship",
    focus: "Multidisciplinary breakthrough research across all sciences",
    featured: true,
  },
  {
    slug: "innovation-life",
    name: "The Innovation Life",
    shortName: "Life",
    focus: "Molecular biology, genetics, evolution, and ecology",
  },
  {
    slug: "innovation-geoscience",
    name: "The Innovation Geoscience",
    shortName: "Geoscience",
    focus: "Earth systems, climate science, geology, and oceanography",
  },
  {
    slug: "innovation-materials",
    name: "The Innovation Materials",
    shortName: "Materials",
    focus: "Functional materials, nanomaterials, and condensed matter",
  },
  {
    slug: "innovation-medicine",
    name: "The Innovation Medicine",
    shortName: "Medicine",
    focus: "Translational medicine, clinical breakthroughs, and diagnostics",
  },
  {
    slug: "innovation-energy",
    name: "The Innovation Energy",
    shortName: "Energy",
    focus: "Solar, batteries, hydrogen, fusion, and energy systems",
  },
  {
    slug: "innovation-informatics",
    name: "The Innovation Informatics",
    shortName: "Informatics",
    focus: "Data science, computing systems, and scientific software",
  },
  {
    slug: "innovation-chemistry",
    name: "The Innovation Chemistry",
    shortName: "Chemistry",
    focus: "Catalysis, synthesis, chemical biology, and spectroscopy",
  },
  {
    slug: "innovation-physics",
    name: "The Innovation Physics",
    shortName: "Physics",
    focus: "Quantum, condensed matter, particle, and statistical physics",
  },
  {
    slug: "innovation-mechanics",
    name: "The Innovation Mechanics",
    shortName: "Mechanics",
    focus: "Solid, fluid, bio-mechanics, and aerospace structures",
  },
  {
    slug: "innovation-ai",
    name: "The Innovation AI",
    shortName: "AI",
    focus: "Foundation models, AI for science, and trustworthy machine learning",
  },
  {
    slug: "innovation-optics",
    name: "The Innovation Optics",
    shortName: "Optics",
    focus: "Photonics, lasers, imaging, and optical communications",
  },
  {
    slug: "innovation-ecology",
    name: "The Innovation Ecology",
    shortName: "Ecology",
    focus: "Biodiversity, conservation, and ecosystem sustainability",
  },
  {
    slug: "innovation-engineering",
    name: "The Innovation Engineering",
    shortName: "Engineering",
    focus: "Robotics, manufacturing, civil, and systems engineering",
  },
];

export const JOURNAL_MAP = new Map<string, JournalOption>(
  JOURNALS.map((j) => [j.slug, j])
);

export function isValidJournalSlug(slug: string): boolean {
  return JOURNAL_MAP.has(slug);
}

export function getJournalName(slug: string): string {
  return JOURNAL_MAP.get(slug)?.name ?? slug;
}
