import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/server'
import {
  writePromotionalEmailSequence,
  writeWelcomeEmailSequence,
  writeAbandonedCartSequence,
  writePostPurchaseSequence,
  writeReEngagementSequence
} from '@/lib/claude-email-writer'

/**
 * Claude Code Direct Email Writer
 *
 * АЗ (Claude Code) пиша имейлите ДИРЕКТНО:
 * - Load Hopkins/Cialdini/Caples principles from DB
 * - Load Hormozi frameworks from DB
 * - Load brand context from extracted entities
 * - АЗ ПИША unique content за всеки продукт
 *
 * NO ANTHROPIC API CALLS - Zero cost, instant generation
 * Each email is UNIQUE for the product
 */
export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  const startTime = Date.now()

  try {
    const supabase = await createAdminClient()
    const body = await request.json()
    const {
      campaignId,
      brandId,
      productId,
      emailFlowType,
      campaignDuration,
      emailTheme,
      customTheme,
      emailContext
    } = body

    console.log(`[Claude Email Writer] Starting for brand ${brandId}, product ${productId}`)
    console.log(`[Claude Email Writer] Theme: ${emailTheme || customTheme || 'none'}`)
    console.log(`[Claude Email Writer] Context: ${emailContext ? 'provided' : 'none'}`)

    // Validate inputs
    if (!brandId || !productId) {
      return NextResponse.json(
        { success: false, error: 'Brand ID and Product ID are required' },
        { status: 400 }
      )
    }

    // STEP 1: Fetch brand-specific data from Supabase
    const [brandResult, productResult] = await Promise.all([
      supabase.from('brands').select('*').eq('id', brandId).single(),
      supabase.from('products').select('*').eq('id', productId).single(),
    ])

    if (brandResult.error || productResult.error) {
      throw new Error('Failed to fetch brand or product data from Supabase')
    }

    const brand = brandResult.data
    const product = productResult.data

    console.log(`[Claude Email Writer] Brand: ${brand.name}`)
    console.log(`[Claude Email Writer] Language: ${brand.primary_language || 'English'}`)
    console.log(`[Claude Email Writer] Product: ${product.name}`)
    console.log(`[Claude Email Writer] Flow type: ${emailFlowType || 'promotional'}`)

    // STEP 2: АЗ (Claude Code) пиша имейлите директно
    // Load principles + frameworks + brand context
    // Create UNIQUE content for this specific product
    let emailCampaign

    // Determine theme to use
    const theme = customTheme || emailTheme

    switch (emailFlowType) {
      case 'welcome':
        emailCampaign = await writeWelcomeEmailSequence({
          brand,
          product,
          theme: theme,
          context: emailContext
        })
        break
      case 'abandoned_cart':
        emailCampaign = await writeAbandonedCartSequence({
          brand,
          product,
          theme: theme,
          context: emailContext
        })
        break
      case 'post_purchase':
        emailCampaign = await writePostPurchaseSequence({
          brand,
          product,
          theme: theme,
          context: emailContext
        })
        break
      case 're_engagement':
        emailCampaign = await writeReEngagementSequence({
          brand,
          product,
          theme: theme,
          context: emailContext
        })
        break
      case 'promotional':
      default:
        emailCampaign = await writePromotionalEmailSequence({
          brand,
          product,
          campaignDuration: parseInt(campaignDuration) || 7,
          theme: theme,
          context: emailContext
        })
        break
    }

    console.log(`[Multi-Brand Generator] ✓ Generated ${emailCampaign.total_emails} emails for ${brand.name} in ${Date.now() - startTime}ms`)

    // If campaignId is provided, save to campaign
    if (campaignId) {
      const { data: campaign } = await supabase
        .from('campaigns')
        .select('channels')
        .eq('id', campaignId)
        .single()

      if (campaign) {
        const updatedChannels = {
          ...campaign.channels,
          email: emailCampaign,
        }

        await supabase
          .from('campaigns')
          .update({ channels: updatedChannels })
          .eq('id', campaignId)

        // Log the generation with brand info
        await supabase.from('campaign_generations').insert({
          campaign_id: campaignId,
          agent_name: 'multi_brand_template_engine',
          input: {
            brandId,
            brandName: brand.name,
            brandLanguage: brand.primary_language,
            productId,
            productName: product.name,
            emailFlowType,
            campaignDuration
          },
          output: emailCampaign,
          hormozi_context: [],
        })
      }
    }

    const totalTime = Date.now() - startTime
    console.log(`[Multi-Brand Generator] ✅ Complete for ${brand.name} in ${totalTime}ms (instant!)`)

    return NextResponse.json({
      success: true,
      data: emailCampaign,
      _meta: {
        brand_name: brand.name,
        brand_language: brand.primary_language,
        product_name: product.name,
        protocol_count: emailCampaign.protocol_count || 0
      },
      _timing: {
        total_duration: totalTime,
        method: 'unified-multi-brand-template (no API calls)',
        cost: '$0.00'
      },
    })
  } catch (error: any) {
    console.error('[Multi-Brand Generator] Error:', error)
    return NextResponse.json(
      {
        success: false,
        error: error.message || 'Failed to generate emails',
      },
      { status: 500 }
    )
  }
}
