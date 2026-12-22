import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile, mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import EmbeddedPostgres from 'embedded-postgres'
import { seed, samples, Sample } from '../lib/contracts'
import { connect, load, publish, rollback, example } from '../lib/server/store'
import { replaceFund } from '../lib/server/adapters'
test(
  'D01 D02 D03 D05 D09 D10 • isolated Postgres boot, replay, parity, contention and withdrawal',
  { timeout: 75000 },
  async () => {
    const port = 20000 + Math.floor(Math.random() * 20000)
    const password = crypto.randomUUID()
    const pg = new EmbeddedPostgres({
      databaseDir: join(await mkdtemp(join(tmpdir(), 'exposure-')), 'db'),
      persistent: false,
      autoRehydrateSymlinks: true,
      port,
      user: 'postgres',
      password,
      onLog: () => {},
    })
    await pg.initialise()
    await pg.start()
    const db = connect('postgres://postgres:' + password + '@127.0.0.1:' + port + '/postgres')
    try {
      const migration = await readFile('db/migrations/001.sql', 'utf8')
      await db.unsafe(migration)
      await db.unsafe(migration)
      assert.equal(await publish(db, seed, null), 'published')
      assert.equal(await publish(db, seed, null), 'unchanged')
      assert.deepEqual(await load(db, seed.id), seed)
      const candidate = (value: string, id: string) => ({
        ...replaceFund(
          seed,
          'voo',
          { period: '2025-12-31', values: { amzn: value, msft: seed.weights[1].pct } },
          '0000036405-26-000099',
          '2026-03-05',
          '2026-03-07',
        ),
        id,
      })
      const x = candidate('4', 'revised-a'),
        y = candidate('4.1', 'revised-b')
      const head = async () => (await db`select current_id from publication_pointer`)[0].current_id
      await assert.rejects(
        db.begin(async (sql) => {
          await sql`insert into runs(id,status) values(${crypto.randomUUID()},'staged')`
          throw Error('interrupted')
        }),
      )
      assert.equal(await head(), seed.id)
      assert.deepEqual((await Promise.all([publish(db, x, seed.id), publish(db, y, seed.id)])).sort(), [
        'conflict',
        'published',
      ])
      const winner = (await load(db, await head()))!
      assert.equal(await publish(db, winner, seed.id), 'unchanged')
      for (const b of [seed, winner]) {
        const rows = await db`select * from public_results where edition=${b.id}`
        assert.equal(rows.length, 9)
        for (const row of rows)
          assert.deepEqual(
            row.result,
            JSON.parse(
              JSON.stringify(
                example(b, samples[row.sample as Sample], b.events.find((e) => e.id === row.event)!.key),
              ),
            ),
          )
      }
      assert.equal((await db`select * from editions`).length, 2)
      await rollback(db, winner.id)
      assert.equal(await head(), seed.id)
      assert.equal(
        (await db`select state from publication_notices where id=${winner.id}`)[0].state,
        'Withdrawn',
      )
      assert.deepEqual(await load(db, winner.id), winner)
    } finally {
      await db.end()
      await pg.stop()
    }
  },
)
