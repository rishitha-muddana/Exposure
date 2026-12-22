'use client'
import { useDesk, Sheet, type View } from './workspace'
import { Editor } from './editor'
import { Breakdown, Detail } from './detail'
import { FundDetail } from './portfolio'
import { ReadStory } from './briefing'
import { articles } from '@/lib/stories'
export function Inspector() {
  const { b, feedStory, active, previous, close, back } = useDesk()
  if (!active) return null
  const storyForView = (view?: View) =>
    view === 'story-feed' ? feedStory : articles.find((a) => 'story-' + a.id === view)
  const story = storyForView(active),
    row = b.rows.find((r) => r.id === active || 'week-' + r.id === active)
  const title =
    active === 'edit'
      ? 'Edit numbers'
      : active === 'budget'
        ? 'Cost of living'
        : story
          ? 'Story & impact'
          : row?.kind === 'cost'
            ? 'Cost of living'
            : row
              ? 'Company exposure'
              : 'Investment details'
  return (
    <Sheet
      key={active}
      title={title}
      back={back}
      close={close}
      large={active === 'budget' || active === 'edit'}
    >
      {active === 'edit' ? (
        <Editor done={back ?? close} />
      ) : story ? (
        <ReadStory article={story} />
      ) : active === 'budget' ? (
        <Breakdown />
      ) : row ? (
        <Detail row={row} origin={storyForView(previous)} initialWeek={active.startsWith('week-')} />
      ) : active === 'voo' || active === 'vug' || active === 'other' ? (
        <FundDetail id={active} />
      ) : null}
    </Sheet>
  )
}
