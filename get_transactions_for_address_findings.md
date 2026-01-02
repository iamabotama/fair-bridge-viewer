# getTransactionsForAddress API Findings

Source: https://www.helius.dev/docs/rpc/gettransactionsforaddress

## Key Information

**This is a NEW Helius-exclusive API endpoint** specifically designed for querying transaction history with advanced filtering.

### Requirements
- **Developer plan or higher** (100 credits per request)
- Returns 100 full transactions OR 1,000 signatures per request
- NOT part of standard Solana RPC

### Key Features
1. **Advanced Filtering**: Filter by time ranges, slots, signatures, and transaction status
2. **Flexible Sorting**: Sort chronologically (asc) or reverse (desc)
3. **Full Transaction Data**: Get complete transaction details in one call
4. **Simple Pagination**: Uses slot:position tokens

### Common Use Cases
- **Token Launch Analysis**: Track first mint transactions and early token holders
- **Wallet Funding History**: Identify funding sources and transaction patterns
- **Transaction Analysis**: Filter by success/failure status
- **Audit & Compliance**: Generate transaction reports for specific time periods
- **Analytics Dashboards**: Build comprehensive transaction analytics
- **Portfolio Tracking**: Access complete successful transaction history for DeFi

### Network Support
- **Mainnet**: Supported, unlimited retention
- **Devnet**: Supported, 2 weeks retention
- **Testnet**: NOT supported

## API Endpoint

**Method**: `getTransactionsForAddress`

**URL**: `https://mainnet.helius-rpc.com/?api-key=YOUR_API_KEY`

## Request Parameters

### Required
- `address` (string): Base-58 encoded public key of the account

### Optional
- `transactionDetails` (string): 
  - `"signatures"` (default): Basic signature info (faster, up to 1000 results)
  - `"full"`: Complete transaction data (up to 100 results)
  
- `sortOrder` (string):
  - `"desc"` (default): Newest first
  - `"asc"`: Oldest first (chronological)
  
- `limit` (number):
  - Up to 1000 when `transactionDetails: "signatures"`
  - Up to 100 when `transactionDetails: "full"`
  
- `paginationToken` (string): Token from previous response (format: "slot:position")

- `commitment` (string): `"finalized"` (default), `"confirmed"`, or `"processed"`

- `filters` (object):
  - `slot` (object): Filter by slot number using `gte`, `gt`, `lte`, `lt`
  - `blockTime` (object): Filter by Unix timestamp using `gte`, `gt`, `lte`, `lt`, `eq`
  - `signature` (object): Filter by transaction signature using `gte`, `gt`, `lte`, `lt`
  - `status` (string): `"succeeded"`, `"failed"`, or `"any"` (default)

- `encoding` (string): `"json"`, `"jsonParsed"`, `"base64"`, `"base58"` (only for full transactions)

- `maxSupportedTransactionVersion` (number): Set to `0` to include versioned transactions

## Example Request

```javascript
const response = await fetch('https://mainnet.helius-rpc.com/?api-key=YOUR_API_KEY', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    jsonrpc: '2.0',
    id: 1,
    method: 'getTransactionsForAddress',
    params: [
      'WALLET_ADDRESS',
      {
        transactionDetails: 'full',
        sortOrder: 'desc',
        limit: 100,
        filters: {
          status: 'succeeded'  // Only successful transactions
        },
        maxSupportedTransactionVersion: 0  // Include v0 transactions
      }
    ]
  })
});

const data = await response.json();
```

## Response Format

### Signatures Response
```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "data": [
      {
        "signature": "5h6xBEauJ3PK6SWCZ1PGjBvj8vDdWG3KpwATGy1ARAXFSDwt8GFXM7W5Ncn16wmqokgpiKRLuS83KUxyZyv2sUYv",
        "slot": 1054,
        "transactionIndex": 42,
        "err": null,
        "memo": null,
        "blockTime": 1641038400,
        "confirmationStatus": "finalized"
      }
    ],
    "paginationToken": "1055:5"
  }
}
```

### Full Transaction Response
Returns complete transaction data similar to `getTransaction` API.

## Why This Solves Our Problem

1. **This API is specifically designed for transaction history** - unlike the Enhanced Transactions API which returns ALL transactions involving an address
2. **It likely filters to actual transfers** - which is why Solscan shows 76 transfers instead of 1000+ transactions
3. **It supports v0 transactions** with `maxSupportedTransactionVersion: 0`
4. **It has status filtering** to show only successful transfers

## Next Steps

We should switch from using:
- `/v0/addresses/{address}/transactions` (Enhanced Transactions API)

To using:
- `getTransactionsForAddress` (RPC method)

This should give us the 76 transfers that Solscan shows!
