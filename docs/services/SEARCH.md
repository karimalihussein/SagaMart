# Search Service

## What it is

A read-only Elasticsearch projection of offers, retailers, and vouchers (where applicable). Built entirely from RabbitMQ events. Owns its index, owns its mappings, exposes a tiny HTTP search API.

## What it is not

- Not a source of truth. The truth lives in offer-service, retailer-service, etc.
- Not synchronously updated. Eventual consistency is the contract.
- Not a queryable replica of every domain table. We index what users search for.

## Denormalization

Search documents are flattened on purpose:

```jsonc
{
  "id": "offer_123",
  "title": "Big Mac Combo - 50% off",
  "description": "...",
  "retailerId": "retailer_42",
  "retailerName": "McDonald's",
  "categoryNames": ["Fast Food", "Burgers"],
  "tagNames": ["lunch", "weekday-only"],
  "priceMinor": 999,
  "currency": "USD",
  "status": "ACTIVE",
  "expiresAt": "2026-12-01T00:00:00Z"
}
```

Yes, "McDonald's" is duplicated across thousands of offer docs. That's the trade. When the retailer renames, an event triggers an update-by-query that fixes them all. The eventual-consistency window is acceptable for search.

## Autocomplete

We use Elasticsearch's `completion` suggester on the `title.suggest` field. This avoids the slow `wildcard` queries people reach for first. See `ElasticIndexer.autocomplete`.

## Indexing strategy

- **Soft refresh** (`refresh: false`) — bulk friendly, eventual.
- For "create offer, immediately see it in search", the writer would call `refresh: 'wait_for'`. We don't do this — we accept the freshness lag and tell users so.

## Reindexing without downtime

The "right" pattern, not implemented but worth knowing:

1. Create `offers_v2` with new mappings.
2. Reindex from source (re-emit events, or read from offer-service DB).
3. Atomically flip the `offers` alias from `offers_v1` → `offers_v2`.
4. Drop `offers_v1`.

Aliases are how you change Elasticsearch schemas in production.
