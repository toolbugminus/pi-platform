# PI Platform
React/Vite interactive payment integrity demo based on the supplied Figma file. All data is fictional; state persists in browser localStorage. Run `npm install && npm run dev` locally. The assistant is simulated, not live AI.
## Login and workspace demo
The entry flow matches the approved Figma onboarding: login, sample verification, solution, client, claim lifecycle, line of business, and regional market selection. Use any demo password and verification code `321628`. SSO is illustrative; no identity provider is connected. This UI is not an authentication or authorization boundary. Do not use real passwords or patient information.

The demo session is stored in sessionStorage. Workspace preferences persist in localStorage, while passwords and verification codes are never persisted. Use Workspace in the application header to change selections or sign out. COB opens the existing Positive CMS Validation queue; the remaining solutions enter the existing claims demo. Client and market choices are workspace context only, not real data access filters.
