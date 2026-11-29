import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AnimatePresence,
  MotionConfig,
  animate,
  motion,
  useInView,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Calculator,
  CarFront,
  Fuel,
  Gauge,
  Layers,
  ListChecks,
  Ruler,
  Search,
  Settings2,
  ShieldCheck,
  Tag,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import api from '../api/client';
import HeroMedia from '../components/HeroMedia';
import Magnetic from '../components/Magnetic';
import SEOHead from '../components/SEOHead';

/* ------------------------------------------------------------------ */
/*  Tokens                                                             */
/*  ink #0a0e13 · panel #11161d · concrete #dfe3e6 · sodium #ffb224    */
/* ------------------------------------------------------------------ */

const ROUTES = { vehicles: '/vehicles', calculator: '/calculator', compare: '/compare' };
const EASE = [0.16, 1, 0.3, 1];

// If your calculator reads a different query param, change it here.
const calculatorHref = (v) =>
  v ? `${ROUTES.calculator}?vehicle=${encodeURIComponent(v.slug || v.id)}` : ROUTES.calculator;

const specs = [
  { icon: Gauge, title: 'Performance', text: 'Power, torque and engine options.' },
  { icon: Fuel, title: 'Mileage', text: 'Claimed efficiency by fuel type.' },
  { icon: ShieldCheck, title: 'Safety', text: 'Airbags, ratings and driver aids.' },
  { icon: ListChecks, title: 'Features', text: 'Comfort, tech and convenience.' },
  { icon: Ruler, title: 'Dimensions', text: 'Size, boot space and ground clearance.' },
  { icon: Layers, title: 'Variants', text: 'Every trim, with what each adds.' },
  { icon: Tag, title: 'Prices', text: 'Ex-showroom and on-road figures.' },
];

const ledger = [
  'Registration and RTO charges',
  'Insurance',
  'Applicable taxes',
  'Other charges',
];

const compareRows = [
  { label: 'Price', a: 64, b: 78 },
  { label: 'Mileage', a: 82, b: 58 },
  { label: 'Safety', a: 90, b: 72 },
  { label: 'Boot space', a: 55, b: 70 },
];

const BUDGETS = [
  { label: 'Any budget' },
  { label: 'Under ₹10 lakh', max: 1000000 },
  { label: '₹10–20 lakh', min: 1000000, max: 2000000 },
  { label: '₹20–40 lakh', min: 2000000, max: 4000000 },
  { label: 'Above ₹40 lakh', min: 4000000 },
];

const wide = { fontFamily: "'Archivo','Arial Black',system-ui,sans-serif", fontStretch: '125%' };
const body = { fontFamily: "'Hanken Grotesk','Inter',system-ui,sans-serif" };

const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ffb224] focus-visible:ring-offset-2';
const btnBase = `inline-flex h-12 items-center justify-center gap-2 rounded-full px-7 text-[14px] font-bold transition-colors duration-300 ${focusRing}`;
const btnPrimary = `${btnBase} bg-[#ffb224] text-[#0a0e13] hover:bg-white focus-visible:ring-offset-[#0a0e13]`;
const btnGhost = `${btnBase} border border-white/30 text-white hover:border-white hover:bg-white/10 focus-visible:ring-offset-[#0a0e13]`;
const btnDark = `${btnBase} bg-[#0a0e13] text-white hover:bg-[#1d2733] focus-visible:ring-offset-[#dfe3e6]`;

const container = 'mx-auto w-full min-w-0 max-w-[1320px] px-5 sm:px-8 lg:px-12';

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

const toNumber = (v) => Number(v?.starting_price ?? v?.ex_showroom_price);

const formatPrice = (value) => {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return null;
  if (n >= 10000000) return `₹${(n / 10000000).toFixed(2).replace(/\.?0+$/, '')} crore`;
  if (n >= 100000) return `₹${(n / 100000).toFixed(2).replace(/\.?0+$/, '')} lakh`;
  return `₹${n.toLocaleString('en-IN')}`;
};

const pick = (obj, keys) => {
  for (const k of keys) {
    const val = obj?.[k];
    if (val !== undefined && val !== null && val !== '') {
      return typeof val === 'object' ? val.name ?? val.title ?? null : val;
    }
  }
  return null;
};

const vehicleImage = (v) => {
  const src = pick(v, ['image', 'primary_image', 'thumbnail', 'main_image', 'hero_image', 'image_url']);
  if (typeof src !== 'string') return null;
  // Cars without a real photo carry an inline SVG placeholder (data:image/svg+xml...).
  // The API prefixes it with the Cloudinary URL, which makes a broken link (400), so skip it.
  if (src.includes('data:image')) return null;
  return src;
};
const brandOf = (v) => pick(v, ['brand_name', 'brand', 'make']);
const modelOf = (v) => pick(v, ['model_name', 'model', 'name']);
const fuelOf = (v) => pick(v, ['fuel_type', 'fuel']);
const transOf = (v) => pick(v, ['transmission', 'transmission_type']);
const bodyOf = (v) => pick(v, ['body_type', 'body_style', 'category']);
const titleOf = (v) => [brandOf(v), modelOf(v)].filter(Boolean).join(' ') || 'Car';
const priceOf = (v) => formatPrice(v?.starting_price ?? v?.ex_showroom_price);
const hrefOf = (v) => `${ROUTES.vehicles}/${v.slug || v.id}`;
const uniq = (list) => [...new Set(list.filter(Boolean).map(String))].sort((a, b) => a.localeCompare(b));

/* ------------------------------------------------------------------ */
/*  Motion primitives                                                  */
/* ------------------------------------------------------------------ */

// Line of text that rises out of a clipping mask when scrolled into view.
function MaskLine({ children, delay = 0, className = '' }) {
  return (
    <span className={`block overflow-hidden pb-[0.12em] ${className}`}>
      <motion.span
        className="block"
        initial={{ y: '110%' }}
        whileInView={{ y: 0 }}
        viewport={{ once: true, amount: 0.6 }}
        transition={{ duration: 1, ease: EASE, delay }}
      >
        {children}
      </motion.span>
    </span>
  );
}

// Character-by-character reveal. Words stay together so wrapping stays natural.
function CharReveal({ text, delay = 0, step = 0.03 }) {
  let n = 0;
  return (
    <span aria-hidden="true">
      {text.split(' ').map((word, w, all) => (
        <React.Fragment key={`${word}-${w}`}>
          <span className="inline-block whitespace-nowrap">
            {word.split('').map((ch) => {
              const i = n++;
              return (
                <span key={i} className="inline-block overflow-hidden align-bottom">
                  <motion.span
                    className="inline-block"
                    initial={{ y: '110%' }}
                    animate={{ y: 0 }}
                    transition={{ duration: 0.9, ease: EASE, delay: delay + i * step }}
                  >
                    {ch}
                  </motion.span>
                </span>
              );
            })}
          </span>
          {w < all.length - 1 ? ' ' : null}
        </React.Fragment>
      ))}
    </span>
  );
}

function Counter({ to, suffix = '' }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, amount: 0.6 });
  const reduce = useReducedMotion();
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!inView) return undefined;
    if (reduce) {
      setN(to);
      return undefined;
    }
    const controls = animate(0, to, { duration: 1.8, ease: EASE, onUpdate: (v) => setN(Math.round(v)) });
    return () => controls.stop();
  }, [inView, to, reduce]);
  return (
    <span ref={ref}>
      {n.toLocaleString('en-IN')}
      {suffix}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/*  Hero                                                               */
/* ------------------------------------------------------------------ */

const carVariants = {
  enter: (d) => ({
    clipPath: d > 0 ? 'inset(0% 0% 0% 100%)' : 'inset(0% 100% 0% 0%)',
    scale: 1.18,
    opacity: 1,
  }),
  center: { clipPath: 'inset(0% 0% 0% 0%)', scale: 1, opacity: 1, transition: { duration: 1.1, ease: EASE } },
  exit: (d) => ({ opacity: 0, scale: 0.94, x: d > 0 ? -90 : 90, transition: { duration: 0.6, ease: EASE } }),
};

// Damped swing that re-triggers every time the featured car changes.
function Pendulum({ tick, label }) {
  return (
    <motion.div
      key={tick}
      aria-hidden="true"
      initial={{ rotate: 0 }}
      animate={{ rotate: [0, 16, -11, 7, -4, 2, 0] }}
      transition={{ duration: 3.4, ease: 'easeInOut' }}
      style={{ transformOrigin: '50% 0%' }}
      className="pointer-events-none absolute right-[7%] top-0 hidden flex-col items-center lg:flex"
    >
      <span className="h-[16svh] w-px bg-gradient-to-b from-white/0 to-white/45" />
      <span className="flex h-11 w-11 items-center justify-center rounded-full border border-[#ffb224] bg-[#0a0e13] text-[12px] font-bold text-[#ffb224]">
        {label}
      </span>
    </motion.div>
  );
}

// Deterministic random so the drops never jump between renders.
function seeded(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Windshield effect: still beads of water plus a few drops that stop-and-go down the glass.
// Transforms and opacity only; runners stop moving for prefers-reduced-motion.
function RainGlass() {
  const { still, runners } = useMemo(() => {
    const r = seeded(7);
    return {
      still: Array.from({ length: 38 }, (_, id) => {
        const s = 3 + r() ** 2 * 11;
        return { id, left: r() * 100, top: r() * 100, w: s, h: s * (1.1 + r() * 0.3), o: 0.55 + r() * 0.45 };
      }),
      runners: Array.from({ length: 7 }, (_, id) => ({
        id,
        left: 6 + r() * 88,
        top: 4 + r() * 30,
        s: 7 + r() * 6,
        dur: 7 + r() * 6,
        delay: -r() * 10,
        travel: 38 + r() * 30,
      })),
    };
  }, []);

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(115deg, rgba(255,255,255,0.07) 0%, transparent 32%, transparent 68%, rgba(255,255,255,0.04) 100%)',
        }}
      />
      {still.map((d) => (
        <span
          key={d.id}
          className="cg-drop"
          style={{ left: `${d.left}%`, top: `${d.top}%`, width: d.w, height: d.h, opacity: d.o }}
        />
      ))}
      {runners.map((d) => (
        <span
          key={d.id}
          className="cg-runner"
          style={{
            left: `${d.left}%`,
            top: `${d.top}%`,
            '--s': `${d.s}px`,
            '--travel': `${d.travel}svh`,
            '--dur': `${d.dur}s`,
            animationDelay: `${d.delay}s`,
          }}
        >
          <span className="cg-trail" />
          <span className="cg-drop" />
        </span>
      ))}
    </div>
  );
}

function Hero() {
  const ref = useRef(null);

  // cursor-responsive light (desktop pointers only)
  const lx = useMotionValue(-600);
  const ly = useMotionValue(-600);
  const light = useMotionTemplate`radial-gradient(560px circle at ${lx}px ${ly}px, rgba(255,178,36,0.13), transparent 62%)`;
  const onMove = (e) => {
    if (e.pointerType === 'touch' || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    lx.set(e.clientX - r.left);
    ly.set(e.clientY - r.top);
  };

  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] });
  const fade = useTransform(scrollYProgress, [0, 0.7], [1, 0]);

  return (
    <section
      ref={ref}
      onPointerMove={onMove}
      className="relative isolate overflow-hidden bg-[#0a0e13] text-white"
      aria-labelledby="home-hero-title"
    >
      <HeroMedia>
        <div className={`relative flex min-h-[100svh] flex-col justify-end pb-6 pt-28 sm:pb-8 ${container}`}>
          {/* atmosphere */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[#0a0e13]/15" />
          <motion.div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ background: light }} />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#0a0e13]/55 via-transparent to-[#0a0e13]/70"
          />

          {/* glass bar */}
          <motion.div
            style={{ opacity: fade }}
            className="relative max-w-[980px] rounded-3xl border border-white/15 bg-[#0a0e13]/25 p-5 shadow-[0_30px_80px_-30px_rgba(0,0,0,0.8),inset_0_1px_0_rgba(255,255,255,0.12)] backdrop-blur-[2px] sm:p-8"
          >
            <h1
              id="home-hero-title"
              aria-label="Drive beyond the ordinary."
              className="text-[clamp(2.1rem,5.6vw,5.25rem)] font-black uppercase leading-[1.02] tracking-[-0.03em]"
              style={wide}
            >
              <span className="block">
                <CharReveal text="Drive beyond" delay={0.15} />
              </span>
              <span className="block">
                <CharReveal text="the ordinary." delay={0.55} />
              </span>
            </h1>
            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.9, ease: EASE, delay: 1.2 }}
              className="mt-5 max-w-[52ch] text-base leading-relaxed text-white/75 sm:text-lg"
            >
              Discover the machine that matches your ambition. Explore India’s cars, compare specifications, and find
              your actual on-road price.
            </motion.p>
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.9, ease: EASE, delay: 1.35 }}
              className="mt-7 flex flex-wrap gap-3"
            >
              <Magnetic>
                <Link to={ROUTES.vehicles} className={btnPrimary}>
                  Explore Cars
                  <ArrowUpRight className="h-5 w-5" aria-hidden="true" />
                </Link>
              </Magnetic>
              <Magnetic>
                <Link to={ROUTES.calculator} className={btnGhost}>
                  <Calculator className="h-5 w-5" aria-hidden="true" />
                  Calculate On-Road Price
                </Link>
              </Magnetic>
            </motion.div>
          </motion.div>

          <RainGlass />
        </div>
      </HeroMedia>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/*  Featured cars (its own section, directly below the hero)           */
/* ------------------------------------------------------------------ */

function Featured({ featured, loading }) {
  const ref = useRef(null);
  // Start the reveal only when the section scrolls into view.
  const inView = useInView(ref, { once: true, amount: 0.3 });
  const [[index, dir], setSlide] = useState([0, 1]);
  const count = featured.length;
  const v = featured[index] || null;
  const go = (step) => {
    if (!count) return;
    setSlide(([i]) => [(i + step + count) % count, step]);
  };

  // cursor parallax (desktop pointers only)
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const carX = useSpring(useTransform(mx, [-0.5, 0.5], [-26, 26]), { stiffness: 70, damping: 18 });
  const carShift = useSpring(useTransform(my, [-0.5, 0.5], [-10, 10]), { stiffness: 70, damping: 18 });
  const ghostX = useSpring(useTransform(mx, [-0.5, 0.5], [18, -18]), { stiffness: 70, damping: 18 });
  const onMove = (e) => {
    if (e.pointerType === 'touch' || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    mx.set((e.clientX - r.left) / r.width - 0.5);
    my.set((e.clientY - r.top) / r.height - 0.5);
  };

  // scroll parallax
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const ghostY = useTransform(scrollYProgress, [0, 1], [50, -50]);
  const carY = useTransform(scrollYProgress, [0, 1], [40, -40]);

  if (!loading && !v) return null;

  const show = inView && v;
  const model = v ? String(modelOf(v) || titleOf(v)) : '';
  const ghostSize = model.length > 14 ? 'clamp(2.5rem,7vw,7rem)' : 'clamp(3rem,11vw,10.5rem)';
  const strip = v
    ? [
        { label: 'Starting ex-showroom', value: priceOf(v) || 'Price on request' },
        { label: 'Fuel', value: fuelOf(v) },
        { label: 'Transmission', value: transOf(v) },
        { label: 'Body type', value: bodyOf(v) },
      ].filter((s) => s.value)
    : [];

  return (
    <section
      ref={ref}
      onPointerMove={onMove}
      aria-label="Featured cars"
      className="relative overflow-hidden border-b border-white/10 bg-[#0a0e13] py-12 text-white sm:py-16"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_30%,#1d2733_0%,#0a0e13_65%)]"
      />

      <div className={`relative ${container}`}>
        {/* stage: ghost name, car, pendulum */}
        <div className="relative h-[clamp(260px,46svh,520px)]">
          <motion.div
            aria-hidden="true"
            style={{ y: ghostY, x: ghostX }}
            className="pointer-events-none absolute inset-x-0 top-0 flex justify-center"
          >
            <AnimatePresence mode="wait">
              {show && (
                <motion.div
                  key={v.id}
                  exit={{ opacity: 0, transition: { duration: 0.25 } }}
                  className="whitespace-nowrap text-center font-black leading-none tracking-[-0.03em]"
                  style={{
                    ...wide,
                    fontSize: ghostSize,
                    color: 'rgba(255,255,255,0.05)',
                    WebkitTextStroke: '1px rgba(255,255,255,0.16)',
                  }}
                >
                  <CharReveal text={model} delay={0.2} step={0.035} />
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>

          <motion.div
            aria-hidden="true"
            style={{ y: carY }}
            className="pointer-events-none absolute inset-x-0 bottom-0 top-[16%]"
          >
            <motion.div style={{ x: carX, y: carShift }} className="relative mx-auto h-full w-full max-w-[1100px]">
              <AnimatePresence custom={dir}>
                {show && vehicleImage(v) && (
                  <motion.img
                    key={v.id}
                    custom={dir}
                    variants={carVariants}
                    initial="enter"
                    animate="center"
                    exit="exit"
                    src={vehicleImage(v)}
                    alt=""
                    className="absolute inset-0 h-full w-full object-contain"
                    // Photos with backgrounds melt into the dark scene; transparent cut-outs work even better.
                    style={{
                      WebkitMaskImage: 'radial-gradient(ellipse at 50% 55%, #000 52%, transparent 78%)',
                      maskImage: 'radial-gradient(ellipse at 50% 55%, #000 52%, transparent 78%)',
                    }}
                  />
                )}
              </AnimatePresence>
            </motion.div>
          </motion.div>

          <Pendulum tick={index} label={count ? String(index + 1).padStart(2, '0') : ''} />
        </div>

        {/* details: spec strip + featured panel */}
        <div className="mt-8 grid items-end gap-8 lg:grid-cols-[1fr_320px] lg:gap-12">
          <div>
            {strip.length > 0 && (
              <AnimatePresence mode="wait">
                <motion.dl
                  key={v.id}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE, delay: 0.15 } }}
                  exit={{ opacity: 0, transition: { duration: 0.15 } }}
                  className="grid grid-cols-2 gap-x-6 gap-y-4 border-t border-white/15 pt-5 sm:grid-cols-4"
                >
                  {strip.map((s) => (
                    <div key={s.label}>
                      <dt className="text-xs text-white/50">{s.label}</dt>
                      <dd className="mt-1 text-base font-bold sm:text-lg" style={wide}>
                        {s.value}
                      </dd>
                    </div>
                  ))}
                </motion.dl>
              </AnimatePresence>
            )}
          </div>

          <aside aria-label="Featured car controls" className="border border-white/15 bg-white/[0.06] p-5 backdrop-blur-xl">
            {loading || !v ? (
              <div aria-hidden="true" className="space-y-3 motion-safe:animate-pulse">
                <div className="h-3 w-24 bg-white/15" />
                <div className="h-7 w-48 bg-white/15" />
                <div className="h-5 w-32 bg-white/10" />
              </div>
            ) : (
              <>
                <p className="text-xs font-semibold text-white/55" aria-live="polite">
                  Featured · {index + 1} of {count}
                </p>
                <AnimatePresence mode="wait">
                  <motion.div
                    key={v.id}
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } }}
                    exit={{ opacity: 0, y: -12, transition: { duration: 0.2 } }}
                    className="mt-3"
                  >
                    <p className="text-sm text-white/65">{brandOf(v)}</p>
                    <p className="mt-0.5 text-2xl font-extrabold leading-tight tracking-[-0.02em]" style={wide}>
                      {modelOf(v) || titleOf(v)}
                    </p>
                    <p className="mt-3 text-sm text-white/55">Starting at</p>
                    <p className="text-xl font-bold text-[#ffb224]" style={wide}>
                      {priceOf(v) || 'Price on request'}
                    </p>
                  </motion.div>
                </AnimatePresence>
                <div className="mt-5 flex items-center justify-between gap-3">
                  <div className="flex gap-2">
                    <Magnetic strength={0.4}>
                      <button
                        type="button"
                        onClick={() => go(-1)}
                        aria-label="Previous featured car"
                        className={`flex h-11 w-11 items-center justify-center rounded-full border border-white/25 transition-colors hover:border-[#ffb224] hover:text-[#ffb224] ${focusRing} focus-visible:ring-offset-[#0a0e13]`}
                      >
                        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </Magnetic>
                    <Magnetic strength={0.4}>
                      <button
                        type="button"
                        onClick={() => go(1)}
                        aria-label="Next featured car"
                        className={`flex h-11 w-11 items-center justify-center rounded-full border border-white/25 transition-colors hover:border-[#ffb224] hover:text-[#ffb224] ${focusRing} focus-visible:ring-offset-[#0a0e13]`}
                      >
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </Magnetic>
                  </div>
                  <Link
                    to={hrefOf(v)}
                    className={`inline-flex items-center gap-1.5 rounded-full text-sm font-semibold underline decoration-[#ffb224] decoration-2 underline-offset-6 transition-colors hover:text-[#ffb224] ${focusRing} focus-visible:ring-offset-[#0a0e13]`}
                  >
                    View details
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </>
            )}
          </aside>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/*  Discovery                                                          */
/* ------------------------------------------------------------------ */

function CarSearch({ vehicles }) {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);

  const suggestions = useMemo(() => {
    const query = q.trim().toLocaleLowerCase();
    if (query.length < 2) return [];
    return vehicles
      .map((v) => {
        const title = titleOf(v);
        const pos = title.toLocaleLowerCase().indexOf(query);
        if (pos < 0) return null;
        return {
          id: v.id,
          href: hrefOf(v),
          title,
          pos,
          modelMatch: String(modelOf(v) || '').toLocaleLowerCase().startsWith(query),
        };
      })
      .filter(Boolean)
      .sort((a, b) => Number(b.modelMatch) - Number(a.modelMatch) || a.pos - b.pos || a.title.localeCompare(b.title))
      .slice(0, 6);
  }, [vehicles, q]);

  const submit = (e) => {
    e.preventDefault();
    const query = q.trim();
    setOpen(false);
    navigate(query ? `${ROUTES.vehicles}?search=${encodeURIComponent(query)}` : ROUTES.vehicles);
  };

  return (
    <form onSubmit={submit} role="search" className="relative w-full max-w-[420px]">
      <label htmlFor="home-search" className="sr-only">
        Search for a car, brand or model
      </label>
      <div className="flex h-12 items-center gap-3 rounded-full border border-white/20 bg-white/[0.06] pl-5 pr-1.5 focus-within:border-[#ffb224]">
        <Search className="h-4 w-4 shrink-0 text-white/60" aria-hidden="true" />
        <input
          id="home-search"
          type="search"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
          placeholder="Search car, brand or model"
          autoComplete="off"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open && suggestions.length > 0}
          aria-controls="home-search-suggestions"
          className="h-full min-w-0 flex-1 bg-transparent text-[15px] text-white placeholder:text-white/50 focus:outline-none"
        />
        <button
          type="submit"
          className={`h-9 shrink-0 rounded-full bg-[#ffb224] px-4 text-sm font-bold text-[#0a0e13] transition-colors hover:bg-white ${focusRing} focus-visible:ring-offset-0`}
        >
          Search
        </button>
      </div>
      {open && suggestions.length > 0 && (
        <ul
          id="home-search-suggestions"
          role="listbox"
          aria-label="Car suggestions"
          className="absolute inset-x-0 top-full z-30 mt-2 border border-white/15 bg-[#11161d] p-1.5 shadow-2xl"
        >
          {suggestions.map((s) => (
            <li key={s.id} role="option" aria-selected="false">
              <button
                type="button"
                onClick={() => {
                  setQ(s.title);
                  setOpen(false);
                  navigate(s.href);
                }}
                className="w-full px-4 py-3 text-left text-[15px] font-semibold text-white transition-colors hover:bg-white/10 focus:bg-white/10 focus:outline-none"
              >
                {s.title}
              </button>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}

function FilterSelect({ id, label, value, onChange, options }) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1.5 block text-xs font-semibold text-white/55">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-11 w-full cursor-pointer border-b border-white/25 bg-transparent text-[15px] font-semibold text-white transition-colors focus:border-[#ffb224] focus:outline-none [&>option]:bg-[#11161d]"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

function VehicleCard({ vehicle }) {
  const [failed, setFailed] = useState(false);
  const title = titleOf(vehicle);
  const img = vehicleImage(vehicle);
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const rotY = useSpring(useTransform(mx, [-0.5, 0.5], [-6, 6]), { stiffness: 200, damping: 20 });
  const rotX = useSpring(useTransform(my, [-0.5, 0.5], [6, -6]), { stiffness: 200, damping: 20 });

  const onMove = (e) => {
    if (e.pointerType === 'touch') return;
    const r = e.currentTarget.getBoundingClientRect();
    mx.set((e.clientX - r.left) / r.width - 0.5);
    my.set((e.clientY - r.top) / r.height - 0.5);
  };
  const onLeave = () => {
    mx.set(0);
    my.set(0);
  };

  const tags = [
    { icon: Fuel, text: fuelOf(vehicle) },
    { icon: Settings2, text: transOf(vehicle) },
    { icon: CarFront, text: bodyOf(vehicle) },
  ].filter((t) => t.text);

  return (
    <motion.div
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      style={{ rotateX: rotX, rotateY: rotY, transformPerspective: 1000 }}
      className="w-[78vw] shrink-0 snap-start sm:w-[380px]"
    >
      <Link
        to={hrefOf(vehicle)}
        aria-label={`${title}, view details`}
        className={`group flex h-full flex-col overflow-hidden border border-white/10 bg-[#11161d] ${focusRing} focus-visible:ring-offset-[#0a0e13]`}
      >
        <div className="relative aspect-[4/3] overflow-hidden bg-[radial-gradient(ellipse_at_50%_100%,#2a3340,#0f141a)]">
          {img && !failed ? (
            <img
              src={img}
              alt={title}
              loading="lazy"
              decoding="async"
              onError={() => setFailed(true)}
              className="h-full w-full object-cover motion-safe:transition-transform motion-safe:duration-700 motion-safe:group-hover:scale-110"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-white/40">No image</div>
          )}
          <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-[#11161d] to-transparent" />
        </div>
        <div className="flex flex-1 flex-col px-5 pb-5 pt-3">
          <p className="text-sm text-white/60">{brandOf(vehicle)}</p>
          <h3 className="text-2xl font-extrabold leading-tight tracking-[-0.02em]" style={wide}>
            {modelOf(vehicle) || title}
          </h3>
          <p className="mt-4 text-sm text-white/55">Starting ex-showroom</p>
          <p className="text-xl font-bold text-[#ffb224]" style={wide}>
            {priceOf(vehicle) || 'Price on request'}
          </p>
          {tags.length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-2 text-sm">
              {tags.map(({ icon: Icon, text }) => (
                <li
                  key={text}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/15 px-3 py-1 text-white/80"
                >
                  <Icon className="h-3.5 w-3.5 text-[#ffb224]" aria-hidden="true" />
                  {text}
                </li>
              ))}
            </ul>
          )}
          <span className="mt-6 inline-flex items-center gap-2 border-t border-white/10 pt-4 text-sm font-bold">
            <span className="relative">
              View details
              <span className="absolute inset-x-0 -bottom-1 h-0.5 origin-left scale-x-0 bg-[#ffb224] transition-transform duration-500 group-hover:scale-x-100" />
            </span>
            <ArrowUpRight
              className="h-4 w-4 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-1"
              aria-hidden="true"
            />
          </span>
        </div>
      </Link>
    </motion.div>
  );
}

function Discovery({ vehicles, isLoading, isError, refetch }) {
  const reduce = useReducedMotion();
  const scroller = useRef(null);
  const { scrollXProgress } = useScroll({ container: scroller });
  const [f, setF] = useState({ budget: '0', brand: '', fuel: '', trans: '', body: '' });
  const set = (key) => (value) => setF((prev) => ({ ...prev, [key]: value }));

  const options = useMemo(
    () => ({
      brand: uniq(vehicles.map(brandOf)),
      fuel: uniq(vehicles.map(fuelOf)),
      trans: uniq(vehicles.map(transOf)),
      body: uniq(vehicles.map(bodyOf)),
    }),
    [vehicles],
  );
  const toOpts = (anyLabel, list) => [{ value: '', label: anyLabel }, ...list.map((x) => ({ value: x, label: x }))];

  const filtered = useMemo(() => {
    const b = BUDGETS[Number(f.budget)] || BUDGETS[0];
    return vehicles.filter((v) => {
      const p = toNumber(v);
      if (b.min !== undefined && !(p >= b.min)) return false;
      if (b.max !== undefined && !(p < b.max)) return false;
      if (f.brand && String(brandOf(v)) !== f.brand) return false;
      if (f.fuel && String(fuelOf(v)) !== f.fuel) return false;
      if (f.trans && String(transOf(v)) !== f.trans) return false;
      if (f.body && String(bodyOf(v)) !== f.body) return false;
      return true;
    });
  }, [vehicles, f]);
  const shown = filtered.slice(0, 30);

  // reset to the start when filters change
  useEffect(() => {
    scroller.current?.scrollTo({ left: 0 });
  }, [f]);

  const nudge = (dirn) =>
    scroller.current?.scrollBy({
      left: dirn * scroller.current.clientWidth * 0.8,
      behavior: reduce ? 'auto' : 'smooth',
    });

  return (
    <section className="py-16 sm:py-24" aria-labelledby="discover-title">
      <div className={container}>
        <header className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <h2
            id="discover-title"
            className="text-[clamp(2.25rem,6vw,5rem)] font-black uppercase leading-[0.98] tracking-[-0.03em]"
            style={wide}
          >
            <MaskLine>Find your</MaskLine>
            <MaskLine delay={0.1}>next machine.</MaskLine>
          </h2>
          <CarSearch vehicles={vehicles} />
        </header>

        <div className="mt-10 grid grid-cols-2 gap-x-6 gap-y-5 border-t border-white/10 pt-6 md:grid-cols-3 lg:grid-cols-5">
          <FilterSelect
            id="f-budget"
            label="Budget"
            value={f.budget}
            onChange={set('budget')}
            options={BUDGETS.map((b, i) => ({ value: String(i), label: b.label }))}
          />
          <FilterSelect id="f-brand" label="Brand" value={f.brand} onChange={set('brand')} options={toOpts('All brands', options.brand)} />
          <FilterSelect id="f-fuel" label="Fuel type" value={f.fuel} onChange={set('fuel')} options={toOpts('Any fuel', options.fuel)} />
          <FilterSelect
            id="f-trans"
            label="Transmission"
            value={f.trans}
            onChange={set('trans')}
            options={toOpts('Any transmission', options.trans)}
          />
          <FilterSelect id="f-body" label="Body type" value={f.body} onChange={set('body')} options={toOpts('Any body type', options.body)} />
        </div>

        <div className="mt-6 flex items-center justify-between gap-4">
          <p className="text-sm text-white/60" aria-live="polite">
            {isLoading ? 'Loading cars…' : `${filtered.length} ${filtered.length === 1 ? 'car' : 'cars'} match`}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => nudge(-1)}
              aria-label="Scroll cars left"
              className={`flex h-11 w-11 items-center justify-center rounded-full border border-white/25 transition-colors hover:border-[#ffb224] hover:text-[#ffb224] ${focusRing} focus-visible:ring-offset-[#0a0e13]`}
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => nudge(1)}
              aria-label="Scroll cars right"
              className={`flex h-11 w-11 items-center justify-center rounded-full border border-white/25 transition-colors hover:border-[#ffb224] hover:text-[#ffb224] ${focusRing} focus-visible:ring-offset-[#0a0e13]`}
            >
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* horizontal carousel with native momentum */}
      <div
        ref={scroller}
        className="mt-6 flex snap-x snap-mandatory gap-5 overflow-x-auto px-5 pb-6 [scrollbar-width:none] sm:px-8 lg:px-[max(3rem,calc((100vw-1320px)/2+3rem))] [&::-webkit-scrollbar]:hidden"
        style={{ perspective: 1200, scrollPaddingLeft: '1.25rem' }}
        tabIndex={-1}
      >
        {isLoading &&
          Array.from({ length: 4 }, (_, i) => (
            <div
              key={i}
              aria-hidden="true"
              className="aspect-[4/5] w-[78vw] shrink-0 bg-white/5 sm:w-[380px] motion-safe:animate-pulse"
            />
          ))}

        {!isLoading && isError && (
          <div className="w-full border border-white/15 bg-[#11161d] p-8">
            <h3 className="text-2xl font-extrabold tracking-[-0.02em]" style={wide}>
              Cars couldn’t load
            </h3>
            <p className="mt-2 text-white/65">Check your connection, then try again.</p>
            <button type="button" onClick={() => refetch()} className={`${btnPrimary} mt-5`}>
              Try again
            </button>
          </div>
        )}

        {!isLoading && !isError && shown.length === 0 && (
          <div className="w-full border border-white/15 bg-[#11161d] p-8">
            <h3 className="text-2xl font-extrabold tracking-[-0.02em]" style={wide}>
              No cars match these filters
            </h3>
            <button
              type="button"
              onClick={() => setF({ budget: '0', brand: '', fuel: '', trans: '', body: '' })}
              className={`${btnPrimary} mt-5`}
            >
              Clear filters
            </button>
          </div>
        )}

        {!isLoading && !isError && shown.map((v) => <VehicleCard key={v.id} vehicle={v} />)}
      </div>

      <div className={`${container} mt-2 flex items-center gap-6`}>
        <div className="h-px flex-1 bg-white/15" aria-hidden="true">
          <motion.div style={{ scaleX: scrollXProgress }} className="h-full origin-left bg-[#ffb224]" />
        </div>
        <Link
          to={ROUTES.vehicles}
          className={`inline-flex items-center gap-1.5 rounded-full text-base font-semibold underline decoration-[#ffb224] decoration-2 underline-offset-8 transition-colors hover:text-[#ffb224] ${focusRing} focus-visible:ring-offset-[#0a0e13]`}
        >
          See every car <ArrowUpRight className="h-5 w-5" aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/*  Numbers + brand marquee (scroll-linked)                            */
/* ------------------------------------------------------------------ */

function Numbers({ vehicles }) {
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const x = useTransform(scrollYProgress, [0, 1], ['4%', '-34%']);
  const brands = useMemo(() => uniq(vehicles.map(brandOf)), [vehicles]);

  const stats = [
    { to: vehicles.length, label: 'Cars you can browse' },
    { to: brands.length, label: 'Brands' },
    { to: 36, label: 'States covered by the on-road calculator' },
  ].filter((s) => s.to > 0);

  return (
    <section ref={ref} className="overflow-hidden border-y border-white/10 bg-[#0b0f15] py-16 sm:py-24" aria-label="Car Guide Media in numbers">
      <div className={container}>
        <dl className="grid gap-10 sm:grid-cols-3">
          {stats.map((s) => (
            <div key={s.label} className="border-t border-white/15 pt-5">
              <dd className="text-[clamp(3rem,7vw,5.5rem)] font-black leading-none tracking-[-0.04em] text-white" style={wide}>
                <Counter to={s.to} />
              </dd>
              <dt className="mt-3 max-w-[24ch] text-sm text-white/60 sm:text-base">{s.label}</dt>
            </div>
          ))}
        </dl>
      </div>

      {brands.length > 0 && (
        <motion.div
          aria-hidden="true"
          style={{ x }}
          className="mt-16 flex w-max gap-10 whitespace-nowrap text-[clamp(3.5rem,11vw,9rem)] font-black uppercase leading-none tracking-[-0.03em]"
        >
          {brands.slice(0, 14).map((b) => (
            <span key={b} style={{ ...wide, color: 'transparent', WebkitTextStroke: '1px rgba(255,255,255,0.28)' }}>
              {b}
            </span>
          ))}
        </motion.div>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/*  On-road price                                                      */
/* ------------------------------------------------------------------ */

function OnRoad({ vehicles }) {
  const [brand, setBrand] = useState('');
  const [modelId, setModelId] = useState('');
  const brands = useMemo(() => uniq(vehicles.map(brandOf)), [vehicles]);
  const models = useMemo(() => vehicles.filter((v) => String(brandOf(v)) === brand), [vehicles, brand]);
  const selected = vehicles.find((v) => String(v.id) === modelId) || null;

  const selectClass =
    'h-12 w-full cursor-pointer border-b-2 border-[#0a0e13]/30 bg-transparent text-base font-semibold text-[#0a0e13] focus:border-[#0a0e13] focus:outline-none disabled:cursor-not-allowed disabled:opacity-40';

  return (
    <section className="relative overflow-hidden bg-[#dfe3e6] py-16 text-[#0a0e13] sm:py-28" aria-labelledby="onroad-title">
      <div className={`${container} grid gap-12 lg:grid-cols-[1.05fr_1fr] lg:gap-20`}>
        <div>
          <h2
            id="onroad-title"
            className="text-[clamp(2.1rem,5.4vw,4.75rem)] font-black uppercase leading-[0.98] tracking-[-0.03em]"
            style={wide}
          >
            <MaskLine>Know the real price</MaskLine>
            <MaskLine delay={0.1}>before you drive.</MaskLine>
          </h2>
          <p className="mt-6 max-w-[46ch] text-base leading-relaxed text-[#0a0e13]/75 sm:text-lg">
            The sticker price is only the start. Pick a car and the calculator adds road tax, insurance and charges for
            your state.
          </p>

          <div className="mt-8 grid max-w-[520px] gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="or-brand" className="mb-1 block text-sm font-semibold text-[#0a0e13]/65">
                Manufacturer
              </label>
              <select
                id="or-brand"
                value={brand}
                onChange={(e) => {
                  setBrand(e.target.value);
                  setModelId('');
                }}
                className={selectClass}
              >
                <option value="">Choose a brand</option>
                {brands.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="or-model" className="mb-1 block text-sm font-semibold text-[#0a0e13]/65">
                Car model
              </label>
              <select
                id="or-model"
                value={modelId}
                onChange={(e) => setModelId(e.target.value)}
                disabled={!brand}
                className={selectClass}
              >
                <option value="">{brand ? 'Choose a model' : 'Pick a brand first'}</option>
                {models.map((m) => (
                  <option key={m.id} value={String(m.id)}>
                    {modelOf(m) || titleOf(m)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <Magnetic className="mt-8 inline-block">
            <Link to={calculatorHref(selected)} className={btnDark}>
              <Calculator className="h-5 w-5" aria-hidden="true" />
              {selected ? 'Choose variant and state' : 'Calculate on-road price'}
            </Link>
          </Magnetic>
        </div>

        {/* ledger: only the ex-showroom figure is shown here, straight from the vehicle data */}
        <div className="bg-[#0a0e13] p-6 text-white sm:p-9">
          <AnimatePresence mode="wait">
            <motion.div
              key={selected?.id ?? 'none'}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } }}
              exit={{ opacity: 0, transition: { duration: 0.15 } }}
            >
              <p className="text-sm text-white/55">{selected ? titleOf(selected) : 'Select a car to start'}</p>
              <p className="mt-2 text-[clamp(1.75rem,3.6vw,2.75rem)] font-black leading-none tracking-[-0.03em]" style={wide}>
                {selected ? priceOf(selected) || 'Price on request' : '—'}
              </p>
              <p className="mt-1 text-sm text-[#ffb224]">Ex-showroom price</p>
            </motion.div>
          </AnimatePresence>

          <motion.ul
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, amount: 0.4 }}
            variants={{ hidden: {}, show: { transition: { staggerChildren: 0.12, delayChildren: 0.2 } } }}
            className="mt-8 border-t border-white/15"
          >
            {ledger.map((row) => (
              <motion.li
                key={row}
                variants={{ hidden: { opacity: 0, x: 24 }, show: { opacity: 1, x: 0, transition: { duration: 0.7, ease: EASE } } }}
                className="flex items-baseline justify-between gap-4 border-b border-white/10 py-4"
              >
                <span className="text-[15px] text-white/85">{row}</span>
                <span className="text-sm text-white/45">Added for your state</span>
              </motion.li>
            ))}
            <motion.li
              variants={{ hidden: { opacity: 0, x: 24 }, show: { opacity: 1, x: 0, transition: { duration: 0.7, ease: EASE } } }}
              className="flex items-baseline justify-between gap-4 pt-5"
            >
              <span className="text-lg font-extrabold" style={wide}>
                Estimated on-road price
              </span>
              <Link
                to={calculatorHref(selected)}
                className={`inline-flex items-center gap-1.5 rounded-full text-sm font-bold text-[#ffb224] underline decoration-2 underline-offset-6 hover:text-white ${focusRing} focus-visible:ring-offset-[#0a0e13]`}
              >
                See the total
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </motion.li>
          </motion.ul>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/*  Horizontal story: what every car page covers                       */
/* ------------------------------------------------------------------ */

function SpecHeading() {
  return (
    <>
      <h2
        id="specs-title"
        className="text-[clamp(2rem,4.6vw,4.25rem)] font-black uppercase leading-[0.98] tracking-[-0.03em]"
        style={wide}
      >
        <MaskLine>Everything you</MaskLine>
        <MaskLine delay={0.1}>need before</MaskLine>
        <MaskLine delay={0.2}>you buy.</MaskLine>
      </h2>
      <p className="mt-5 max-w-[40ch] text-base leading-relaxed text-white/65 sm:text-lg">
        Every car page covers the same seven things, so you can judge them on equal terms.
      </p>
    </>
  );
}

function PinnedSpecs() {
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  // The track is ~245vw wide, so -60% of its own width brings the last panel to the right edge.
  const x = useTransform(scrollYProgress, [0, 1], ['0%', '-60%']);

  return (
    <div ref={ref} className="relative hidden h-[300vh] md:block">
      <div className="sticky top-0 flex h-screen flex-col justify-center overflow-hidden">
        <motion.div style={{ x }} className="flex w-max items-stretch gap-6 px-[6vw]">
          <div className="flex w-[42vw] shrink-0 flex-col justify-center pr-10">
            <SpecHeading />
          </div>
          {specs.map(({ icon: Icon, title, text }) => (
            <article key={title} className="flex h-[56vh] w-[26vw] shrink-0 flex-col justify-between border border-white/10 bg-[#11161d] p-8">
              <span className="flex h-14 w-14 items-center justify-center rounded-full border border-white/15 text-[#ffb224]">
                <Icon className="h-6 w-6" aria-hidden="true" />
              </span>
              <div>
                <h3 className="text-[clamp(1.5rem,2.4vw,2.25rem)] font-extrabold tracking-[-0.02em]" style={wide}>
                  {title}
                </h3>
                <p className="mt-3 text-base text-white/65">{text}</p>
              </div>
            </article>
          ))}
        </motion.div>
        <motion.div
          aria-hidden="true"
          style={{ scaleX: scrollYProgress }}
          className="absolute bottom-10 left-[6vw] h-px w-[88vw] origin-left bg-[#ffb224]"
        />
      </div>
    </div>
  );
}

function SpecList() {
  return (
    <div className={`${container} grid gap-10 py-16 sm:py-24 lg:grid-cols-[1fr_1.2fr] lg:gap-20`}>
      <div className="lg:sticky lg:top-28 lg:self-start">
        <SpecHeading />
      </div>
      <ul className="divide-y divide-white/10 border-y border-white/10">
        {specs.map(({ icon: Icon, title, text }) => (
          <li key={title} className="flex items-center gap-5 py-5">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/[0.04] text-[#ffb224]">
              <Icon className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-lg font-bold tracking-[-0.01em]" style={wide}>
                {title}
              </h3>
              <p className="mt-0.5 text-sm text-white/65 sm:text-base">{text}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Specs() {
  const reduce = useReducedMotion();
  return (
    <section aria-labelledby="specs-title">
      {reduce ? (
        <SpecList />
      ) : (
        <>
          <div className="md:hidden">
            <SpecList />
          </div>
          <PinnedSpecs />
        </>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/*  Compare + final CTA                                                */
/* ------------------------------------------------------------------ */

function Compare() {
  return (
    <section className="pb-16 sm:pb-24" aria-labelledby="compare-title">
      <div className={container}>
        <div className="grid gap-10 overflow-hidden border border-white/10 bg-[#11161d] p-6 sm:p-10 lg:grid-cols-2 lg:items-center lg:p-14">
          <div>
            <h2
              id="compare-title"
              className="max-w-[16ch] text-[clamp(1.9rem,4.4vw,3.75rem)] font-extrabold leading-[1] tracking-[-0.025em]"
              style={wide}
            >
              Compare cars side by side
            </h2>
            <p className="mt-5 max-w-[44ch] text-base leading-relaxed text-white/70 sm:text-lg">
              Line up prices, specifications, features and variants for two or more cars.
            </p>
            <Magnetic className="mt-8 inline-block">
              <Link to={ROUTES.compare} className={btnPrimary}>
                Compare cars
                <ArrowUpRight className="h-5 w-5" aria-hidden="true" />
              </Link>
            </Magnetic>
          </div>

          {/* illustrative only, same as before */}
          <div aria-hidden="true" className="border border-white/10 bg-[#0a0e13] p-5 sm:p-6">
            <div className="mb-5 flex items-center justify-between text-sm font-semibold text-white/70">
              <span className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-[#ffb224]" />
                Car A
              </span>
              <span className="flex items-center gap-2">
                Car B
                <span className="h-2.5 w-2.5 rounded-full bg-white/50" />
              </span>
            </div>
            <div className="space-y-5">
              {compareRows.map(({ label, a, b }, i) => (
                <div key={label}>
                  <p className="mb-2 text-center text-xs text-white/50">{label}</p>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="flex justify-end">
                      <motion.div
                        initial={{ width: 0 }}
                        whileInView={{ width: `${a}%` }}
                        viewport={{ once: true, amount: 0.8 }}
                        transition={{ duration: 1.1, ease: EASE, delay: i * 0.12 }}
                        className="h-2.5 rounded-full bg-[#ffb224]"
                      />
                    </div>
                    <div className="flex justify-start">
                      <motion.div
                        initial={{ width: 0 }}
                        whileInView={{ width: `${b}%` }}
                        viewport={{ once: true, amount: 0.8 }}
                        transition={{ duration: 1.1, ease: EASE, delay: i * 0.12 }}
                        className="h-2.5 rounded-full bg-white/50"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function FinalCta() {
  return (
    <section className="relative overflow-hidden border-t border-white/10 py-24 text-center sm:py-36" aria-labelledby="final-title">
      <div className={container}>
        <h2
          id="final-title"
          className="mx-auto text-[clamp(2.25rem,7vw,6rem)] font-black uppercase leading-[1] tracking-[-0.03em]"
          style={wide}
        >
          <MaskLine>Your next car</MaskLine>
          <MaskLine delay={0.1}>starts here.</MaskLine>
        </h2>
        <Magnetic className="mt-10 inline-block">
          <Link to={ROUTES.vehicles} className={`${btnPrimary} h-14 px-9 text-base`}>
            Explore cars
            <ArrowUpRight className="h-5 w-5" aria-hidden="true" />
          </Link>
        </Magnetic>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/*  Page                                                               */
/* ------------------------------------------------------------------ */

export default function Home() {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['home-vehicles', 'popular'],
    queryFn: () => api.getVehicles({ page_size: 'all', ordering: 'starting_price' }),
  });

  const allVehicles = useMemo(
    () => (Array.isArray(data?.results) ? data.results : Array.isArray(data) ? data : []),
    [data],
  );

  // Hero lineup: flagged cars with photos if there are enough, otherwise the five priciest cars with photos.
  const featured = useMemo(() => {
    const withImage = allVehicles.filter((v) => vehicleImage(v));
    const flagged = withImage.filter((v) => v.is_popular || v.is_featured || v.featured || v.popular);
    if (flagged.length >= 3) return flagged.slice(0, 5);
    return [...withImage]
      .filter((v) => Number.isFinite(toNumber(v)))
      .sort((a, b) => toNumber(b) - toNumber(a))
      .slice(0, 5);
  }, [allVehicles]);

  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.6 }}
        className="w-full min-w-0 overflow-x-clip bg-[#0a0e13] text-[#eef1f3]"
        style={body}
      >
        <style>{`
          @import url('https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,500..900&family=Hanken+Grotesk:wght@400;500;600;700&display=swap');
          .cg-drop { position: absolute; border-radius: 50% 50% 50% 50% / 62% 62% 38% 38%; border: 1px solid rgba(255,255,255,0.2);
            background: radial-gradient(circle at 32% 26%, rgba(255,255,255,0.95) 0 7%, rgba(255,255,255,0.28) 20%, rgba(255,255,255,0.05) 58%, rgba(0,0,0,0.38) 100%);
            box-shadow: inset -1px -2px 3px rgba(0,0,0,0.45), 0 1px 2px rgba(0,0,0,0.4); }
          .cg-runner { position: absolute; width: var(--s); height: calc(var(--s) * 1.25); }
          .cg-runner .cg-drop { inset: 0; }
          .cg-trail { position: absolute; left: 50%; bottom: 60%; width: 2px; height: calc(var(--s) * 9); margin-left: -1px; border-radius: 2px;
            background: linear-gradient(to top, rgba(255,255,255,0.22), transparent); }
          @keyframes cg-drip {
            0% { transform: translateY(0); opacity: 0; }
            6% { opacity: 1; }
            22% { transform: translateY(calc(var(--travel) * 0.16)); }
            34% { transform: translateY(calc(var(--travel) * 0.2)); }
            62% { transform: translateY(calc(var(--travel) * 0.6)); }
            72% { transform: translateY(calc(var(--travel) * 0.64)); }
            94% { opacity: 1; }
            100% { transform: translateY(var(--travel)); opacity: 0; }
          }
          @media (prefers-reduced-motion: no-preference) {
            .cg-runner { animation: cg-drip var(--dur) cubic-bezier(0.45, 0, 0.3, 1) infinite; }
          }
        `}</style>

        <SEOHead
          title="Find Your Car. Know the Real Price. | Car Guide Media"
          description="Explore cars, compare specifications, discover variants, and calculate the on-road price for your state — all in one place."
        />

        <Hero />
        <Featured featured={featured} loading={isLoading} />
        <Discovery vehicles={allVehicles} isLoading={isLoading} isError={isError} refetch={refetch} />
        <Numbers vehicles={allVehicles} />
        <OnRoad vehicles={allVehicles} />
        <Specs />
        <Compare />
        <FinalCta />
      </motion.div>
    </MotionConfig>
  );
}