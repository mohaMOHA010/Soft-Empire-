export const ACCESS_GATE = {
  videoPlayback: false,
  servicePages: false,
  problemsSection: false,
} as const;

export type AccessGateSection = keyof typeof ACCESS_GATE;
