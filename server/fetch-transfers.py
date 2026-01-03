#!/usr/bin/env python3
"""
Fetch all Solana token transfers for a wallet by querying token accounts from both
Token Program and Token-2022 Program, then analyzing balance changes.
"""

import requests
import json
import sys
from pathlib import Path

# Helius RPC endpoint
HELIUS_API_KEY = "13ab2a0a-34af-4fab-9e44-f66a6c5566f6"
RPC_URL = f"https://mainnet.helius-rpc.com/?api-key={HELIUS_API_KEY}"

# Token Program IDs
TOKEN_PROGRAM = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
TOKEN_2022_PROGRAM = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb"

def rpc_call(method, params):
    """Make an RPC call to Solana"""
    response = requests.post(RPC_URL, json={
        "jsonrpc": "2.0",
        "id": 1,
        "method": method,
        "params": params
    }, timeout=30)
    response.raise_for_status()
    result = response.json()
    if "error" in result:
        raise Exception(f"RPC error: {result['error']}")
    return result["result"]

def get_token_accounts(wallet_address, program_id):
    """Get all token accounts owned by wallet for a specific token program"""
    return rpc_call("getTokenAccountsByOwner", [
        wallet_address,
        {"programId": program_id},
        {"encoding": "jsonParsed"}
    ])

def get_signatures(address, limit=1000):
    """Get transaction signatures for an address"""
    return rpc_call("getSignaturesForAddress", [
        address,
        {"limit": limit}
    ])

def get_transaction(signature):
    """Get parsed transaction details"""
    return rpc_call("getTransaction", [
        signature,
        {
            "encoding": "jsonParsed",
            "maxSupportedTransactionVersion": 0
        }
    ])

def parse_transfers(wallet_address, transactions):
    """Parse transfers from transaction data by analyzing balance changes"""
    transfers = []
    
    for tx_data in transactions:
        if not tx_data or not tx_data.get("meta"):
            continue
            
        meta = tx_data["meta"]
        signature = tx_data["transaction"]["signatures"][0]
        block_time = tx_data.get("blockTime", 0) * 1000  # Convert to milliseconds
        
        # Get token balance changes
        pre_balances = {
            b["accountIndex"]: b 
            for b in meta.get("preTokenBalances", [])
        }
        post_balances = {
            b["accountIndex"]: b 
            for b in meta.get("postTokenBalances", [])
        }
        
        # Group by mint
        mints = {}
        for idx, post in post_balances.items():
            mint = post["mint"]
            if mint not in mints:
                mints[mint] = []
            
            pre = pre_balances.get(idx, {})
            pre_amount = float(pre.get("uiTokenAmount", {}).get("uiAmountString", "0") or "0")
            post_amount = float(post["uiTokenAmount"]["uiAmountString"] or "0")
            change = post_amount - pre_amount
            
            if abs(change) > 0.000001:  # Filter dust
                mints[mint].append({
                    "owner": post.get("owner"),
                    "change": change,
                    "decimals": post["uiTokenAmount"]["decimals"]
                })
        
        # Find transfers involving our wallet
        for mint, changes in mints.items():
            wallet_change = None
            counterparty_change = None
            
            # Find wallet's change
            for c in changes:
                if c["owner"] == wallet_address:
                    wallet_change = c
                    break
            
            if not wallet_change:
                continue
            
            # Find counterparty (opposite change)
            for c in changes:
                if c["owner"] != wallet_address and abs(c["change"] + wallet_change["change"]) < 0.01:
                    counterparty_change = c
                    break
            
            if wallet_change["change"] != 0:
                transfer = {
                    "signature": signature,
                    "timestamp": block_time,
                    "type": "TOKEN",
                    "direction": "IN" if wallet_change["change"] > 0 else "OUT",
                    "amount": abs(wallet_change["change"]),
                    "token": mint[:8] + "...",
                    "mint": mint,
                    "from": counterparty_change["owner"] if counterparty_change and wallet_change["change"] > 0 else wallet_address,
                    "to": wallet_address if wallet_change["change"] > 0 else (counterparty_change["owner"] if counterparty_change else "Unknown")
                }
                transfers.append(transfer)
    
    return transfers

def main():
    wallet_address = sys.argv[1] if len(sys.argv) > 1 else "GRBGN55vQpZKdVGTgwykstdj4PrguVk22QZdY3t4qCpx"
    
    print(f"Fetching token accounts for {wallet_address}...")
    
    # Get token accounts from both programs
    all_accounts = []
    
    # Token Program
    result1 = get_token_accounts(wallet_address, TOKEN_PROGRAM)
    accounts1 = result1.get("value", [])
    print(f"Found {len(accounts1)} accounts in Token Program")
    all_accounts.extend(accounts1)
    
    # Token-2022 Program
    result2 = get_token_accounts(wallet_address, TOKEN_2022_PROGRAM)
    accounts2 = result2.get("value", [])
    print(f"Found {len(accounts2)} accounts in Token-2022 Program")
    all_accounts.extend(accounts2)
    
    print(f"Total token accounts: {len(all_accounts)}")
    
    # Get signatures for each token account
    all_signatures = set()
    for account in all_accounts:
        token_account_address = account["pubkey"]
        mint = account["account"]["data"]["parsed"]["info"]["mint"]
        print(f"Fetching signatures for token account {token_account_address[:8]}... (mint: {mint[:8]}...)")
        
        sigs = get_signatures(token_account_address, limit=1000)
        print(f"  Found {len(sigs)} signatures")
        all_signatures.update(s["signature"] for s in sigs)
    
    print(f"\nTotal unique signatures: {len(all_signatures)}")
    
    # Fetch transactions
    print("Fetching transaction details...")
    transactions = []
    for i, sig in enumerate(all_signatures, 1):
        if i % 10 == 0:
            print(f"  Progress: {i}/{len(all_signatures)}")
        try:
            tx = get_transaction(sig)
            if tx:
                transactions.append(tx)
        except Exception as e:
            print(f"  Error fetching {sig}: {e}")
            continue
    
    print(f"Successfully fetched {len(transactions)} transactions")
    
    # Parse transfers
    print("Parsing transfers...")
    transfers = parse_transfers(wallet_address, transactions)
    
    # Sort by timestamp (newest first)
    transfers.sort(key=lambda x: x["timestamp"], reverse=True)
    
    print(f"Found {len(transfers)} transfers")
    
    # Save to cache file
    cache_path = Path(__file__).parent.parent / "client" / "public" / "transfers_cache.json"
    cache_data = {
        "walletAddress": wallet_address,
        "fetchTime": int(requests.get("http://worldtimeapi.org/api/timezone/Etc/UTC").json()["unixtime"] * 1000),
        "transfers": transfers
    }
    
    cache_path.write_text(json.dumps(cache_data, indent=2))
    print(f"Saved to {cache_path}")
    
    return len(transfers)

if __name__ == "__main__":
    count = main()
    sys.exit(0 if count > 0 else 1)
