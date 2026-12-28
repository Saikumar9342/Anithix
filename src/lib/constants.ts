import { CATALOG, defaultManifest } from "@/lib/brand-manifest";
export const SITE_CONFIG = {
  name: "ANITHIX",
  tagline: "Building Intelligent Products For The Future.",
  description:
    "Anithix creates AI-powered software products, automation platforms, developer tools, and digital experiences that empower individuals and businesses.",
  url: "https://anithix.com",
  email: "hello@anithix.com",
  github: "https://github.com/anithix",
  linkedin: "https://linkedin.com/company/anithix",
};

// Legacy component compatibility; source identity from the same catalog.
export const PRODUCTS = CATALOG.filter(p => p.visibility === "public").map(p => ({
  id: p.id, name: p.defaultName, category: p.category, tagline: p.tagline, description: p.description,
  color: defaultManifest().products[p.id].theme.primary, accentColor: defaultManifest().products[p.id].theme.accent,
  gradient: "from-slate-900 via-slate-800 to-slate-900", features: [...p.workflow], status: p.status === "Available" ? "launching" : "development"
}));

export const NAV_LINKS = [
  { label: "Products", href: "/products" },
  { label: "Ecosystem", href: "/ecosystem" },
  { label: "Timeline", href: "/timeline" },
  { label: "About", href: "/about" },
  { label: "Contact", href: "/contact" },
];

export const TECH_STACK = {
  frontend: ["Next.js", "React", "TypeScript", "Tailwind CSS"],
  backend: ["FastAPI", "Node.js", "Express", "Python"],
  databases: ["PostgreSQL", "MongoDB"],
  ai: ["Ollama", "OpenRouter", "Groq", "Together AI", "OpenAI APIs"],
  infrastructure: ["Docker", "Linux", "Apache", "Nginx"],
};

export const TIMELINE = [
  { year: "2024", title: "Foundation", description: "Anithix is founded with a vision to build intelligent software products." },
  { year: "2025", title: "Product Development", description: "Core products enter active development. Building the ecosystem." },
  { year: "2026", title: "Graviton Launch", description: "Graviton multi-provider AI workspace is available through its existing hostname." },
  { year: "2026", title: "Atom Platform", description: "Resume-Agent is the designated Atom product; its intended hosting mapping needs verification." },
  { year: "2026", title: "Orbis Automation", description: "Orbis provides an approval-first creator workflow." },
  { year: "2027", title: "Ecosystem Expansion", description: "A shared brand system and further product integration are planned." },
  { year: "2028+", title: "Future Innovations", description: "AI agents, robotics, and next-generation automation systems." },
];
