import { describe, expect, it } from 'vitest';
import { buildSchoolSetupSteps } from './schoolSetupChecklist';

describe('school setup checklist', () => {
  it('marks only completed steps and exposes the remaining 7 steps for a newly registered school', () => {
    const steps = buildSchoolSetupSteps({
      schoolProfileComplete: true,
      classesCount: 0,
      sectionsCount: 0,
      subjectsCount: 0,
      teachersCount: 0,
      parentsCount: 0,
      studentsCount: 0,
      feeStructuresCount: 0,
      staffCount: 0,
    });

    expect(steps).toHaveLength(8);
    expect(steps.filter((step) => step.done)).toHaveLength(1);
    expect(steps[0]).toMatchObject({ id: 'school-details', done: true, path: '/settings' });
    expect(steps[1]).toMatchObject({ id: 'classes-sections', done: false, path: '/classes' });
    expect(steps[2]).toMatchObject({ id: 'subjects', done: false, path: '/classes?tab=subjects' });
    expect(steps[6]).toMatchObject({ id: 'fee-types', done: false, path: '/finance' });
    expect(steps[7]).toMatchObject({ id: 'staff-admins', done: false, path: '/staff' });
  });

  it('requires both classes and sections before marking classes-sections complete', () => {
    const stepsWithoutSections = buildSchoolSetupSteps({
      schoolProfileComplete: true,
      classesCount: 2,
      sectionsCount: 0,
      subjectsCount: 3,
      teachersCount: 1,
      parentsCount: 1,
      studentsCount: 1,
      feeStructuresCount: 1,
      staffCount: 1,
    });

    const classStep = stepsWithoutSections.find((step) => step.id === 'classes-sections');
    expect(classStep?.done).toBe(false);
    expect(stepsWithoutSections.filter((step) => step.done)).toHaveLength(7);
  });
});
