# Spin & Win pop-up ("Spin into 2027")

A drop-in Bluehost prize-wheel pop-up. It's one dependency-free script, and its styles are isolated in a Shadow DOM, so it looks the same on any page (this site, WordPress, a landing page).
The offers, odds, terms and claim links come from the *Spin into 2027* baseline page.

**Brand:** built on the *2027 Bluehost Design System* tokens: Poppins 400/500/600 and palette colors only, with text/primary #041D33, text/body #0C4A9C and Blue 800 #196BDE. The stage uses the dark hero gradient #0C4A9C → #041D33. Buttons are 52px tall with radius 10 and Medium 14 Title Case, in the Orange promo style #FFD662 / #0D0349. Spacing follows the golden-ratio scale. Gold appears only as small accents: the pointer, the top-prize slice and the promo button.

Try it: `public/spin-and-win/demo.html` (served at `/spin-and-win/demo.html`).

## Add it to a page

```html
<script src="/spin-and-win/bh-spin-popup.js" defer
        data-trigger="delay,exit"
        data-delay="8"
        data-scroll="45"
        data-launcher="true"
        data-snooze-days="3"></script>
```

| Attribute | Default | What it does |
| --- | --- | --- |
| `data-trigger` | `delay,exit` | Any of `delay`, `exit` (exit intent), `scroll`, `manual` (only opens on click / API) |
| `data-delay` | `8` | Seconds before the `delay` trigger opens it |
| `data-scroll` | `45` | Percentage of the page scrolled for the `scroll` trigger |
| `data-launcher` | `true` | Floating "Spin to win" pill, bottom left (clear of the Blu chat on the right) |
| `data-snooze-days` | `3` | After someone closes it without spinning, automatic triggers wait this long |
| `data-storage-key` | `bh-spin-2027` | Change it for a new campaign, so everyone can spin again |

Open it from any element with `data-bh-spin-open`, or from code: `BHSpin.open()`, `BHSpin.close()`, `BHSpin.reset()` (testing).

## Changing offers or copy

Set the config before the script loads:

```html
<script>
  window.BHSpinConfig = {
    prizes: [ { id:'host', big:'70%', small:'Business hosting', win:'70% off Business hosting',
                c:'#F4C652', t:'#012957', odds:20, why:'…', term:'…', url:'https://…', code:'' }, … ],
    copy: { title: 'Every slice wins.', claim: 'Claim my offer' }
  };
</script>
```

`c` is the slice color and `t` is its text color. `odds` are relative weights. A non-empty `code` adds a copy-to-clipboard coupon button.

## Analytics

Each step fires a `bhspin` event on `window` (`detail.action`: `open`, `open_delay|exit|scroll|launcher|link|api`, `spin`, `win`, `claim`, `copy_code`, `close`; `detail.prize`: prize id). It also pushes the same step to `window.dataLayer` as `bh_spin_<action>`. Buttons carry the site's `data-element-*` attributes.

## How the spin works

- **The outcome is decided before the wheel moves.** A weighted pick with `crypto.getRandomValues` chooses the prize. The wheel then animates to a random point inside that slice, so it never lands on a line.
- **Motion:** a short wind-up, then a 5–9 turn coast on a casino-style ease-out. The wheel drifts just past the mark and creeps back, like a real wheel.
- **Physical pointer:** a spring-damper flapper bends against gold pegs at every slice edge and snaps back. Each peg plays a synthesized tick (Web Audio; no audio files), and phones vibrate as the wheel slows.
- **Drag or flick:** grab the wheel and throw it in either direction. The speed of the flick sets how far it spins.
- **Polish:** motion blur at speed, chasing rim lights, the winning slice lit while the rest dim, confetti, the prize number counting up, and a "ticket" result panel in the prize's own color.
- **Rules:** one spin per person (saved in `localStorage`). Reopening shows the same prize, and the launcher says "Your prize is waiting".
- **Accessibility:** a modal dialog with focus trap, Escape to close, and a live-region announcement of the result. Sound can be muted. With reduced motion, the spin is short and there's no confetti or blur.
