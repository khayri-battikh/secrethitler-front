# Assembly • mobile player

Use Node 24, npm ci, npm run build and npm test. Serve dist/play/browser over HTTPS. Set public/config.json before building or replace config.json at deployment with the backend HTTPS origin, without a trailing slash. The default targets https://localhost:7043. npm start uses HTTPS on port 4200. Both development origins require trusted certificates and the Host development profile.

Each player uses a separate browser profile and cookie. Enter a nickname and create a room or type an invitation code. Mark ready, then the host starts. Open the private briefing away from other players. The table refreshes after commands and version notices. Use Refresh after a prolonged outage. The browser stores only the room code in session storage. Reopen this tab before the session expires.
