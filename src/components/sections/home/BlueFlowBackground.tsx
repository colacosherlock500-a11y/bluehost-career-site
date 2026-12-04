/*
 * Home hero background (Maria, Dec 2026: "a lighter tone of blue, closer to the Bluehost blue",
 * ref. smooth / liquid blue gradient loops). Soft colour fields in the Bluehost blues drift
 * slowly over a #196cdf base, with a gentle light sheen, so the gradient flows like liquid.
 * Only transforms animate (cheap to render); reduced motion keeps it still. See `.hero-flow`.
 */
export function BlueFlowBackground() {
  return (
    <div aria-hidden className="hero-flow-layers pointer-events-none absolute inset-0 overflow-hidden">
      <span className="hf-blob hf-1" />
      <span className="hf-blob hf-2" />
      <span className="hf-blob hf-3" />
      <span className="hf-blob hf-4" />
      <span className="hf-blob hf-5" />
      <span className="hf-sheen" />
    </div>
  )
}
