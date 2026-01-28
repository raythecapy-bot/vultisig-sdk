/**
 * DiscoveryService - Discover available markets and trading pairs
 *
 * This service provides methods to query available trading markets on
 * decentralized exchanges like Rujira FIN DEX.
 */

import {
  fetchRujiraMarkets,
  findRujiraMarket,
  getMarketsForAsset,
  type FetchRujiraMarketsOptions,
  type RujiraMarket,
} from '@core/chain/chains/thorchain/ruji/services/fetchRujiraMarkets'

export type { FetchRujiraMarketsOptions, RujiraMarket }

/**
 * DiscoveryService for querying available markets and trading pairs
 *
 * @example
 * ```typescript
 * const discovery = new DiscoveryService()
 *
 * // List all available markets sorted by volume
 * const markets = await discovery.listMarkets({ limit: 20, sortBy: 'VOLUME_USD' })
 *
 * // Check if RUNE/USDC pair exists
 * const runeUsdc = await discovery.findMarket('RUNE', 'USDC')
 * if (!runeUsdc) {
 *   console.log('No direct RUNE/USDC market on Rujira')
 * }
 *
 * // Find all pairs for BTC
 * const btcPairs = await discovery.getMarketsForAsset('BTC')
 * console.log(`BTC can be sold for: ${btcPairs.asBase.map(m => m.quote.symbol).join(', ')}`)
 * console.log(`BTC can be bought with: ${btcPairs.asQuote.map(m => m.base.symbol).join(', ')}`)
 * ```
 */
export class DiscoveryService {
  /**
   * List available trading markets from Rujira FIN DEX
   *
   * @param options - Filtering and sorting options
   * @returns Array of available markets
   */
  async listMarkets(options?: FetchRujiraMarketsOptions): Promise<RujiraMarket[]> {
    return fetchRujiraMarkets(options)
  }

  /**
   * Find a specific trading pair
   *
   * @param baseSymbol - Base asset symbol (e.g., "RUNE", "BTC")
   * @param quoteSymbol - Quote asset symbol (e.g., "USDC", "BTC")
   * @returns The market if found, undefined otherwise
   */
  async findMarket(baseSymbol: string, quoteSymbol: string): Promise<RujiraMarket | undefined> {
    return findRujiraMarket(baseSymbol, quoteSymbol)
  }

  /**
   * Get all trading pairs for a specific asset
   *
   * @param symbol - Asset symbol (e.g., "RUNE", "BTC", "ETH")
   * @returns Object with markets where asset is base or quote
   */
  async getMarketsForAsset(symbol: string): Promise<{
    asBase: RujiraMarket[]
    asQuote: RujiraMarket[]
  }> {
    return getMarketsForAsset(symbol)
  }

  /**
   * Check if a trading pair exists
   *
   * @param baseSymbol - Base asset symbol
   * @param quoteSymbol - Quote asset symbol
   * @returns true if the market exists
   */
  async hasMarket(baseSymbol: string, quoteSymbol: string): Promise<boolean> {
    const market = await this.findMarket(baseSymbol, quoteSymbol)
    return market !== undefined
  }

  /**
   * Get unique list of all tradeable assets
   *
   * @returns Array of unique asset symbols
   */
  async getTradeableAssets(): Promise<string[]> {
    const markets = await this.listMarkets({ limit: 200 })
    const assets = new Set<string>()

    for (const market of markets) {
      assets.add(market.base.symbol)
      assets.add(market.quote.symbol)
    }

    return Array.from(assets).sort()
  }
}
