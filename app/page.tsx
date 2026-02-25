'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { listSchedules, getScheduleLogs, pauseSchedule, resumeSchedule, updateScheduleMessage, cronToHuman } from '@/lib/scheduler'
import type { Schedule, ExecutionLog } from '@/lib/scheduler'
import { RiDashboardLine, RiStockLine, RiHistoryLine, RiSettings3Line, RiAddLine, RiDeleteBinLine, RiMailLine, RiTimeLine, RiAlertLine, RiRefreshLine, RiCheckLine, RiCloseLine, RiArrowDownLine, RiPlayLine, RiPauseLine } from 'react-icons/ri'

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const MANAGER_AGENT_ID = '699f2544f13aaac966413c8f'
const MARKET_RESEARCH_AGENT_ID = '699f2524d1734e0da92b1742'
const EMAIL_DELIVERY_AGENT_ID = '699f2535adc369c74231170a'
const INITIAL_SCHEDULE_ID = '699f254a399dfadeac398de5'

const LS_WATCHLIST = 'stockpulse_watchlist'
const LS_EMAIL = 'stockpulse_email'
const LS_HISTORY = 'stockpulse_history'
const LS_SCHEDULE_ID = 'stockpulse_schedule_id'
const LS_LAST_ANALYSIS = 'stockpulse_last_analysis'

const DEFAULT_WATCHLIST = ['AAPL', 'TSLA', 'MSFT']

// ---------------------------------------------------------------------------
// TypeScript Interfaces
// ---------------------------------------------------------------------------

interface ManagerResponse {
  status: string
  stocks_analyzed: string[]
  market_overview: string
  delivery_status: string
  delivery_email: string
  analysis_summary: string
  key_alerts: string[]
  timestamp: string
}

interface StockData {
  ticker: string
  company_name: string
  current_price: string
  daily_change: string
  daily_change_percent: string
  rsi: string
  rsi_signal: string
  macd: string
  macd_signal: string
  moving_avg_50: string
  moving_avg_200: string
  volume_trend: string
  technical_summary: string
  news_headlines: string[]
}

interface MarketOverview {
  sp500: string
  nasdaq: string
  dow: string
  market_sentiment: string
  key_sectors: string[]
}

interface HistoryEntry {
  id: string
  date: string
  managerData: ManagerResponse | null
  stocksData: StockData[]
  marketOverview: MarketOverview | null
}

// ---------------------------------------------------------------------------
// Sample Data
// ---------------------------------------------------------------------------

const SAMPLE_MANAGER: ManagerResponse = {
  status: 'completed',
  stocks_analyzed: ['AAPL', 'TSLA', 'MSFT'],
  market_overview: 'Markets opened higher with tech leading gains. S&P 500 up 0.45%, Nasdaq up 0.72%. Cautiously bullish sentiment prevails as investors digest latest earnings reports and Fed commentary.',
  delivery_status: 'sent',
  delivery_email: 'investor@example.com',
  analysis_summary: 'All 3 watchlist stocks analyzed. AAPL showing bullish momentum with golden cross detected. TSLA approaching overbought territory with RSI at 74. MSFT consolidating near resistance with neutral technical signals.',
  key_alerts: [
    'AAPL: Golden cross detected - 50-day MA crossed above 200-day MA',
    'TSLA: RSI at 74 - approaching overbought territory, consider trimming',
    'MSFT: Consolidating near $420 resistance with declining volume'
  ],
  timestamp: '2026-02-25T08:00:00-05:00'
}

const SAMPLE_STOCKS: StockData[] = [
  {
    ticker: 'AAPL',
    company_name: 'Apple Inc.',
    current_price: '$182.50',
    daily_change: '+$2.30',
    daily_change_percent: '+1.28%',
    rsi: '58.4',
    rsi_signal: 'Neutral',
    macd: '1.25',
    macd_signal: 'Bullish crossover',
    moving_avg_50: '$178.20',
    moving_avg_200: '$170.50',
    volume_trend: 'Above average (1.2x)',
    technical_summary: 'Bullish trend with price above both MAs, neutral RSI',
    news_headlines: ['Apple announces new AI features for iPhone', 'Apple Vision Pro sales exceed expectations']
  },
  {
    ticker: 'TSLA',
    company_name: 'Tesla Inc.',
    current_price: '$248.90',
    daily_change: '-$3.10',
    daily_change_percent: '-1.23%',
    rsi: '74.2',
    rsi_signal: 'Overbought',
    macd: '2.80',
    macd_signal: 'Bearish divergence',
    moving_avg_50: '$235.40',
    moving_avg_200: '$218.70',
    volume_trend: 'Below average (0.8x)',
    technical_summary: 'Overbought conditions, bearish divergence forming on MACD',
    news_headlines: ['Tesla Cybertruck deliveries ramp up', 'Analysts divided on Tesla valuation']
  },
  {
    ticker: 'MSFT',
    company_name: 'Microsoft Corp.',
    current_price: '$418.75',
    daily_change: '+$0.85',
    daily_change_percent: '+0.20%',
    rsi: '52.1',
    rsi_signal: 'Neutral',
    macd: '-0.45',
    macd_signal: 'Neutral',
    moving_avg_50: '$415.60',
    moving_avg_200: '$398.30',
    volume_trend: 'Average',
    technical_summary: 'Consolidating near resistance with declining volume',
    news_headlines: ['Microsoft Azure revenue grows 28% YoY', 'Copilot adoption accelerates in enterprise']
  }
]

const SAMPLE_MARKET: MarketOverview = {
  sp500: '+0.45% (5,234.18)',
  nasdaq: '+0.72% (16,420.50)',
  dow: '+0.25% (39,150.30)',
  market_sentiment: 'Cautiously bullish',
  key_sectors: ['Technology +1.2%', 'Healthcare -0.3%', 'Energy +0.5%', 'Financials +0.8%']
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### ')) return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## ')) return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# ')) return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="ml-4 list-disc text-sm leading-relaxed">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line)) return <li key={i} className="ml-4 list-decimal text-sm leading-relaxed">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm leading-relaxed">{formatInline(line)}</p>
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) => i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part)
}

function isPositiveChange(val: string): boolean {
  if (!val) return false
  return val.includes('+')
}

function isNegativeChange(val: string): boolean {
  if (!val) return false
  return val.startsWith('-') || val.includes('-$')
}

function getLocalStorage<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback
  try {
    const stored = localStorage.getItem(key)
    if (stored === null) return fallback
    return JSON.parse(stored) as T
  } catch {
    return fallback
  }
}

function setLocalStorage(key: string, value: unknown) {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch { /* ignore */ }
}

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
}

function isValidEmail(em: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)
}

// ---------------------------------------------------------------------------
// ErrorBoundary
// ---------------------------------------------------------------------------

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button onClick={() => this.setState({ hasError: false, error: '' })} className="px-4 py-2 bg-primary text-primary-foreground text-sm">Try again</button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function SkeletonCard() {
  return (
    <div className="border border-border bg-card p-6 space-y-3">
      <div className="h-5 w-20 bg-muted animate-pulse" />
      <div className="h-4 w-32 bg-muted animate-pulse" />
      <div className="h-8 w-24 bg-muted animate-pulse" />
      <div className="flex gap-2">
        <div className="h-5 w-16 bg-muted animate-pulse" />
        <div className="h-5 w-16 bg-muted animate-pulse" />
      </div>
      <div className="h-4 w-full bg-muted animate-pulse" />
    </div>
  )
}

function StatusBanner({ type, message, onDismiss }: { type: 'success' | 'error' | 'info'; message: string; onDismiss?: () => void }) {
  const bgMap = { success: 'bg-green-900/30 border-green-700/50', error: 'bg-red-900/30 border-red-700/50', info: 'bg-yellow-900/20 border-yellow-700/40' }
  const textMap = { success: 'text-green-300', error: 'text-red-300', info: 'text-yellow-300' }
  return (
    <div className={`border px-4 py-3 flex items-center justify-between ${bgMap[type]}`}>
      <span className={`text-sm ${textMap[type]}`}>{message}</span>
      {onDismiss && <button onClick={onDismiss} className="text-muted-foreground hover:text-foreground transition-colors"><RiCloseLine size={16} /></button>}
    </div>
  )
}

function StockCard({ stock }: { stock: StockData }) {
  const positive = isPositiveChange(stock?.daily_change_percent ?? '')
  const negative = isNegativeChange(stock?.daily_change_percent ?? '')
  const changeColor = positive ? 'text-green-400' : negative ? 'text-red-400' : 'text-foreground'
  const headlines = Array.isArray(stock?.news_headlines) ? stock.news_headlines : []

  return (
    <div className="border border-border bg-card p-5 space-y-3 hover:border-primary/40 transition-colors">
      <div className="flex items-start justify-between">
        <div>
          <h3 className="font-serif text-xl tracking-wider text-primary font-semibold">{stock?.ticker ?? 'N/A'}</h3>
          <p className="text-xs text-muted-foreground tracking-wide">{stock?.company_name ?? ''}</p>
        </div>
        <div className="text-right">
          <p className="text-lg font-sans font-medium">{stock?.current_price ?? '--'}</p>
          <p className={`text-sm font-medium ${changeColor}`}>
            {stock?.daily_change ?? ''} ({stock?.daily_change_percent ?? ''})
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="bg-secondary/60 px-3 py-1.5">
          <span className="text-[10px] text-muted-foreground tracking-widest uppercase">RSI</span>
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium">{stock?.rsi ?? '--'}</span>
            <span className={`text-[10px] px-1.5 py-0.5 ${stock?.rsi_signal === 'Overbought' ? 'bg-red-900/40 text-red-300' : stock?.rsi_signal === 'Oversold' ? 'bg-green-900/40 text-green-300' : 'bg-muted text-muted-foreground'}`}>{stock?.rsi_signal ?? '--'}</span>
          </div>
        </div>
        <div className="bg-secondary/60 px-3 py-1.5">
          <span className="text-[10px] text-muted-foreground tracking-widest uppercase">MACD</span>
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium">{stock?.macd ?? '--'}</span>
            <span className={`text-[10px] px-1.5 py-0.5 ${stock?.macd_signal?.toLowerCase().includes('bullish') ? 'bg-green-900/40 text-green-300' : stock?.macd_signal?.toLowerCase().includes('bearish') ? 'bg-red-900/40 text-red-300' : 'bg-muted text-muted-foreground'}`}>{stock?.macd_signal ?? '--'}</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 text-xs">
        <div>
          <span className="text-muted-foreground tracking-wide">MA50</span>
          <p className="font-medium">{stock?.moving_avg_50 ?? '--'}</p>
        </div>
        <div>
          <span className="text-muted-foreground tracking-wide">MA200</span>
          <p className="font-medium">{stock?.moving_avg_200 ?? '--'}</p>
        </div>
        <div>
          <span className="text-muted-foreground tracking-wide">Volume</span>
          <p className="font-medium">{stock?.volume_trend ?? '--'}</p>
        </div>
      </div>

      <p className="text-xs text-muted-foreground leading-relaxed border-t border-border pt-2">{stock?.technical_summary ?? ''}</p>

      {headlines.length > 0 && (
        <div className="space-y-1 border-t border-border pt-2">
          <span className="text-[10px] text-muted-foreground tracking-widest uppercase">Headlines</span>
          {headlines.map((h, idx) => (
            <p key={idx} className="text-xs text-foreground/80 leading-relaxed">- {h}</p>
          ))}
        </div>
      )}
    </div>
  )
}

function EmptyStockCard({ ticker }: { ticker: string }) {
  return (
    <div className="border border-border bg-card p-5 space-y-3 opacity-60">
      <div>
        <h3 className="font-serif text-xl tracking-wider text-primary font-semibold">{ticker}</h3>
        <p className="text-xs text-muted-foreground tracking-wide mt-1">Awaiting analysis</p>
      </div>
      <div className="space-y-2">
        <div className="h-3 w-24 bg-muted/50 animate-pulse" />
        <div className="h-3 w-32 bg-muted/50 animate-pulse" />
        <div className="h-3 w-20 bg-muted/50 animate-pulse" />
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Main Page
// ---------------------------------------------------------------------------

export default function Page() {
  const [activeSection, setActiveSection] = useState<'dashboard' | 'watchlist' | 'history' | 'settings'>('dashboard')

  const [watchlist, setWatchlist] = useState<string[]>(DEFAULT_WATCHLIST)
  const [email, setEmail] = useState('')
  const [emailSaved, setEmailSaved] = useState(false)
  const [history, setHistory] = useState<HistoryEntry[]>([])
  const [lastAnalysis, setLastAnalysis] = useState<ManagerResponse | null>(null)
  const [stocksData, setStocksData] = useState<StockData[]>([])
  const [marketData, setMarketData] = useState<MarketOverview | null>(null)

  const [currentScheduleId, setCurrentScheduleId] = useState(INITIAL_SCHEDULE_ID)
  const [scheduleData, setScheduleData] = useState<Schedule | null>(null)
  const [scheduleLogs, setScheduleLogs] = useState<ExecutionLog[]>([])
  const [scheduleLoading, setScheduleLoading] = useState(false)
  const [scheduleStatus, setScheduleStatus] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null)

  const [loading, setLoading] = useState(false)
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null)
  const [sampleData, setSampleData] = useState(false)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null)

  const [newTicker, setNewTicker] = useState('')
  const [selectedTickers, setSelectedTickers] = useState<Set<string>>(new Set())

  const [emailInput, setEmailInput] = useState('')
  const [mounted, setMounted] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)

  // ---------------------------------------------------------------------------
  // Init from localStorage
  // ---------------------------------------------------------------------------
  useEffect(() => {
    setMounted(true)
    const storedWl = getLocalStorage<string[]>(LS_WATCHLIST, DEFAULT_WATCHLIST)
    const storedEm = getLocalStorage<string>(LS_EMAIL, '')
    const storedHist = getLocalStorage<HistoryEntry[]>(LS_HISTORY, [])
    const storedSid = getLocalStorage<string>(LS_SCHEDULE_ID, INITIAL_SCHEDULE_ID)
    const storedLast = getLocalStorage<ManagerResponse | null>(LS_LAST_ANALYSIS, null)

    setWatchlist(storedWl)
    setEmail(storedEm)
    setEmailInput(storedEm)
    setEmailSaved(storedEm.length > 0 && isValidEmail(storedEm))
    setHistory(storedHist)
    setCurrentScheduleId(storedSid)
    setLastAnalysis(storedLast)
  }, [])

  // ---------------------------------------------------------------------------
  // Load schedule data
  // ---------------------------------------------------------------------------
  const loadSchedules = useCallback(async () => {
    setScheduleLoading(true)
    try {
      const result = await listSchedules()
      if (result.success && Array.isArray(result.schedules)) {
        const found = result.schedules.find(s => s.id === currentScheduleId)
        if (found) {
          setScheduleData(found)
        } else if (result.schedules.length > 0) {
          const agentSched = result.schedules.find(s => s.agent_id === MANAGER_AGENT_ID)
          if (agentSched) {
            setScheduleData(agentSched)
            setCurrentScheduleId(agentSched.id)
            setLocalStorage(LS_SCHEDULE_ID, agentSched.id)
          }
        }
      }
    } catch { /* ignore */ }
    setScheduleLoading(false)
  }, [currentScheduleId])

  const loadScheduleLogs = useCallback(async () => {
    if (!currentScheduleId) return
    try {
      const result = await getScheduleLogs(currentScheduleId, { limit: 10 })
      if (result.success && Array.isArray(result.executions)) {
        setScheduleLogs(result.executions)
      }
    } catch { /* ignore */ }
  }, [currentScheduleId])

  useEffect(() => {
    if (mounted) {
      loadSchedules()
      loadScheduleLogs()
    }
  }, [mounted, loadSchedules, loadScheduleLogs])

  // ---------------------------------------------------------------------------
  // Sample data toggle
  // ---------------------------------------------------------------------------
  useEffect(() => {
    if (sampleData) {
      setLastAnalysis(SAMPLE_MANAGER)
      setStocksData(SAMPLE_STOCKS)
      setMarketData(SAMPLE_MARKET)
    } else {
      const stored = getLocalStorage<ManagerResponse | null>(LS_LAST_ANALYSIS, null)
      setLastAnalysis(stored)
      setStocksData([])
      setMarketData(null)
    }
  }, [sampleData])

  // ---------------------------------------------------------------------------
  // Run analysis
  // ---------------------------------------------------------------------------
  const handleRunAnalysis = async () => {
    if (watchlist.length === 0) {
      setStatusMessage({ type: 'error', message: 'Add at least one ticker to your watchlist before running analysis.' })
      return
    }
    if (!email || !isValidEmail(email)) {
      setStatusMessage({ type: 'error', message: 'Configure a valid delivery email in Settings before running analysis.' })
      return
    }

    setLoading(true)
    setStatusMessage({ type: 'info', message: 'Running analysis pipeline... This may take a moment.' })
    setActiveAgentId(MANAGER_AGENT_ID)

    const message = `Analyze the following stocks and send the morning briefing email.

Watchlist: ${watchlist.join(', ')}
Recipient Email: ${email}

Please run the complete analysis pipeline: research all tickers, compile technical indicators, market context, and send the formatted summary email.`

    try {
      const result = await callAIAgent(message, MANAGER_AGENT_ID)
      if (result.success) {
        const data = result?.response?.result || {}
        const managerResponse: ManagerResponse = {
          status: data.status || 'completed',
          stocks_analyzed: Array.isArray(data.stocks_analyzed) ? data.stocks_analyzed : watchlist,
          market_overview: data.market_overview || '',
          delivery_status: data.delivery_status || '',
          delivery_email: data.delivery_email || email,
          analysis_summary: data.analysis_summary || '',
          key_alerts: Array.isArray(data.key_alerts) ? data.key_alerts : [],
          timestamp: data.timestamp || new Date().toISOString()
        }

        setLastAnalysis(managerResponse)
        setLocalStorage(LS_LAST_ANALYSIS, managerResponse)

        const entry: HistoryEntry = {
          id: generateId(),
          date: new Date().toISOString(),
          managerData: managerResponse,
          stocksData: [],
          marketOverview: null
        }
        const updatedHistory = [entry, ...history].slice(0, 50)
        setHistory(updatedHistory)
        setLocalStorage(LS_HISTORY, updatedHistory)

        setStatusMessage({ type: 'success', message: `Analysis complete. ${managerResponse.delivery_status === 'sent' ? 'Email delivered successfully.' : 'Delivery status: ' + (managerResponse.delivery_status || 'pending')}` })
      } else {
        setStatusMessage({ type: 'error', message: result?.error || 'Analysis failed. Please try again.' })
      }
    } catch {
      setStatusMessage({ type: 'error', message: 'Network error occurred. Please try again.' })
    } finally {
      setLoading(false)
      setActiveAgentId(null)
    }
  }

  // ---------------------------------------------------------------------------
  // Watchlist management
  // ---------------------------------------------------------------------------
  const addTicker = () => {
    const ticker = newTicker.trim().toUpperCase()
    if (!ticker) return
    if (watchlist.includes(ticker)) {
      setStatusMessage({ type: 'error', message: `${ticker} is already in your watchlist.` })
      return
    }
    if (watchlist.length >= 20) {
      setStatusMessage({ type: 'error', message: 'Maximum 20 tickers allowed.' })
      return
    }
    const updated = [...watchlist, ticker]
    setWatchlist(updated)
    setLocalStorage(LS_WATCHLIST, updated)
    setNewTicker('')
  }

  const removeTicker = (ticker: string) => {
    const updated = watchlist.filter(t => t !== ticker)
    setWatchlist(updated)
    setLocalStorage(LS_WATCHLIST, updated)
    setSelectedTickers(prev => {
      const next = new Set(prev)
      next.delete(ticker)
      return next
    })
  }

  const removeSelected = () => {
    const updated = watchlist.filter(t => !selectedTickers.has(t))
    setWatchlist(updated)
    setLocalStorage(LS_WATCHLIST, updated)
    setSelectedTickers(new Set())
  }

  const toggleTickerSelection = (ticker: string) => {
    setSelectedTickers(prev => {
      const next = new Set(prev)
      if (next.has(ticker)) next.delete(ticker)
      else next.add(ticker)
      return next
    })
  }

  // ---------------------------------------------------------------------------
  // Email & Schedule
  // ---------------------------------------------------------------------------
  const handleSaveEmail = () => {
    if (!isValidEmail(emailInput)) {
      setScheduleStatus({ type: 'error', message: 'Please enter a valid email address.' })
      return
    }
    setEmail(emailInput)
    setEmailSaved(true)
    setLocalStorage(LS_EMAIL, emailInput)
    setScheduleStatus({ type: 'success', message: 'Email saved successfully.' })
  }

  const handleToggleSchedule = async () => {
    if (!emailSaved || !email) {
      setScheduleStatus({ type: 'error', message: 'Configure your delivery email above before activating the schedule.' })
      return
    }

    setScheduleLoading(true)
    setScheduleStatus(null)

    const isActive = scheduleData?.is_active ?? false

    if (!isActive) {
      const scheduleMessage = `Analyze the following stocks and send the morning briefing email.

Watchlist: ${watchlist.join(', ')}
Recipient Email: ${email}

Please run the complete analysis pipeline: research all tickers, compile technical indicators, market context, and send the formatted summary email.`

      const updateResult = await updateScheduleMessage(currentScheduleId, scheduleMessage)
      if (updateResult.success && updateResult.newScheduleId) {
        setCurrentScheduleId(updateResult.newScheduleId)
        setLocalStorage(LS_SCHEDULE_ID, updateResult.newScheduleId)
        await resumeSchedule(updateResult.newScheduleId)
        await loadSchedules()
        setScheduleStatus({ type: 'success', message: 'Schedule activated. Morning briefings will be delivered daily at 8:00 AM ET.' })
      } else {
        setScheduleStatus({ type: 'error', message: updateResult?.error || 'Failed to activate schedule.' })
      }
    } else {
      await pauseSchedule(currentScheduleId)
      await loadSchedules()
      setScheduleStatus({ type: 'success', message: 'Schedule paused. No automated deliveries until resumed.' })
    }

    setScheduleLoading(false)
  }

  const clearHistory = () => {
    setHistory([])
    setLocalStorage(LS_HISTORY, [])
  }

  // ---------------------------------------------------------------------------
  // Derived data
  // ---------------------------------------------------------------------------
  const navItems = [
    { key: 'dashboard' as const, label: 'Dashboard', icon: RiDashboardLine },
    { key: 'watchlist' as const, label: 'Watchlist', icon: RiStockLine },
    { key: 'history' as const, label: 'History', icon: RiHistoryLine },
    { key: 'settings' as const, label: 'Settings', icon: RiSettings3Line }
  ]

  const alertsToShow = sampleData ? SAMPLE_MANAGER.key_alerts : (Array.isArray(lastAnalysis?.key_alerts) ? lastAnalysis.key_alerts : [])
  const analysisStocks = sampleData ? SAMPLE_STOCKS : stocksData
  const analysisMarket = sampleData ? SAMPLE_MARKET : marketData
  const displayAnalysis = sampleData ? SAMPLE_MANAGER : lastAnalysis

  const getStockForTicker = (ticker: string): StockData | undefined => {
    return analysisStocks.find(s => s?.ticker === ticker)
  }

  // ---------------------------------------------------------------------------
  // SSR guard
  // ---------------------------------------------------------------------------
  if (!mounted) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center space-y-3">
          <div className="h-6 w-40 bg-muted animate-pulse mx-auto" />
          <div className="h-4 w-56 bg-muted/50 animate-pulse mx-auto" />
        </div>
      </div>
    )
  }

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------
  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-background text-foreground flex">
        {/* Mobile sidebar toggle */}
        <button onClick={() => setSidebarOpen(!sidebarOpen)} className="fixed top-4 left-4 z-50 md:hidden p-2 bg-card border border-border text-foreground">
          <RiDashboardLine size={18} />
        </button>

        {/* Sidebar overlay on mobile */}
        {sidebarOpen && (
          <div className="fixed inset-0 bg-black/50 z-40 md:hidden" onClick={() => setSidebarOpen(false)} />
        )}

        {/* SIDEBAR */}
        <aside className={`fixed md:static z-40 w-56 min-h-screen border-r border-border flex flex-col transition-transform md:translate-x-0 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}`} style={{ backgroundColor: 'hsl(30 7% 7%)' }}>
          <div className="px-6 py-8 border-b border-border">
            <h1 className="font-serif text-xl tracking-[0.2em] text-primary font-semibold">STOCKPULSE</h1>
            <p className="text-[10px] text-muted-foreground tracking-[0.15em] mt-1 uppercase">Morning Analysis</p>
          </div>

          <nav className="flex-1 py-6 px-3 space-y-1">
            {navItems.map(item => {
              const Icon = item.icon
              const isActive = activeSection === item.key
              return (
                <button
                  key={item.key}
                  onClick={() => { setActiveSection(item.key); setSidebarOpen(false) }}
                  className={`w-full flex items-center gap-3 px-4 py-3 text-sm tracking-wider transition-all ${isActive ? 'bg-primary/10 text-primary border-l-2 border-primary' : 'text-muted-foreground hover:text-foreground hover:bg-secondary/40 border-l-2 border-transparent'}`}
                >
                  <Icon size={18} />
                  <span className="font-light">{item.label}</span>
                </button>
              )
            })}
          </nav>

          <div className="px-4 py-5 border-t border-border space-y-2">
            <p className="text-[10px] text-muted-foreground tracking-[0.15em] uppercase mb-2">Agents</p>
            <div className="flex items-center gap-2">
              <div className={`w-1.5 h-1.5 ${activeAgentId === MANAGER_AGENT_ID ? 'bg-green-400 animate-pulse' : 'bg-muted-foreground/40'}`} />
              <span className="text-[11px] text-muted-foreground">Manager</span>
            </div>
            <div className="flex items-center gap-2">
              <div className={`w-1.5 h-1.5 ${activeAgentId === MARKET_RESEARCH_AGENT_ID ? 'bg-green-400 animate-pulse' : 'bg-muted-foreground/40'}`} />
              <span className="text-[11px] text-muted-foreground">Research</span>
            </div>
            <div className="flex items-center gap-2">
              <div className={`w-1.5 h-1.5 ${activeAgentId === EMAIL_DELIVERY_AGENT_ID ? 'bg-green-400 animate-pulse' : 'bg-muted-foreground/40'}`} />
              <span className="text-[11px] text-muted-foreground">Email Delivery</span>
            </div>
          </div>
        </aside>

        {/* MAIN */}
        <main className="flex-1 min-h-screen overflow-y-auto md:ml-0">
          {/* Top Bar */}
          <div className="flex items-center justify-between px-6 md:px-8 py-4 border-b border-border bg-card/50">
            <h2 className="font-serif text-lg tracking-wider font-medium capitalize pl-10 md:pl-0">{activeSection}</h2>
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <span className="text-xs text-muted-foreground tracking-wider uppercase hidden sm:inline">Sample Data</span>
              <div className="relative">
                <input type="checkbox" checked={sampleData} onChange={(e) => setSampleData(e.target.checked)} className="sr-only" />
                <div className={`w-9 h-5 transition-colors ${sampleData ? 'bg-primary' : 'bg-muted'}`} />
                <div className={`absolute top-0.5 left-0.5 w-4 h-4 bg-foreground transition-transform ${sampleData ? 'translate-x-4' : ''}`} />
              </div>
            </label>
          </div>

          {statusMessage && (
            <div className="px-6 md:px-8 pt-4">
              <StatusBanner type={statusMessage.type} message={statusMessage.message} onDismiss={() => setStatusMessage(null)} />
            </div>
          )}

          <div className="p-6 md:p-8">

            {/* ================= DASHBOARD ================= */}
            {activeSection === 'dashboard' && (
              <div className="space-y-6">
                {/* Summary Banner */}
                <div className="border border-border bg-card p-5" style={{ borderBottomColor: 'hsl(40 50% 55%)', borderBottomWidth: '2px' }}>
                  <div className="flex flex-wrap items-center gap-4 md:gap-6 text-sm">
                    <div className="flex items-center gap-2">
                      <RiTimeLine size={14} className="text-primary" />
                      <span className="text-muted-foreground tracking-wide text-xs">Last Delivery:</span>
                      <span className="text-foreground font-medium text-xs">{displayAnalysis?.timestamp ? new Date(displayAnalysis.timestamp).toLocaleString() : 'No data yet'}</span>
                    </div>
                    <div className="hidden md:block h-4 w-px bg-border" />
                    <div className="flex items-center gap-2">
                      <RiRefreshLine size={14} className="text-primary" />
                      <span className="text-muted-foreground tracking-wide text-xs">Next Run:</span>
                      <span className="text-foreground font-medium text-xs">{scheduleData?.is_active ? (scheduleData?.next_run_time ? new Date(scheduleData.next_run_time).toLocaleString() : cronToHuman('0 8 * * *') + ' ET') : 'Schedule paused'}</span>
                    </div>
                    <div className="hidden md:block h-4 w-px bg-border" />
                    <div className="flex items-center gap-2">
                      <RiMailLine size={14} className="text-primary" />
                      <span className="text-muted-foreground tracking-wide text-xs">Delivery:</span>
                      <span className={`font-medium text-xs ${displayAnalysis?.delivery_status === 'sent' ? 'text-green-400' : displayAnalysis?.delivery_status === 'failed' ? 'text-red-400' : 'text-muted-foreground'}`}>
                        {displayAnalysis?.delivery_status ? displayAnalysis.delivery_status.charAt(0).toUpperCase() + displayAnalysis.delivery_status.slice(1) : 'Pending'}
                      </span>
                    </div>
                    <div className="hidden md:block h-4 w-px bg-border" />
                    <div className="flex items-center gap-2">
                      <div className={`w-2 h-2 ${scheduleData?.is_active ? 'bg-green-400' : 'bg-muted-foreground/50'}`} />
                      <span className="text-muted-foreground tracking-wide text-xs">Schedule:</span>
                      <span className="text-foreground font-medium text-xs">{scheduleData?.is_active ? 'Active' : 'Paused'}</span>
                    </div>
                  </div>
                </div>

                {/* Market Overview (structured data) */}
                {analysisMarket && (
                  <div className="border border-border bg-card p-5 space-y-3">
                    <h3 className="font-serif text-sm tracking-[0.15em] text-primary uppercase">Market Overview</h3>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <div>
                        <span className="text-[10px] text-muted-foreground tracking-widest uppercase">S&P 500</span>
                        <p className={`text-sm font-medium ${isPositiveChange(analysisMarket?.sp500 ?? '') ? 'text-green-400' : isNegativeChange(analysisMarket?.sp500 ?? '') ? 'text-red-400' : ''}`}>{analysisMarket?.sp500 ?? '--'}</p>
                      </div>
                      <div>
                        <span className="text-[10px] text-muted-foreground tracking-widest uppercase">Nasdaq</span>
                        <p className={`text-sm font-medium ${isPositiveChange(analysisMarket?.nasdaq ?? '') ? 'text-green-400' : isNegativeChange(analysisMarket?.nasdaq ?? '') ? 'text-red-400' : ''}`}>{analysisMarket?.nasdaq ?? '--'}</p>
                      </div>
                      <div>
                        <span className="text-[10px] text-muted-foreground tracking-widest uppercase">Dow Jones</span>
                        <p className={`text-sm font-medium ${isPositiveChange(analysisMarket?.dow ?? '') ? 'text-green-400' : isNegativeChange(analysisMarket?.dow ?? '') ? 'text-red-400' : ''}`}>{analysisMarket?.dow ?? '--'}</p>
                      </div>
                      <div>
                        <span className="text-[10px] text-muted-foreground tracking-widest uppercase">Sentiment</span>
                        <p className="text-sm font-medium text-primary">{analysisMarket?.market_sentiment ?? '--'}</p>
                      </div>
                    </div>
                    {Array.isArray(analysisMarket?.key_sectors) && analysisMarket.key_sectors.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-2 border-t border-border">
                        {analysisMarket.key_sectors.map((sector, i) => (
                          <span key={i} className="text-[11px] px-2 py-1 bg-secondary/60 text-muted-foreground tracking-wide">{sector}</span>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Analysis Summary */}
                {displayAnalysis?.analysis_summary && (
                  <div className="border border-border bg-card p-5 space-y-2">
                    <h3 className="font-serif text-sm tracking-[0.15em] text-primary uppercase">Analysis Summary</h3>
                    <div className="text-foreground/90">{renderMarkdown(displayAnalysis.analysis_summary)}</div>
                  </div>
                )}

                {/* Market Overview text (fallback when no structured market data) */}
                {displayAnalysis?.market_overview && !analysisMarket && (
                  <div className="border border-border bg-card p-5 space-y-2">
                    <h3 className="font-serif text-sm tracking-[0.15em] text-primary uppercase">Market Overview</h3>
                    <div className="text-foreground/90">{renderMarkdown(displayAnalysis.market_overview)}</div>
                  </div>
                )}

                {/* Key Alerts */}
                {alertsToShow.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="font-serif text-sm tracking-[0.15em] text-primary uppercase flex items-center gap-2">
                      <RiAlertLine size={14} /> Key Alerts
                    </h3>
                    {alertsToShow.map((alert, i) => (
                      <div key={i} className="border border-primary/30 bg-primary/5 px-4 py-3">
                        <p className="text-sm text-foreground/90 leading-relaxed">{alert}</p>
                      </div>
                    ))}
                  </div>
                )}

                {/* Stock Cards */}
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-serif text-sm tracking-[0.15em] text-primary uppercase">Watchlist Stocks</h3>
                    <span className="text-xs text-muted-foreground">{watchlist.length} ticker{watchlist.length !== 1 ? 's' : ''}</span>
                  </div>
                  {loading ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                      {watchlist.map((t) => <SkeletonCard key={t} />)}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                      {watchlist.map((ticker) => {
                        const stock = getStockForTicker(ticker)
                        return stock ? <StockCard key={ticker} stock={stock} /> : <EmptyStockCard key={ticker} ticker={ticker} />
                      })}
                    </div>
                  )}
                </div>

                {/* Run Analysis CTA */}
                <div className="flex flex-wrap items-center gap-4 pt-4">
                  <button
                    onClick={handleRunAnalysis}
                    disabled={loading}
                    className="flex items-center gap-2 px-8 py-3 bg-primary text-primary-foreground font-medium tracking-wider text-sm hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {loading ? (
                      <>
                        <RiRefreshLine size={16} className="animate-spin" />
                        <span>Running Analysis...</span>
                      </>
                    ) : (
                      <>
                        <RiPlayLine size={16} />
                        <span>Run Analysis Now</span>
                      </>
                    )}
                  </button>
                  {displayAnalysis?.delivery_status && (
                    <div className="flex items-center gap-2">
                      {displayAnalysis.delivery_status === 'sent' ? <RiCheckLine size={16} className="text-green-400" /> : <RiTimeLine size={16} className="text-muted-foreground" />}
                      <span className="text-xs text-muted-foreground tracking-wider">
                        {displayAnalysis.delivery_status === 'sent' ? `Delivered to ${displayAnalysis?.delivery_email ?? email}` : `Status: ${displayAnalysis.delivery_status}`}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ================= WATCHLIST ================= */}
            {activeSection === 'watchlist' && (
              <div className="space-y-6 max-w-2xl">
                <div>
                  <h3 className="font-serif text-sm tracking-[0.15em] text-primary uppercase mb-1">Manage Your Watchlist</h3>
                  <p className="text-xs text-muted-foreground leading-relaxed">Add up to 20 tickers. These will be analyzed and included in your morning briefing email.</p>
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Enter ticker (e.g., AAPL)"
                    value={newTicker}
                    onChange={(e) => setNewTicker(e.target.value.toUpperCase())}
                    onKeyDown={(e) => e.key === 'Enter' && addTicker()}
                    maxLength={10}
                    className="flex-1 px-4 py-2.5 bg-input border border-border text-foreground text-sm tracking-wider placeholder:text-muted-foreground/50 focus:outline-none focus:border-primary transition-colors"
                  />
                  <button
                    onClick={addTicker}
                    disabled={!newTicker.trim()}
                    className="flex items-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground text-sm tracking-wider hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <RiAddLine size={16} />
                    <span>Add</span>
                  </button>
                </div>

                {selectedTickers.size > 0 && (
                  <div className="flex items-center gap-3">
                    <button
                      onClick={removeSelected}
                      className="flex items-center gap-2 px-4 py-2 bg-destructive/10 text-destructive text-sm border border-destructive/30 hover:bg-destructive/20 transition-colors"
                    >
                      <RiDeleteBinLine size={14} />
                      <span>Remove Selected ({selectedTickers.size})</span>
                    </button>
                  </div>
                )}

                <div className="border border-border">
                  <div className="grid grid-cols-12 gap-4 px-4 py-3 bg-secondary/40 text-xs text-muted-foreground tracking-[0.15em] uppercase">
                    <div className="col-span-1" />
                    <div className="col-span-3">Ticker</div>
                    <div className="col-span-5">Status</div>
                    <div className="col-span-3 text-right">Actions</div>
                  </div>
                  {watchlist.length === 0 ? (
                    <div className="px-4 py-8 text-center text-sm text-muted-foreground">
                      No tickers in your watchlist. Add one above to get started.
                    </div>
                  ) : (
                    watchlist.map((ticker) => (
                      <div key={ticker} className="grid grid-cols-12 gap-4 px-4 py-3 border-t border-border items-center hover:bg-secondary/20 transition-colors">
                        <div className="col-span-1">
                          <input
                            type="checkbox"
                            checked={selectedTickers.has(ticker)}
                            onChange={() => toggleTickerSelection(ticker)}
                            className="w-3.5 h-3.5 accent-primary cursor-pointer"
                          />
                        </div>
                        <div className="col-span-3">
                          <span className="font-serif text-primary tracking-wider font-medium">{ticker}</span>
                        </div>
                        <div className="col-span-5">
                          <span className="text-xs text-muted-foreground">Ready for analysis</span>
                        </div>
                        <div className="col-span-3 text-right">
                          <button
                            onClick={() => removeTicker(ticker)}
                            className="text-muted-foreground hover:text-destructive transition-colors p-1"
                            title="Remove ticker"
                          >
                            <RiDeleteBinLine size={14} />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <p className="text-xs text-muted-foreground">{watchlist.length}/20 tickers</p>
              </div>
            )}

            {/* ================= HISTORY ================= */}
            {activeSection === 'history' && (
              <div className="space-y-6 max-w-3xl">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-serif text-sm tracking-[0.15em] text-primary uppercase mb-1">Analysis History</h3>
                    <p className="text-xs text-muted-foreground">Past analysis results stored locally in your browser.</p>
                  </div>
                  {history.length > 0 && (
                    <button
                      onClick={clearHistory}
                      className="flex items-center gap-2 px-4 py-2 text-xs text-destructive border border-destructive/30 hover:bg-destructive/10 transition-colors tracking-wider"
                    >
                      <RiDeleteBinLine size={12} />
                      Clear History
                    </button>
                  )}
                </div>

                {history.length === 0 ? (
                  <div className="border border-border bg-card p-12 text-center">
                    <RiHistoryLine size={32} className="mx-auto text-muted-foreground/30 mb-3" />
                    <p className="text-sm text-muted-foreground">No analysis history yet.</p>
                    <p className="text-xs text-muted-foreground/60 mt-1">Run an analysis from the Dashboard to see results here.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {history.map((entry) => {
                      const isExpanded = expandedHistoryId === entry.id
                      const mData = entry.managerData
                      const stocksAnalyzed = Array.isArray(mData?.stocks_analyzed) ? mData.stocks_analyzed : []
                      const alerts = Array.isArray(mData?.key_alerts) ? mData.key_alerts : []
                      return (
                        <div key={entry.id} className="border border-border bg-card">
                          <button
                            onClick={() => setExpandedHistoryId(isExpanded ? null : entry.id)}
                            className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-secondary/20 transition-colors"
                          >
                            <div className="flex flex-wrap items-center gap-4">
                              <div>
                                <p className="text-sm font-medium">{new Date(entry.date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}</p>
                                <p className="text-xs text-muted-foreground">{new Date(entry.date).toLocaleTimeString()}</p>
                              </div>
                              <div className="flex items-center gap-3">
                                <span className="text-xs bg-secondary/60 px-2 py-0.5 text-muted-foreground">{stocksAnalyzed.length} stock{stocksAnalyzed.length !== 1 ? 's' : ''}</span>
                                {alerts.length > 0 && (
                                  <span className="text-xs bg-primary/10 text-primary px-2 py-0.5">{alerts.length} alert{alerts.length !== 1 ? 's' : ''}</span>
                                )}
                                <span className={`text-xs px-2 py-0.5 ${mData?.delivery_status === 'sent' ? 'bg-green-900/30 text-green-400' : 'bg-muted text-muted-foreground'}`}>
                                  {mData?.delivery_status ?? 'unknown'}
                                </span>
                              </div>
                            </div>
                            <div className={`text-muted-foreground transition-transform ${isExpanded ? 'rotate-180' : ''}`}>
                              <RiArrowDownLine size={16} />
                            </div>
                          </button>
                          {isExpanded && mData && (
                            <div className="px-5 pb-5 border-t border-border pt-4 space-y-4">
                              <div>
                                <span className="text-[10px] text-muted-foreground tracking-widest uppercase">Stocks Analyzed</span>
                                <div className="flex flex-wrap gap-2 mt-1">
                                  {stocksAnalyzed.map((t, i) => (
                                    <span key={i} className="text-xs font-serif text-primary bg-primary/10 px-2 py-0.5 tracking-wider">{t}</span>
                                  ))}
                                </div>
                              </div>
                              {mData.market_overview && (
                                <div>
                                  <span className="text-[10px] text-muted-foreground tracking-widest uppercase">Market Overview</span>
                                  <div className="mt-1 text-foreground/90">{renderMarkdown(mData.market_overview)}</div>
                                </div>
                              )}
                              {mData.analysis_summary && (
                                <div>
                                  <span className="text-[10px] text-muted-foreground tracking-widest uppercase">Analysis Summary</span>
                                  <div className="mt-1 text-foreground/90">{renderMarkdown(mData.analysis_summary)}</div>
                                </div>
                              )}
                              {alerts.length > 0 && (
                                <div>
                                  <span className="text-[10px] text-muted-foreground tracking-widest uppercase">Key Alerts</span>
                                  <div className="space-y-1 mt-1">
                                    {alerts.map((a, i) => (
                                      <div key={i} className="border border-primary/20 bg-primary/5 px-3 py-2">
                                        <p className="text-xs text-foreground/80 leading-relaxed">{a}</p>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}
                              <div className="flex items-center gap-4 text-xs text-muted-foreground pt-2 border-t border-border">
                                <span>Status: <span className={mData.delivery_status === 'sent' ? 'text-green-400' : ''}>{mData.delivery_status || 'N/A'}</span></span>
                                <span>Email: {mData.delivery_email || 'N/A'}</span>
                              </div>
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            )}

            {/* ================= SETTINGS ================= */}
            {activeSection === 'settings' && (
              <div className="space-y-8 max-w-2xl">
                {scheduleStatus && (
                  <StatusBanner type={scheduleStatus.type} message={scheduleStatus.message} onDismiss={() => setScheduleStatus(null)} />
                )}

                {/* Email Configuration */}
                <div className="border border-border bg-card p-6 space-y-4">
                  <div className="flex items-center gap-2">
                    <RiMailLine size={16} className="text-primary" />
                    <h3 className="font-serif text-sm tracking-[0.15em] text-primary uppercase">Delivery Email</h3>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">Your morning stock briefing will be sent to this email address. Save your email before activating the schedule.</p>
                  <div className="flex gap-2">
                    <input
                      type="email"
                      placeholder="your@email.com"
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                      className="flex-1 px-4 py-2.5 bg-input border border-border text-foreground text-sm tracking-wider placeholder:text-muted-foreground/50 focus:outline-none focus:border-primary transition-colors"
                    />
                    <button
                      onClick={handleSaveEmail}
                      disabled={!emailInput.trim()}
                      className="flex items-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground text-sm tracking-wider hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <RiCheckLine size={14} />
                      Save
                    </button>
                  </div>
                  {emailSaved && (
                    <div className="flex items-center gap-2 text-xs text-green-400">
                      <RiCheckLine size={12} />
                      <span>Email saved: {email}</span>
                    </div>
                  )}
                </div>

                {/* Schedule Management */}
                <div className="border border-border bg-card p-6 space-y-5">
                  <div className="flex items-center gap-2">
                    <RiTimeLine size={16} className="text-primary" />
                    <h3 className="font-serif text-sm tracking-[0.15em] text-primary uppercase">Schedule Management</h3>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <span className="text-[10px] text-muted-foreground tracking-widest uppercase">Schedule</span>
                      <p className="text-sm font-medium mt-1">{cronToHuman('0 8 * * *')}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">America/New_York (ET)</p>
                    </div>
                    <div>
                      <span className="text-[10px] text-muted-foreground tracking-widest uppercase">Status</span>
                      <div className="flex items-center gap-2 mt-1">
                        <div className={`w-2 h-2 ${scheduleData?.is_active ? 'bg-green-400' : 'bg-muted-foreground/50'}`} />
                        <p className="text-sm font-medium">{scheduleData?.is_active ? 'Active' : 'Paused'}</p>
                      </div>
                    </div>
                    <div>
                      <span className="text-[10px] text-muted-foreground tracking-widest uppercase">Next Run</span>
                      <p className="text-sm font-medium mt-1">{scheduleData?.next_run_time ? new Date(scheduleData.next_run_time).toLocaleString() : 'N/A'}</p>
                    </div>
                    <div>
                      <span className="text-[10px] text-muted-foreground tracking-widest uppercase">Last Run</span>
                      <p className="text-sm font-medium mt-1">{scheduleData?.last_run_at ? new Date(scheduleData.last_run_at).toLocaleString() : 'Never'}</p>
                    </div>
                  </div>

                  <div className="border-t border-border pt-4">
                    {!emailSaved && (
                      <div className="flex items-center gap-2 mb-3 text-xs text-primary bg-primary/10 border border-primary/20 px-3 py-2">
                        <RiAlertLine size={14} />
                        <span>Configure your delivery email above before activating the schedule.</span>
                      </div>
                    )}
                    <button
                      onClick={handleToggleSchedule}
                      disabled={scheduleLoading || (!emailSaved && !(scheduleData?.is_active))}
                      className={`flex items-center gap-2 px-6 py-3 text-sm tracking-wider transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${scheduleData?.is_active ? 'bg-destructive/10 text-destructive border border-destructive/30 hover:bg-destructive/20' : 'bg-primary text-primary-foreground hover:bg-primary/90'}`}
                    >
                      {scheduleLoading ? (
                        <>
                          <RiRefreshLine size={16} className="animate-spin" />
                          <span>Processing...</span>
                        </>
                      ) : scheduleData?.is_active ? (
                        <>
                          <RiPauseLine size={16} />
                          <span>Pause Schedule</span>
                        </>
                      ) : (
                        <>
                          <RiPlayLine size={16} />
                          <span>Activate Schedule</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Execution Logs */}
                <div className="border border-border bg-card p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <RiHistoryLine size={16} className="text-primary" />
                      <h3 className="font-serif text-sm tracking-[0.15em] text-primary uppercase">Execution Logs</h3>
                    </div>
                    <button
                      onClick={loadScheduleLogs}
                      className="text-xs text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1"
                    >
                      <RiRefreshLine size={12} />
                      Refresh
                    </button>
                  </div>

                  {scheduleLogs.length === 0 ? (
                    <p className="text-xs text-muted-foreground py-4 text-center">No execution logs available yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {scheduleLogs.map((log) => (
                        <div key={log.id} className="flex items-center justify-between px-4 py-3 bg-secondary/30 border border-border">
                          <div className="flex items-center gap-3">
                            <div className={`w-2 h-2 ${log.success ? 'bg-green-400' : 'bg-red-400'}`} />
                            <div>
                              <p className="text-xs font-medium">{new Date(log.executed_at).toLocaleString()}</p>
                              <p className="text-[10px] text-muted-foreground">Attempt {log.attempt}/{log.max_attempts}</p>
                            </div>
                          </div>
                          <span className={`text-[10px] px-2 py-0.5 tracking-wider ${log.success ? 'bg-green-900/30 text-green-400' : 'bg-red-900/30 text-red-400'}`}>
                            {log.success ? 'Success' : 'Failed'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Agent Info */}
                <div className="border border-border bg-card p-6 space-y-3">
                  <h3 className="font-serif text-sm tracking-[0.15em] text-primary uppercase">Agent Information</h3>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between py-2 border-b border-border">
                      <div>
                        <p className="text-sm font-medium">Stock Analysis Manager</p>
                        <p className="text-[10px] text-muted-foreground">Coordinates the full analysis pipeline</p>
                      </div>
                      <span className="text-[10px] text-muted-foreground font-mono hidden sm:inline">{MANAGER_AGENT_ID}</span>
                    </div>
                    <div className="flex items-center justify-between py-2 border-b border-border">
                      <div>
                        <p className="text-sm font-medium">Market Research Agent</p>
                        <p className="text-[10px] text-muted-foreground">Fetches prices, technicals, and news</p>
                      </div>
                      <span className="text-[10px] text-muted-foreground font-mono hidden sm:inline">{MARKET_RESEARCH_AGENT_ID}</span>
                    </div>
                    <div className="flex items-center justify-between py-2">
                      <div>
                        <p className="text-sm font-medium">Email Delivery Agent</p>
                        <p className="text-[10px] text-muted-foreground">Formats and sends briefing emails via Gmail</p>
                      </div>
                      <span className="text-[10px] text-muted-foreground font-mono hidden sm:inline">{EMAIL_DELIVERY_AGENT_ID}</span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>
    </ErrorBoundary>
  )
}
