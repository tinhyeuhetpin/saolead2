// Both legacy transports persist Places content. Until source rights and
// workspace-scoped deduplication are reviewed, no production flag enables this.
export function allowLegacyPlacesWrites(): boolean {
  return false;
}
