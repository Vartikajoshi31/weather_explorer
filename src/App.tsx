import { useEffect, useMemo, useState } from 'react'
import { Activity, AlertCircle, ArrowDownToLine, BarChart3, CalendarDays, ChevronDown, CloudSun, Database, FileJson, LoaderCircle, MapPin, RefreshCw, Search, SlidersHorizontal, Thermometer, UploadCloud, X } from 'lucide-react'
import { fetchWeatherFile, fetchWeatherFiles, storeWeatherData, type WeatherFile, type WeatherPayload } from './lib/weather'

type FormState = { latitude: string; longitude: string; startDate: string; endDate: string }

const today = new Date()
const initialForm: FormState = { latitude: '40.7128', longitude: '-74.0060', startDate: '2024-05-01', endDate: '2024-05-14' }

function formatDate(value: string) {
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(`${value}T12:00:00`))
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

function App() {
  const [form, setForm] = useState<FormState>(initialForm)
  const [files, setFiles] = useState<WeatherFile[]>([])
  const [selectedFile, setSelectedFile] = useState<string>('')
  const [weather, setWeather] = useState<WeatherPayload | null>(null)
  const [loadingFiles, setLoadingFiles] = useState(true)
  const [loadingWeather, setLoadingWeather] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [query, setQuery] = useState('')

  async function loadFiles() {
    setLoadingFiles(true)
    setError('')
    try {
      const nextFiles = await fetchWeatherFiles()
      setFiles(nextFiles)
      if (nextFiles[0]) await openFile(nextFiles[0].name, false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load stored weather files.')
    } finally {
      setLoadingFiles(false)
    }
  }

  async function openFile(file: string, showLoading = true) {
    if (showLoading) setLoadingWeather(true)
    setError('')
    try {
      setWeather(await fetchWeatherFile(file))
      setSelectedFile(file)
      setPage(1)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to open this stored file.')
    } finally {
      if (showLoading) setLoadingWeather(false)
    }
  }

  useEffect(() => { void loadFiles() }, [])

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitting(true)
    setError('')
    setNotice('')
    try {
      const result = await storeWeatherData({ latitude: Number(form.latitude), longitude: Number(form.longitude), start_date: form.startDate, end_date: form.endDate })
      setNotice(`Saved ${result.file}`)
      await loadFiles()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch and store weather data.')
    } finally {
      setSubmitting(false)
    }
  }

  const rows = useMemo(() => weather ? weather.daily.time.map((date, index) => ({ date, max: weather.daily.temperature_2m_max[index], min: weather.daily.temperature_2m_min[index], apparentMax: weather.daily.apparent_temperature_max[index], apparentMin: weather.daily.apparent_temperature_min[index] })) : [], [weather])
  const filteredRows = rows.filter((row) => row.date.includes(query))
  const pageCount = Math.max(1, Math.ceil(filteredRows.length / pageSize))
  const paginatedRows = filteredRows.slice((page - 1) * pageSize, page * pageSize)
  const maxTemperature = Math.max(...rows.map((row) => row.max), 1)
  const minTemperature = Math.min(...rows.map((row) => row.min), 0)
  const chartRange = Math.max(maxTemperature - minTemperature, 1)

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand"><div className="brand-mark"><CloudSun size={18} /></div><span>weather atlas</span><i>by InRisk</i></div>
        <div className="topbar-status"><span className="status-dot" /> All systems operational <span className="topbar-divider" /> UTC {today.toISOString().slice(11, 16)}</div>
      </header>

      <main className="main-content">
        <div className="page-heading"><div><div className="eyebrow">Climate intelligence / workspace 01</div><h1>Weather explorer</h1><p>Fetch, archive, and inspect historical weather patterns by location.</p></div><div className="header-actions"><button className="icon-button" aria-label="Refresh files" onClick={() => void loadFiles()}><RefreshCw size={16} /></button><button className="outline-button"><Activity size={16} /> API status <span className="live-pill">Live</span></button></div></div>

        <section className="overview-grid">
          <div className="metric-card"><div className="metric-icon blue"><Database size={18} /></div><div><span className="metric-label">Archived datasets</span><strong>{files.length.toString().padStart(2, '0')}</strong><small>JSON files in storage</small></div></div>
          <div className="metric-card"><div className="metric-icon mint"><MapPin size={18} /></div><div><span className="metric-label">Active location</span><strong>{weather ? `${weather.latitude.toFixed(2)}°` : '—'}</strong><small>{weather ? `${weather.longitude.toFixed(2)}° longitude` : 'Select a dataset'}</small></div></div>
          <div className="metric-card"><div className="metric-icon sand"><Thermometer size={18} /></div><div><span className="metric-label">Temperature span</span><strong>{rows.length ? `${Math.round(minTemperature)}° — ${Math.round(maxTemperature)}°` : '—'}</strong><small>{rows.length ? 'Daily maximum / minimum' : 'No data loaded'}</small></div></div>
        </section>

        <div className="workspace-grid">
          <aside className="control-column">
            <section className="panel input-panel"><div className="panel-heading"><div><span className="section-kicker">01 / Query</span><h2>Fetch weather data</h2></div><SlidersHorizontal size={17} className="muted-icon" /></div><p className="panel-copy">Choose a location and a historical window. Data is fetched from Open-Meteo and archived automatically.</p><form onSubmit={handleSubmit}><div className="field-grid"><label>Latitude<input required value={form.latitude} onChange={(event) => setForm({ ...form, latitude: event.target.value })} placeholder="40.7128" /></label><label>Longitude<input required value={form.longitude} onChange={(event) => setForm({ ...form, longitude: event.target.value })} placeholder="-74.0060" /></label></div><label>Start date<div className="input-with-icon"><CalendarDays size={15} /><input required type="date" value={form.startDate} onChange={(event) => setForm({ ...form, startDate: event.target.value })} /></div></label><label>End date<div className="input-with-icon"><CalendarDays size={15} /><input required type="date" value={form.endDate} onChange={(event) => setForm({ ...form, endDate: event.target.value })} /></div></label><button className="primary-button" disabled={submitting}>{submitting ? <LoaderCircle size={17} className="spin" /> : <UploadCloud size={17} />}{submitting ? 'Fetching & storing…' : 'Fetch & store data'}<span className="button-arrow">↗</span></button></form><div className="api-note"><span className="status-dot" /> Open-Meteo archive API <span>·</span> max 31 days</div></section>
            <section className="panel files-panel"><div className="panel-heading"><div><span className="section-kicker">02 / Archive</span><h2>Stored files <span className="count-badge">{files.length}</span></h2></div><FileJson size={17} className="muted-icon" /></div><div className="file-search"><Search size={15} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Filter files…" /></div><div className="file-list">{loadingFiles ? <div className="empty-state"><LoaderCircle className="spin" size={18} /> Loading archive…</div> : files.length === 0 ? <div className="empty-state"><FileJson size={18} /> No files stored yet.</div> : files.map((file) => <button className={`file-row ${selectedFile === file.name ? 'selected' : ''}`} key={file.name} onClick={() => void openFile(file.name)}><FileJson size={15} /><span><b>{file.name}</b><small>{formatBytes(file.size)} · {new Date(file.created_at).toLocaleDateString()}</small></span><span className="file-chevron">›</span></button>)}</div></section>
          </aside>

          <section className="results-column"><div className="results-header"><div><span className="section-kicker">03 / Analysis</span><h2>Daily temperature</h2>{weather ? <p>{formatDate(weather.start_date)} — {formatDate(weather.end_date)} <span className="location-chip"><MapPin size={12} /> {weather.latitude.toFixed(4)}, {weather.longitude.toFixed(4)}</span></p> : <p>Select or store a file to visualize results.</p>}</div>{weather && <button className="download-button" onClick={() => { const blob = new Blob([JSON.stringify(weather, null, 2)], { type: 'application/json' }); const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = selectedFile || 'weather-data.json'; link.click(); URL.revokeObjectURL(url) }}><ArrowDownToLine size={15} /> Download JSON</button>}</div>{error && <div className="alert error"><AlertCircle size={17} /><span>{error}</span><button onClick={() => setError('')}><X size={15} /></button></div>}{notice && <div className="alert success"><span className="status-dot" /><span>{notice}</span><button onClick={() => setNotice('')}><X size={15} /></button></div>}{loadingWeather ? <div className="chart-card loading-card"><LoaderCircle className="spin" size={24} /><span>Opening archived dataset…</span></div> : weather ? <><div className="chart-card"><div className="chart-topline"><div><span className="chart-title">Temperature range</span><span className="chart-subtitle">°C · daily readings</span></div><div className="legend"><span><i className="legend-line max" /> Max</span><span><i className="legend-line min" /> Min</span></div></div><div className="chart"><div className="y-axis"><span>{Math.round(maxTemperature)}°</span><span>{Math.round(maxTemperature - chartRange / 2)}°</span><span>{Math.round(minTemperature)}°</span></div><div className="chart-area"><div className="grid-line top" /><div className="grid-line middle" /><div className="grid-line bottom" /><svg viewBox={`0 0 ${Math.max(rows.length * 60, 520)} 230`} preserveAspectRatio="none" role="img" aria-label="Daily maximum and minimum temperature chart"><polyline className="area-fill" points={`${rows.map((row, index) => `${index * (Math.max(rows.length * 60, 520) - 20) / Math.max(rows.length - 1, 1) + 10},${215 - ((row.max - minTemperature) / chartRange) * 185}`).join(' ')} ${Math.max(rows.length * 60, 520) - 10},215 10,215`} /><polyline className="max-line" points={rows.map((row, index) => `${index * (Math.max(rows.length * 60, 520) - 20) / Math.max(rows.length - 1, 1) + 10},${215 - ((row.max - minTemperature) / chartRange) * 185}`).join(' ')} /><polyline className="min-line" points={rows.map((row, index) => `${index * (Math.max(rows.length * 60, 520) - 20) / Math.max(rows.length - 1, 1) + 10},${215 - ((row.min - minTemperature) / chartRange) * 185}`).join(' ')} /></svg><div className="x-axis">{rows.map((row) => <span key={row.date}>{new Date(`${row.date}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>)}</div></div></div></div><div className="table-card"><div className="table-heading"><div><span className="chart-title">Daily readings</span><span className="chart-subtitle">Showing {filteredRows.length} days from selected file</span></div><div className="table-tools"><div className="table-search"><Search size={14} /><input value={query} onChange={(event) => { setQuery(event.target.value); setPage(1) }} placeholder="Search date…" /></div><select value={pageSize} onChange={(event) => { setPageSize(Number(event.target.value)); setPage(1) }}><option value={10}>10 rows</option><option value={20}>20 rows</option><option value={50}>50 rows</option></select><ChevronDown size={14} /></div></div><div className="table-scroll"><table><thead><tr><th>Date</th><th>Max temp</th><th>Min temp</th><th>Feels like max</th><th>Feels like min</th></tr></thead><tbody>{paginatedRows.map((row) => <tr key={row.date}><td>{formatDate(row.date)}</td><td><span className="temp max-temp">{row.max.toFixed(1)}°</span></td><td><span className="temp min-temp">{row.min.toFixed(1)}°</span></td><td>{row.apparentMax.toFixed(1)}°</td><td>{row.apparentMin.toFixed(1)}°</td></tr>)}</tbody></table></div><div className="pagination"><span>Page {page} of {pageCount}</span><div><button disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button><button disabled={page >= pageCount} onClick={() => setPage(page + 1)}>Next</button></div></div></div></> : <div className="chart-card empty-results"><BarChart3 size={28} /><h3>Your weather story starts here</h3><p>Fetch a date range or open a stored file to see the daily temperature range.</p></div>}</section>
        </div>
      </main>
      <footer><span>Weather Atlas</span><span>InRisk Labs · Climate risk intelligence</span><span>Data source: Open-Meteo</span></footer>
    </div>
  )
}

export default App
