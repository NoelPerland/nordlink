# Nordlink AI handoff

Start with [README.md](README.md) for setup, source credits and deployment. Use Node 24. Check Git status and inspect the relevant component before editing. The December 2026 visual baseline is commit 72aca93. Portfolio preview e4ace89 lives in the separate portfolio repository.

## Product and five design decisions

Nordlink is a free English-language dashboard for Sweden. It serves residents checking connectivity and technical users exploring the underlying signals. Keep live evidence and simulated traffic separate.

1. Preserve the open layout, warm paper background, ink text, Geist UI and Source Serif 4 italic accents. The header uses Stockholm time. See app/Shell.tsx, app/layout.tsx and app/style.css.
2. Keep the Swedish atlas interactive by touch, keyboard and mouse. app/Dashboard.tsx owns selection, zoom and provider filtering. public/nordlink-static/sweden.svg uses Natural Earth geography. Markers cover selected cities. Reports support all 290 municipalities.
3. Network history displays RIPEstat routing visibility. Keep gaps visible and match each inspected point to its actual date. These counts do not measure household availability.
4. Distinguish quiet, delayed and unavailable feeds. app/Signals.tsx shows seven rolling 24-hour periods. Community spikes are possible outages only. Never seed production to demonstrate activity.
5. The animated Fiber Lab invitation opens app/lab. Preserve replay, acknowledgement, recovery and reduced motion. Lab must never write to reports.

## Boundaries and verification

- [Standalone](https://nordlink-noel.vercel.app) deploys from NoelPerland/nordlink main. [Portfolio](https://noelperland.vercel.app/nordlink) proxies the same app from NoelPerland/portfolio master. Preserve /nordlink-static, prefixed navigation, cookie isolation and signed forwarding. Keep secrets out of Git, logs and chat.
- app/api/network uses IODA by default and Radar only with RADAR_TOKEN. Radar remains unverified live. Recheck IODA reuse rights before redistributing source records. Supabase is shared. Only touch Nordlink objects. Full bandwidth tests need a user action.
- Run npm test, npm run typecheck and npm run build. Start the production build on port 3250, then run npm run test:browser. Set TEST_URL for each live origin including the portfolio prefix. Inspect phone and desktop layouts and retry keyboard navigation. Use fixtures for failure states and synthetic incidents.
- After publishing, check both deployments and confirm production report reads. Refresh portfolio previews only for visible changes. Keep updates concise and use focused source reads.
- For date selection regressions, run node scripts/check-chart.cjs against the running app. This intercepts network data in the test browser to cover missing dates, phone taps, mouse clicks and arrow keys.

## Motion and interaction

- app/Motion.tsx controls the night map lens and motion preference. The system reduced-motion setting takes priority. The dashboard should remain usable with all animation paused.
- app/Flight.tsx and app/flight-engine.ts render the simulated journey at #flight. Keep native scrolling, the direct Lab link and offscreen suspension. Never use live outage data for visual decoration.
- app/lab/RouteDrum.tsx shares its route selection and simulated minute with the topology and charts. Run node scripts/check-motion.mjs with TEST_URL set to each deployment. It covers the lens, scroll flight, pause switch, reduced motion, route flip, drag and keyboard navigation.
