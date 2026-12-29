// Shared type definitions for the factory hierarchy

export interface MachinePart {
  id: string;
  name: string;
}

export interface Machine {
  id: string;
  name: string;
  retired?: boolean;
  parts?: MachinePart[];
}

export interface Area {
  id: string;
  name: string;
  machines: Machine[];
}

export interface FactoryTerminology {
  factory?: string;
  area?: string;
  machine?: string;
  part?: string;
}

export interface IssueType {
  id: string;
  name: string;
}

export interface Factory {
  id: string;
  name: string;
  terminology?: FactoryTerminology;
  issueTypes?: IssueType[];
  areas: Area[];
}

export type TermLevel = 'factory' | 'area' | 'machine' | 'part';

// A level's display name: the site's custom wording if set, otherwise the
// generic default. Terminology is optional per factory so existing data and
// fresh seeds need no migration of their content.
export function levelLabel(term: FactoryTerminology | undefined, level: TermLevel): string {
  switch (level) {
    case 'factory': return term?.factory || 'Factory';
    case 'area': return term?.area || 'Area';
    case 'machine': return term?.machine || 'Machine';
    case 'part': return term?.part || 'Part';
  }
}
