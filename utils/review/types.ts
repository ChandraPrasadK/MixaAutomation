export type Status = 'pass' | 'fail' | 'blocked' | 'spec-question';
export type Cause = 'code' | 'content' | 'not-established' | 'spec';
export type Kind = 'tagging' | 'a11y' | 'seo';

/** One row of the requirement matrix. */
export type Check = {
  id: string;
  requirement: string;
  /** Spec table or section, e.g. "8.2". */
  specRef?: string;
  status: Status;
  /** Only set when status is not pass. */
  cause?: Cause;
  expected?: string;
  observed: string;
  /** Evidence file paths, relative to the project root. */
  evidence?: string[];
};

export type ContentFinding = { finding: string; rows: string; why: string; confirm: string };
export type SpecGap = { section: string; issue: string; clarify: string };

/** Hand-written part of a report: review-meta/<suite>.json. Counts, grid and matrix are generated. */
export type ReviewMeta = {
  suite: string;
  kind: Kind;
  /** Report title; if absent a title is built from the counts. */
  title?: string;
  lede?: string;
  specName: string;
  specStatus?: string;
  url: string;
  environment: string;
  viewport: string;
  language: string;
  /** Free text shown under the matrix heading, e.g. the product checked. */
  subject?: string;
  /** Text for the "What" column of the cause table, per cause. */
  causeNotes?: Partial<Record<Cause, string>>;
  contentFindings?: ContentFinding[];
  specGaps?: SpecGap[];
  questions?: string[];
  nextSteps?: string[];
  limits?: string[];
};
