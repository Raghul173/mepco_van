export interface DepartmentOption {
  short: string;
  full: string;
  aliases: string[];
}

export const DEPARTMENT_OPTIONS: DepartmentOption[] = [
  {
    short: 'CSE',
    full: 'Computer Science and Engineering',
    aliases: ['cse', 'computer science and engineering', 'computer science', 'comp sci', 'cs'],
  },
  {
    short: 'ECE',
    full: 'Electronics and Communication Engineering',
    aliases: [
      'ece',
      'electronics and communication engineering',
      'electronics and communication',
      'electronics comm',
    ],
  },
  {
    short: 'Civil',
    full: 'Civil Engineering',
    aliases: ['civil', 'civil engineering', 'civil engg'],
  },
  {
    short: 'EEE',
    full: 'Electrical and Electronics Engineering',
    aliases: [
      'eee',
      'electrical and electronics engineering',
      'electrical and electronics enginnering',
      'electrical and electronics',
    ],
  },
  {
    short: 'Mech',
    full: 'Mechanical Engineering',
    aliases: ['mech', 'mechanical engineering', 'mechanical engg', 'mechanical'],
  },
  {
    short: 'IT',
    full: 'Information Technology',
    aliases: ['it', 'information technology', 'information tech', 'info tech'],
  },
  {
    short: 'Bio Tech',
    full: 'Bio Technology',
    aliases: ['bio tech', 'biotech', 'bio technology', 'biotechnology'],
  },
  {
    short: 'AIDS',
    full: 'Artificial Intelligence and Data Science',
    aliases: [
      'aids',
      'ai ds',
      'ai data science',
      'artificial intelligence and data science',
      'artificial intelligence',
    ],
  },
  {
    short: 'BioMedical',
    full: 'BioMedical Engineering',
    aliases: ['biomedical', 'bio medical', 'biomedical engineering', 'bme'],
  },
  {
    short: 'MBA',
    full: 'Master of Business Administration',
    aliases: ['mba', 'master of business administration', 'business administration'],
  },
  {
    short: 'BARCH',
    full: 'Bachelor of Architecture',
    aliases: ['barch', 'b arch', 'bachelor of architecture', 'architecture'],
  },
  {
    short: 'MCA',
    full: 'Master of Computer Application',
    aliases: [
      'mca',
      'master of computer application',
      'master of computer applications',
      'computer application',
    ],
  },
  {
    short: 'Phd',
    full: 'Ph.D',
    aliases: ['phd', 'ph d', 'doctorate'],
  },
];

export function normalizeDeptText(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[&.\-/()]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function aliasMatchesDepartmentValue(normDept: string, normAlias: string): boolean {
  if (!normDept || !normAlias) return false;
  if (normDept === normAlias) return true;
  if (normAlias.length <= 3) {
    return normDept.split(' ').includes(normAlias);
  }
  return normDept.includes(normAlias) || (normDept.length >= 3 && normAlias.includes(normDept));
}

function aliasMatchesSearchQuery(normAlias: string, normQuery: string): boolean {
  if (normAlias === normQuery) return true;
  if (normQuery.length >= 2 && normAlias.split(' ').some((w) => w.startsWith(normQuery))) {
    return true;
  }
  if (
    normQuery.length >= 3 &&
    (normAlias.includes(normQuery) || (normAlias.length >= 3 && normQuery.includes(normAlias)))
  ) {
    return true;
  }
  return false;
}

export function matchesDepartmentQuery(studentDepartment: string, query: string): boolean {
  const normQuery = normalizeDeptText(query);
  if (!normQuery) return true;

  const normDept = normalizeDeptText(studentDepartment);
  if (normQuery.length >= 3 ? normDept.includes(normQuery) : normDept.split(' ').some((w) => w.startsWith(normQuery))) {
    return true;
  }

  for (const opt of DEPARTMENT_OPTIONS) {
    const deptBelongsToGroup = opt.aliases.some((a) =>
      aliasMatchesDepartmentValue(normDept, normalizeDeptText(a))
    );
    if (!deptBelongsToGroup) continue;

    if (opt.aliases.some((a) => aliasMatchesSearchQuery(normalizeDeptText(a), normQuery))) {
      return true;
    }
  }

  return false;
}
