/**
 * AI Optimization Plan Generator
 * Uses Groq AI (llama-3.3-70b-versatile) for recommendations
 */

import Groq from 'groq-sdk';
import { DashboardReport } from '../outputs/dashboard';
import { PerformanceRecord } from '../storage/analytics-db';
import { ProductContext } from '../analysis/correlator';

/**
 * Optimization plan structure
 */
export interface OptimizationPlan {
  wins: { asin: string; title: string; reason: string }[];
  underperformers: { asin: string; title: string; issue: string; recommendation: string }[];
  keywordOpportunities: { keyword: string; asin: string; priority: 'high' | 'medium' | 'low' }[];
  budgetRecommendations: { type: string; from: string; to: string; amount: number; reason: string }[];
  nextWeekPriorities: { priority: number; action: string; expectedImpact: string }[];
  generatedAt: string;
}

/**
 * Load Groq client (for internal use)
 */
function getGroqClient(): Groq {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new Error('GROQ_API_KEY environment variable not set');
  }
  return new Groq({ apiKey });
}

/**
 * Generate AI optimization plan from dashboard data
 */
export async function generateOptimizationPlan(
  dashboard: DashboardReport,
  records: PerformanceRecord[],
  productContext: ProductContext
): Promise<OptimizationPlan> {
  const apiKey = process.env.GROQ_API_KEY;
  
  // If no API key, return rule-based fallback
  if (!apiKey) {
    return generateFallbackPlan(dashboard, records);
  }
  
  try {
    const groq = getGroqClient();
    
    // Build prompt with contextual data
    const prompt = buildPrompt(dashboard, records, productContext);
    
    // Make API call
    const completion = await groq.chat.completions.create({
      model: 'llama-3.3-70b-versatile',
      messages: [{ role: 'user', content: prompt }],
      response_format: { type: 'json_object' },
      temperature: 0.3,
      max_tokens: 2048
    });
    
    const content = completion.choices[0]?.message?.content;
    if (!content) {
      return generateFallbackPlan(dashboard, records);
    }
    
    const plan = JSON.parse(content) as OptimizationPlan;
    plan.generatedAt = new Date().toISOString();
    
    return plan;
  } catch (error) {
    console.error('Groq API error:', error);
    return generateFallbackPlan(dashboard, records);
  }
}

/**
 * Build optimization prompt
 */
function buildPrompt(
  dashboard: DashboardReport,
  records: PerformanceRecord[],
  productContext: ProductContext
): string {
  // Summarize key data
  const salesSummary = records.map(r => 
    `- ${r.title} (${r.asin}): ${r.units} units, $${r.royalty} royalty, ACoS ${r.acos.toFixed(1)}%`
  ).join('\n');
  
  const nichePerformance = dashboard.byNiche.map(n => 
    `- ${n.niche}: ${n.units} units, $${n.royalty.toFixed(2)}`
  ).join('\n');
  
  const coverPerformance = dashboard.byCoverStyle.map(s => 
    `- ${s.style}: ${s.units} units, $${s.avgRoyalty.toFixed(2)} avg`
  ).join('\n');
  
  return `
Analyze the following KDP book performance data and generate a weekly optimization plan.

SALES DATA:
${salesSummary}

PERFORMANCE BY NICHE:
${nichePerformance}

PERFORMANCE BY COVER STYLE:
${coverPerformance}

CONTEXT (from earlier agents):
- Active niches: ${productContext.niches.map(n => n.name).join(', ')}
- Published books: ${productContext.books.length}
- Ad campaigns: ${productContext.campaigns.length}

SUMMARY:
- Total Sales: ${dashboard.summary.totalSales} units
- Total Royalty: $${dashboard.summary.totalRoyalty.toFixed(2)}
- Total Ad Spend: $${dashboard.summary.totalAdSpend.toFixed(2)}
- Avg ACoS: ${dashboard.summary.avgAcos.toFixed(1)}%
- Top Performer: ${dashboard.summary.topPerformer}

Generate a JSON response with the following structure:
{
  "wins": [{ "asin": "string", "title": "string", "reason": "string" }],
  "underperformers": [{ "asin": "string", "title": "string", "issue": "string", "recommendation": "string" }],
  "keywordOpportunities": [{ "keyword": "string", "asin": "string", "priority": "high|medium|low" }],
  "budgetRecommendations": [{ "type": "string", "from": "string", "to": "string", "amount": number, "reason": "string" }],
  "nextWeekPriorities": [{ "priority": number, "action": "string", "expectedImpact": "string" }]
}

Return ONLY valid JSON, no additional text.
`;
}

/**
 * Generate fallback plan using rules (when no API key)
 */
function generateFallbackPlan(
  dashboard: DashboardReport,
  records: PerformanceRecord[]
): OptimizationPlan {
  // Identify wins (top performers)
  const sortedByRoyalty = [...records].sort((a, b) => b.royalty - a.royalty);
  const wins = sortedByRoyalty.slice(0, 3).map(r => ({
    asin: r.asin,
    title: r.title,
    reason: `Highest royalty at $${r.royalty.toFixed(2)}`
  }));
  
  // Identify underperformers (high ACOS or declining)
  const underperformers = records
    .filter(r => r.acos > 50 || (r.adSpend > 10 && r.adSales < r.adSpend))
    .map(r => ({
      asin: r.asin,
      title: r.title,
      issue: `ACoS ${r.acos.toFixed(1)}% ${r.acos > 50 ? 'exceeds 50% threshold' : 'exceeds sales'}`,
      recommendation: r.acos > 70 ? 'Pause campaign' : 'Reduce bid'
    }));
  
  // Keyword opportunities (from top performers in niche
  const keywordOpportunities: { keyword: string; asin: string; priority: 'high' | 'medium' | 'low' }[] = [];
  for (const win of wins.slice(0, 2)) {
    const record = records.find(r => r.asin === win.asin);
    if (record) {
      keywordOpportunities.push({
        keyword: `${record.niche} journal`,
        asin: record.asin,
        priority: 'high'
      });
    }
  }
  
  // Budget recommendations
  const budgetRecommendations: { type: string; from: string; to: string; amount: number; reason: string }[] = [];
  if (underperformers.length > 0 && wins.length > 0) {
    budgetRecommendations.push({
      type: 'reallocate',
      from: underperformers[0].title,
      to: wins[0].title,
      amount: 10,
      reason: 'Shift budget to higher performing book'
    });
  }
  
  // Next week priorities
  const nextWeekPriorities = [
    { priority: 1, action: 'Continue promoting top performers', expectedImpact: 'Maintain momentum' },
    { priority: 2, action: 'Review underperforming listings', expectedImpact: 'Identify optimization opportunities' },
    { priority: 3, action: 'Add keywords to top performers', expectedImpact: 'Increase visibility' },
    { priority: 4, action: 'Test new cover designs for low performers', expectedImpact: 'Improve conversion' },
    { priority: 5, action: 'Expand to new niches', expectedImpact: 'Diversify revenue' }
  ];
  
  return {
    wins,
    underperformers,
    keywordOpportunities,
    budgetRecommendations,
    nextWeekPriorities,
    generatedAt: new Date().toISOString()
  };
}