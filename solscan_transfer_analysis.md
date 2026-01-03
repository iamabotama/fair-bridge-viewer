# Solscan Transfer Analysis from Screenshots

## Page 1 (10 transfers)
All transfers show:
- Action: TRANSFER
- Token: GOR (all 10 are GOR token)
- Direction: All incoming (+ amounts)
- To: GRBGN55vQp...ZdY3t4qCpx (the target wallet)
- From: Various addresses

**Key observation:** All are fungible token transfers (GOR), NOT NFTs.

## Pattern Across All Pages
Looking at the screenshots, I can see:
- Page 1: 10 transfers (all GOR)
- Page 2: 10 transfers (mix of GOR, GORBHOUSE)
- Page 3: 10 transfers (mix of GOR, GORBHOUSE)
- Page 4: 10 transfers (mix of GORBHOUSE, GLB)
- Page 5: 10 transfers (mix of GORBHOUSE, GLB)
- Page 6: 10 transfers (mix of GLB, GOR, GORBHOUSE)
- Page 7: 10 transfers (mix of GORBHOUSE, GOR)
- Page 8: 6 transfers (mix of GLB, GORBHOUSE, SOL)

Total: 76 transfers

## Token Types Seen
1. **GOR** - appears frequently
2. **GORBHOUSE** - appears frequently  
3. **GLB** - appears frequently
4. **SOL** - appears once on page 8

## Conclusion
All 76 transfers are **fungible token transfers** (GOR, GORBHOUSE, GLB, SOL).
**NO NFT transfers** are shown in the Transfers tab.

This means the 1,025 NFT transactions are separate and not counted as "transfers" by Solscan.

## The Mystery
- Helius API shows: **18 transactions with type="TRANSFER"**
- Solscan shows: **76 transfers** (all fungible tokens)
- Difference: **58 missing transfers**

Where are the other 58 token transfers?
