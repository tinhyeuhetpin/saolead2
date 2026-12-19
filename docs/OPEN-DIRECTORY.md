# Open business discovery (V2 isolated preview)

The first V2 build searched only existing CRM leads; a fresh Neon database had no contacts. Google Places/RapidAPI stays disabled because the right to persist its content and budget were not established.

This additive change uses Overture Maps Places release 2026-12-16.0, bbox 108.02,11.40,108.75,12.18, filtered to business categories and geographic proximity to Đức Trọng and Đà Lạt (not official administrative boundaries). Only records whose source licenses are all CDLA-Permissive-2.0 are imported. The license text is available at https://cdla.dev/permissive-2-0/ ; provider attribution https://docs.overturemaps.org/attribution/. Raw data is not committed. A dry-run of the downloaded source counted 28,801 raw records, 16,448 eligible locations, 14,765 with syntactically valid supplied phone fields; no guarantee of current accuracy or unique businesses. No contact emails/social handles are imported. No Google API charges.

One explicit isolated-project build can apply the additive migration and download/import the pinned release:
```sh
SAOLEAD_DIRECTORY_IMPORT=1 bash scripts/setup-open-directory.sh && npm run build
```
Requires the existing isolated Neon direct environment variable, Python 3 with venv, access to PyPI and the public Overture S3 bucket. Never run against original production. This script is not invoked by the default build; batches are idempotent for the pinned release and can resume a failed import. Check OPEN DIRECTORY IMPORT VERIFIED in the build log. No periodic refresh is configured. A later release requires a reviewed update/refresh migration rather than treating the current insert-only script as live sync.

Search reads only the local open directory, paginates 25 rows, filters region/category/name/phone with optional phone requirement. The user selects which businesses to save to their own CRM; saving uses server-side source lookup, workspace isolation and deduplication by external ID or exact normalized name/location. The existing authorized manual import and CRM search remain separate. Contact data, geographic classification and industry inference are approximate and need verification before contact.
