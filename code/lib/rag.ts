import { createClient } from '@/lib/supabase/server'

/**
 * Query Hormozi knowledge base using PostgreSQL full-text search
 * No embeddings required - uses keyword matching + metadata filtering
 */
export async function queryHormoziKnowledge(
  query: string,
  options: {
    matchThreshold?: number
    matchCount?: number
    book?: string
    frameworkName?: string
  } = {}
) {
  const {
    matchCount = 5,
    book,
    frameworkName,
  } = options

  try {
    console.log('[RAG] Querying Hormozi knowledge with:', { query, book, frameworkName, matchCount })

    // Get SSR-safe Supabase client
    const supabase = await createClient()

    // Build query with filters
    let dbQuery = supabase
      .from('hormozi_knowledge')
      .select('id, book, chapter, framework_name, content, metadata')

    // Apply filters
    if (book) {
      dbQuery = dbQuery.eq('book', book)
    }
    if (frameworkName) {
      dbQuery = dbQuery.eq('framework_name', frameworkName)
    }

    // If we have a query string, use PostgreSQL text search
    if (query && query.trim()) {
      // Extract keywords for better matching
      const keywords = query
        .toLowerCase()
        .replace(/[^\w\s]/g, ' ')
        .split(/\s+/)
        .filter(word => word.length > 2)
        .slice(0, 5) // Top 5 keywords

      console.log('[RAG] Extracted keywords:', keywords)

      // Use ilike for simple pattern matching (works without special indexes)
      // This searches across content, framework_name, and chapter
      if (keywords.length > 0) {
        const searchPattern = keywords.join('|')
        dbQuery = dbQuery.or(
          `framework_name.ilike.%${keywords[0]}%,content.ilike.%${keywords[0]}%,chapter.ilike.%${keywords[0]}%`
        )
      }
    }

    // Order by priority in metadata, then by framework name
    dbQuery = dbQuery
      .order('metadata->priority', { ascending: false, nullsFirst: false })
      .limit(matchCount)

    const { data, error } = await dbQuery

    if (error) {
      console.error('[RAG] Hormozi knowledge query error:', error)
      return []
    }

    // If no results with keyword search, fall back to returning high-priority frameworks
    if (!data || data.length === 0) {
      console.log('[RAG] No matches found, returning priority frameworks')

      const { data: fallbackData } = await supabase
        .from('hormozi_knowledge')
        .select('id, book, chapter, framework_name, content, metadata')
        .eq('metadata->>priority', 'critical')
        .limit(matchCount)

      return (fallbackData || []).map((item: any) => ({
        ...item,
        similarity: 0.7, // Default relevance for fallback
      }))
    }

    // Add similarity scores based on keyword matches (simple scoring)
    const results = data.map((item: any) => {
      // Simple relevance scoring based on keyword presence
      const contentLower = (item.content + ' ' + item.framework_name).toLowerCase()
      const keywords = query.toLowerCase().split(/\s+/).filter(w => w.length > 2)
      const matchCount = keywords.filter(keyword => contentLower.includes(keyword)).length
      const similarity = keywords.length > 0 ? matchCount / keywords.length : 0.8

      return {
        ...item,
        similarity: Math.max(0.6, similarity), // Minimum 60% relevance
      }
    })

    // Sort by similarity
    results.sort((a: any, b: any) => b.similarity - a.similarity)

    console.log(`[RAG] Found ${results.length} Hormozi frameworks`)

    return results
  } catch (error) {
    console.error('[RAG] Error querying Hormozi knowledge:', error)

    // Ultimate fallback: return all critical frameworks
    try {
      const supabase = await createClient()
      const { data: fallbackData } = await supabase
        .from('hormozi_knowledge')
        .select('id, book, chapter, framework_name, content, metadata')
        .limit(matchCount)

      return (fallbackData || []).map((item: any) => ({
        ...item,
        similarity: 0.7,
      }))
    } catch {
      return []
    }
  }
}

/**
 * Format Hormozi context for AI prompts
 */
export function formatHormoziContext(results: any[]): string {
  if (!results || results.length === 0) {
    return 'No relevant Hormozi frameworks found.'
  }

  return results
    .map(
      (r, i) => `
### Framework ${i + 1}: ${r.framework_name}
**Source**: ${r.book}
**Content**:
${r.content}
**Relevance Score**: ${(r.similarity * 100).toFixed(1)}%
`
    )
    .join('\n\n---\n\n')
}

/**
 * Get relevant frameworks for a campaign type
 */
export async function getRelevantFrameworks(campaignType: string, productInfo: string) {
  const query = `${campaignType} campaign for ${productInfo}`

  const results = await queryHormoziKnowledge(query, {
    matchCount: 3,
  })

  return results
}

/**
 * Query brand-specific knowledge base using PostgreSQL full-text search
 * Uses uploaded files (PDF, DOCX, TXT, MD) for brand
 * No embeddings required
 */
export async function queryBrandKnowledge(
  brandId: string,
  query: string,
  options: {
    matchThreshold?: number
    matchCount?: number
    category?: 'general' | 'products' | 'marketing' | 'support' | 'legal' | null
  } = {}
) {
  const { matchCount = 5, category = null } = options

  try {
    console.log(`[RAG] Querying brand knowledge for brand ${brandId}`, { query, category, matchCount })

    // Get SSR-safe Supabase client
    const supabase = await createClient()

    // Extract keywords from query
    const keywords = query
      .toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter(word => word.length > 2)
      .slice(0, 10) // Top 10 keywords

    console.log('[RAG] Extracted keywords:', keywords)

    // Build query
    let dbQuery = supabase
      .from('brand_knowledge')
      .select('*')
      .eq('brand_id', brandId)

    // Filter by category if specified
    if (category) {
      dbQuery = dbQuery.eq('category', category)
    }

    // Use keyword search with ilike (case-insensitive pattern matching)
    if (keywords.length > 0) {
      // Search across content, title, question, and answer fields
      const searchConditions = keywords
        .slice(0, 3) // Use top 3 keywords for OR search
        .map(keyword => {
          return `content.ilike.%${keyword}%,title.ilike.%${keyword}%,question.ilike.%${keyword}%,answer.ilike.%${keyword}%`
        })
        .join(',')

      dbQuery = dbQuery.or(searchConditions)
    }

    // Limit to exact match count - keyword filtering already done in SQL
    dbQuery = dbQuery.limit(matchCount)

    const { data, error } = await dbQuery

    if (error) {
      console.error('[RAG] Brand knowledge search error:', error)
      return []
    }

    if (!data || data.length === 0) {
      console.log('[RAG] No brand knowledge found for query')
      return []
    }

    // Add similarity scores (lightweight scoring for already filtered results)
    const results = data.map((item: any) => {
      const searchableText = [
        item.content || '',
        item.title || '',
        item.question || '',
        item.answer || ''
      ].join(' ').toLowerCase()

      // Quick keyword match count (results already filtered by SQL)
      const matches = keywords.filter(keyword => searchableText.includes(keyword)).length
      const similarity = keywords.length > 0 ? matches / keywords.length : 0.6

      return {
        ...item,
        similarity: Math.max(0.5, similarity), // Minimum 50% relevance
      }
    })

    // Already limited by SQL, just sort by relevance
    results.sort((a: any, b: any) => b.similarity - a.similarity)

    console.log(
      `[RAG] Found ${results.length} relevant items for brand ${brandId}`
    )

    return results
  } catch (error) {
    console.error('[RAG] Error querying brand knowledge:', error)
    return []
  }
}

/**
 * Format brand knowledge context for AI prompts
 */
export function formatBrandKnowledgeContext(results: any[]): string {
  if (!results || results.length === 0) {
    return 'No relevant brand knowledge found from uploaded files.'
  }

  return results
    .map((item, i) => {
      let formatted = `### Knowledge Item ${i + 1} (${item.category || 'general'})\n`

      if (item.question && item.answer) {
        // FAQ format
        formatted += `**Q:** ${item.question}\n**A:** ${item.answer}\n`
      } else if (item.title) {
        // Document with title
        formatted += `**Title:** ${item.title}\n**Content:** ${item.content}\n`
      } else {
        // Plain content
        formatted += `**Content:** ${item.content}\n`
      }

      formatted += `**Relevance:** ${(item.similarity * 100).toFixed(1)}%\n`

      // Add metadata if available
      if (item.metadata?.source) {
        formatted += `**Source:** ${item.metadata.source}\n`
      }

      return formatted
    })
    .join('\n---\n\n')
}
