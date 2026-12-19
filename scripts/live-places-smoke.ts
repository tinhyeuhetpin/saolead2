// Run exactly once with owner authorization and the key configured in the isolated project.
// This script prints only status/count/timing and never emits the API key or customer details.
import { PlacesService } from "../src/features/discovery/provider";
import { searchInputSchema } from "../src/features/discovery/query";
import { diagnosticsFromError } from "../src/features/discovery/diagnostics";
async function main() {
  if (process.env.SAOLEAD_LIVE_SMOKE !== "1") throw new Error("Explicit live API smoke flag required");
  if (!process.env.RAPIDAPI_KEY) {console.log("LIVE PLACES SMOKE SKIPPED — RAPIDAPI_KEY missing"); return;}
  if (process.env.PLACES_TRANSPORT && process.env.PLACES_TRANSPORT!=="rapidapi") throw new Error("This smoke test is for RapidAPI only");
  const provider=new PlacesService();
  const input=searchInputSchema.parse({location:"Đức Trọng",industry:"Vật tư nông nghiệp",maxResults:10});
  try { const result=await provider.searchWithPagination(input);
    console.log("LIVE PLACES SMOKE",JSON.stringify({status:provider.lastDiagnostics?.httpStatus??null,returned:result.results.length,ms:provider.lastDiagnostics?.durationMs??null}));
  }catch(error){const d=diagnosticsFromError(error);console.log("LIVE PLACES SMOKE FAILED",JSON.stringify({kind:d.errorKind,http:d.httpStatus,code:d.providerCode}));}
}
main().catch(()=>{console.log("LIVE PLACES SMOKE FAILED — configuration or execution");process.exitCode=1;});
