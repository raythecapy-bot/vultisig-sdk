import { queryUrl } from '@lib/utils/query/queryUrl'

import { rujiraGraphQlEndpoint } from '../../../cosmos/thor/rujira/config'

/**
 * A trading market on Rujira FIN DEX
 */
export type RujiraMarket = {
  /** Unique market identifier (base64 encoded) */
  id: string
  /** Contract address on THORChain */
  address: string
  /** Base asset (what you sell) */
  base: {
    /** Full asset identifier (e.g., "THOR.RUNE", "BTC-BTC") */
    asset: string
    /** Human-readable symbol */
    symbol: string
    /** Decimal places */
    decimals: number
  }
  /** Quote asset (what you receive) */
  quote: {
    /** Full asset identifier */
    asset: string
    /** Human-readable symbol */
    symbol: string
    /** Decimal places */
    decimals: number
  }
  /** Market summary statistics (optional, only when available) */
  summary?: {
    /** Last trade price (in quote asset, scaled by decimals) */
    last: string
    /** Last trade price in USD (scaled) */
    lastUsd: string
    /** 24h volume in USD (scaled) */
    volumeUsd: string
    /** 24h price change (scaled) */
    change: string
  }
}

type GraphQLResponse = {
  data?: {
    rujira?: {
      finV2?: {
        edges: Array<{
          node: {
            id: string
            address: string
            assetBase: {
              asset: string
              metadata: { symbol: string; decimals: number }
            }
            assetQuote: {
              asset: string
              metadata: { symbol: string; decimals: number }
            }
            summary?: {
              last: string
              lastUsd: string
              volumeUsd: string
              change: string
            } | null
          }
        }>
      }
    }
  }
  errors?: unknown[]
}

export type FetchRujiraMarketsOptions = {
  /** Maximum number of markets to fetch (default: 100) */
  limit?: number
  /** Sort by field */
  sortBy?: 'VOLUME_USD' | 'CHANGE' | 'NAME' | 'VOLUME'
  /** Sort direction */
  sortDir?: 'ASC' | 'DESC'
  /** Filter by base asset symbol (case-insensitive) */
  baseSymbol?: string
  /** Filter by quote asset symbol (case-insensitive) */
  quoteSymbol?: string
}

/**
 * Fetch available trading markets from Rujira FIN DEX
 *
 * @example
 * ```typescript
 * // Get top 10 markets by volume
 * const markets = await fetchRujiraMarkets({ limit: 10, sortBy: 'VOLUME_USD' })
 *
 * // Find all RUNE pairs
 * const runeMarkets = await fetchRujiraMarkets({ baseSymbol: 'RUNE' })
 *
 * // Find BTC/USDC market
 * const btcUsdc = await fetchRujiraMarkets({ baseSymbol: 'BTC', quoteSymbol: 'USDC' })
 * ```
 */
export async function fetchRujiraMarkets(
  options: FetchRujiraMarketsOptions = {}
): Promise<RujiraMarket[]> {
  const { limit = 100, sortBy = 'VOLUME_USD', sortDir = 'DESC' } = options

  const query = `
    query($first: Int!, $sortBy: FinSortBy!, $sortDir: SortDir!) {
      rujira {
        finV2(first: $first, sortBy: $sortBy, sortDir: $sortDir) {
          edges {
            node {
              id
              address
              assetBase {
                asset
                metadata { symbol decimals }
              }
              assetQuote {
                asset
                metadata { symbol decimals }
              }
              summary {
                last
                lastUsd
                volumeUsd
                change
              }
            }
          }
        }
      }
    }
  `

  const { data, errors } = await queryUrl<GraphQLResponse>(
    rujiraGraphQlEndpoint,
    {
      body: {
        query,
        variables: { first: limit, sortBy, sortDir },
      },
    }
  )

  if (errors) {
    throw new Error(`Rujira GraphQL error: ${JSON.stringify(errors)}`)
  }

  const edges = data?.rujira?.finV2?.edges ?? []

  let markets: RujiraMarket[] = edges.map(({ node }) => ({
    id: node.id,
    address: node.address,
    base: {
      asset: node.assetBase.asset,
      symbol: node.assetBase.metadata.symbol,
      decimals: node.assetBase.metadata.decimals,
    },
    quote: {
      asset: node.assetQuote.asset,
      symbol: node.assetQuote.metadata.symbol,
      decimals: node.assetQuote.metadata.decimals,
    },
    summary: node.summary
      ? {
          last: node.summary.last,
          lastUsd: node.summary.lastUsd,
          volumeUsd: node.summary.volumeUsd,
          change: node.summary.change,
        }
      : undefined,
  }))

  // Apply client-side filters
  if (options.baseSymbol) {
    const filter = options.baseSymbol.toUpperCase()
    markets = markets.filter(m => m.base.symbol.toUpperCase() === filter)
  }

  if (options.quoteSymbol) {
    const filter = options.quoteSymbol.toUpperCase()
    markets = markets.filter(m => m.quote.symbol.toUpperCase() === filter)
  }

  return markets
}

/**
 * Check if a specific trading pair exists on Rujira
 *
 * @param baseSymbol - Base asset symbol (e.g., "RUNE", "BTC")
 * @param quoteSymbol - Quote asset symbol (e.g., "USDC", "BTC")
 * @returns The market if found, undefined otherwise
 */
export async function findRujiraMarket(
  baseSymbol: string,
  quoteSymbol: string
): Promise<RujiraMarket | undefined> {
  const markets = await fetchRujiraMarkets({
    baseSymbol,
    quoteSymbol,
    limit: 100,
  })
  return markets[0]
}

/**
 * Get all available trading pairs for a specific asset
 *
 * @param symbol - Asset symbol (e.g., "RUNE", "BTC", "ETH")
 * @returns Markets where this asset is either base or quote
 */
export async function getMarketsForAsset(
  symbol: string
): Promise<{ asBase: RujiraMarket[]; asQuote: RujiraMarket[] }> {
  const allMarkets = await fetchRujiraMarkets({ limit: 200 })
  const upperSymbol = symbol.toUpperCase()

  return {
    asBase: allMarkets.filter(m => m.base.symbol.toUpperCase() === upperSymbol),
    asQuote: allMarkets.filter(
      m => m.quote.symbol.toUpperCase() === upperSymbol
    ),
  }
}
