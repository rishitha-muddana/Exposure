import { writeFile } from 'node:fs/promises'
import { fetchPress } from '../lib/server/press'
// Saves the current headlines beside the static site, which has no server to fetch them.
async function main() {
  const news = await fetchPress()
  await writeFile('public/stories.json', JSON.stringify(news))
  console.log(`Saved ${news.items.length} headlines from ${news.available} of ${news.total} feeds.`)
}
void main()
