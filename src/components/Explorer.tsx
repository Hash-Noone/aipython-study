import { useState } from 'react'
import { BookOpen, Check, ChevronDown, ChevronRight, Code2, FileText, Folder, FolderOpen, Search } from 'lucide-react'
import { appliedTracks, chapters, curriculum } from '../data'
import type { Chapter } from '../data'
import { stats } from '../utils/progress'
import type { Progress } from '../utils/progress'
import { reference } from './Quiz'

export type Panel = 'explorer' | 'search' | 'stats'
export interface Target { chapter: Chapter; filename: string; section?: string }
export const guide = 'README.md'
export const tabKey = (target: Target) => target.chapter.id + '/' + target.filename

const searchable = curriculum.flatMap<{ target: Target; label: string; text: string }>((chapter) => [
  { target: { chapter, filename: guide }, label: chapter.title, text: chapter.title + ' ' + chapter.folderName + ' ' + chapter.summary },
  ...chapter.sections.map((section) => ({ target: { chapter, filename: guide, section: section.number },
    label: section.number + ' ' + section.title, text: section.number + ' ' + section.title + ' ' + section.summary + ' ' + section.keyPoints.join(' ') })),
  ...chapter.files.map((file) => ({ target: { chapter, filename: file.filename }, label: file.filename,
    text: file.filename + ' ' + file.title + ' ' + file.description + ' ' + file.code })),
])

export function Explorer({ panel, active, open, progress, drawerOpen }: {
  panel: Panel; active: Target | undefined; open(target: Target): void; progress: Progress; drawerOpen: boolean
}) {
  const [expanded, setExpanded] = useState<Record<number, boolean>>({})
  const [labs, setLabs] = useState(true)
  const [query, setQuery] = useState('')
  const terms = query.trim().toLowerCase().split(/\s+/)
  const results = query.trim() ? searchable.filter((result) => terms.every((word) => result.text.toLowerCase().includes(word))) : []
  const totals = stats(progress, curriculum)
  const studied = Object.keys(progress.studied).length
  const sections = curriculum.reduce((total, chapter) => total + chapter.sections.length, 0)
  const Heading = drawerOpen ? 'h1' : 'header'

  function folder(chapter: Chapter) {
    const expandedNow = expanded[chapter.id] ?? active?.chapter.id === chapter.id
    return <div className="tree-folder" key={chapter.id}>
      <button className="tree-row" aria-expanded={expandedNow} title={chapter.title}
        onClick={() => setExpanded({ ...expanded, [chapter.id]: !expandedNow })}>
        {expandedNow ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
        {expandedNow ? <FolderOpen className="folder-icon" size={16} /> : <Folder className="folder-icon" size={16} />}
        <span>{chapter.folderName}</span>
      </button>
      {expandedNow && <div className="tree-files">
        {[guide, ...chapter.files.map(({ filename }) => filename)].map((filename) => {
          const target = { chapter, filename }
          const selected = active && tabKey(active) === tabKey(target)
          return <button key={filename} className={'tree-row ' + (selected ? 'selected' : '')} aria-current={selected || undefined}
            onClick={() => open(target)}>
            {filename === guide ? <FileText size={15} className="readme-icon" /> : <Code2 size={15} className="python-icon" />} {filename}
          </button>
        })}
      </div>}
    </div>
  }

  return <aside className="sidebar study-sidebar">
    <Heading className="sidebar-heading">{panel === 'explorer' ? 'EXPLORER' : panel === 'search' ? 'SEARCH' : 'PROGRESS / STATS'}</Heading>
    {panel === 'explorer' && <div className="sidebar-scroll tree">
      <div className="tree-title"><ChevronDown size={15} /> AIPYTHON STUDIO</div>
      {chapters.map(folder)}
      <button className="tree-row tree-title" onClick={() => setLabs(!labs)} aria-expanded={labs}>
        {labs ? <ChevronDown size={14} /> : <ChevronRight size={14} />} <Folder size={15} className="folder-icon" /> applied_tracks
      </button>
      {labs && <div className="lab-tree">{appliedTracks.map(folder)}</div>}
    </div>}
    {panel === 'search' && <div className="sidebar-scroll search-panel">
      <label className="search-input"><Search size={16} /><input placeholder="Search curriculum" value={query}
        aria-label="Search chapters, sections and code" onChange={(event) => setQuery(event.target.value)} autoFocus /></label>
      <p className="muted">{query.trim() ? results.length + ' results' : 'Search chapters, sections and Python source.'}</p>
      {results.map(({ target, label }) => <button className="search-result" key={tabKey(target) + (target.section ?? '')}
        onClick={() => open(target)}>
        {target.filename === guide ? <FileText size={15} /> : <Code2 size={15} />}
        <span>{label}<small>{target.chapter.title}</small></span>
      </button>)}
    </div>}
    {panel === 'stats' && <div className="sidebar-scroll stats-panel">
      <BookOpen size={24} className="readme-icon" />
      <h2>Your learning progress</h2>
      <dl>
        <dt>Completed quizzes</dt><dd>{totals.complete}/{curriculum.length}</dd>
        <dt>Overall quiz mastery</dt><dd>{totals.mastery}%</dd>
        <dt>Sections studied</dt><dd>{studied}/{sections}</dd>
        <dt>Correct streak</dt><dd>{progress.streak}</dd>
      </dl>
      <progress value={studied} max={sections} aria-label="Sections studied" />
    </div>}
  </aside>
}

export function StudyGuide({ target, progress, mark, open, quiz }: {
  target: Target; progress: Progress; mark(section: string): void; open(target: Target): void; quiz(chapter: Chapter): void
}) {
  const { chapter } = target
  return <article className="study-guide">
    <div className="eyebrow"><BookOpen size={15} /> {chapter.track === 'applied' ? 'APPLIED DATA & AI · LAB ' : 'AIPYTHON PDF · CHAPTER '}{String(chapter.id).padStart(2, '0')}</div>
    <h1>{chapter.title}</h1>
    <p className="lead">{chapter.summary}</p>
    <div className="card-actions">
      {chapter.files.map((file) => <button className="btn" key={file.filename}
        onClick={() => open({ chapter, filename: file.filename })}><Code2 size={15} /> {file.filename}</button>)}
      <button className="btn primary" onClick={() => quiz(chapter)}>Take Chapter Quiz <ChevronRight size={15} /></button>
    </div>
    {chapter.sections.map((section) => <section className="section-card" key={section.number} id={'section-' + section.number}>
      <div className="row-between"><span className="badge">{reference(chapter, section.number, section.page)}</span>
        {progress.studied[section.number] && <span className="good"><Check size={15} /> Studied</span>}</div>
      <h2>{section.title}</h2>
      <p>{section.summary}</p>
      <ul>{section.keyPoints.map((point) => <li key={point}>{point}</li>)}</ul>
      <label className="section-check"><input type="checkbox" checked={Boolean(progress.studied[section.number])}
        onChange={() => mark(section.number)} /> Mark Section Studied</label>
    </section>)}
  </article>
}
