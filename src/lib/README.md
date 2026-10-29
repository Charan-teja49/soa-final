# Adapter architecture

store.ts is the UI facade. Live is default; it loads server records, maintains an in-memory access token via transport.ts, restores HttpOnly refresh sessions, and uses SSE/polling for seats. There is no silent demo fallback on server failure.

demo-store.ts is explicitly selected only with VITE_DATA_MODE=demo. Its localStorage tests prove browser demonstration behavior only. api.ts re-exports the shared live transport for compatibility.

locations.ts implements validated coordinates, encoded map/directions URLs, and straight-line distance. VenueLocation handles explicit foreground device permission and never sends attendee positions to the backend.
