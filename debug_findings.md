# Debug Findings - Transfer Count Discrepancy

## Issue
- Expected: 76 transfers (as shown in Solscan)
- Actual: 17 transfers displayed
- All 17 are showing as "incoming"
- Many show 0.0000 SOL amounts

## Observations from Solscan Data
Looking at the user's screenshots, Solscan shows:
- Page 1 of 8 (10 per page) = 76 total transfers
- Mix of GOR, GORBHOUSE, GLB, and SOL tokens
- Various amounts (not all zero)
- All transfers show the wallet as the "To" address (incoming)

## Potential Issues

### 1. Transfer Parsing Logic
The `parseTransfersFromTransaction` function may be:
- Not capturing all transfer types correctly
- Missing transfers where the wallet is involved indirectly
- Not handling token transfers properly

### 2. Transaction vs Transfer Confusion
- Solscan shows "76 transfers" 
- We fetched "200+ transactions"
- One transaction can contain multiple transfers
- We need to count individual transfers, not transactions

### 3. Token Symbol Resolution
Current implementation uses a basic token symbol lookup that only knows:
- SOL
- USDC
- USDT

But Solscan shows:
- GOR
- GORBHOUSE  
- GLB
- SOL

These token symbols need to be resolved from the mint addresses.

## Next Steps
1. Log a sample transaction to see the actual data structure
2. Check if nativeTransfers and tokenTransfers are being parsed correctly
3. Verify the wallet address matching logic
4. Add proper token symbol resolution (possibly via token registry API)
