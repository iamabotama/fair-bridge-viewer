# Todo List

## NEW APPROACH: Comprehensive Transfer Detection

User insight: Solscan likely analyzes ALL transactions and decides what's a transfer based on actual token movements, not official classifications.

### Implementation Tasks
- [ ] Analyze pre/post token balances (preTokenBalances vs postTokenBalances) to detect ANY token changes
- [ ] Check ALL instructions (not just "transfer" type) for token movements
- [ ] Examine inner instructions for nested transfers
- [ ] Map token mints to symbols (GOR, GORBHOUSE, GLB, SOL)
- [ ] Detect transfers where wallet is sender OR receiver
- [ ] Handle both legacy and versioned transactions
- [ ] Test with all 1,058 transactions to find the 76 transfers

### Key Detection Logic
A transaction is a "transfer" if:
1. **Token balance changed** for the wallet address (pre != post)
2. **AND** we can identify the counterparty (who sent/received)
3. **Regardless** of transaction type or instruction classification

This matches how Solscan likely works - they don't rely on Helius's type field, they analyze the actual balance changes.
