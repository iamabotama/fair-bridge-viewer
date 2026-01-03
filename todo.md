# Project TODO

## Completed Features ✅
- [x] Basic transfer viewer UI with neo-brutalist design
- [x] Fetch transfers from Solana RPC using balance changes approach
- [x] Query both Token Program AND Token-2022 Program
- [x] Display all 77 transfers matching Solscan exactly
- [x] Cache transfers in JSON file
- [x] Filter by type (SOL/Token) and direction (In/Out)
- [x] Transfer detail modal
- [x] Upgrade to full-stack (web-db-user)
- [x] Backend API endpoint to refresh transfers (TypeScript implementation)
- [x] Auto-refresh on page load
- [x] Manual refresh button in UI
- [x] Loading states for refresh operation

## Future Enhancements 🚀
- [ ] Incremental fetching (only new signatures since last update)
- [ ] Support multiple wallets (search any address)
- [ ] CSV export functionality
- [ ] Real token symbols (GOR, GORBHOUSE, GLB) instead of mint addresses
- [ ] Pagination for large transfer lists
- [ ] Date range filtering


## Bug Fixes 🐛
- [x] Fix cache-busting after refresh - UI shows 55 instead of 77 after refresh completes


## UI Redesign 🎨
- [x] Apply cyberpunk/terminal aesthetic from Gorbagana RPC Node
- [x] Add Gorboy logo (https://rpc.gorboy.com/gb_logo.png)
- [x] Top section: scrollable list of ALL transfers (chronological)
- [x] Bottom section: wallet-grouped transfers with summary stats
- [x] Calculate per-wallet: # ins, # outs, total in, total out, remaining balance
- [x] Use monospace font and neon green/cyan glowing borders
- [x] Refine aesthetic to exactly match provided index.html (scanlines, exact colors, panel styles)
