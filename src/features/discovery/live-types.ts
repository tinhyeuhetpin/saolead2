import type { ProviderDiagnostics, PlaceDetailsEnrichment } from "./provider";
import type { EnrichedSearchResult } from "./seen-places";
export type LiveState = {
  sessionId?:string; location?:string; industry?:string; keyword?:string; maxResults?:number;
  results:EnrichedSearchResult[]; attempted?:boolean; requests?:number; skipped?:number;
  diagnostics?:ProviderDiagnostics; error?:string; warning?:string;
  nextSubIndex?:number; nextPageToken?:string|null;
};
export type LiveDetail = {
  details?:Pick<PlaceDetailsEnrichment,"name"|"address"|"phone"|"websiteUrl"|"rating"|"reviewCount"|"businessStatus">;
  proof?:string; error?:string;
};
