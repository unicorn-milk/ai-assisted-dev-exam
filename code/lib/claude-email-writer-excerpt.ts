/**
 * Claude Code Direct Email Writer
 *
 * АЗ (Claude Code) пиша имейлите ДИРЕКТНО без API calls
 * Всеки имейл е УНИКАЛЕН за продукта, базиран на:
 * - Hopkins/Cialdini/Caples principles
 * - Hormozi frameworks
 * - Brand voice & target audience
 * - Product uniqueness
 *
 * ═══════════════════════════════════════════════════════════════
 * ⚠️ ЗАДЪЛЖИТЕЛНИ ПРАВИЛА ЗА СЪДЪРЖАНИЕ (за ВСИЧКИ имейли)
 * @see docs/EMAIL_CONTENT_RULES.md
 * ═══════════════════════════════════════════════════════════════
 *
 * 1. ДЪЛЖИНА: 500-700 думи (target: 600 думи ± 100)
 *    ❌ НЕ: 900-1000 думи verbose emails
 *    ✅ ДА: Кратко, точно, ясно
 *
 * 2. СЪСТАВКИ: Максимум 1 изречение на съставка
 *    ❌ НЕ: Multi-line "Механизъм/Какво прави/Резултат/Study" breakdowns
 *    ✅ ДА: "Цитиколин 250mg – повишава ацетилхолин за памет"
 *
 * 3. БЕЗ REPLY ПРОМПТОВЕ: Не подканвай към отговори на имейли
 *    ❌ НЕ: "Reply на този имейл с 'studies'"
 *    ✅ ДА: Директен CTA към website/продукт
 *
 * 4. 100% ЛОКАЛЕН ЕЗИК: За BG брандове - само български
 *    ❌ НЕ: Mixed "capacity", "drive", "Timeline" в BG текст
 *    ✅ ДА: "капацитет", "устрем", "график на действие"
 *
 * ВАЖНО: Тези правила се прилагат за ВСИЧКИ brands, ВСИЧКИ products,
 * ВСИЧКИ flow types (promotional, welcome, abandoned cart, post purchase, re-engagement)
 * ═══════════════════════════════════════════════════════════════
 */

import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

interface EmailContent {
  email_number: number
  send_timing: string
  email_purpose: string
  subject_lines: Array<{
    subject: string
    preview_text: string
  }>
  email_body_plain: string
  email_body_html: string
  hormozi_principles_used: string[]
}

interface EmailCampaign {
  flow_type: string
  total_emails: number
  email_sequence: EmailContent[]
  language: string
  protocol_included: boolean
  protocol_count?: number
}

interface Protocol {
  name: string
  duration?: string
  [key: string]: any
}

/**
 * ═══════════════════════════════════════════════════════════════
 * PATTERN-BASED COMPOSITION SYSTEM
 * Hash-Based Pattern Selection + Theme-Aware Storytelling
 * ═══════════════════════════════════════════════════════════════
 */

interface ThemePersonality {
  tone: string
  urgency_style: string
  metaphors: string[]
  emoji: string[]
  hook_style: string
  closing_style: string
}

/**
 * АЗ (Claude Code) интерпретирам темата и композирам подходящ стил
 * Работи за ВСЯКА тема - Halloween, Есен, Black Friday, Валентин, и т.н.
 */
function interpretTheme(theme?: string): ThemePersonality {
  if (!theme || theme === '') {
    // No theme = professional default
    return {
      tone: 'direct_professional',
      urgency_style: 'time_limited',
      metaphors: ['промяна', 'резултат', 'успех', 'постижение', 'цел'],
      emoji: ['✅', '💪', '🎯', '⚡', '🔥'],
      hook_style: 'direct_problem',
      closing_style: 'clear_cta'
    }
  }

  const themeLower = theme.toLowerCase()

  // HALLOWEEN / ХЕЛОУИН
  if (themeLower.includes('halloween') || themeLower.includes('хелоуин')) {
    return {
      tone: 'mysterious_urgent',
      urgency_style: 'midnight_deadline',
      metaphors: ['тайна', 'скрито', 'разкрито', 'трансформация', 'нощта', 'магия'],
      emoji: ['🎃', '👻', '🕷️', '🌙', '✨'],
      hook_style: 'mystery_reveal',
      closing_style: 'urgent_mysterious'
    }
  }

  // CHRISTMAS / КОЛЕДА / НОВА ГОДИНА
  if (themeLower.includes('christmas') || themeLower.includes('коледа') ||
      themeLower.includes('нова година') || themeLower.includes('new year')) {
    return {
      tone: 'warm_generous',
      urgency_style: 'gift_deadline',
      metaphors: ['подарък', 'семейство', 'традиция', 'радост', 'топлина', 'даване'],
      emoji: ['🎄', '🎁', '❄️', '⭐', '🎅'],
      hook_style: 'warm_story',
      closing_style: 'generous_invitation'
    }
  }

  // SPRING / ПРОЛЕТ
  if (themeLower.includes('spring') || themeLower.includes('пролет') || themeLower.includes('renewal')) {
    return {
      tone: 'optimistic_fresh',
      urgency_style: 'renewal_window',
      metaphors: ['растеж', 'цъфтеж', 'нов старт', 'пробуждане', 'обновяване', 'разцъфтяване'],
      emoji: ['🌸', '🌱', '🌼', '🦋', '☀️'],
      hook_style: 'fresh_optimistic',
      closing_style: 'hopeful_invitation'
    }
  }

  // SUMMER / ЛЯТО
  if (themeLower.includes('summer') || themeLower.includes('лято')) {
    return {
      tone: 'energetic_bold',
      urgency_style: 'seasonal_peak',
      metaphors: ['енергия', 'слънце', 'живот', 'свобода', 'приключение', 'сила'],
      emoji: ['☀️', '🌊', '🏖️', '🔥', '💪'],
      hook_style: 'bold_energetic',
      closing_style: 'action_oriented'
    }
  }

  // AUTUMN / ЕСЕН
  if (themeLower.includes('autumn') || themeLower.includes('fall') || themeLower.includes('есен')) {
    return {
      tone: 'harvest_maturity',
      urgency_style: 'seasonal_transition',
      metaphors: ['жътва', 'узряване', 'плодове', 'подготовка', 'събиране', 'резултати'],
      emoji: ['🍂', '🍁', '🌾', '🎃', '🍇'],
      hook_style: 'reap_rewards',
      closing_style: 'preparation_call'
    }
  }

  // BLACK FRIDAY / ЧЕРЕН ПЕТЪК
  if (themeLower.includes('black') && themeLower.includes('friday') || themeLower.includes('черен петък')) {
    return {
      tone: 'aggressive_urgent',
      urgency_style: 'flash_sale',
      metaphors: ['сделка', 'спестяване', 'ексклузивно', 'ограничено', 'разпродажба', 'шанс'],
      emoji: ['🔥', '💰', '⚡', '💸', '🎯'],
      hook_style: 'scarcity_drive',
      closing_style: 'fomo_urgency'
    }
  }

  // VALENTINE'S DAY / ДЕН НА ВЛЮБЕНИТЕ
  if (themeLower.includes('valentine') || themeLower.includes('влюбени')) {
    return {
      tone: 'romantic_caring',
      urgency_style: 'gift_deadline',
      metaphors: ['любов', 'грижа', 'специален', 'подарък', 'внимание', 'обич'],
      emoji: ['💝', '❤️', '💕', '🌹', '💐'],
      hook_style: 'caring_thoughtful',
      closing_style: 'romantic_invitation'
    }
  }

  // WOMEN'S DAY / ДЕН НА ЖЕНАТА
  if (themeLower.includes('women') && themeLower.includes('day') || themeLower.includes('ден на жената')) {
    return {
      tone: 'empowering_celebratory',
      urgency_style: 'celebration_window',
      metaphors: ['сила', 'красота', 'независимост', 'вдъхновение', 'специална', 'заслужена'],
      emoji: ['💐', '👑', '💪', '✨', '🌸'],
      hook_style: 'empowerment',
      closing_style: 'deserving_invitation'

// ... truncated for exam submission (full module ~3,600 lines in private repository)
