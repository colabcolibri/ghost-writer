export type AccessScope = 'library' | 'collection' | 'book'
export type ConnectionDraft = {
  name: string
  description: string
  scope: AccessScope
  transport: 'http' | 'stdio'
  url?: string
  command?: string
  args?: string[]
}
export type ConnectionTool = { name: string; description: string; readOnly: boolean }
export type ConnectionView = ConnectionDraft & {
  id: string
  version: string
  owner?: string
  fromAgent: boolean
  oauthConnected: boolean
  credentialKeys: string[]
  tools: ConnectionTool[]
  allowed: string[]
  paused: boolean
  tested: boolean
}
export type ConnectionList = {
  connections: ConnectionView[]
  bookId?: string
  collectionId?: string
}
