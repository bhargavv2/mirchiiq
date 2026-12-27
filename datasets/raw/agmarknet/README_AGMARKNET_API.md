# Data.gov.in / AGMARKNET Live Price Ingestion Instructions

The `api.data.gov.in` daily mandi price resource endpoint requires a registered `DATA_GOV_IN_API_KEY`:

```bash
curl -G "https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070" \
  --data-urlencode "api-key=$DATA_GOV_IN_API_KEY" \
  --data-urlencode "format=json" \
  --data-urlencode "filters[state]=Andhra Pradesh" \
  --data-urlencode "filters[district]=Guntur" \
  --data-urlencode "limit=1000"
```

Because no `DATA_GOV_IN_API_KEY` is configured in the environment, `datasets/processed/daily_market_prices.csv` contains only the verified schema header and zero fabricated market quotes. Run `datasets/scripts/extract_datasets.py` with `DATA_GOV_IN_API_KEY` set to populate live AGMARKNET rows.
