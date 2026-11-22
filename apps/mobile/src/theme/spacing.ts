export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 } as const;

export const layout = {
  touchTarget: 48,
  contentMaxWidth: 560,
  // The existing web TabList is an absolute header above the route content.
  webTabClearance: 96,
} as const;
