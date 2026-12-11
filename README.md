# Common Floor

A tile-based virtual workspace built with Next.js, Phaser, Zustand, Supabase and LiveKit. The local office starts with the generated v2 asset pack and requires no service accounts.

## Run locally

Use Node 22 or newer, run `npm ci`, then `npm run dev`. Open the address printed by Next.js. Use arrows or WASD to walk, E to interact, and Escape to dismiss an overlay or finish placing an item. The locked door is on the left side of the glass partition. Press Escape on the floor and choose **Walk to My Desk**, then press E to open the Desk Terminal. From there, open Avatar Studio, adjust options, start a focus session, decorate your plot, or launch Admin Blueprint if authorized. C opens chat and G opens emotes. The development unlock toggle is available in local Avatar Studio and Options. Local edits persist in the browser. Use `npm run typecheck` and `npm run build` to check a production build.

## Connected workspace

Apply `supabase/schema.sql` once to a fresh Supabase project with email authentication and private Realtime channels enabled. Disable public Realtime channel access in the project's Realtime settings. Set the following variables in the execution environment or a git-ignored `.env.local` file. Restart Next.js after changing variables.

| Variable | Purpose |
|---|---|
| NEXT_PUBLIC_SUPABASE_URL | Supabase project URL |
| NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY | Supabase publishable key (legacy variable NEXT_PUBLIC_SUPABASE_ANON_KEY also supported) |
| NEXT_PUBLIC_LIVEKIT_URL | LiveKit websocket endpoint |
| LIVEKIT_API_KEY | Server token signer key |
| LIVEKIT_API_SECRET | Server token signer secret |

On the opening screen, sign in or create an account. Choose a display name and character, then host an office or join using an invite link or code. Hosting saves the starter blueprint. Joining an approval-only workspace opens reception until an admin approves entry. Returning players can select an existing office. Without Supabase configuration, choose Play locally to create a browser-local profile. Copy the invite link to a second browser profile. The owner can approve pending members, assign an office, and save or reload the blueprint. The connected chat is available through Open team chat in Workspace. The local sandbox chat has its own browser history.

Room calls use short-lived tokens. The server checks the signed-in user, membership, target room type, and locked office admission or accepted huddle membership. Devices start muted and can be enabled from the call dock. Camera, microphone and screen capture require a secure browser context and user permissions.

## Project map

- `src/game` renders the manifest assets, checks tile footprints and emits interaction events.
- `src/store` bridges discrete events and React state.
- `src/components` hosts the canvas, connected session, team chat and media tools.
- `src/app/api/livekit/token` authorizes call tokens.
- `supabase/schema.sql` defines persistence, membership policies and workspace actions.
- `assets/README.md` documents art regeneration, character frames and collision metadata. The npm dev and build scripts copy this directory into public/assets so deployment tools can package ordinary files.

### Session layouts and team access

For an existing Supabase installation, run `supabase/migrations/20261212_team_access.sql` before deploying this version. Fresh installations can use the full schema. Hosts choose among 12 floor plans with a preview. The team terminal shows the invite link, session code, pending requests and active members. Approval grants continuing access through **Your offices**. **Esc → Return to session lobby** leaves the office while preserving membership.
