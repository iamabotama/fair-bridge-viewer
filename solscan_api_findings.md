# Solscan API Findings

## Endpoint
`GET https://pro-api.solscan.io/v2.0/account/transfer`

## Key Parameters
- **address** (required): Solana wallet address
- **activity_type**: Array of transfer types
  - ACTIVITY_SPL_TRANSFER
  - ACTIVITY_SPL_BURN
  - ACTIVITY_SPL_MINT
  - ACTIVITY_SPL_CREATE_ACCOUNT
  - ACTIVITY_SPL_CLOSE_ACCOUNT
  - And more...
- **token**: Filter by token address (use `So11111111111111111111111111111111111111112` for SOL)
- **flow**: Filter by direction (`in` or `out`)
- **page**: Page number
- **page_size**: Items per page (10, 20, 30, 40, 60, 100)
- **sort_by**: `block_time`
- **sort_order**: `asc` or `desc`
- **exclude_amount_zero**: Exclude zero-amount transfers

## Response Structure
```json
{
  "success": true,
  "data": [
    {
      "block_id": 275794898,
      "trans_id": "4AU5ShM99Db1yXr72jukaUNSJTnJtp76zt6CdL9ghatA3N4HYU9jaHre2HsHqWcKipKCD3MenvdShPsRrAU6CC4f",
      "block_time": 1720171655,
      "time": "2024-07-05T09:27:35.000Z",
      "activity_type": "ACTIVITY_SPL_TRANSFER",
      "from_address": "5Q544fKrFoe6tsEbD7S8EmxGTJYAKtTVhAW5Q5pge4j1",
      "to_address": "6U91aKa8pmMxkJwBCfPTmUEfZi6dHe7DcFq2ALvB2tbB",
      "token_address": "So11111111111111111111111111111111111111112",
      "token_decimals": 9,
      "amount": 1587870559,
      "flow": "in"
    }
  ]
}
```

## Authentication
Requires API key in header: `token: YOUR_API_KEY`

## Advantages Over Helius
1. **Dedicated transfer endpoint** - specifically designed for transfer data
2. **Better filtering** - can filter by activity type, token, direction
3. **Matches Solscan UI** - this is what powers their "Transfers" tab
4. **Cleaner data structure** - directly returns transfer records

## Next Steps
1. Check if user has Solscan API key
2. If not, we can use the Public API (no auth required but rate limited)
3. Implement Solscan API integration
4. Should get exactly 76 transfers matching Solscan UI
