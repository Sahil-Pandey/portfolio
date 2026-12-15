export const chapters = [
  {
    id: 'ebay', name: 'eBay', title: 'eBay', period: '2026–present', color: '#ff9c70',
    label: 'Incident Room', role: 'Software Engineer', dates: 'Feb 2026–Present',
    artwork: '/media/ebay.webp',
  },
  {
    id: 'cme', name: 'CME Group', title: 'CME Group', period: '2023–2026', color: '#86efbe',
    label: 'Market Floor', role: 'Software Engineer II', dates: 'Jul 2023–Feb 2026',
    artwork: '/media/cme.webp',
  },
  {
    id: 'intel', name: 'Intel', title: 'Intel', period: '2022–2023', color: '#9dccff',
    label: 'Silicon Lab', role: 'Software Engineer Intern', dates: 'Dec 2022–Jun 2023',
    artwork: '/media/intel.webp',
  },
  {
    id: 'projects', name: 'VIT', title: 'VIT Vellore', period: '2019–2023', color: '#dda9ff',
    label: 'Project Arcade', role: 'B.Tech · Computer Science', dates: '2019–2023',
    artwork: '/media/vit.webp',
  },
] as const;

export type ChapterId = typeof chapters[number]['id'];
