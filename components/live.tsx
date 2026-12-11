'use client';
import { useState } from 'react';
import {
  CloudSun,
  ArrowUpRight,
  Droplets,
  Wind,
  Sunrise,
  Sunset,
  RefreshCw,
  Newspaper,
  TrendingUp,
} from 'lucide-react';
import { useHub, useLiveData, type Cached } from '../lib/store';
import { type WeatherData, condition, weatherKind } from '../lib/weather';
import { External, IconButton, SectionHeading, WeatherIcon } from './ui';
export function useWeather() {
  const { state } = useHub();
  const s = state.settings;
  return useLiveData<WeatherData>(
    `/api/weather?lat=${s.lat}&lon=${s.lon}&units=${s.units}`,
    600000,
  );
}
function Updated({ resource }: { resource: { updated: number; cached: boolean; error: string } }) {
  return (
    <span className={'update-label ' + (resource.cached ? 'is-cached' : '')}>
      {resource.cached ? 'Saved · ' : ''}
      {resource.updated
        ? 'Updated ' +
          new Date(resource.updated).toLocaleTimeString('en-US', {
            hour: 'numeric',
            minute: '2-digit',
          })
        : resource.error
          ? 'Unavailable'
          : 'Connecting…'}
    </span>
  );
}
export function Weather({
  compact = false,
  onExpand,
  resource,
}: {
  compact?: boolean;
  onExpand?: () => void;
  resource: Cached<WeatherData>;
}) {
  const { state, now } = useHub();
  const { data: w, loading, error } = resource;
  const s = state.settings;
  // Compare provider-local ISO hours to avoid mixing the display and forecast time zones.
  const locationNow = w
    ? new Date(now.getTime() + w.utc_offset_seconds * 1000).toISOString().slice(0, 13)
    : '';
  const start = Math.max(0, w?.hourly.time.findIndex((t) => t.slice(0, 13) >= locationNow) ?? 0);
  if (compact)
    return (
      <>
        <div className="widget-top">
          <span className="widget-label">
            <CloudSun size={16} />
            {s.city}
          </span>
          <IconButton label="Open weather forecast" onClick={onExpand}>
            <ArrowUpRight size={16} />
          </IconButton>
        </div>
        {w ? (
          <>
            <div className="weather-current">
              <div className="temperature">
                {Math.round(w.current.temperature_2m)}
                <sup>°</sup>
              </div>
              <WeatherIcon code={w.current.weather_code} night={!w.current.is_day} size={56} />
            </div>
            <div className="weather-condition">{condition(w.current.weather_code)}</div>
            <div className="high-low">
              H:{Math.round(w.daily.temperature_2m_max[0])}°{' '}
              <span>L:{Math.round(w.daily.temperature_2m_min[0])}°</span>
              <span className="unit-label">°{s.units === 'fahrenheit' ? 'F' : 'C'}</span>
            </div>
            <div className="hourly-mini">
              {w.hourly.time.slice(start, start + 5).map((t, i) => (
                <div key={t}>
                  <small>
                    {i === 0 && t.slice(0, 13) === locationNow
                      ? 'Now'
                      : new Date(t).toLocaleTimeString('en-US', {
                          hour: 'numeric',
                          hour12: s.timeFormat === '12',
                        })}
                  </small>
                  <WeatherIcon code={w.hourly.weather_code[start + i]} size={19} />
                  <b>{Math.round(w.hourly.temperature_2m[start + i])}°</b>
                </div>
              ))}
            </div>
          </>
        ) : (
          <div className="weather-placeholder">
            <CloudSun size={44} />
            <strong>{loading ? 'A look outside…' : 'Weather unavailable'}</strong>
            <small>{loading ? 'Fetching your forecast' : error}</small>
          </div>
        )}
        <div className="weather-foot">
          <Updated resource={resource} />
          {resource.cached && <span>Cached</span>}
        </div>
      </>
    );
  return (
    <div className="page-content">
      <SectionHeading eyebrow="A little closer to outside" title={s.city}>
        <button className="button subtle" onClick={resource.refresh} disabled={loading}>
          <RefreshCw size={17} />
          Refresh
        </button>
      </SectionHeading>
      {error && (
        <div className="inline-notice" role="status">
          {error} {w ? 'Showing saved weather.' : ''}
        </div>
      )}
      {w ? (
        <>
          <section
            className={
              'weather-hero weather-state-' +
              weatherKind(w.current.weather_code) +
              ' ' +
              (w.current.is_day ? 'day' : 'night')
            }
          >
            <WeatherIcon code={w.current.weather_code} night={!w.current.is_day} size={94} />
            <div>
              <div className="weather-big">{Math.round(w.current.temperature_2m)}°</div>
              <h2>{condition(w.current.weather_code)}</h2>
              <p>
                H:{Math.round(w.daily.temperature_2m_max[0])}° · L:
                {Math.round(w.daily.temperature_2m_min[0])}° · Feels like{' '}
                {Math.round(w.current.apparent_temperature)}°
              </p>
              <Updated resource={resource} />
            </div>
          </section>
          <div className="weather-details">
            <section className="surface">
              <h2>Hour by hour</h2>
              <div className="hourly-full">
                {w.hourly.time.slice(start, start + 24).map((t, i) => (
                  <div key={t}>
                    <small>
                      {i === 0 && t.slice(0, 13) === locationNow
                        ? 'Now'
                        : new Date(t).toLocaleTimeString('en-US', {
                            hour: 'numeric',
                            hour12: s.timeFormat === '12',
                          })}
                    </small>
                    <WeatherIcon code={w.hourly.weather_code[start + i]} />
                    <b>{Math.round(w.hourly.temperature_2m[start + i])}°</b>
                    <small className="rain-prob">
                      {w.hourly.precipitation_probability[start + i]}%
                    </small>
                  </div>
                ))}
              </div>
              <small className="muted">Times in {w.timezone.replaceAll('_', ' ')}</small>
            </section>
            <section className="surface">
              <h2>The next seven days</h2>
              <div className="daily-forecast">
                {w.daily.time.map((d, i) => (
                  <div key={d}>
                    <span>
                      {d === locationNow.slice(0, 10)
                        ? 'Today'
                        : new Date(d + 'T12:00').toLocaleDateString('en-US', { weekday: 'long' })}
                    </span>
                    <WeatherIcon code={w.daily.weather_code[i]} size={24} />
                    <small>{w.daily.precipitation_probability_max[i]}%</small>
                    <span className="muted">{Math.round(w.daily.temperature_2m_min[i])}°</span>
                    <i />
                    <b>{Math.round(w.daily.temperature_2m_max[i])}°</b>
                  </div>
                ))}
              </div>
            </section>
            <div className="weather-metrics">
              {[
                { icon: Droplets, label: 'Humidity', value: w.current.relative_humidity_2m + '%' },
                {
                  icon: Wind,
                  label: 'Wind',
                  value:
                    Math.round(w.current.wind_speed_10m) +
                    (s.units === 'fahrenheit' ? ' mph' : ' km/h'),
                },
                { icon: Sunrise, label: 'Sunrise', value: w.daily.sunrise[0].slice(11, 16) },
                { icon: Sunset, label: 'Sunset', value: w.daily.sunset[0].slice(11, 16) },
              ].map((item) => (
                <section className="surface" key={item.label}>
                  <item.icon size={22} />
                  <small>{item.label}</small>
                  <strong>{item.value}</strong>
                </section>
              ))}
            </div>
          </div>
        </>
      ) : (
        <section className="surface">
          <p>
            {loading ? 'Loading weather…' : 'Weather is unavailable. Try again when connected.'}
          </p>
        </section>
      )}
      <p className="fine-print">
        Forecasts from{' '}
        <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">
          Open-Meteo
        </a>{' '}
        · Weather data uses your selected location, which may have a different time zone.
      </p>
    </div>
  );
}
type NewsData = {
  items: { title: string; url: string; published: string; publisher: string; image: string }[];
  source: string;
  fetchedAt: string;
};
export function News({ compact = false, onExpand }: { compact?: boolean; onExpand?: () => void }) {
  const { state, setting, now } = useHub();
  const resource = useLiveData<NewsData>(
    '/api/news?category=' + state.settings.newsCategory,
    state.settings.newsRefresh * 60000,
  );
  const { data, loading, error } = resource;
  const articles = data?.items || [];
  const item = articles.length
    ? articles[Math.floor(now.getTime() / 15000) % Math.min(articles.length, 5)]
    : null;
  if (compact)
    return (
      <>
        <div className="widget-top">
          <span className="widget-label">
            <Newspaper size={15} />
            The daily read
          </span>
          <IconButton label="Open news" onClick={onExpand}>
            <ArrowUpRight size={16} />
          </IconButton>
        </div>
        {item ? (
          <a className="news-feature" href={item.url} target="_blank" rel="noreferrer">
            <small>
              {item.publisher} <span>· {relative(item.published, now)}</span>
            </small>
            <h3>{item.title}</h3>
            <span className="news-read">
              Read the story <ArrowUpRight size={13} />
            </span>
          </a>
        ) : (
          <div className="news-feature">
            <small>BBC NEWS</small>
            <h3>
              {loading ? 'A fresh perspective is on its way.' : 'A quiet moment between headlines.'}
            </h3>
            <p className="fine-print">{loading ? 'Loading the latest stories…' : error}</p>
          </div>
        )}
        <Updated resource={resource} />
      </>
    );
  return (
    <div className="page-content">
      <SectionHeading eyebrow="A window to the world" title="The daily read">
        <button className="button subtle" onClick={resource.refresh} disabled={loading}>
          <RefreshCw size={16} />
          Refresh
        </button>
      </SectionHeading>
      <div className="news-toolbar">
        <div className="category-tabs">
          {['general', 'technology', 'business', 'finance', 'science', 'sports'].map((c) => (
            <button
              key={c}
              className={state.settings.newsCategory === c ? 'selected' : ''}
              onClick={() => setting('newsCategory', c)}
            >
              {c[0].toUpperCase() + c.slice(1)}
            </button>
          ))}
        </div>
        <Updated resource={resource} />
      </div>
      {error && (
        <p className="inline-notice">
          {error} {data ? 'Showing saved stories.' : ''}
        </p>
      )}
      <div className="news-grid">
        {articles.map((article, i) => (
          <a
            href={article.url}
            className={'surface news-card ' + (i === 0 ? 'lead' : '')}
            key={article.url}
            target="_blank"
            rel="noreferrer"
          >
            {article.image && (
              <img src={article.image} alt="" loading="lazy" referrerPolicy="no-referrer" />
            )}
            <div>
              <small>
                {article.publisher} · {relative(article.published, now)}
              </small>
              <h2>{article.title}</h2>
              <span>
                Read original story <ArrowUpRight size={15} />
              </span>
            </div>
          </a>
        ))}
      </div>
      {!articles.length && (
        <div className="surface spacious">
          <Newspaper size={32} />
          <p>
            {loading
              ? 'Loading the latest headlines…'
              : 'Headlines will appear when the news service is available.'}
          </p>
        </div>
      )}
      <p className="fine-print">
        Headlines from BBC RSS. Articles open at their original publisher. Finance currently uses
        the BBC Business feed.
      </p>
    </div>
  );
}
function relative(iso: string, now: Date) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const m = Math.max(0, Math.floor((now.getTime() - date.getTime()) / 60000));
  return m < 1
    ? 'Just now'
    : m < 60
      ? m + 'm ago'
      : m < 1440
        ? Math.floor(m / 60) + 'h ago'
        : date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
type StockData = {
  configured: boolean;
  quotes: {
    symbol: string;
    price: number;
    change: number;
    percent: number;
    date: string;
    fetchedAt: string;
  }[];
  message: string;
  delay?: string;
  marketStatus?: string;
};
export function Stocks({
  compact = false,
  onExpand,
}: {
  compact?: boolean;
  onExpand?: () => void;
}) {
  const { state, setting } = useHub();
  const [draft, setDraft] = useState('');
  const resource = useLiveData<StockData>(
    '/api/stocks?symbols=' + state.settings.tickers.join(','),
    21600000,
  );
  const { data, loading, error } = resource;
  const rows = (
    <div className={'stock-rows ' + (compact ? 'mini' : '')}>
      {(compact ? state.settings.tickers.slice(0, 3) : state.settings.tickers).map((symbol) => {
        const q = data?.quotes.find((q) => q.symbol === symbol);
        return (
          <div className="stock-row" key={symbol}>
            <div>
              <strong>{symbol}</strong>
              {!compact && <small>{q ? 'Trading day ' + q.date : 'Awaiting data'}</small>}
            </div>
            <span className="stock-divider" />
            <div className="stock-price">
              {q ? (
                <>
                  <strong>
                    {q.price.toLocaleString('en-US', { style: 'currency', currency: 'USD' })}
                  </strong>
                  <small className={q.change >= 0 ? 'positive' : 'negative'}>
                    {q.change >= 0 ? '+' : ''}
                    {q.change.toFixed(2)} ({q.percent.toFixed(2)}%)
                  </small>
                </>
              ) : (
                <span className="muted">—</span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
  if (compact)
    return (
      <>
        <div className="widget-top">
          <span className="widget-label">
            <TrendingUp size={15} />
            Your watchlist
          </span>
          <IconButton label="Open markets" onClick={onExpand}>
            <ArrowUpRight size={16} />
          </IconButton>
        </div>
        {rows}
        <small className="stock-note">
          {data?.configured
            ? 'End-of-day · not real-time'
            : loading
              ? 'Connecting…'
              : 'Connect market data in Settings'}
          {resource.cached ? ' · Saved' : ''}
        </small>
      </>
    );
  return (
    <div className="page-content">
      <SectionHeading eyebrow="Keep the bigger picture in view" title="Your watchlist">
        <button className="button subtle" onClick={resource.refresh} disabled={loading}>
          <RefreshCw size={17} />
          Refresh
        </button>
      </SectionHeading>
      <div className="markets-layout">
        <section className="surface">
          <div className="list-heading">
            <h2>Markets at a glance</h2>
            <span className="pill">End-of-day quotes</span>
          </div>
          {rows}
          <Updated resource={resource} />
        </section>
        <section className="surface market-help">
          <h2>Your corner of the market.</h2>
          <p>
            Latest available end-of-day prices from Alpha Vantage. Free-tier quotes are not live.
            Market session status and historical charts are unavailable from this integration.
          </p>
          {data && !data.configured && (
            <div className="inline-notice">
              {data.message}
              <p>
                Set <code>ALPHA_VANTAGE_API_KEY</code> on your server and redeploy. No key is stored
                in this browser.
              </p>
            </div>
          )}
          {(error || (data?.message && data.configured)) && (
            <p role="status" className="inline-notice">
              {error || data?.message}
            </p>
          )}
          <form
            className="add-ticker"
            onSubmit={(e) => {
              e.preventDefault();
              const symbol = draft.trim().toUpperCase();
              if (
                /^[A-Z][A-Z0-9.\-]{0,9}$/.test(symbol) &&
                state.settings.tickers.length < 10 &&
                !state.settings.tickers.includes(symbol)
              ) {
                setting('tickers', [...state.settings.tickers, symbol]);
                setDraft('');
              }
            }}
          >
            <label>
              Add a ticker
              <input
                aria-label="Ticker symbol"
                pattern="[A-Za-z][A-Za-z0-9.\-]{0,9}"
                required
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="e.g. AAPL"
                maxLength={10}
              />
            </label>
            <button className="button primary" disabled={state.settings.tickers.length >= 10}>
              Add
            </button>
          </form>
          <div className="ticker-tags">
            {state.settings.tickers.map((t) => (
              <button
                key={t}
                aria-label={'Remove ' + t}
                onClick={() =>
                  setting(
                    'tickers',
                    state.settings.tickers.filter((s) => s !== t),
                  )
                }
              >
                {t} ×
              </button>
            ))}
          </div>
          <p className="fine-print">
            Ten tickers maximum. Quotes refresh at most daily per symbol on the server; browser
            checks every six hours to respect free-tier limits.
          </p>
          <External href="https://www.alphavantage.co/support/#api-key">
            Get a free API key
          </External>
        </section>
      </div>
    </div>
  );
}
