// Loadout — the skills constellation. Built from the résumé (source of truth):
// public/Sahil-Pandey-Resume.pdf. Every entry carries `years` (time since first
// put on the line) and `usedAt` — the level whose world lights up when the node
// is inspected, matching the CareerMap chapters.

export type LevelId = 'ebay' | 'cme' | 'intel' | 'projects';

export interface Skill {
  name: string;
  /** 0..1 — shown as the meter fill on hover cards. */
  proficiency: number;
  years: number;
  /** Which chapter(s) the skill was forged in. Drives CareerMap highlight + node ink. */
  usedAt: LevelId[];
  /** One line from the résumé, for the hover card. */
  note: string;
}

export interface SkillCategory {
  id: string;
  name: string;
  /** Cluster ink, from the chapter palette the skills were mostly used in. */
  ink: string;
  skills: Skill[];
}

export const skillCategories: SkillCategory[] = [
  {
    id: 'languages',
    name: 'Languages',
    ink: '#86efbe',
    skills: [
      { name: 'Java', proficiency: 0.95, years: 3, usedAt: ['cme'], note: 'Performance work on 30% of CME services; Spark jobs in Java.' },
      { name: 'Python', proficiency: 0.85, years: 3, usedAt: ['ebay', 'cme', 'intel'], note: 'Spark pipelines at CME, reliability tooling at eBay, image automation at Intel.' },
      { name: 'Go', proficiency: 0.7, years: 1, usedAt: ['ebay'], note: 'Internal tooling for incident mitigation at eBay.' },
      { name: 'JavaScript', proficiency: 0.75, years: 3, usedAt: ['projects'], note: 'Chatty — real-time chat web app.' },
      { name: 'SQL', proficiency: 0.85, years: 3, usedAt: ['cme', 'intel'], note: 'Query tuning: 25% latency cut on Cassandra/SQL reads at CME.' },
    ],
  },
  {
    id: 'backend',
    name: 'Frameworks & Backend',
    ink: '#ff9c70',
    skills: [
      { name: 'Spring Boot', proficiency: 0.9, years: 3, usedAt: ['cme'], note: 'Core framework across CME trading-adjacent services.' },
      { name: 'Microservices Architecture', proficiency: 0.85, years: 3, usedAt: ['ebay', 'cme'], note: '1000+ microservices at eBay; 30% of CME estate on perf duty.' },
      { name: 'REST APIs', proficiency: 0.85, years: 3, usedAt: ['cme', 'projects'], note: 'CME services; Chatty + CoviDB REST backends.' },
      { name: 'Design Patterns', proficiency: 0.75, years: 3, usedAt: ['cme', 'intel'], note: 'Applied across CME services and Intel host tooling.' },
    ],
  },
  {
    id: 'data',
    name: 'Data & Streaming',
    ink: '#86efbe',
    skills: [
      { name: 'Apache Kafka', proficiency: 0.9, years: 3, usedAt: ['cme'], note: 'Ingestion pipeline — 40% of CME scope, real-time market data.' },
      { name: 'Apache Spark', proficiency: 0.9, years: 3, usedAt: ['cme'], note: '50% of CME scope: Spark + Python batch pipelines on EMR.' },
      { name: 'Data Pipelines', proficiency: 0.9, years: 3, usedAt: ['cme', 'ebay'], note: 'Built end-to-end ingestion → transform → report chains.' },
      { name: 'Distributed Systems', proficiency: 0.8, years: 3, usedAt: ['ebay', 'cme'], note: 'The through-line: microservices, Kafka, Spark, 1000-service estates.' },
      { name: 'Hive', proficiency: 0.7, years: 3, usedAt: ['cme'], note: 'Warehouse queries in the CME data platform.' },
    ],
  },
  {
    id: 'cloud',
    name: 'Cloud & DevOps',
    ink: '#9dccff',
    skills: [
      { name: 'AWS (EC2/S3/EMR)', proficiency: 0.85, years: 3, usedAt: ['cme'], note: 'Cost cut 20% across the CME estate; Spark on EMR.' },
      { name: 'GCP', proficiency: 0.7, years: 2, usedAt: ['cme'], note: 'Secondary cloud in the CME deployment mix.' },
      { name: 'Docker', proficiency: 0.8, years: 3, usedAt: ['ebay', 'cme'], note: 'Containerized services at both eBay and CME.' },
      { name: 'Kubernetes', proficiency: 0.7, years: 2, usedAt: ['ebay', 'cme'], note: 'Orchestration in the CME + eBay deploy paths.' },
      { name: 'CI/CD (Jenkins, GH Actions)', proficiency: 0.85, years: 3, usedAt: ['cme', 'projects'], note: 'Deploy time down 60% on CME pipelines.' },
      { name: 'Maven / Gradle', proficiency: 0.75, years: 3, usedAt: ['cme'], note: 'Build tooling across Java services.' },
      { name: 'GitLab CI', proficiency: 0.65, years: 2, usedAt: ['cme'], note: 'Secondary pipeline runner at CME.' },
    ],
  },
  {
    id: 'databases',
    name: 'Databases',
    ink: '#9dccff',
    skills: [
      { name: 'Cassandra', proficiency: 0.8, years: 3, usedAt: ['cme'], note: '25% query-time cut via modeling + tuning.' },
      { name: 'PostgreSQL', proficiency: 0.75, years: 2, usedAt: ['cme', 'projects'], note: 'CME services + project backends.' },
      { name: 'MySQL', proficiency: 0.7, years: 3, usedAt: ['projects'], note: 'CoviDB — COVID resource tracker database.' },
      { name: 'SQL Server', proficiency: 0.65, years: 2, usedAt: ['intel'], note: 'Host tooling data at Intel.' },
      { name: 'Data Modeling', proficiency: 0.8, years: 3, usedAt: ['cme'], note: 'Schema design behind the 25% latency win.' },
    ],
  },
  {
    id: 'systems',
    name: 'Systems & Tools',
    ink: '#ff9c70',
    skills: [
      { name: 'Linux / Unix', proficiency: 0.85, years: 4, usedAt: ['ebay', 'cme', 'intel'], note: 'Daily driver from VIT labs through every role since.' },
      { name: 'Git', proficiency: 0.9, years: 4, usedAt: ['ebay', 'cme', 'intel', 'projects'], note: 'Every line since 2019.' },
      { name: 'IntelliJ / VS Code', proficiency: 0.85, years: 3, usedAt: ['cme', 'projects'], note: 'Java at CME, everything else everywhere.' },
      { name: 'JIRA / Confluence', proficiency: 0.8, years: 3, usedAt: ['cme', 'ebay'], note: 'Agile tracking across both enterprise roles.' },
      { name: 'Performance Profiling', proficiency: 0.8, years: 3, usedAt: ['ebay', 'cme', 'intel'], note: 'RCA + profiling: the 25% query cut, 30% Intel speedup.' },
    ],
  },
  {
    id: 'ai',
    name: 'AI & Automation',
    ink: '#dda9ff',
    skills: [
      { name: 'GenAI Integrations (LLMs/APIs)', proficiency: 0.7, years: 1, usedAt: ['ebay'], note: 'LLM API integrations in eBay reliability tooling.' },
      { name: 'Workflow Automation', proficiency: 0.8, years: 2, usedAt: ['ebay', 'intel'], note: '4 concurrent camera streams automated at Intel — 50% less manual validation.' },
    ],
  },
  {
    id: 'practices',
    name: 'Engineering Practices',
    ink: '#f0c674',
    skills: [
      { name: 'Data Structures & Algorithms', proficiency: 0.85, years: 4, usedAt: ['projects'], note: 'NEO AIR 444 (top 0.1%), Upraised Embark top 0.25%.' },
      { name: 'System Design', proficiency: 0.8, years: 3, usedAt: ['ebay', 'cme'], note: 'Design reviews across 1000+ microservices.' },
      { name: 'Agile / Scrum', proficiency: 0.85, years: 3, usedAt: ['cme', 'ebay'], note: 'Two-week cadences since the first standup.' },
      { name: 'Root Cause Analysis', proficiency: 0.9, years: 1, usedAt: ['ebay'], note: 'Post-incident RCAs on the 1000-microservice estate.' },
      { name: 'Production Support', proficiency: 0.9, years: 1, usedAt: ['ebay'], note: 'Incident mitigation — the whole eBay chapter.' },
    ],
  },
];

export const totalSkills = skillCategories.reduce((n, c) => n + c.skills.length, 0);

/** Every level id mentioned by any skill — used to dim CareerMap nodes on hover. */
export function levelsForSkill(skill: Skill): LevelId[] {
  return skill.usedAt;
}
