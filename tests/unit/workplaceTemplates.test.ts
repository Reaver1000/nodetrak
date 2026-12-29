import { describe, it, expect } from 'vitest';
import { WORKPLACE_TEMPLATES } from '../../src/workplaceTemplates';

describe('workplace templates', () => {
  it('defines ten distinct environments', () => {
    expect(WORKPLACE_TEMPLATES).toHaveLength(10);
    const ids = WORKPLACE_TEMPLATES.map((t) => t.id);
    expect(new Set(ids).size).toBe(10);
    expect(ids).toContain('farm');
    expect(ids).toContain('retail');
  });

  it('every template sets four labels, issue types and a seeded hierarchy', () => {
    for (const template of WORKPLACE_TEMPLATES) {
      expect(template.label.length).toBeGreaterThan(2);
      expect(template.terminology.factory).toBeTruthy();
      expect(template.terminology.area).toBeTruthy();
      expect(template.terminology.machine).toBeTruthy();
      expect(template.terminology.part).toBeTruthy();
      expect(template.issueTypes.length).toBeGreaterThanOrEqual(3);
      expect(template.issueTypes.map((t) => t.id)).toContain('other');
      expect(template.factory.areas.length).toBeGreaterThanOrEqual(3);
      const machines = template.factory.areas.flatMap((a) => a.machines);
      expect(machines.length).toBeGreaterThanOrEqual(6);
    }
  });

  it('uses unique ids inside each template', () => {
    for (const template of WORKPLACE_TEMPLATES) {
      const areaIds = template.factory.areas.map((a) => a.id);
      const machines = template.factory.areas.flatMap((a) => a.machines);
      const machineIds = machines.map((m) => m.id);
      const partIds = machines.flatMap((m) => (m.parts || []).map((p) => p.id));
      expect(new Set(areaIds).size).toBe(areaIds.length);
      expect(new Set(machineIds).size).toBe(machineIds.length);
      expect(new Set(partIds).size).toBe(partIds.length);
    }
  });
});
