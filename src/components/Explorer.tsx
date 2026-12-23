import { useState } from 'react'
import { ArrowLeft, ArrowRight, Award, Bookmark, BookOpen, Check, ChevronDown, ChevronRight, Code2, ExternalLink, FileText, Flame, Folder, FolderOpen, PlayCircle, Search } from 'lucide-react'
import { appliedTracks, chapters, curriculum } from '../data'
import type { Chapter, Resource } from '../data'
import type { User } from '../utils/api'
import { guide } from '../utils/location'
import type { Target } from '../utils/location'
import type { Progress } from '../utils/progress'
import type { KnowledgeRank } from '../utils/ranks'
import { reference } from './Quiz'

export type Panel = 'explorer' | 'search' | 'bookmarks' | 'stats'
const panelHeadings: Record<Panel, string> = { explorer: 'EXPLORER', search: 'SEARCH', bookmarks: 'BOOKMARKS', stats: 'PROGRESS / STATS' }
export const tabKey = (target: Target) => target.chapter.id + '/' + target.filename

const resourceLabels: Record<Resource['kind'], string> = { video: 'Video', docs: 'Docs', article: 'Article' }

const inlineLink = /\[([^\]\r\n]+)\]\((https:\/\/[^\s<>()]+)\)/g
const guidePlainText = (text: string) => text.replace(inlineLink, '$1')

function GuideText({ text }: { text: string }) {
  const parts = text.split(inlineLink)
  return <>{parts.map((part, index) => index % 3 === 0 ? part : index % 3 === 1
    ? <a className="study-doc-link" key={index} href={parts[index + 1]} target="_blank" rel="noopener noreferrer">{part}</a>
    : null)}</>
}

const searchable = curriculum.flatMap<{ target: Target; label: string; text: string }>((chapter) => [
  { target: { chapter, filename: guide }, label: chapter.title,
    text: [chapter.title, chapter.folderName, chapter.summary, ...chapter.resources.flatMap(({ title, source }) => [title, source])].join(' ') },
  ...chapter.sections.map((section) => ({ target: { chapter, filename: guide, section: section.number },
    label: section.number + ' ' + section.title, text: [section.number, section.title, guidePlainText(section.summary), ...section.keyPoints.map(guidePlainText)].join(' ') })),
  ...chapter.files.map((file) => ({ target: { chapter, filename: file.filename }, label: file.filename,
    text: file.filename + ' ' + file.title + ' ' + file.description + ' ' + file.code })),
])

export function Explorer({ panel, active, open, progress, rank, user, drawerOpen }: {
  panel: Panel; active: Target | undefined; open(target: Target): void; progress: Progress;
  rank: KnowledgeRank; user?: User; drawerOpen: boolean
}) {
  const [expanded, setExpanded] = useState<Record<number, boolean>>({})
  const [labs, setLabs] = useState(true)
  const [query, setQuery] = useState('')
  const terms = query.trim().toLowerCase().split(/\s+/)
  const results = query.trim() ? searchable.filter((result) => terms.every((word) => result.text.toLowerCase().includes(word))) : []
  const bookmarks = searchable.filter(({ target }) => target.section && progress.bookmarks.includes(target.section))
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
    <Heading className="sidebar-heading">{panelHeadings[panel]}</Heading>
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
        aria-label="Search chapters, sections, resources and code" onChange={(event) => setQuery(event.target.value)} autoFocus /></label>
      <p className="muted">{query.trim() ? results.length + ' results' : 'Search chapters, sections, resources and Python source.'}</p>
      {results.map(({ target, label }) => <button className="search-result" key={tabKey(target) + (target.section ?? '')}
        onClick={() => open(target)}>
        {target.filename === guide ? <FileText size={15} /> : <Code2 size={15} />}
        <span>{label}<small>{target.chapter.title}</small></span>
      </button>)}
    </div>}
    {panel === 'bookmarks' && <div className="sidebar-scroll search-panel bookmarks-panel">
      {bookmarks.length === 0 && <p className="muted">No bookmarked sections yet.</p>}
      {bookmarks.map(({ target, label }) => <button className="search-result" key={target.section} onClick={() => open(target)}>
        <Bookmark size={15} />
        <span>{label}<small>{target.chapter.title}</small></span>
      </button>)}
    </div>}
    {panel === 'stats' && <div className="sidebar-scroll stats-panel">
      <section className="rank-card" aria-labelledby="knowledge-rank">
        <h2 id="knowledge-rank">Your knowledge rank</h2>
        <p className="rank-badge"><Award size={16} /> {rank.title}</p>
        <p>{rank.mastery}% mastery · {rank.correct}/{rank.totalQuestions} correct</p>
        {rank.nextTitle ? <>
          <p className="muted">Next: {rank.nextTitle} at {rank.nextMastery}%</p>
          <progress value={rank.progressToNext} max={100} aria-label={'Progress to ' + rank.nextTitle} />
        </> : <p className="good">Highest rank earned</p>}
        {user ? <p className="streak"><Flame size={14} /> {user.loginStreak}d logon streak · Best {user.longestLoginStreak}d</p>
          : <p className="muted">Sign in to track your daily logon streak.</p>}
      </section>
      <BookOpen size={24} className="readme-icon" />
      <h2>Your learning progress</h2>
      <dl>
        <dt>Completed quizzes</dt><dd>{rank.completeChapters}/{curriculum.length}</dd>
        <dt>Sections studied</dt><dd>{studied}/{sections}</dd>
        <dt>Correct streak</dt><dd>{progress.streak}</dd>
      </dl>
      <progress value={studied} max={sections} aria-label="Sections studied" />
    </div>}
  </aside>
}

export function StudyGuide({ target, progress, mark, toggleBookmark, open, quiz }: {
  target: Target; progress: Progress; mark(section: string): void; toggleBookmark(section: string): void
  open(target: Target): void; quiz(chapter: Chapter): void
}) {
  const { chapter } = target
  const track = chapter.track === 'applied' ? appliedTracks : chapters
  const index = track.indexOf(chapter)
  const previous = track[index - 1], next = track[index + 1]
  const unit = chapter.track === 'applied' ? 'Lab' : 'Chapter'
  return <article className="study-guide">
    <div className="eyebrow"><BookOpen size={15} /> {chapter.track === 'applied' ? 'APPLIED DATA & AI · LAB ' : 'AIPYTHON PDF · CHAPTER '}{String(chapter.id).padStart(2, '0')}</div>
    <h1>{chapter.title}</h1>
    <p className="lead">{chapter.summary}</p>
    <div className="card-actions">
      {chapter.files.map((file) => <button className="btn" key={file.filename}
        onClick={() => open({ chapter, filename: file.filename })}><Code2 size={15} /> {file.filename}</button>)}
      <button className="btn primary" onClick={() => quiz(chapter)}>Take Chapter Quiz <ChevronRight size={15} /></button>
    </div>
    <nav className="card-actions" aria-label={unit + ' navigation'}>
      <button className="btn" disabled={!previous} onClick={() => open({ chapter: previous, filename: guide })}>
        <ArrowLeft size={15} /> Previous {unit}
      </button>
      <button className="btn" disabled={!next} onClick={() => open({ chapter: next, filename: guide })}>
        Next {unit} <ArrowRight size={15} />
      </button>
    </nav>
    {chapter.resources.length > 0 && <section className="section-card guide-resources" aria-labelledby="guide-resources-heading">
      <h2 id="guide-resources-heading">External Resources &amp; Videos</h2>
      <ul className="resource-list" role="list">
        {chapter.resources.map(({ title, url, kind, source, note }) => {
          const Icon = kind === 'video' ? PlayCircle : FileText
          return <li key={url}>
            <a className="resource-link" href={url} target="_blank" rel="noopener noreferrer">
              <span className="resource-details">
                <span className="resource-title">{title}</span>
                <span className="resource-meta"><span className="badge"><Icon size={13} aria-hidden="true" /> {resourceLabels[kind]}</span> {source}</span>
                {note && <span className="resource-note">{note}</span>}
              </span>
              <ExternalLink size={15} aria-hidden="true" />
            </a>
          </li>
        })}
      </ul>
    </section>}
    {chapter.sections.map((section) => <section className="section-card" key={section.number} id={'section-' + section.number}>
      <div className="row-between"><span className="badge">{reference(chapter, section.number, section.page)}</span>
        {progress.studied[section.number] && <span className="good"><Check size={15} /> Studied</span>}</div>
      <h2>{section.title}</h2>
      <p><GuideText text={section.summary} /></p>
      <ul>{section.keyPoints.map((point) => <li key={point}><GuideText text={point} /></li>)}</ul>
      <div className="section-actions">
        <label className="section-check"><input type="checkbox" checked={Boolean(progress.studied[section.number])}
          onChange={() => mark(section.number)} /> Mark Section Studied</label>
        <button className="btn section-bookmark" aria-label={'Bookmark §' + section.number + ' ' + section.title}
          aria-pressed={progress.bookmarks.includes(section.number)} onClick={() => toggleBookmark(section.number)}>
          <Bookmark size={14} /> Bookmark
        </button>
      </div>
    </section>)}
  </article>
}
