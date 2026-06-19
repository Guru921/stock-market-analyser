import { useEffect, useState } from 'react'
import axios from 'axios'

const field = 'w-full bg-bg border border-border px-3 py-2 text-sm font-mono text-text focus:outline-none focus:border-accent'

export default function AIAnalyst() {
  const [config, setConfig] = useState({ provider: 'ollama', base_url: 'http://127.0.0.1:11434', model: 'llama3.2' })
  const [available, setAvailable] = useState(false)
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const refreshStatus = () => axios.get('/api/ai/status').then(({ data }) => {
    setConfig({ provider: data.provider, base_url: data.base_url, model: data.model }); setAvailable(data.available)
  }).catch(() => setAvailable(false))
  useEffect(() => { refreshStatus() }, [])
  const save = async () => { await axios.put('/api/ai/settings', config); setMessage('Settings saved locally.'); refreshStatus() }
  const analyze = async () => {
    setLoading(true); setMessage('')
    try { setResult((await axios.post('/api/ai/analyze', { include_news: true })).data) }
    catch (e) { setMessage(e.response?.data?.error || 'Analysis failed.') }
    finally { setLoading(false) }
  }
  return <div className="space-y-5">
    <div className="border border-border bg-surface p-5">
      <div className="flex items-center justify-between mb-4"><div><h2 className="font-display text-xl tracking-widest">LOCAL AI ANALYST</h2><p className="text-xs text-muted mt-1">Portfolio context stays local. News lookup sends ticker symbols only.</p></div><span className={`text-[10px] font-mono px-2 py-1 border ${available ? 'border-gain text-gain' : 'border-loss text-loss'}`}>{available ? 'MODEL ONLINE' : 'MODEL OFFLINE'}</span></div>
      <div className="grid md:grid-cols-3 gap-3"><select value={config.provider} onChange={(e) => setConfig({ ...config, provider: e.target.value })} className={field}><option value="ollama">Ollama</option><option value="lmstudio">LM Studio</option></select><input value={config.base_url} onChange={(e) => setConfig({ ...config, base_url: e.target.value })} className={field} aria-label="AI server URL"/><input value={config.model} onChange={(e) => setConfig({ ...config, model: e.target.value })} className={field} aria-label="AI model"/></div>
      <div className="flex gap-2 mt-3"><button onClick={save} className="border border-border px-3 py-2 text-xs font-mono hover:border-accent">SAVE SETTINGS</button><button onClick={analyze} disabled={loading} className="bg-accent text-bg px-4 py-2 text-xs font-mono font-bold disabled:opacity-50">{loading ? 'ANALYSING…' : 'RUN PORTFOLIO ANALYSIS'}</button></div>{message && <p className="text-xs text-muted mt-3">{message}</p>}
    </div>
    {result && <><div className="border border-border bg-surface p-5"><div className="text-[10px] text-accent uppercase tracking-[0.2em] mb-3">Analysis {result.model ? `· ${result.model}` : '· rules only'}</div><div className="whitespace-pre-wrap text-sm leading-6">{result.summary}</div></div><div className="grid lg:grid-cols-2 gap-5"><div className="border border-border bg-surface p-5"><h3 className="text-xs text-accent uppercase tracking-widest mb-3">Risk alerts</h3>{result.alerts.length ? result.alerts.map((a, i) => <div key={i} className="border-b border-border py-2 text-sm"><span className="uppercase text-[10px] text-loss mr-2">{a.severity}</span>{a.message}</div>) : <p className="text-sm text-muted">No rule-based alerts.</p>}</div><div className="border border-border bg-surface p-5"><h3 className="text-xs text-accent uppercase tracking-widest mb-3">News context</h3>{result.news.length ? result.news.map((n, i) => <a key={i} href={n.link} target="_blank" rel="noreferrer" className="block border-b border-border py-2 text-sm hover:text-accent"><span className="text-[10px] text-muted mr-2">{n.ticker}</span>{n.title}</a>) : <p className="text-sm text-muted">No headlines available; risk checks still work offline.</p>}</div></div><p className="text-xs text-muted">{result.disclaimer}</p></>}
  </div>
}
