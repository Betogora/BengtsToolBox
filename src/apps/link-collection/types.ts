export type LinkGroup = {
  id: string
  name: string
  color: string
}

export type LinkEntry = {
  id: string
  groupId: string
  number: number
  title: string
  url: string
}

export type LinkCollection = {
  groups: LinkGroup[]
  links: LinkEntry[]
}

export type LinkCollectionState = LinkCollection & { updatedBy?: string }

export type LinkSection = {
  group: LinkGroup
  links: LinkEntry[]
}
