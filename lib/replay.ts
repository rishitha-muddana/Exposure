import { D } from './engine'
export function replay(previous = '4.00', incoming = '4.10') {
  const balance = new D('10000')
  const apply = (v: string) => balance.mul(v).div(100)
  return {
    before: apply(previous),
    after: apply(incoming),
    changed: Number(!apply(previous).eq(apply(incoming))),
    unrelated: apply('2.00'),
  }
}
