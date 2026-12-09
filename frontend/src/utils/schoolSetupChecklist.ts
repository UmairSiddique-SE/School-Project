export type SchoolSetupInput = {
  schoolProfileComplete: boolean;
  classesCount: number;
  sectionsCount: number;
  subjectsCount: number;
  teachersCount: number;
  parentsCount: number;
  studentsCount: number;
  feeStructuresCount: number;
  staffCount: number;
};

export type SchoolSetupStep = {
  id: string;
  label: string;
  ctaLabel: string;
  path: string;
  done: boolean;
};

export function buildSchoolSetupSteps(input: SchoolSetupInput): SchoolSetupStep[] {
  return [
    {
      id: 'school-details',
      label: 'School details & settings',
      ctaLabel: 'Review school settings',
      path: '/settings',
      done: input.schoolProfileComplete,
    },
    {
      id: 'classes-sections',
      label: 'Add classes and sections',
      ctaLabel: 'Add classes and sections',
      path: '/classes',
      done: input.classesCount > 0 && input.sectionsCount > 0,
    },
    {
      id: 'subjects',
      label: 'Add subjects',
      ctaLabel: 'Add subjects',
      path: '/classes?tab=subjects',
      done: input.subjectsCount > 0,
    },
    {
      id: 'teacher',
      label: 'Add a teacher',
      ctaLabel: 'Add a teacher',
      path: '/teachers',
      done: input.teachersCount > 0,
    },
    {
      id: 'parent',
      label: 'Add a parent',
      ctaLabel: 'Add a parent',
      path: '/parents',
      done: input.parentsCount > 0,
    },
    {
      id: 'student',
      label: 'Admit a student',
      ctaLabel: 'Admit a student',
      path: '/students',
      done: input.studentsCount > 0,
    },
    {
      id: 'fee-types',
      label: 'Set up fee types',
      ctaLabel: 'Set up fee types',
      path: '/finance',
      done: input.feeStructuresCount > 0,
    },
    {
      id: 'staff-admins',
      label: 'Add accountants and admins',
      ctaLabel: 'Add accountants and admins',
      path: '/staff',
      done: input.staffCount > 0,
    },
  ];
}

export function getSetupDismissStorageKey(schoolKey: string): string {
  return `schoolos_setup_checklist_dismissed_${schoolKey || 'default'}`;
}
