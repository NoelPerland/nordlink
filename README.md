# Nordlink

An English-language overview of Swedish internet signals, local community reports, connection diagnostics and a separate simulated fiber network. Next.js 16 and React 19. Run on Node 24.

## Development

Run `npm ci` and `npm run dev`. On localhost without credentials the reports API uses process memory in development. Production fails closed if credentials are missing. No test starts until requested. For the production check run `npm test`, `npm run typecheck`, `npm run build` and `npm start -- -p 3250`. Run `npm run test:browser` in another terminal. Set CHROME_PATH outside Windows or TEST_URL to test another origin or the portfolio prefix.

## Data

* [Georgia Tech IODA](https://ioda.inetintel.cc.gatech.edu/country/SE) provides country-level signals. © 2021–2025 Georgia Tech Research Corporation. Nordlink derives possible disruption times and links back. No feed is a guarantee of household service. Configure RADAR_TOKEN for [Cloudflare Radar](https://developers.cloudflare.com/radar/) as the preferred source with automatic IODA fallback. Credit CC BY-NC 4.0, filtered to Sweden over seven days. Recheck usage rights before any commercial deployment.
* [RIPE Atlas](https://atlas.ripe.net/) supplies independent public probe counts across Sweden and within 25 km of city centres. The API returns aggregates only. IODA alerts cover one hour. Neither replaces seven-day incident totals. Both refresh in three-minute windows.
* [RIPEstat](https://stat.ripe.net/docs/data-api/api-endpoints/country-resource-stats) provides a 30-day count of visible Swedish autonomous systems. The server revalidates this daily and events every two minutes on demand, with a five-minute freshness limit. A missing feed never produces a green status.
* Municipality names from [Statistics Sweden](https://api.scb.se/OV0104/v1/doris/en/ssd/START/BE/BE0101/BE0101A/BefolkningNy). Map derived from public-domain Natural Earth 1:50m via world-atlas, with selected city markers. Users can submit reports from any Swedish municipality.
* Quick checks use five uncached requests. Optional Cloudflare bandwidth tests use up to 56 MB plus overhead. Cloudflare collects results. No individual speed measurements are stored by Nordlink.

## Deployment

Apply supabase/setup.sql in a dedicated namespace, insert a SHA-256 hex digest of a random 32-byte server secret in nordlink_private.config.secret_hash using secure parameter binding, then apply supabase/migration.sql. The RPC uses the publishable key and server secret. Anonymous clients cannot read the private tables. The retention schedule clears identifiers within one day, details within seven days and provider totals within 90 days. Monitor scheduled jobs and free plan usage.

Use production-only variables from .env.example in Vercel. Use separate database credentials for any remote preview that needs writes. The portfolio sets NORDLINK_ORIGIN to the standalone HTTPS URL and shares only NORDLINK_PROXY_SECRET. It forwards static assets plus /nordlink, signs client addresses for reports and scopes the cookie to that path. To roll back, restore the previous portfolio deployment or remove the origin and rebuild. Keep the two deployments on matching proxy secrets.

Verify both URLs, unavailable states and API budgets after release. Review privacy-preserving search and usage aggregates after 30 days where available. No tracking scripts are enabled by default.
