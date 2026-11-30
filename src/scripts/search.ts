interface Entry {
  title: string
  description: string
  date: string
  tags: string[]
  text: string
  urls: Record<string, string>
}

interface SearchIndex { entries: Entry[], defaultLocale: string }

const normalize = (value: string) => value.normalize('NFKC').toLowerCase()

export function mountSearch(root: HTMLElement) {
  const events = new AbortController()
  const options = { signal: events.signal }
  const form = root.querySelector('form')!
  const keywords = form.querySelector('input')!
  const tag = form.querySelector('select')!
  const results = root.querySelector('ol')!
  const status = root.querySelector<HTMLElement>('[data-status]')!
  const retry = root.querySelector<HTMLButtonElement>('[data-retry]')!
  const template = root.querySelector('template')!
  let index: SearchIndex | undefined
  let indexed: { entry: Entry, title: string, metadata: string, body: string }[] = []
  let loading = false
  let debounce: number | undefined

  function readLocation() {
    const params = new URLSearchParams(location.search)
    keywords.value = params.get('q') ?? ''
    tag.value = params.get('tag') ?? ''
  }

  function snippet(entry: Entry, body: string, terms: string[]) {
    const position = terms.map(term => body.indexOf(term)).find(offset => offset >= 0)
    if (position === undefined)
      return entry.description
    const start = Math.max(0, position - 40)
    const end = Math.min(entry.text.length, start + 155)
    return `${start > 0
      ? '…'
      : ''}${entry.text.slice(start, end).trim()}${end < entry.text.length
      ? '…'
      : ''}`
  }

  function update() {
    if (debounce !== undefined)
      window.clearTimeout(debounce)
    const query = keywords.value.trim()
    const url = new URL(location.href)
    for (const [key, value] of [
      ['q', query],
      ['tag', tag.value],
    ]) {
      if (value)
        url.searchParams.set(key, value)
      else
        url.searchParams.delete(key)
    }
    if (url.href !== location.href)
      history.replaceState(history.state, '', url.href)
    results.replaceChildren()

    if (!query && !tag.value) {
      status.textContent = root.dataset.initial!
      retry.hidden = true
      return
    }
    if (!index) {
      void load()
      return
    }

    const terms = normalize(query).split(/\s+/).filter(Boolean)
    const lang = root.dataset.lang!
    const matches = indexed.flatMap(({ entry, title, metadata, body }) => {
      if (tag.value && !entry.tags.includes(tag.value))
        return []
      if (!terms.every(term => metadata.includes(term) || body.includes(term)))
        return []
      const score = terms.reduce((sum, term) => sum + (title.includes(term)
        ? 4
        : metadata.includes(term)
          ? 2
          : 1), 0)
      return [
        { entry, body, score },
      ]
    }).sort((a, b) => b.score - a.score
      || Number(Boolean(b.entry.urls[lang])) - Number(Boolean(a.entry.urls[lang]))
      || b.entry.date.localeCompare(a.entry.date))

    for (const { entry, body } of matches) {
      const row = template.content.cloneNode(true) as DocumentFragment
      const link = row.querySelector('a')!
      const resultLang = entry.urls[lang]
        ? lang
        : entry.urls[index.defaultLocale]
          ? index.defaultLocale
          : Object.keys(entry.urls)[0]
      link.href = entry.urls[resultLang]
      link.lang = resultLang
      link.textContent = entry.title
      row.querySelector('p')!.textContent = snippet(entry, body, terms)
      row.querySelector('small')!.textContent = [
        entry.date,
        resultLang === 'zh'
          ? '中文'
          : resultLang.toUpperCase(),
        ...entry.tags,
      ].join(' · ')
      results.append(row)
    }
    status.textContent = matches.length > 0
      ? root.dataset.count!.replace('{count}', String(matches.length))
      : root.dataset.empty!
  }

  async function load() {
    if (loading)
      return
    loading = true
    retry.hidden = true
    status.textContent = root.dataset.loading!
    try {
      const response = await fetch(root.dataset.url!, options)
      if (!response.ok)
        throw new Error(`Search index HTTP ${response.status}`)
      const loaded = await response.json() as SearchIndex
      indexed = loaded.entries.map(entry => ({
        entry,
        title: normalize(entry.title),
        metadata: normalize([entry.title, entry.description, ...entry.tags].join(' ')),
        body: normalize(entry.text),
      }))
      index = loaded
      if (!events.signal.aborted)
        update()
    }
    catch {
      if (!events.signal.aborted && (keywords.value.trim() || tag.value)) {
        status.textContent = root.dataset.error!
        retry.hidden = false
      }
    }
    finally {
      loading = false
    }
  }

  form.hidden = false
  readLocation()
  update()
  form.addEventListener('submit', (event) => {
    event.preventDefault()
    update()
  }, options)
  tag.addEventListener('change', update, options)
  keywords.addEventListener('input', () => {
    window.clearTimeout(debounce)
    debounce = window.setTimeout(update, 125)
  }, options)
  retry.addEventListener('click', () => void load(), options)
  window.addEventListener('popstate', () => {
    readLocation()
    update()
  }, options)
  return () => {
    events.abort()
    window.clearTimeout(debounce)
  }
}
