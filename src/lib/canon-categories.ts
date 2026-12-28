// Shared by the editor and MCP so their category identifiers stay in sync.
export const canonCategoryKeys = {
  world: 'threads.canonCatWorld',
  geography: 'threads.canonCatGeography',
  location: 'threads.canonCatLocation',
  organization: 'threads.canonCatOrganization',
  rule: 'threads.canonCatRule',
  world_rule: 'threads.canonCatWorldRule',
  timeline: 'threads.canonCatTimeline',
  calendar: 'threads.canonCatCalendar',
  character: 'threads.canonCatCharacter',
  object: 'threads.canonCatObject',
  terminology: 'threads.canonCatTerminology',
  plot_fact: 'threads.canonCatPlotFact',
  thesis: 'threads.canonCatThesis',
  principle: 'threads.canonCatPrinciple',
  evidence: 'threads.canonCatEvidence',
  case_study: 'threads.canonCatCaseStudy',
  fact: 'threads.canonCatFact',
  relationship: 'threads.canonCatRelationship',
} as const

export function canonCategoryId(value: string) {
  // Older MCP descriptions advertised world_law for the editor's world_rule.
  return value === 'world_law' ? 'world_rule' : value
}
