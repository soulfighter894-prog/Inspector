# Inspector on Cloudflare Workers

This first deployment is a **read-only test configuration dashboard**. It serves the dashboard as a Workers static asset and reads the two plain-text lists. It does not send OTPs or call any configured service endpoint.

## Files
- `public/index.html`: dashboard
- `public/allowlist.txt`: deployed allowlist; one HTTPS origin per line
- `public/services.txt`: deployed service list; one HTTPS test URL per line
- `src/worker.js`: authenticated API and fail-closed validation
- `wrangler.toml`: Cloudflare Workers static-assets configuration

The root-level `allowlist.txt` and `services.txt` are retained as reference copies. **Cloudflare serves the copies inside `public/`**, so edit those two `public/` files when changing the deployed dashboard configuration.

## Deploy
1. Install Node.js and Wrangler: `npm install -g wrangler`
2. In this repository, authenticate: `wrangler login`
3. Set a strong dashboard token as a Worker secret:
   `npx wrangler secret put ADMIN_TOKEN`
4. Deploy: `npx wrangler deploy`

The deployment URL is printed by Wrangler. Open it and enter the same secret.

## Security behavior
- API config is available only with `Authorization: Bearer <ADMIN_TOKEN>`.
- Missing admin secret returns 503; incorrect token returns 401.
- Empty or malformed allowlist blocks config loading.
- Every service URL must be HTTPS and its hostname must exactly match an allowlisted hostname.
- Redirects are not followed because the Worker never makes outbound requests.
- The plain-text config assets are not directly served; the Worker reads them internally.
- The dashboard token is held in page memory only and is cleared on logout/reload.
- There is deliberately no endpoint execution route.

## Later
D1 can be added when persistent audit history or editable configuration is required. It is not required for this read-only first deployment.
