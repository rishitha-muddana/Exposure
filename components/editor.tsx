'use client'
import { useState } from 'react'
import { LockKeyhole, RotateCcw, ArrowRight, Check, ChartPie, Wallet } from 'lucide-react'
import {
  type Amounts,
  type Asset,
  type Cost,
  type Fund,
  categories,
  costIds,
  assetIds,
  funds,
  companies,
  blank,
  example,
  calculate,
  dollars,
  amount,
} from '@/lib/dashboard'
import { money, parseMoney } from '@/lib/engine'
import { Picture } from './pictograms'
import { useDesk } from './workspace'
export function invalid(v: string) {
  return !!v.trim() && parseMoney(v) === null
}
export function MoneyInput({
  label,
  value,
  change,
}: {
  label: string
  value: string
  change: (x: string) => void
}) {
  return (
    <span className={'moneyinput ' + (invalid(value) ? 'invalid' : '')}>
      <span>$</span>
      <input
        aria-label={label}
        inputMode="decimal"
        autoComplete="off"
        spellCheck={false}
        value={value}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => change(e.target.value)}
        aria-invalid={invalid(value)}
        maxLength={18}
        placeholder="0"
      />
    </span>
  )
}
export function Editor({ done }: { done: () => void }) {
  const { amounts, b, apply } = useDesk()
  const [draft, edit] = useState(amounts)
  const ok = !Object.values(draft).some(invalid)
  const preview = ok ? calculate(draft, b.annual) : null
  function save() {
    if (!ok) return
    apply(
      Object.fromEntries(
        Object.entries(draft).map(([key, raw]) => [key, dollars(raw).toString()]),
      ) as Amounts,
    )
    done()
  }
  function input(id: Asset | Cost) {
    const isCost = id in categories
    const name = isCost
      ? categories[id as Cost][0]
      : id === 'other'
        ? 'Other holdings'
        : id.toUpperCase()
    return (
      <label key={id} className="field">
        {isCost && <Picture id={id as Cost} />}
        <span>
          <b>{name}</b>
          {!isCost && (
            <small>
              {id === 'other'
                ? 'Amount only'
                : id in funds
                  ? funds[id as Fund].title.replace('Vanguard ', '')
                  : companies[id as keyof typeof companies].name + ' · direct'}
            </small>
          )}
        </span>
        <MoneyInput label={name} value={draft[id]} change={(v) => edit({ ...draft, [id]: v })} />
      </label>
    )
  }
  return (
    <form
      autoComplete="off"
      onSubmit={(e) => {
        e.preventDefault()
        save()
      }}
    >
      <div className="sheetbody">
        <p className="privacy">
          <LockKeyhole />
          Your entries stay in this tab and clear on reload.
        </p>
        <div className="between resetline">
          <button className="textlink" type="button" onClick={() => edit(blank)}>
            Start blank
          </button>
          <button className="textlink" type="button" onClick={() => edit(example)}>
            <RotateCcw />
            Reset amounts
          </button>
        </div>
        <div className="editorgrid">
          <section>
            <h3>
              <Wallet /> Monthly expenses
            </h3>
            <p>San Francisco spending in August 2025.</p>
            {costIds.map(input)}
            <div className="editorNote">
              <b>What is exposure?</b>
              <p>
                A fund owns shares on your behalf. If 8% of a $1,000 fund is in one stock, $80 is tied to
                that company. Those $80 are already part of the $1,000.
              </p>
            </div>
          </section>
          <section>
            <h3>
              <ChartPie /> Investments
            </h3>
            <p>Dec 18 market values in USD. Enter direct shares separately.</p>
            {assetIds.map(input)}
          </section>
        </div>
      </div>
      <div className="sheetfoot">
        {preview ? (
          <div className="preview" aria-live="polite">
            <span>
              <small>Cost per {preview.period}</small>
              <b>
                {amount(preview.spending)} <ArrowRight /> {amount(preview.revised)}
              </b>
            </span>
            <span>
              <small>Portfolio value</small>
              <b>{money(preview.total)}</b>
            </span>
          </div>
        ) : (
          <p className="bad" role="alert">
            Enter $0 to $100,000,000 with up to two decimal places.
          </p>
        )}
        <button className="button primary" disabled={!ok}>
          <Check />
          Apply changes
        </button>
      </div>
    </form>
  )
}
