import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
} from 'framer-motion';
import { ArrowUpRight, Menu, X } from 'lucide-react';
import carGuideLogo from '../assets/Car Guide Media Logo Horizontal.png';
import Magnetic from './Magnetic';

const wide = { fontFamily: "'Archivo','Arial Black',system-ui,sans-serif", fontStretch: '125%' };
const body = { fontFamily: "'Hanken Grotesk','Inter',system-ui,sans-serif" };
const EASE = [0.16, 1, 0.3, 1];

const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ffb224] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a0e13]';

const navItems = [
  { name: 'Home', path: '/' },
  { name: 'Explore Cars', path: '/vehicles' },
  { name: 'On-Road Price', path: '/calculator' },
  { name: 'Reviews & News', path: '/blog' },
  { name: 'About Us', path: '/about' },
];

const FIND_CAR_PATH = '/vehicles';

const menuList = {
  hidden: {},
  show: { transition: { staggerChildren: 0.07, delayChildren: 0.25 } },
};
const menuItem = {
  hidden: { y: '105%' },
  show: { y: 0, transition: { duration: 0.8, ease: EASE } },
};

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const [compact, setCompact] = useState(false);
  const [hovered, setHovered] = useState(null);
  const location = useLocation();
  const reduce = useReducedMotion();
  const { scrollY } = useScroll();

  const isActive = (path) =>
    path === '/' ? location.pathname === '/' : location.pathname.startsWith(path);
  const activePath = navItems.find((i) => isActive(i.path))?.path ?? null;
  // One pill: it follows the cursor, then settles back on the current page.
  const target = hovered ?? activePath;

  useMotionValueEvent(scrollY, 'change', (y) => setCompact(y > 60));
  useEffect(() => {
    setCompact(window.scrollY > 60);
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!open) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <MotionConfig reducedMotion="user">
      <motion.header
        style={body}
        initial={{ y: -90, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.9, ease: EASE, delay: 0.1 }}
        className="pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-center px-3 pt-3 sm:px-5 sm:pt-4"
      >
        <style>{`@import url('https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,500..900&family=Hanken+Grotesk:wght@400;500;600;700&display=swap');`}</style>

        <div
          className={`pointer-events-auto flex w-full items-center justify-between gap-3 rounded-full border border-white/15 pl-2 pr-2 text-white shadow-[0_18px_50px_-20px_rgba(0,0,0,0.85)] backdrop-blur-2xl backdrop-saturate-150 transition-[max-width,padding,background-color] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            compact ? 'max-w-[900px] bg-[#0a0e13]/80 py-1.5' : 'max-w-[1240px] bg-[#0a0e13]/45 py-2.5'
          }`}
        >
          {/* Logo sits on a light chip so the dark wordmark stays legible on the glass */}
          <Link to="/" aria-label="Car Guide Media home" className={`shrink-0 rounded-full ${focusRing}`}>
            <motion.span
              initial={{ opacity: 0, y: -14, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ type: 'spring', stiffness: 200, damping: 16, delay: 0.35 }}
              className="flex items-center rounded-full bg-white px-3.5 py-1.5"
            >
              <img
                src={carGuideLogo}
                alt="Car Guide Media"
                className={`w-auto object-contain transition-[height] duration-500 ${compact ? 'h-6' : 'h-8'}`}
              />
            </motion.span>
          </Link>

          {/* Desktop links */}
          <nav aria-label="Main navigation" className="hidden lg:block">
            <ul className="flex items-center gap-0.5" onPointerLeave={() => setHovered(null)}>
              {navItems.map((item) => {
                const active = isActive(item.path);
                return (
                  <li key={item.path}>
                    <Magnetic strength={0.25}>
                      <Link
                        to={item.path}
                        aria-current={active ? 'page' : undefined}
                        onPointerEnter={() => setHovered(item.path)}
                        onFocus={() => setHovered(item.path)}
                        onBlur={() => setHovered(null)}
                        className={`relative block rounded-full px-4 py-2 text-[14px] font-semibold transition-colors duration-200 ${focusRing} ${
                          target === item.path ? 'text-white' : 'text-white/65'
                        }`}
                      >
                        {target === item.path && (
                          <motion.span
                            layoutId="nav-pill"
                            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                            className="absolute inset-0 rounded-full bg-white/[0.12] ring-1 ring-white/15"
                          />
                        )}
                        <span className="relative">{item.name}</span>
                        {active && (
                          <span className="absolute inset-x-0 -bottom-0.5 flex justify-center">
                            <motion.span
                              layoutId="nav-dot"
                              transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                              className="h-1 w-1 rounded-full bg-[#ffb224]"
                            />
                          </span>
                        )}
                      </Link>
                    </Magnetic>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="flex items-center gap-3">
            {!compact && (
              <span className="hidden items-center gap-2 rounded-full border border-white/15 px-3 py-1.5 text-xs font-semibold text-white/75 xl:inline-flex">
                <span className="relative flex h-2 w-2" aria-hidden="true">
                  <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400/60 motion-safe:animate-ping" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                </span>
                36 states covered
              </span>
            )}

            <div className="hidden sm:block">
              <Magnetic strength={0.3}>
                <Link
                  to={FIND_CAR_PATH}
                  className={`group relative inline-flex h-10 items-center gap-2 overflow-hidden rounded-full bg-[#ffb224] px-5 text-sm font-bold text-[#0a0e13] ${focusRing}`}
                >
                  {!reduce && (
                    <motion.span
                      aria-hidden="true"
                      className="absolute inset-y-0 left-0 w-1/3 -skew-x-12 bg-white/60"
                      animate={{ x: ['-160%', '480%'] }}
                      transition={{ duration: 1.2, ease: 'easeInOut', repeat: Infinity, repeatDelay: 3.4 }}
                    />
                  )}
                  <span className="relative">Find Your Car</span>
                  <ArrowUpRight
                    className="relative h-4 w-4 transition-transform duration-300 group-hover:rotate-45"
                    aria-hidden="true"
                  />
                </Link>
              </Magnetic>
            </div>

            <button
              type="button"
              onClick={() => setOpen((o) => !o)}
              className={`inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white transition-colors hover:border-[#ffb224] lg:hidden ${focusRing}`}
              aria-label={open ? 'Close menu' : 'Open menu'}
              aria-expanded={open}
              aria-controls="mobile-navigation"
            >
              {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </motion.header>

      {/* Mobile menu */}
      <AnimatePresence>
        {open && (
          <motion.div
            id="mobile-navigation"
            style={body}
            initial={{ clipPath: 'circle(0% at calc(100% - 40px) 40px)' }}
            animate={{ clipPath: 'circle(150% at calc(100% - 40px) 40px)' }}
            exit={{ clipPath: 'circle(0% at calc(100% - 40px) 40px)', transition: { duration: 0.45, ease: EASE } }}
            transition={{ duration: 0.8, ease: EASE }}
            className="fixed inset-0 z-40 overflow-y-auto bg-[#0a0e13]/95 px-5 pb-10 pt-28 text-white backdrop-blur-2xl lg:hidden"
          >
            <nav aria-label="Mobile navigation">
              <motion.ul variants={menuList} initial="hidden" animate="show" className="flex flex-col">
                {navItems.map((item) => {
                  const active = isActive(item.path);
                  return (
                    <li key={item.path} className="overflow-hidden border-b border-white/10">
                      <motion.div variants={menuItem}>
                        <Link
                          to={item.path}
                          aria-current={active ? 'page' : undefined}
                          className={`flex items-center justify-between py-5 text-[clamp(1.75rem,8vw,2.5rem)] font-extrabold tracking-[-0.02em] ${focusRing} ${
                            active ? 'text-[#ffb224]' : 'text-white'
                          }`}
                          style={wide}
                        >
                          {item.name}
                          <ArrowUpRight className="h-6 w-6 text-white/40" aria-hidden="true" />
                        </Link>
                      </motion.div>
                    </li>
                  );
                })}
              </motion.ul>

              <motion.div
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0, transition: { delay: 0.7, duration: 0.7, ease: EASE } }}
              >
                <Link
                  to={FIND_CAR_PATH}
                  className={`mt-8 inline-flex h-14 w-full items-center justify-center gap-2 rounded-full bg-[#ffb224] text-base font-bold text-[#0a0e13] ${focusRing}`}
                >
                  Find Your Car
                  <ArrowUpRight className="h-5 w-5" aria-hidden="true" />
                </Link>
                <p className="mt-5 flex items-center justify-center gap-2 text-xs font-semibold text-white/60">
                  <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
                  36 states covered
                </p>
              </motion.div>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>

      {/* The navbar floats now, so other pages get a spacer instead of sliding under it */}
      {location.pathname !== '/' && <div aria-hidden="true" className="h-20 sm:h-24" />}
    </MotionConfig>
  );
}