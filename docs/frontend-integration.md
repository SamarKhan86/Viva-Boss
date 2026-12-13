# Frontend integration (provisional)
Person 2: set NEXT_PUBLIC_MATERIAL_API to the document-processing endpoint. POST multipart file, text, kind; response {id,name,topics:string[]}. No extraction is performed by the frontend. Confirm CORS and authentication.
Person 3: read sessionStorage['viva-config'] as VivaConfig at /viva; enable NEXT_PUBLIC_LIVE_READY=true after route integration.
Person 4: confirm types/viva.ts and replace explicitly labelled sample dashboard/history data with the analytics adapter. Shared configuration is provisional and must be reviewed before merge.
Run npm install, npm run lint, npm run typecheck, npm run build. Static export supports GitHub Pages with PAGES_BUILD=true. Do not publish this feature branch as the production site without team approval.