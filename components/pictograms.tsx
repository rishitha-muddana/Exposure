import { useId } from 'react'
import { type Cost, type Topic, companies } from '@/lib/dashboard'
const tints: Record<Cost, string[]> = {
  rent: ['#79aaff', '#3157e6'],
  dining: ['#ffb34c', '#e65720'],
  health: ['#52d2c3', '#0a8e85'],
  groceries: ['#ffcf78', '#cf7d32'],
  clothing: ['#bd9bff', '#7045db'],
  gas: ['#ff807b', '#dc374c'],
}
// Small object drawings share a 48-unit grid. Unique paint servers keep repeats independent.
export function Picture({ id }: { id: Topic }) {
  const key = 'paint' + useId().replaceAll(/[^a-z0-9]/gi, '')
  if (!(id in tints)) {
    const company = companies[id as keyof typeof companies]
    return (
      <span aria-hidden className={'ticker ' + id} style={{ borderColor: company.color + '66' }}>
        {id.toUpperCase()}
      </span>
    )
  }
  const tint = tints[id as Cost],
    fill = 'url(#' + key + ')'
  return (
    <svg
      aria-hidden="true"
      className="object"
      viewBox="0 0 48 48"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <defs>
        <linearGradient id={key} x1="0" y1="0" x2="0.85" y2="1">
          <stop stopColor={tint[0]} />
          <stop offset="1" stopColor={tint[1]} />
        </linearGradient>
      </defs>
      <ellipse cx="24" cy="43" rx="18" ry="2.15" fill="#203876" opacity=".1" />
      {id === 'rent' ? (
        <>
          <path d="M32 16V7h5v14" fill="#5f70ac" />
          <path d="M7 20L23.5 7 41 21v18q0 3-3 3H10q-3 0-3-3Z" fill="#b7d2fc" />
          <path d="M7 22L23 9l12 11v22H10q-3 0-3-3Z" fill="#dfedff" />
          <path d="M3 20L20 5q3-2.6 6 0l19 15q1 4-3 5L23 10 6 25q-5-1-3-5" fill={fill} />
          <path d="M14 42V31a5 5 0 0110 0v11" fill="#3756ad" />
          <path d="M28 25h7v8h-7z" fill="#71a0e8" stroke="#fff" strokeWidth="1.5" />
          <circle cx="20.6" cy="35" r="1" fill="#ffe27a" />
          <circle cx="23" cy="19" r="2.8" fill="#8caff0" stroke="#fff" strokeWidth="1.3" />
        </>
      ) : id === 'dining' ? (
        <>
          <path d="M13 26L39 4M20 25L45 9" stroke="#9f5d32" strokeWidth="2.7" />
          <path d="M18 19C20 14 12 13 15 7M10 20C12 16 6 16 8 12" stroke="#a9b8c9" strokeWidth="2.5" />
          <ellipse cx="24" cy="24" rx="21" ry="6" fill="#fff0cf" />
          <ellipse cx="24" cy="24" rx="19" ry="4.2" fill="#ea9849" />
          <path d="M9 25q5-8 11-2t11-1 8 3M15 26q3-5 10-1" stroke="#ffdf85" strokeWidth="3" />
          <ellipse cx="30" cy="23" rx="6" ry="4.5" fill="#fffceb" />
          <circle cx="30" cy="23" r="2.9" fill="#ffa61f" />
          <path d="M11 24l3-4 2 4m3 2l4-3" stroke="#39a96a" strokeWidth="3" />
          <rect x="16" y="38" width="16" height="5" rx="2" fill="#c64926" />
          <path d="M3 24c5 5 37 5 42 0-5 23-37 23-42 0" fill={fill} />
          <path d="M11 30l4 5" stroke="#ffd491" strokeWidth="2.5" />
        </>
      ) : id === 'health' ? (
        <>
          <rect x="16" y="6" width="16" height="13" rx="4" stroke="#167671" strokeWidth="4" />
          <rect x="3" y="14" width="42" height="27" rx="6" fill="#007a75" />
          <rect x="3" y="12" width="38" height="28" rx="6" fill={fill} />
          <path d="M8 16h8" stroke="#bafdef" strokeWidth="2.6" />
          <path d="M22 20v13M15.5 26.5h13" stroke="white" strokeWidth="5" strokeLinecap="butt" />
        </>
      ) : id === 'groceries' ? (
        <>
          <path d="M15 28L9 10Q8 1 15 3q4 1 6 18" fill="#dc8c36" />
          <path d="M11 10l4-3m-2 9l4-3" stroke="#ffe7b1" strokeWidth="2.5" />
          <path d="M25 24Q15 11 23 6q6-1 7 10 6-15 11-9 4 10-16 17Z" fill="#329f60" />
          <path d="M28 21l8-9" stroke="#89d36e" strokeWidth="2" />
          <circle cx="21" cy="18" r="6" fill="#ef553e" />
          <path d="M35 28q-7-12 4-14 8 3-4 14" fill="#7bc55a" />
          <path d="M6 18l34 1-1.5 24H10Z" fill={fill} />
          <path d="M6 18l5 2 4-2 6 2 5-2 6 2 8-1-3 5H7Z" fill="#ffe1a1" />
          <path d="M33 19l7 1-1.5 23H33Z" fill="#bd7735" opacity=".6" />
          <path d="M14 26q0 15 13 6l1-6" stroke="#fff4cf" strokeWidth="2.5" />
        </>
      ) : id === 'clothing' ? (
        <>
          <path
            d="M15 6Q24 11 33 6l12 9q2 2-1 5l-5 6-5-3 1 17q-10 5-23 1l1-18-5 3-6-8q-1-2 2-4Z"
            fill={fill}
          />
          <path d="M18 7Q24 17 30 7" stroke="#e3d6ff" strokeWidth="3" />
          <path d="M34 23l-1-7-3 24 5-1Z" fill="#6330bf" opacity=".35" />
          <path d="M9 13l5-4M16 38h10" stroke="#d6c5ff" strokeWidth="2" opacity=".6" />
        </>
      ) : (
        <>
          <path d="M29 24q6-1 6 4v6q0 7 6 4 2-1 1-6V16l-6-7" stroke="#495773" strokeWidth="3.2" />
          <path d="M42 22q-8-3-2-9" fill="#344762" />
          <rect x="7" y="5" width="25" height="37" rx="4" fill={fill} />
          <rect x="11" y="9" width="17" height="12" rx="2" fill="#eef6ff" />
          <path d="M13 19l9-9h4l-9 9" fill="#c1daef" />
          <path d="M19 25q-8 9 0 10 8-1 0-10" fill="#fff2c6" />
          <rect x="4" y="39" width="31" height="4" rx="2" fill="#374769" />
        </>
      )}
    </svg>
  )
}
