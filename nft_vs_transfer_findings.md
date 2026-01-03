# NFT vs Transfer Classification Findings

## Key Discovery

The wallet has **1,025 NFTs** (Gorbagio collection) which explains why we have 1,043 total transactions but only 17-18 "TRANSFER" type transactions.

## Transaction Breakdown

- **Total transactions**: 1,043
- **Type="TRANSFER"**: 17
- **Type="UNKNOWN"**: 1,035 (mostly NFT-related)
- **Other types**: 1

## Current Status

We successfully identify **17 transfers** which matches the Helius API's classification of `type="TRANSFER"`.

Solscan shows **76 transfers**, which suggests either:
1. They include NFT transfers in their count
2. They use a different definition of "transfer"
3. They count individual token transfers within transactions differently

## Next Steps

Waiting for user confirmation on what Solscan's "Transfers" tab actually shows:
- Are they fungible tokens only (GOR, GORBHOUSE, GLB)?
- Do they include NFT transfers?
- How are they counting/filtering?
