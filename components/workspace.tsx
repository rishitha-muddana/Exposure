'use client'
import { createContext, useContext, useState, useMemo, useRef, useEffect, type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import { ArrowLeft, X, ExternalLink, SlidersHorizontal } from 'lucide-react'
import {
  type Stock,
  type Topic,
  type Fund,
  topics,
  type Board,
  type Amounts,
  example,
  calculate,
} from '@/lib/dashboard'
import { articles, type Article } from '@/lib/stories'
export type View = Topic | Fund | 'edit' | 'budget' | 'other' | `story-${string}` | `week-${Stock}`
export type Select = (view: View) => void
type State = {
  select: Select
  feedStory?: Article
  readFeed: (s: Article) => void
  active?: View
  previous?: View
  close: () => void
  back?: () => void

  amounts: Amounts
  apply: (a: Amounts) => void
  b: Board

  setAnnual: (v: boolean) => void
}
const Context = createContext<State | null>(null)
export function useDesk() {
  const state = useContext(Context)
  if (!state) throw Error('Missing workspace')
  return state
}
const nav = [
  ['/', 'Dashboard'],
  ['/portfolio', 'Portfolio'],
  ['/stories', 'Stories'],
  ['/sources', 'Sources'],
  ['/method', 'How it works'],
] as const
export function Workspace({ children }: { children: ReactNode }) {
  const path = usePathname().replace(/(.)\/$/, '$1')
  const query = useSearchParams()
  const storyKey = path === '/stories' ? query.get('story')?.toLowerCase() : undefined
  const linked = storyKey && articles.find((s) => s.id === storyKey || s.stock === storyKey)
  const first: View | undefined = linked
    ? `story-${linked.id}`
    : (topics.find((t) => t === query.get('report')) ?? (query.get('edit') === '1' ? 'edit' : undefined))
  const [feedStory, setFeedStory] = useState<Article>()
  function readFeed(s: Article) {
    setFeedStory(s)
    select('story-feed')
  }
  // The panel belongs to the page it was opened on, so the browser's Back button closes it too.
  const [opened, setOpened] = useState<{ path: string; views: View[] }>({ path, views: [] })
  const stack = opened.path === path ? opened.views : []
  const setStack = (change: (views: View[]) => View[]) => setOpened({ path, views: change(stack) })
  const active = stack[stack.length - 1] ?? first
  const previous = stack.length > 1 ? stack[stack.length - 2] : stack.length ? first : undefined
  const select: Select = (target) => setStack((s) => [...s, target])
  function close() {
    setStack(() => [])
    if (first) window.history.replaceState(null, '', location.pathname)
  }
  const back = stack.length + (first ? 1 : 0) > 1 ? () => setStack((s) => s.slice(0, -1)) : undefined
  const [amounts, apply] = useState(example)

  const [annual, setAnnual] = useState(false)
  const b = useMemo(() => calculate(amounts, annual), [amounts, annual])
  return (
    <Context.Provider
      value={{
        select,
        readFeed,
        feedStory,
        active,
        previous,
        close,
        back,
        b,
        amounts,
        apply,
        setAnnual,
      }}
    >
      <a href="#content" className="skip">
        Skip to content
      </a>
      <header className="mast">
        <div className="wrap bar">
          <Link href="/" className="brand" aria-label="Exposure home">
            <svg aria-hidden viewBox="0 0 40 40" width="39" height="39">
              <path
                fill="#2447DE"
                d="M1.3 20C5 10 12 5 20 5s15 5 18.7 15C35 30 28 35 20 35S5 30 1.3 20Z"
              />
              <path
                fill="none"
                stroke="white"
                strokeWidth="3.35"
                strokeLinecap="round"
                strokeLinejoin="round"
                d="m8 23 7.5-7.5 6 8 8-9"
              />
              <circle fill="#72F4D0" stroke="#2447DE" strokeWidth="1.6" cx="29.5" cy="14.5" r="4.4" />
            </svg>
            Exposure
          </Link>
          <nav>
            {nav.map(([url, name]) => (
              <Link
                key={url}
                href={url}
                aria-current={(url === '/' ? path === '/' : path.startsWith(url)) ? 'page' : undefined}
              >
                {name}
              </Link>
            ))}
          </nav>
          <div className="actions mastactions">
            <EditButton open={() => select('edit')} />
          </div>
        </div>
      </header>
      <main className="wrap" id="content">
        {children}
      </main>
    </Context.Provider>
  )
}
export function EditButton({ open }: { open: () => void }) {
  return (
    <button className="button primary" onClick={open}>
      <SlidersHorizontal />
      Edit numbers
    </button>
  )
}
export function External({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="external">
      {children}
      <ExternalLink aria-label="opens in a new tab" size={13} />
    </a>
  )
}
export function Sheet({
  title,
  close,
  children,
  large = false,
  back,
}: {
  title: string
  close: () => void
  children: ReactNode
  large?: boolean
  back?: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    const previous = document.activeElement
    el.showModal()
    return () => {
      el.close()
      if (previous instanceof HTMLElement) previous.focus({ preventScroll: true })
    }
  }, [])
  return (
    <dialog
      ref={ref}
      className={large ? 'sheet large' : 'sheet'}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && e.clientX < e.currentTarget.getBoundingClientRect().left)
          close()
      }}
    >
      <div className="rail">
        <strong>
          {back && (
            <button className="back" onClick={back} aria-label="Back">
              <ArrowLeft />
            </button>
          )}
          {title}
        </strong>
        <button className="square" aria-label="Close" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  )
}
