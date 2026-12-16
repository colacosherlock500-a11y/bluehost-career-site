/*!
 * Bluehost "Spin into 2027" — spin & win pop-up
 * Drop-in, dependency-free, style-isolated (Shadow DOM). Works on any page.
 *
 *   <script src="/spin-and-win/bh-spin-popup.js" defer
 *           data-trigger="delay,exit"  data-delay="8"  data-scroll="45"
 *           data-launcher="true"  data-snooze-days="3"></script>
 *
 * Open from anything:  <button data-bh-spin-open>Spin to win</button>  or  BHSpin.open()
 * API:  BHSpin.open() · BHSpin.close() · BHSpin.reset()
 * Events: window "bhspin" CustomEvent {detail:{action, prize}} + window.dataLayer push.
 * Override offers/copy before the script loads:  window.BHSpinConfig = { prizes:[...], ... }
 */
(() => {
  'use strict';
  if (window.BHSpin) return;

  /* ---------------------------------------------------------------- config */
  const script = document.currentScript || document.querySelector('script[src*="bh-spin-popup"]');
  const ds = (script && script.dataset) || {};
  const user = window.BHSpinConfig || {};

  // Offers, odds, terms and links from "Spin into 2027" (baseline page).
  const PRIZES = user.prizes || [
    { id: 'host',  big: '70%',      small: 'Business hosting', win: '70% off Business hosting',            c: '#F4C652', t: '#041D33', odds: 20, why: 'Your business online, protected and backed by real people on the phone.', term: '36-month term. Percentage is off the regular renewal price.', url: 'https://www.bluehost.com/api/v1.0/cart/packages/wpBusiness?term=3y', code: '' },
    { id: 'vps',   big: '40%',      small: 'VPS hosting',      win: '40% off VPS NVMe 4',                  c: '#0C4A9C', t: '#FFFFFF', odds: 15, why: 'Full control of your own server, so your apps and agents never wait in line.', term: '24-month term, NVMe 4 plan. Percentage is off the regular renewal price.', url: 'https://www.bluehost.com/api/v1.0/cart/packages/vpsNvme4?term=2y', code: '' },
    { id: 'aap',   big: '30 days',  small: 'All-Access free',  win: '30 days of AI All-Access, free',      c: '#FFFFFF', t: '#041D33', odds: 15, why: 'Four AI models, one login, one bill. More hours back in your week.', term: 'One seat for 30 days, then renews monthly at the regular price unless you cancel. Premium usage limits apply.', url: 'https://www.bluehost.com/all-access', code: '' },
    { id: 'ai',    big: '50%',      small: 'AI Builder',       win: '50% off your first month of AI Builder', c: '#196BDE', t: '#FFFFFF', odds: 10, why: 'Describe the business you want. See it on screen in minutes.', term: 'First month of any paid AI Builder plan, then renews at the regular price.', url: 'https://www.bluehost.com/ai-builder', code: '' },
    { id: 'com',   big: '60%',      small: '.com domain',      win: '60% off a .com domain',               c: '#29C9E0', t: '#041D33', odds: 15, why: 'Get the name your customers will remember, before someone else does.', term: 'First year of one new .com. Percentage is off the regular renewal price. Premium names excluded.', url: 'https://www.bluehost.com/domains', code: '' },
    { id: 'mail',  big: '3 months', small: 'Pro email free',   win: '3 months of Professional Email, free', c: '#012957', t: '#FFFFFF', odds: 5,  why: 'you@yourbusiness.com. Look established from the first hello.', term: 'One mailbox for 3 months, then renews at the regular price unless you cancel.', url: 'https://www.bluehost.com/professional-email', code: '' },
    { id: 'yoast', big: '30 days',  small: 'Yoast AI+ free',   win: '30 days of Yoast SEO AI+, free',      c: '#BADEFA', t: '#041D33', odds: 15, why: 'Help people find you on search engines and in AI answers.', term: 'With a new hosting plan. Renews at the regular price after 30 days unless you cancel.', url: 'https://www.bluehost.com/pricing', code: '' },
    { id: 'shop',  big: '55%',      small: 'Online store',     win: '55% off eCommerce Essentials',        c: '#519AF2', t: '#041D33', odds: 5,  why: 'Open your store, take orders and sell while you sleep.', term: '36-month term. Percentage is off the regular renewal price.', url: 'https://www.bluehost.com/api/v1.0/cart/packages/wpCreatorHosting?term=3y', code: '' },
  ];
  const COPY = Object.assign({
    eyebrow: 'Spin into 2027',
    title: 'Every slice {wins}',   // {…} = the one highlighted key phrase
    sub: 'Eight offers for your next big move. Spin once and the prize is yours.',
    spin: 'Spin the Wheel',
    spinning: 'Good Luck…',
    hint: 'Tip: you can also grab the wheel and flick it.',
    won: 'You won',
    claim: 'Claim My Offer',
    later: 'Maybe Later',
    odds: 'See prizes and odds',
    launcher: 'Spin to Win',
    launcherWon: 'Claim Your Prize',
    rules: "One spin per person. New customers only. No purchase needed to spin. Slices look equal in size but the odds differ, as shown above. Offers can't be combined with other sales. Plans renew at the regular price unless you cancel.",
  }, user.copy || {});

  const list = (v, d) => String(v == null ? d : v).split(',').map(s => s.trim()).filter(Boolean);
  const CFG = {
    triggers: list(user.trigger || ds.trigger, 'delay,exit'),   // delay | exit | scroll | manual
    delay: +(user.delay ?? ds.delay ?? 8) * 1000,
    scroll: +(user.scroll ?? ds.scroll ?? 45),
    launcher: String(user.launcher ?? ds.launcher ?? 'true') !== 'false',
    snoozeDays: +(user.snoozeDays ?? ds.snoozeDays ?? 3),
    key: user.storageKey || ds.storageKey || 'bh-spin-2027',
  };

  /* --------------------------------------------------------------- helpers */
  const TAU = Math.PI * 2;
  const N = PRIZES.length;
  const SEG = TAU / N;
  const mod = (a, n) => ((a % n) + n) % n;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
    del(k) { try { localStorage.removeItem(k); } catch { /* noop */ } },
  };
  const track = (action, prize) => {
    const detail = { action, prize: prize ? prize.id : undefined };
    window.dispatchEvent(new CustomEvent('bhspin', { detail }));
    (window.dataLayer = window.dataLayer || []).push({ event: 'bh_spin_' + action, bh_spin_prize: detail.prize });
  };

  // Fair, weighted pick with a crypto RNG — the outcome is decided before the wheel moves.
  function pickPrize() {
    const total = PRIZES.reduce((s, p) => s + p.odds, 0);
    const u = new Uint32Array(1);
    crypto.getRandomValues(u);
    let r = (u[0] / 4294967296) * total;
    for (let i = 0; i < N; i++) { r -= PRIZES[i].odds; if (r < 0) return i; }
    return 0;
  }

  // CSS-style cubic-bezier easing (Newton–Raphson + bisection fallback).
  function bezier(x1, y1, x2, y2) {
    const A = (a, b) => 1 - 3 * b + 3 * a, B = (a, b) => 3 * b - 6 * a, C = a => 3 * a;
    const calc = (t, a, b) => ((A(a, b) * t + B(a, b)) * t + C(a)) * t;
    const slope = (t, a, b) => 3 * A(a, b) * t * t + 2 * B(a, b) * t + C(a);
    return x => {
      if (x <= 0) return 0; if (x >= 1) return 1;
      let t = x;
      for (let i = 0; i < 8; i++) {
        const s = slope(t, x1, x2);
        if (Math.abs(s) < 1e-6) break;
        const e = calc(t, x1, x2) - x;
        if (Math.abs(e) < 1e-6) return calc(t, y1, y2);
        t -= e / s;
      }
      let lo = 0, hi = 1; t = x;
      for (let i = 0; i < 30; i++) { const v = calc(t, x1, x2); if (Math.abs(v - x) < 1e-6) break; v < x ? (lo = t) : (hi = t); t = (lo + hi) / 2; }
      return calc(t, y1, y2);
    };
  }
  const EASE_SPIN = bezier(0.16, 0.0, 0.04, 1);   // gentle push-off, long casino-style coast
  const EASE_FLICK = bezier(0.1, 0.42, 0.04, 1);  // already moving when let go
  const easeInOut = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeOutBack = t => { const c = 1.7; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };

  /* ----------------------------------------------------------------- audio */
  const sound = {
    ctx: null, noise: null, muted: !!store.get(CFG.key + '-muted'),
    init() {
      if (this.ctx) { this.ctx.state === 'suspended' && this.ctx.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      this.ctx = new AC();
      const len = Math.floor(this.ctx.sampleRate * 0.03);
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 6);
    },
    tick(speed) {
      if (this.muted || !this.ctx) return;
      const c = this.ctx, t = c.currentTime;
      const src = c.createBufferSource(); src.buffer = this.noise;
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 3.2;
      bp.frequency.value = 2100 + Math.random() * 500 + Math.min(speed, 1) * 700;
      const g = c.createGain(); g.gain.value = 0.55;
      src.connect(bp).connect(g).connect(c.destination); src.start(t);
    },
    chime() {
      if (this.muted || !this.ctx) return;
      const c = this.ctx, t0 = c.currentTime + 0.02;
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
        const o = c.createOscillator(), g = c.createGain();
        o.type = i < 4 ? 'triangle' : 'sine'; o.frequency.value = f;
        const t = t0 + i * 0.085;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, t + (i === 4 ? 1.2 : 0.5));
        o.connect(g).connect(c.destination); o.start(t); o.stop(t + 1.3);
      });
    },
  };
  const buzz = ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch { /* noop */ } };

  /* ------------------------------------------------------------ fonts/host */
  if (!document.querySelector('link[href*="family=Poppins"]')) {
    const l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600&display=swap';
    document.head.appendChild(l);
  }
  const host = document.createElement('div');
  host.id = 'bh-spin-popup';
  const root = host.attachShadow({ mode: 'open' });

  /* ------------------------------------------------------------------- CSS */
  const css = `
:host{all:initial}
*{box-sizing:border-box;min-width:0}
/* 2027 Bluehost Design System tokens */
.x{--blue-1100:#041D33;--blue-1000:#012957;--blue-900:#0C4A9C;--blue-800:#196BDE;--blue-700:#3782E7;--blue-600:#519AF2;--blue-500:#6EB3FC;--blue-400:#84C1FC;--blue-200:#BADEFA;--blue-100:#DBF1FC;--blue-0:#F0FAFF;
  --aqua-600:#29C9E0;--aqua-500:#60D7EB;--gold-500:#FFD662;--night-200:#DCE1EA;
  --text-primary:var(--blue-1100);--text-body:var(--blue-900);--text-link:var(--blue-800);
  --grad-hero-dark:linear-gradient(135deg,#0C4A9C 0%,#041D33 100%);
  --grad-blue-glow:radial-gradient(circle,rgba(65,157,242,.55) 0%,rgba(65,157,242,0) 70%);
  --grad-sky-glow:radial-gradient(circle,rgba(103,174,222,.6) 0%,rgba(96,181,238,0) 70%);
  --shadow-floating:0 8px 20px rgba(4,29,51,.25);--shadow-orange-btn:0 3.29px 6.59px rgba(13,3,73,.15);
  --s4:4px;--s6:6px;--s10:10px;--s16:16px;--s26:26px;--s42:42px;--s68:68px;
  font-family:'Poppins',system-ui,-apple-system,'Segoe UI',sans-serif;font-size:16px;line-height:26px;letter-spacing:0;color:var(--text-primary);-webkit-font-smoothing:antialiased}
button{font:inherit;cursor:pointer;letter-spacing:0}
:focus-visible{outline:3px solid var(--blue-500);outline-offset:3px}
[hidden]{display:none!important}
h2,p{margin:0}

/* launcher pill */
.launch{position:fixed;left:var(--s16);bottom:var(--s26);z-index:2147482000;display:flex;align-items:center;gap:var(--s10);min-height:52px;padding:var(--s6) var(--s26) var(--s6) var(--s6);border:0;border-radius:999px;
  background:var(--grad-hero-dark);color:#fff;font-weight:500;font-size:14px;line-height:21px;box-shadow:var(--shadow-floating),0 0 0 1px rgba(186,222,250,.3) inset;
  transform:translateY(140%);opacity:0;transition:transform .6s cubic-bezier(.3,1.5,.5,1),opacity .4s}
.launch.on{transform:none;opacity:1}
.launch:hover .mini{transform:rotate(200deg)}
.mini{width:40px;height:40px;border-radius:50%;flex:none;transition:transform 1.1s cubic-bezier(.2,.9,.2,1);
  background:conic-gradient(#F4C652 0 45deg,#0C4A9C 0 90deg,#fff 0 135deg,#196BDE 0 180deg,#29C9E0 0 225deg,#012957 0 270deg,#BADEFA 0 315deg,#519AF2 0);
  box-shadow:0 0 0 3px #fff,0 0 0 5px rgba(4,29,51,.6)}
.launch .dot{position:absolute;top:var(--s4);left:36px;width:12px;height:12px;border-radius:50%;background:var(--aqua-600);box-shadow:0 0 0 3px var(--blue-1100);animation:ping 2s infinite}
@keyframes ping{0%{box-shadow:0 0 0 3px #041D33,0 0 0 3px rgba(41,201,224,.7)}80%,100%{box-shadow:0 0 0 3px #041D33,0 0 0 16px rgba(41,201,224,0)}}

/* overlay + card (large panel: radius 26) */
.ov{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;padding:var(--s16);background:rgba(4,29,51,.74);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);
  opacity:0;visibility:hidden;transition:opacity .35s,visibility 0s .35s;overscroll-behavior:contain}
.ov.on{opacity:1;visibility:visible;transition:opacity .35s}
.card{position:relative;width:min(1062px,100%);max-height:calc(100dvh - 32px);display:grid;grid-template-columns:minmax(0,1.08fr) minmax(0,1fr);border-radius:26px;overflow:hidden;background:#fff;
  box-shadow:0 42px 110px -26px rgba(4,29,51,.65);transform:translateY(26px) scale(.94);opacity:0;transition:transform .7s cubic-bezier(.2,1.25,.3,1),opacity .4s}
.ov.on .card{transform:none;opacity:1}
.close{position:absolute;right:var(--s16);top:var(--s16);z-index:6;width:42px;height:42px;border-radius:50%;border:0;display:grid;place-items:center;background:#fff;color:var(--text-primary);
  box-shadow:var(--shadow-floating);transition:transform .25s}
.close:hover{transform:rotate(90deg)}
.mute{position:absolute;left:var(--s16);top:var(--s16);z-index:6;width:42px;height:42px;border-radius:10px;border:1px solid #E6F2FE;background:rgba(230,242,254,.25);color:#fff;display:grid;place-items:center}

/* stage: brand hero panel gradient + blue glow */
.stage{position:relative;overflow:hidden;display:grid;place-items:center;padding:var(--s68) var(--s26) var(--s42);background:var(--grad-hero-dark);isolation:isolate}
.beam{position:absolute;left:50%;top:50%;width:120%;aspect-ratio:1;transform:translate(-50%,-50%);background:var(--grad-blue-glow);z-index:-1;animation:breathe 6s ease-in-out infinite alternate}
@keyframes breathe{to{transform:translate(-50%,-50%) scale(1.12)}}
.sq{position:absolute;inset:0;z-index:-1;display:grid;grid-template-columns:repeat(12,1fr);gap:var(--s10);padding:var(--s16);align-content:center;opacity:.16;
  -webkit-mask:radial-gradient(circle at 50% 50%,transparent 30%,#000 75%);mask:radial-gradient(circle at 50% 50%,transparent 30%,#000 75%)}
.sq i{aspect-ratio:1;border-radius:10px;background:var(--blue-700)}.sq i:nth-child(7n){background:var(--aqua-600)}
.wheel{--s:min(460px,44vw,calc(100dvh - 140px));position:relative;width:var(--s);height:var(--s);touch-action:none;user-select:none;-webkit-user-select:none;cursor:grab;border-radius:50%}
.wheel.drag{cursor:grabbing}
.wheel::before{content:"";position:absolute;inset:-7%;border-radius:50%;background:var(--grad-sky-glow);opacity:0;transition:opacity .6s}
.wheel.hot::before{opacity:1;animation:halo 1s ease-in-out infinite alternate}
@keyframes halo{to{transform:scale(1.04)}}
.wheel canvas{position:absolute;inset:0;width:100%;height:100%;border-radius:50%;filter:drop-shadow(0 26px 42px rgba(4,29,51,.55))}
.ptr{position:absolute;left:50%;top:calc(var(--s)*-.035);width:calc(var(--s)*.12);height:calc(var(--s)*.16);margin-left:calc(var(--s)*-.06);transform-origin:50% 28%;z-index:3;pointer-events:none;filter:drop-shadow(0 6px 8px rgba(4,29,51,.5))}
.hub{position:absolute;left:50%;top:50%;z-index:2;width:calc(var(--s)*.25);height:calc(var(--s)*.25);transform:translate(-50%,-50%);border-radius:50%;border:0;padding:0;
  background:radial-gradient(circle at 35% 28%,#fff,#F0FAFF 55%,#DBF1FC);color:var(--blue-800);font-weight:600;font-size:calc(var(--s)*.052);
  box-shadow:0 0 0 calc(var(--s)*.014) var(--blue-800),0 0 0 calc(var(--s)*.026) var(--blue-1100),var(--shadow-floating);transition:transform .25s,box-shadow .25s}
.hub:hover:not(:disabled){transform:translate(-50%,-50%) scale(1.06)}
.hub:active:not(:disabled){transform:translate(-50%,-50%) scale(.96)}
.hub:disabled{cursor:default}
.hub.idle{animation:pulse 2.4s ease-in-out infinite}
@keyframes pulse{50%{box-shadow:0 0 0 calc(var(--s)*.014) #196BDE,0 0 0 calc(var(--s)*.026) #041D33,0 0 0 calc(var(--s)*.06) rgba(186,222,250,.28),0 8px 20px rgba(4,29,51,.25)}}
.hub span{display:block;line-height:1}
.hub small{display:block;font-size:max(10px,.42em);font-weight:500;margin-top:.35em;color:var(--text-body);text-transform:uppercase}
.fx{position:absolute;inset:0;z-index:5;pointer-events:none;width:100%;height:100%}

/* panel */
.panel{position:relative;display:flex;flex-direction:column;justify-content:center;padding:var(--s68) var(--s42) var(--s42);overflow:auto;transition:background .6s}
.stack{display:flex;flex-direction:column;gap:var(--s26)}
.head{display:flex;flex-direction:column;gap:var(--s16)}
.ey{display:inline-flex;align-items:center;gap:var(--s6);align-self:flex-start;padding:var(--s4) var(--s16);border-radius:999px;background:var(--blue-100);color:var(--blue-900);
  font-weight:600;font-size:16px;line-height:26px;text-transform:uppercase}
.ey i{width:10px;height:10px;border-radius:50%;background:var(--dot,var(--aqua-600));box-shadow:0 0 0 1px rgba(4,29,51,.2)}
.panel h2{font-size:42px;line-height:53px;font-weight:600;color:var(--text-primary);text-wrap:balance}
.hl{color:var(--blue-800);font-variant-numeric:tabular-nums}
.sub{font-size:16px;line-height:26px;color:var(--text-body)}
/* Orange (promo) button */
.cta{display:inline-flex;align-items:center;justify-content:center;gap:var(--s6);height:52px;padding:var(--s16) var(--s26);border:0;border-radius:10px;background:var(--gold-500);color:#0D0349;
  font-weight:500;font-size:14px;line-height:20px;text-decoration:none;box-shadow:var(--shadow-orange-btn);transition:transform .25s,box-shadow .25s,opacity .25s;align-self:flex-start}
.cta:hover{transform:translateY(-2px);box-shadow:0 8px 20px rgba(13,3,73,.18)}
.cta:disabled{opacity:.7;transform:none;cursor:default}
.cta svg{transition:transform .25s}.cta:hover svg{transform:translateX(3px)}
.actions{display:flex;flex-direction:column;gap:var(--s10)}
.hint{font-size:13px;line-height:21px;color:var(--text-body)}
.odds{border-top:1px solid var(--night-200);padding-top:var(--s16)}
.odds summary{cursor:pointer;color:var(--text-link);font-weight:600;font-size:16px;line-height:26px;list-style:none;display:flex;align-items:center;gap:var(--s6)}
.odds summary::-webkit-details-marker{display:none}
.odds summary::after{content:"";width:8px;height:8px;border:solid currentColor;border-width:0 2px 2px 0;transform:rotate(45deg) translateY(-3px);transition:transform .25s}
.odds[open] summary::after{transform:rotate(225deg) translateY(-2px)}
.odds ul{list-style:none;margin:var(--s10) 0 0;padding:0;display:grid;gap:var(--s6);font-size:13px;line-height:21px;color:var(--text-primary)}
.odds li{display:flex;align-items:center;gap:var(--s10)}
.odds li b{margin-left:auto;font-weight:600;font-variant-numeric:tabular-nums}
.odds li i{width:16px;height:16px;border-radius:4px;flex:none;box-shadow:inset 0 0 0 1px rgba(4,29,51,.25)}
.odds p{margin-top:var(--s10);color:var(--text-body);font-size:13px;line-height:21px}

/* result: light ticket on surface/alt with a perforated edge */
.panel.win{background:var(--blue-0)}
.panel.win::before{content:"";position:absolute;left:0;top:var(--s16);bottom:var(--s16);border-left:2px dashed var(--blue-200)}
.res .ey{background:#fff;box-shadow:inset 0 0 0 2px var(--blue-200)}
.res .term{font-size:13px;line-height:21px;color:var(--text-body)}
.res .code{display:flex;align-items:center;gap:var(--s10);flex-wrap:wrap;font-weight:500;color:var(--text-primary)}
.res .code button{border:2px dashed var(--blue-800);background:#fff;color:var(--blue-800);border-radius:10px;height:42px;padding:0 var(--s16);font-weight:600}
.link{background:none;border:0;padding:0;color:var(--text-link);font-weight:600;font-size:16px;line-height:26px;align-self:flex-start;display:inline-flex;gap:var(--s6)}
.link:hover{text-decoration:underline;text-underline-offset:4px}
.res .stack > *{animation:rise .7s cubic-bezier(.2,1.2,.3,1) both}
.res .stack > *:nth-child(2){animation-delay:.08s}.res .stack > *:nth-child(3){animation-delay:.16s}.res .stack > *:nth-child(4){animation-delay:.24s}.res .stack > *:nth-child(5){animation-delay:.32s}
@keyframes rise{from{opacity:0;transform:translateY(16px)}}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}

@media (max-width:820px){
  .ov{padding:0;place-items:end center}
  .card{grid-template-columns:1fr;border-radius:26px 26px 0 0;max-height:100dvh;overflow:auto;transform:translateY(42px)}
  .stage{padding:var(--s68) var(--s16) var(--s26)}
  .wheel{--s:min(88vw,50dvh,420px)}
  .panel{padding:var(--s26) var(--s16) var(--s42)}
  .stack{gap:var(--s16)}
  .head{gap:var(--s10)}
  .ey{font-size:13px;line-height:21px;font-weight:500}
  .panel h2{font-size:26px;line-height:33px}
  .panel.win::before{left:var(--s16);right:var(--s16);top:0;bottom:auto;border-left:0;border-top:2px dashed var(--blue-200)}
  .cta{align-self:stretch}
  .launch{left:var(--s16);bottom:var(--s16)}
}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition-duration:.01ms!important}}
`;

  /* ---------------------------------------------------------------- markup */
  const arrow = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const sndOn = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4Z" fill="currentColor"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  const sndOff = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4Z" fill="currentColor"/><path d="m17 9 5 6m0-6-5 6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fmt = s => esc(s).replace(/\{([^}]+)\}/, '<span class="hl">$1</span>').replace(/ (\S+)$/, '&nbsp;$1');
  const plain = s => String(s).replace(/[{}]/g, '');
  const totalOdds = PRIZES.reduce((s, p) => s + p.odds, 0);

  root.innerHTML = `<style>${css}</style>
<div class="x">
  <button class="launch" type="button" hidden data-element-location="floating" data-element-type="button" data-element-label="bh_spin_launcher">
    <span class="mini" aria-hidden="true"></span><span class="dot" aria-hidden="true"></span><span class="lt">${esc(COPY.launcher)}</span>
  </button>
  <div class="ov" role="presentation">
    <div class="card" role="dialog" aria-modal="true" aria-labelledby="bh-t" aria-describedby="bh-s">
      <button class="close" type="button" aria-label="Close" data-element-location="pop_up" data-element-type="button" data-element-label="bh_popup_close">
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>
      </button>
      <div class="stage">
        <div class="beam" aria-hidden="true"></div>
        <div class="sq" aria-hidden="true">${'<i></i>'.repeat(96)}</div>
        <button class="mute" type="button" aria-pressed="false" aria-label="Sound"></button>
        <div class="wheel" role="img" aria-label="Prize wheel with ${N} offers">
          <canvas aria-hidden="true"></canvas>
          <svg class="ptr" viewBox="0 0 60 80" aria-hidden="true">
            <defs><linearGradient id="pg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFE391"/><stop offset=".55" stop-color="#F4C652"/><stop offset="1" stop-color="#D4A53F"/></linearGradient></defs>
            <path d="M30 78 6 28a24 24 0 1 1 48 0L30 78Z" fill="url(#pg)" stroke="#041D33" stroke-width="3" stroke-linejoin="round"/>
            <circle cx="30" cy="24" r="9" fill="#041D33"/><circle cx="27" cy="21" r="3" fill="#fff" opacity=".55"/>
          </svg>
          <button class="hub idle" type="button" data-element-location="pop_up" data-element-type="button" data-element-label="bh_popup_hub_spin"><span>SPIN</span><small>to win</small></button>
        </div>
      </div>
      <div class="panel">
        <div class="intro">
          <div class="stack">
            <div class="head">
              <span class="ey"><i></i>${esc(COPY.eyebrow)}</span>
              <h2 id="bh-t">${fmt(COPY.title)}</h2>
              <p class="sub" id="bh-s">${fmt(COPY.sub)}</p>
            </div>
            <div class="actions">
              <button class="cta go" type="button" data-element-location="pop_up" data-element-type="button" data-element-label="bh_popup_spin">${esc(COPY.spin)} ${arrow}</button>
              <p class="hint">${fmt(COPY.hint)}</p>
            </div>
            <details class="odds"><summary data-element-location="pop_up" data-element-type="link" data-element-label="bh_popup_odds">${esc(COPY.odds)}</summary>
              <ul>${PRIZES.map(p => `<li><i style="background:${p.c}"></i>${esc(p.win)}<b>${Math.round((p.odds / totalOdds) * 100)}%</b></li>`).join('')}</ul>
              <p>${esc(COPY.rules)}</p>
            </details>
          </div>
        </div>
        <div class="res" hidden></div>
      </div>
      <canvas class="fx" aria-hidden="true"></canvas>
      <p class="sr" aria-live="assertive"></p>
    </div>
  </div>
</div>`;

  const $ = s => root.querySelector(s);
  const ui = {
    launch: $('.launch'), ov: $('.ov'), card: $('.card'), close: $('.close'), mute: $('.mute'),
    wheel: $('.wheel'), canvas: $('.wheel canvas'), ptr: $('.ptr'), hub: $('.hub'),
    panel: $('.panel'), intro: $('.intro'), res: $('.res'), go: $('.go'), fx: $('.fx'), live: $('.sr'),
  };
  const ctx = ui.canvas.getContext('2d');

  /* ------------------------------------------------------- wheel rendering */
  let size = 0, dpr = 1, tex = null;

  function renderTexture() {
    const rect = ui.wheel.getBoundingClientRect();
    if (!rect.width) return;
    size = rect.width; dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const px = Math.round(size * dpr);
    ui.canvas.width = ui.canvas.height = px;
    tex = document.createElement('canvas'); tex.width = tex.height = px;
    const g = tex.getContext('2d'), R = px / 2, Rs = R * 0.885;
    g.translate(R, R);

    // rim: deep navy with metallic sheen
    const rim = g.createLinearGradient(-R, -R, R, R);
    rim.addColorStop(0, '#0C4A9C'); rim.addColorStop(1, '#041D33');
    g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fillStyle = rim; g.fill();
    g.beginPath(); g.arc(0, 0, R * 0.995, 0, TAU); g.lineWidth = R * 0.012; g.strokeStyle = 'rgba(186,222,250,.35)'; g.stroke();
    g.beginPath(); g.arc(0, 0, Rs + R * 0.012, 0, TAU); g.lineWidth = R * 0.02; g.strokeStyle = '#BADEFA'; g.stroke();

    // slices
    for (let i = 0; i < N; i++) {
      const p = PRIZES[i], a0 = -Math.PI / 2 + i * SEG, a1 = a0 + SEG;
      g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, Rs, a0, a1); g.closePath();
      g.fillStyle = p.c; g.fill();
    }
    // depth shading: light from the centre, dark toward the rim
    const sh = g.createRadialGradient(0, 0, Rs * 0.15, 0, 0, Rs);
    sh.addColorStop(0, 'rgba(255,255,255,.22)'); sh.addColorStop(.55, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(1,41,87,.28)');
    g.beginPath(); g.arc(0, 0, Rs, 0, TAU); g.fillStyle = sh; g.fill();
    // separators
    g.lineWidth = Math.max(1.5, R * 0.008); g.strokeStyle = 'rgba(255,255,255,.75)';
    for (let i = 0; i < N; i++) {
      const a = -Math.PI / 2 + i * SEG;
      g.beginPath(); g.moveTo(Math.cos(a) * R * 0.2, Math.sin(a) * R * 0.2); g.lineTo(Math.cos(a) * Rs, Math.sin(a) * Rs); g.stroke();
    }
    // labels
    const fit = (txt, weight, px0, maxW) => {
      let s = px0;
      do { g.font = `${weight} ${s}px Poppins, system-ui, sans-serif`; s -= 1; } while (g.measureText(txt).width > maxW && s > 6);
    };
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i < N; i++) {
      const p = PRIZES[i], mid = -Math.PI / 2 + (i + 0.5) * SEG;
      g.save(); g.rotate(mid + Math.PI / 2); g.fillStyle = p.t;
      const chord = r => 2 * r * Math.sin(SEG / 2) * 0.78;
      const rb = Rs * 0.73;
      fit(p.big, 600, Math.round(R * 0.15), chord(rb));
      g.save(); g.translate(0, -rb); g.fillText(p.big, 0, 0); g.restore();
      const words = p.small.split(' ');
      const lines = words.length > 1 ? [words.slice(0, Math.ceil(words.length / 2)).join(' '), words.slice(Math.ceil(words.length / 2)).join(' ')] : [p.small];
      lines.forEach((ln, k) => {
        const r = Rs * (0.53 - k * 0.11);
        fit(ln, 600, Math.round(R * 0.062), chord(r));
        g.globalAlpha = 0.92; g.fillText(ln, 0, -r); g.globalAlpha = 1;
      });
      g.restore();
    }
    // pegs on the rim at each slice boundary (what the flapper clicks against)
    for (let i = 0; i < N; i++) {
      const a = -Math.PI / 2 + i * SEG, r = R * 0.945, x = Math.cos(a) * r, y = Math.sin(a) * r;
      const pg = g.createRadialGradient(x - R * 0.008, y - R * 0.008, 0, x, y, R * 0.03);
      pg.addColorStop(0, '#FFFFFF'); pg.addColorStop(.45, '#BADEFA'); pg.addColorStop(1, '#519AF2');
      g.beginPath(); g.arc(x, y, R * 0.026, 0, TAU); g.fillStyle = pg; g.fill();
    }
    // inner hub well
    g.beginPath(); g.arc(0, 0, R * 0.2, 0, TAU); g.fillStyle = 'rgba(1,41,87,.35)'; g.fill();
    draw(performance.now());
  }

  // bulbs: two between each pair of pegs; positions rotate with the wheel
  const BULBS = [];
  for (let i = 0; i < N; i++) for (let k = 1; k <= 2; k++) BULBS.push((i + k / 3) * SEG);

  const S = { rot: 0, vel: 0, flap: 0, flapV: 0, mode: 'idle', winner: -1, winT: 0, lastPeg: 0 };

  function draw(now) {
    if (!tex) return;
    const W = ui.canvas.width, R = W / 2;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, W);
    ctx.translate(R, R);

    // motion blur: several translucent copies across this frame's sweep
    const sweep = Math.abs(S.vel) / 60;            // rad per frame at 60fps
    const samples = reduced() ? 1 : clamp(Math.ceil(sweep / 0.018), 1, 7);
    for (let s = 0; s < samples; s++) {
      ctx.save();
      ctx.rotate(S.rot - Math.sign(S.vel) * sweep * (s / samples) * 1.4);
      ctx.globalAlpha = s === 0 ? 1 : 0.5 / samples * (samples - s) / samples * 2;
      ctx.drawImage(tex, -R, -R);
      ctx.restore();
    }
    ctx.globalAlpha = 1;

    ctx.save(); ctx.rotate(S.rot);
    // winner spotlight: dim the losers, glow the winner
    if (S.winner >= 0) {
      const k = clamp((now - S.winT) / 500, 0, 1), Rs = R * 0.885;
      for (let i = 0; i < N; i++) {
        if (i === S.winner) continue;
        const a0 = -Math.PI / 2 + i * SEG;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, Rs, a0, a0 + SEG); ctx.closePath();
        ctx.fillStyle = `rgba(4,29,51,${0.58 * k})`; ctx.fill();
      }
      const a0 = -Math.PI / 2 + S.winner * SEG, pulse = 0.5 + 0.5 * Math.sin(now / 160);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, Rs, a0, a0 + SEG); ctx.closePath();
      ctx.lineWidth = R * (0.018 + 0.01 * pulse); ctx.strokeStyle = `rgba(255,255,255,${k})`; ctx.lineJoin = 'round'; ctx.stroke();
    }
    // bulbs
    const t = now / 1000, br = R * 0.022, rr = R * 0.945;
    BULBS.forEach((a, j) => {
      let on;
      if (S.mode === 'won') on = ((Math.floor(t * 6) + j) % 2) ? 1 : 0.25;
      else if (S.mode === 'spin') on = Math.sin(t * 22 - j * 0.9) > 0.2 ? 1 : 0.22;
      else on = 0.3 + 0.7 * Math.max(0, Math.sin(t * 3.2 - j * 0.55));
      const x = Math.cos(a - Math.PI / 2) * rr, y = Math.sin(a - Math.PI / 2) * rr;
      const col = S.mode === 'won' && j % 2 ? '255,255,255' : (j % 3 === 0 ? '96,215,235' : '255,255,255');
      const gl = ctx.createRadialGradient(x, y, 0, x, y, br * 2.6);
      gl.addColorStop(0, `rgba(${col},${0.85 * on})`); gl.addColorStop(1, `rgba(${col},0)`);
      ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(x, y, br * 2.6, 0, TAU); ctx.fill();
      ctx.fillStyle = `rgba(${col},${0.35 + 0.65 * on})`; ctx.beginPath(); ctx.arc(x, y, br, 0, TAU); ctx.fill();
    });
    ctx.restore();
  }

  /* --------------------------------------------- physics: flapper + ticks */
  const FLAP_MAX = 0.55;        // rad the pointer can be bent by a peg
  const CONTACT = SEG * 0.16;   // angular reach of the pointer tip
  function stepFlapper(dt) {
    // nearest peg relative to the pointer (top = 0)
    const dir = Math.sign(S.vel) || 0;
    let push = 0;
    if (dir) {
      // pegs sit at multiples of SEG; one is under the pointer whenever rot ≡ 0 (mod SEG)
      const rel = mod(S.rot, SEG);
      const d = rel > SEG / 2 ? rel - SEG : rel; // signed distance of the nearest peg
      const along = d * dir;                     // < 0: peg still approaching in the travel direction
      if (along < 0 && along > -CONTACT) push = -dir * FLAP_MAX * (1 + along / CONTACT); // tip bends with the peg, then snaps free
    }
    // spring-damper, with the peg as a hard constraint
    const k = 900, c = 26;
    S.flapV += (-k * S.flap - c * S.flapV) * dt;
    S.flap += S.flapV * dt;
    if (push && Math.sign(push) === Math.sign(push - S.flap) && Math.abs(push) > Math.abs(S.flap)) { S.flap = push; S.flapV = 0; }
    S.flap = clamp(S.flap, -FLAP_MAX * 1.3, FLAP_MAX * 1.3);
    ui.ptr.style.transform = `rotate(${S.flap}rad)`;

    // tick when a peg passes the pointer
    const peg = Math.floor(S.rot / SEG);
    if (peg !== S.lastPeg) {
      const speed = Math.abs(S.vel) / 12;
      sound.tick(speed);
      if (Math.abs(S.vel) < 9) buzz(6);
      S.lastPeg = peg;
    }
  }

  /* ------------------------------------------------------------ main loop */
  let raf = 0, last = 0, anim = null, visible = false;
  function loop(now) {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
    const prev = S.rot;
    if (anim) {
      const done = anim(now);
      if (done) anim = null;
    } else if (S.mode === 'idle' && !drag && !reduced()) {
      S.rot += 0.12 * dt;                          // slow attract-mode drift
    }
    if (!drag) S.vel = dt ? (S.rot - prev) / dt : 0;
    stepFlapper(dt);
    draw(now);
    fx.step(dt);
  }

  /* ---------------------------------------------------------- spin engine */
  function targetFor(index, dir, turns) {
    const jitter = (Math.random() - 0.5) * SEG * 0.6;      // land anywhere safely inside the slice
    const local = (index + 0.5) * SEG + jitter;               // wheel-local angle that must sit under the pointer
    const want = mod(-local, TAU);
    if (dir > 0) { const base = S.rot + turns * TAU; return base + mod(want - base, TAU); }
    const base = S.rot - turns * TAU; return base - mod(base - want, TAU);
  }

  // anticipation → long eased coast → overshoot past a peg → creep back to rest
  function spin({ dir = 1, flick = 0 } = {}) {
    if (S.mode !== 'idle') return;
    sound.init();
    const index = pickPrize();
    const prize = PRIZES[index];
    S.mode = 'spin'; S.winner = -1;
    ui.hub.disabled = true; ui.hub.classList.remove('idle');
    ui.go.disabled = true; ui.go.innerHTML = esc(COPY.spinning);
    ui.wheel.classList.add('hot');
    track('spin', prize);

    const rm = reduced();
    const speed = clamp(flick / 14, 0, 1);
    const turns = rm ? 1 : Math.round(5 + speed * 3 + Math.random());
    const dur = rm ? 1400 : 5600 + speed * 1500 + Math.random() * 600;
    const final = targetFor(index, dir, turns);
    const over = dir * SEG * (rm ? 0 : 0.18 + Math.random() * 0.08);   // drift past, then settle back
    const windup = flick || rm ? 0 : 380;
    const start = S.rot, ease = flick ? EASE_FLICK : EASE_SPIN;
    let t0 = performance.now();

    const phases = [];
    if (windup) phases.push(now => { // pull back like a hand gripping the wheel
      const p = clamp((now - t0) / windup, 0, 1);
      S.rot = start - dir * 0.16 * Math.sin(p * Math.PI / 2) * (1 - p * 0.2);
      return p >= 1;
    });
    let from;
    phases.push(now => {
      if (from === undefined) from = S.rot;
      const p = clamp((now - t0) / dur, 0, 1);
      S.rot = from + (final + over - from) * ease(p);
      return p >= 1;
    });
    if (over) phases.push(now => {
      const p = clamp((now - t0) / 750, 0, 1);
      S.rot = final + over * (1 - easeInOut(p));
      return p >= 1;
    });
    let i = 0;
    anim = now => {
      if (phases[i](now)) { i++; t0 = now; if (i >= phases.length) { land(index); return true; } }
      return false;
    };
  }

  function land(index) {
    const prize = PRIZES[index];
    S.mode = 'won'; S.winner = index; S.winT = performance.now(); S.vel = 0;
    ui.wheel.classList.remove('hot');
    sound.chime(); buzz([18, 40, 28]);
    store.set(CFG.key, { id: prize.id, at: Date.now() });
    track('win', prize);
    if (!reduced()) fx.burst();
    setTimeout(() => showResult(prize, true), reduced() ? 50 : 650);
  }

  function showResult(prize, fresh) {
    ui.live.textContent = `${COPY.won}: ${prize.win}.`;
    ui.panel.classList.add('win');
    ui.intro.hidden = true; ui.res.hidden = false;
    // highlight the prize amount (e.g. "70%", "30 days") as the headline's key phrase
    const title = prize.win.includes(prize.big) ? prize.win.replace(prize.big, '{' + prize.big + '}') : '{' + prize.win + '}';
    ui.res.innerHTML = `<div class="stack">
      <div class="head">
        <span class="ey" style="--dot:${esc(prize.c)}"><i></i>${esc(COPY.won)}</span>
        <h2 id="bh-w">${fmt(title)}</h2>
        <p class="sub">${fmt(prize.why)}</p>
      </div>
      ${prize.code ? `<p class="code">Your code: <button type="button" class="copy" data-element-location="pop_up" data-element-type="button" data-element-label="bh_popup_copy_code">${esc(prize.code)}</button></p>` : ''}
      <div class="actions">
        <a class="cta claim" href="${esc(prize.url)}" target="_blank" rel="noopener" data-element-location="pop_up" data-element-type="link" data-element-label="bh_popup_claim_${esc(prize.id)}">${esc(COPY.claim)} ${arrow}</a>
        <p class="term">${fmt(prize.term)}</p>
      </div>
      <button type="button" class="link later" data-element-location="pop_up" data-element-type="button" data-element-label="bh_popup_later">${esc(COPY.later)}</button>
    </div>`;
    ui.card.setAttribute('aria-labelledby', 'bh-w');
    const big = ui.res.querySelector('.hl');
    if (big && fresh && !reduced()) countUp(big, prize.big);
    ui.res.querySelector('.claim').addEventListener('click', () => track('claim', prize));
    ui.res.querySelector('.later').addEventListener('click', close);
    const cp = ui.res.querySelector('.copy');
    cp && cp.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(prize.code); cp.textContent = 'Copied!'; setTimeout(() => (cp.textContent = prize.code), 1600); track('copy_code', prize); } catch { /* noop */ }
    });
    setTimeout(() => ui.res.querySelector('.claim').focus({ preventScroll: true }), fresh ? 400 : 0);
    updateLauncher();
  }

  function countUp(el, text) {
    const m = /^(\d+)(.*)$/.exec(text);
    if (!m) return;
    const to = +m[1], suf = m[2], t0 = performance.now();
    const f = now => { const p = clamp((now - t0) / 900, 0, 1); el.textContent = Math.round(to * easeOutBack(p)) + suf; if (p < 1) requestAnimationFrame(f); else el.textContent = text; };
    requestAnimationFrame(f);
  }

  /* ---------------------------------------------- drag / flick to spin */
  let drag = null;
  const angleAt = e => { const r = ui.canvas.getBoundingClientRect(); return Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)); };
  ui.wheel.addEventListener('pointerdown', e => {
    if (S.mode !== 'idle' || e.target === ui.hub || e.button > 0) return;
    sound.init();
    ui.wheel.setPointerCapture(e.pointerId); ui.wheel.classList.add('drag');
    drag = { a: angleAt(e), hist: [{ r: S.rot, t: performance.now() }] };
  });
  ui.wheel.addEventListener('pointermove', e => {
    if (!drag) return;
    const a = angleAt(e); let d = a - drag.a;
    if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU;
    drag.a = a; S.rot += d;
    const now = performance.now();
    drag.hist.push({ r: S.rot, t: now });
    while (drag.hist.length > 2 && now - drag.hist[0].t > 90) drag.hist.shift();
    const h0 = drag.hist[0]; S.vel = now > h0.t ? (S.rot - h0.r) / ((now - h0.t) / 1000) : 0;
  });
  const endDrag = () => {
    if (!drag) return;
    ui.wheel.classList.remove('drag');
    const v = S.vel; drag = null;
    if (Math.abs(v) > 2) spin({ dir: Math.sign(v), flick: Math.abs(v) });   // a real flick spins it
    else S.vel = 0;
  };
  ui.wheel.addEventListener('pointerup', endDrag);
  ui.wheel.addEventListener('pointercancel', endDrag);

  ui.hub.addEventListener('click', () => spin());
  ui.go.addEventListener('click', () => spin());

  /* ------------------------------------------------------------- confetti */
  const fx = (() => {
    const c = ui.fx, g = c.getContext('2d'); let parts = [];
    const cols = ['#196BDE', '#29C9E0', '#FFFFFF', '#84C1FC', '#60D7EB', '#BADEFA', '#FFD662'];
    function size() { const r = ui.card.getBoundingClientRect(); const d = Math.min(devicePixelRatio || 1, 2); c.width = r.width * d; c.height = r.height * d; g.setTransform(d, 0, 0, d, 0, 0); return r; }
    function burst() {
      const r = size(), w = ui.wheel.getBoundingClientRect();
      const ox = w.left - r.left + w.width / 2, oy = w.top - r.top + w.height / 2;
      for (let i = 0; i < 170; i++) {
        const a = Math.random() * TAU, sp = 260 + Math.random() * 620;
        parts.push({ x: ox, y: oy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 260, rot: Math.random() * TAU, vr: (Math.random() - .5) * 14, tilt: Math.random() * TAU, vt: 6 + Math.random() * 8,
          w: 6 + Math.random() * 7, h: 9 + Math.random() * 9, col: cols[i % cols.length], shape: i % 5 === 0 ? 'c' : 'r', life: 2.6 + Math.random() * 1.4 });
      }
      setTimeout(() => { // side cannons for the second beat
        for (let s = 0; s < 2; s++) for (let i = 0; i < 60; i++) {
          const x = s ? r.width + 10 : -10, a = (s ? Math.PI + 0.9 : -0.9) + (Math.random() - .5) * 0.7 - (s ? -0 : 0), sp = 500 + Math.random() * 500;
          parts.push({ x, y: r.height * 0.75, vx: Math.cos(a) * sp * (s ? 1 : 1), vy: -Math.abs(Math.sin(a) * sp) - 200, rot: 0, vr: (Math.random() - .5) * 14, tilt: Math.random() * TAU, vt: 8,
            w: 6 + Math.random() * 6, h: 8 + Math.random() * 8, col: cols[(i + s) % cols.length], shape: 'r', life: 2.8 });
        }
      }, 260);
    }
    function step(dt) {
      if (!parts.length) return;
      g.clearRect(0, 0, c.width, c.height);
      parts = parts.filter(p => (p.life -= dt) > 0);
      for (const p of parts) {
        p.vy += 900 * dt; p.vx *= 1 - 1.6 * dt; p.vy *= 1 - 1.2 * dt;
        p.x += p.vx * dt + Math.sin(p.tilt) * 30 * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.tilt += p.vt * dt;
        g.save(); g.globalAlpha = clamp(p.life, 0, 1); g.translate(p.x, p.y); g.rotate(p.rot); g.scale(1, Math.cos(p.tilt));
        g.fillStyle = p.col;
        if (p.shape === 'c') { g.beginPath(); g.arc(0, 0, p.w / 2, 0, TAU); g.fill(); } else g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        g.restore();
      }
      if (!parts.length) g.clearRect(0, 0, c.width, c.height);
    }
    return { burst, step };
  })();

  /* ------------------------------------------------------ open / close */
  let lastFocus = null;
  function open(source) {
    if (visible) return;
    visible = true; lastFocus = document.activeElement;
    ui.ov.classList.add('on');
    document.documentElement.style.overflow = 'hidden';
    ui.launch.classList.remove('on');
    track('open', null);
    if (source) track('open_' + source, null);
    requestAnimationFrame(() => {
      renderTexture();
      const saved = store.get(CFG.key);
      const idx = saved ? PRIZES.findIndex(p => p.id === saved.id) : -1;
      if (idx >= 0) {             // already spun: show the same prize, wheel resting on it
        S.rot = -((idx + 0.5) * SEG); S.mode = 'won'; S.winner = idx; S.winT = performance.now() - 1000;
        ui.hub.disabled = true; ui.hub.classList.remove('idle');
        showResult(PRIZES[idx], false);
      } else if (!reduced() && S.mode === 'idle') { // entrance: the wheel whirls in and settles
        const from = S.rot - 2.2, to = S.rot, t0 = performance.now(); S.rot = from;
        anim = now => { const p = clamp((now - t0) / 1300, 0, 1); S.rot = from + (to - from) * bezier(.2, .8, .2, 1)(p); return p >= 1; };
        setTimeout(() => ui.go.focus({ preventScroll: true }), 350);
      } else ui.go.focus({ preventScroll: true });
      last = 0; cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
    });
  }
  function close() {
    if (!visible || S.mode === 'spin') return;
    visible = false;
    ui.ov.classList.remove('on');
    document.documentElement.style.overflow = '';
    setTimeout(() => { if (!visible) cancelAnimationFrame(raf); }, 400);
    if (S.mode !== 'won') store.set(CFG.key + '-snooze', Date.now());
    track('close', S.winner >= 0 ? PRIZES[S.winner] : null);
    updateLauncher();
    lastFocus && lastFocus.focus && lastFocus.focus({ preventScroll: true });
  }
  function reset() {
    store.del(CFG.key); store.del(CFG.key + '-snooze');
    Object.assign(S, { mode: 'idle', winner: -1, vel: 0 });
    ui.hub.disabled = false; ui.hub.classList.add('idle');
    ui.go.disabled = false; ui.go.innerHTML = `${esc(COPY.spin)} ${arrow}`;
    ui.panel.classList.remove('win'); ui.intro.hidden = false; ui.res.hidden = true; ui.res.innerHTML = '';
    ui.card.setAttribute('aria-labelledby', 'bh-t');
    updateLauncher();
  }

  ui.close.addEventListener('click', close);
  ui.ov.addEventListener('click', e => { if (e.target === ui.ov) close(); });
  ui.launch.addEventListener('click', () => open('launcher'));
  root.addEventListener('keydown', e => {
    if (!visible) return;
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    if (e.key === 'Tab') {   // keep focus inside the dialog
      const f = [...ui.card.querySelectorAll('button:not([disabled]),a[href],summary')].filter(el => el.offsetParent !== null);
      if (!f.length) return;
      const first = f[0], lastEl = f[f.length - 1], act = root.activeElement;
      if (e.shiftKey && (act === first || !ui.card.contains(act))) { e.preventDefault(); lastEl.focus(); }
      else if (!e.shiftKey && act === lastEl) { e.preventDefault(); first.focus(); }
    }
  });

  const setMute = m => { sound.muted = m; store.set(CFG.key + '-muted', m); ui.mute.innerHTML = m ? sndOff : sndOn; ui.mute.setAttribute('aria-pressed', String(m)); ui.mute.setAttribute('aria-label', m ? 'Turn sound on' : 'Turn sound off'); };
  setMute(sound.muted);
  ui.mute.addEventListener('click', () => { sound.init(); setMute(!sound.muted); });

  function updateLauncher() {
    if (!CFG.launcher) return;
    const won = store.get(CFG.key);
    ui.launch.querySelector('.lt').textContent = won ? COPY.launcherWon : COPY.launcher;
    ui.launch.querySelector('.dot').hidden = !!won;
    ui.launch.hidden = false;
    if (!visible) setTimeout(() => !visible && ui.launch.classList.add('on'), 60);
  }

  let resizeT;
  window.addEventListener('resize', () => { clearTimeout(resizeT); resizeT = setTimeout(() => visible && renderTexture(), 120); });
  document.fonts && document.fonts.load('600 20px Poppins').then(() => visible && renderTexture()).catch(() => {});

  /* ------------------------------------------------------------- triggers */
  function arm() {
    document.body.appendChild(host);
    updateLauncher();
    document.addEventListener('click', e => {
      const t = e.target.closest && e.target.closest('[data-bh-spin-open]');
      if (t) { e.preventDefault(); open('link'); }
    });
    const snoozed = (() => { const s = store.get(CFG.key + '-snooze'); return s && Date.now() - s < CFG.snoozeDays * 864e5; })();
    if (store.get(CFG.key) || snoozed || CFG.triggers.includes('manual')) return;
    let fired = false;
    const fire = src => { if (fired || visible) return; fired = true; open(src); };
    if (CFG.triggers.includes('delay')) setTimeout(() => fire('delay'), CFG.delay);
    if (CFG.triggers.includes('exit')) {
      document.addEventListener('mouseout', e => { if (!e.relatedTarget && e.clientY <= 0) fire('exit'); });
    }
    if (CFG.triggers.includes('scroll')) {
      const on = () => {
        const h = document.documentElement;
        if ((h.scrollTop + innerHeight) / h.scrollHeight * 100 >= CFG.scroll) { removeEventListener('scroll', on); fire('scroll'); }
      };
      addEventListener('scroll', on, { passive: true });
    }
  }
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', arm) : arm();

  window.BHSpin = { open: () => open('api'), close, reset, prizes: PRIZES };
})();
