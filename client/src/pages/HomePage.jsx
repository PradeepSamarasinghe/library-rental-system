import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import DetailSheet from '../components/DetailSheet';
import {
  API_BASE_URL,
  LIBRARY_NAME,
  LIBRARY_TAG,
  RENTAL_DAYS,
} from '../constants';
import './HomePage.css';

const P = 1400;

function smoothstep(t) {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

function spineHue(id) {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) {
    hash = (hash * 31 + id.charCodeAt(i)) | 0;
  }
  return Math.abs(hash) % 360;
}

function formatInitials(formats) {
  const map = { Hardcover: 'HC', Paperback: 'PB', 'E-Book': 'EB' };
  return (formats || []).map((f) => map[f.format] || f.format.slice(0, 2).toUpperCase());
}

function surnameOf(author) {
  const parts = String(author || '').trim().split(/\s+/);
  return parts[parts.length - 1] || '';
}

export default function HomePage() {
  const { isAuthenticated, user, logout } = useAuth();
  const { totalItems, addItem } = useCart();

  const [books, setBooks] = useState([]);
  const [status, setStatus] = useState('loading'); // loading | error | empty | ready
  const [activeIdx, setActiveIdx] = useState(0);
  const [detailOpen, setDetailOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [coverErrors, setCoverErrors] = useState({});

  const probeRef = useRef(null);
  const nodeRefs = useRef([]);
  const spineRefs = useRef([]);
  const coverRefs = useRef([]);
  const quickAddRef = useRef(null);
  const rulerRef = useRef(null);
  const rulerDotRef = useRef(null);
  const cursorRef = useRef(null);
  const captionTitleRef = useRef(null);
  const captionAuthorRef = useRef(null);
  const captionInfoRef = useRef(null);

  const animRef = useRef({
    s: 0,
    T: 0,
    tiltX: 0,
    tiltY: 0,
    mx: window.innerWidth / 2,
    my: window.innerHeight / 2,
    cx: window.innerWidth / 2,
    cy: window.innerHeight / 2,
    hoverV: -1,
    lifts: new Map(),
    dotIdx: 0,
    lastActive: 0,
    dir: 1,
    dragging: false,
    dragStartX: 0,
    dragT0: 0,
    dragMoved: false,
    wheelTimer: null,
  });

  const N = books.length;
  const copies = useMemo(() => (N > 0 ? Math.max(1, Math.ceil(36 / N)) : 1), [N]);
  const M = N * copies;

  const virtualBooks = useMemo(() => {
    if (!N) return [];
    const list = [];
    for (let c = 0; c < copies; c += 1) {
      for (let i = 0; i < N; i += 1) {
        list.push({ book: books[i], v: c * N + i, i });
      }
    }
    return list;
  }, [books, N, copies]);

  const loadBooks = useCallback(async () => {
    setStatus('loading');
    try {
      const data = await api('/api/books?limit=50', { token: null });
      const list = data?.books || [];
      if (list.length === 0) {
        setBooks([]);
        setStatus('empty');
        return;
      }
      setBooks(list);
      const start = Math.floor(list.length / 2) + list.length * Math.floor(Math.max(1, Math.ceil(36 / list.length)) / 2);
      animRef.current.s = start;
      animRef.current.T = start;
      const initIdx = ((start % list.length) + list.length) % list.length;
      animRef.current.dotIdx = initIdx;
      animRef.current.lastActive = initIdx;
      setActiveIdx(initIdx);
      setStatus('ready');
    } catch {
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    loadBooks();
  }, [loadBooks]);

  // Preload covers around active book
  useEffect(() => {
    if (!N) return;
    for (let offset = -3; offset <= 3; offset += 1) {
      const idx = (((activeIdx + offset) % N) + N) % N;
      const b = books[idx];
      if (b?._id) {
        const img = new Image();
        img.src = `${API_BASE_URL}/api/books/${b._id}/cover`;
      }
    }
  }, [activeIdx, books, N]);

  // Caption mask-slide swap
  const swapCaptionLine = useCallback((container, text, dir) => {
    if (!container) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const oldChildren = Array.from(container.children);
    const next = document.createElement('span');
    next.textContent = text;
    next.style.display = 'block';
    container.appendChild(next);

    if (reduced) {
      oldChildren.forEach((c) => c.remove());
      return;
    }

    next.animate(
      [
        { transform: `translateY(${dir * 105}%)` },
        { transform: 'translateY(0%)' },
      ],
      { duration: 650, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)', fill: 'both' }
    );

    oldChildren.forEach((old) => {
      old.style.position = 'absolute';
      const anim = old.animate(
        [
          { transform: getComputedStyle(old).transform || 'translateY(0%)' },
          { transform: `translateY(${-dir * 105}%)` },
        ],
        { duration: 650, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)', fill: 'both' }
      );
      anim.onfinish = () => old.remove();
    });
  }, []);

  useEffect(() => {
    if (status !== 'ready' || !books[activeIdx]) return;
    const b = books[activeIdx];
    const dir = animRef.current.dir || 1;
    swapCaptionLine(captionTitleRef.current, b.title, dir);
    swapCaptionLine(captionAuthorRef.current, (b.author || '').toUpperCase(), dir);
    const fmts = (b.formats || []).map((f) => f.format.toUpperCase()).join(' · ');
    swapCaptionLine(
      captionInfoRef.current,
      `${(b.category || '').toUpperCase()} — ${fmts}`,
      dir
    );
  }, [activeIdx, books, status, swapCaptionLine]);

  // Main requestAnimationFrame loop
  useEffect(() => {
    if (status !== 'ready' || !N) return;
    let rafId = 0;
    let lastTime = performance.now();

    function frame(now) {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const st = animRef.current;
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const W = window.innerWidth;
      const H = probeRef.current?.getBoundingClientRect().height || Math.min(window.innerHeight * 0.47, W * 0.33);
      const ws = H * 0.17;
      const d = H * 0.667;
      const gap = H * 0.035;
      const U = W < 768 ? H * 1.05 : H * 1.3;
      const cy = W < 768 ? window.innerHeight * 0.43 : window.innerHeight * 0.41;

      // Precompute XS
      const steps = Math.ceil((3 * U) / 2) + 1;
      const XS = new Float32Array(steps);
      let acc = 0;
      for (let i = 1; i < steps; i += 1) {
        const u = i * 2;
        acc += 2 / (1 + Math.pow(u / U, 1.6));
        XS[i] = acc;
      }
      const xsc = (u) => {
        const idx = Math.min(steps - 1, Math.floor(Math.abs(u) / 2));
        return Math.sign(u) * XS[idx];
      };
      const scl = (u) => 1 / (1 + Math.pow(Math.abs(u) / U, 1.6));
      const F = (r) => {
        const br = Math.abs(r) < 1 ? (r + Math.sin(Math.PI * r) / Math.PI) / 2 : Math.sign(r) * 0.5;
        return r * (ws + gap) + (d - ws + 1.4 * gap) * br;
      };

      // Spring
      if (reduced) {
        st.s = st.T;
      } else {
        const k = st.dragging ? 18 : 5.2;
        st.s += (st.T - st.s) * (1 - Math.exp(-k * dt));
      }

      if (Math.abs(st.s) > 4 * M) {
        const shift = Math.trunc(st.s / M) * M;
        st.s -= shift;
        st.T -= shift;
      }

      // Active book
      const curActive = ((Math.round(st.s) % N) + N) % N;
      if (curActive !== st.lastActive) {
        st.dir = Math.sign(st.T - st.s) || 1;
        st.lastActive = curActive;
        setActiveIdx(curActive);
      }

      // Cover tilt
      const settled = Math.abs(st.T - st.s) < 0.3;
      const onCover =
        !detailOpen &&
        settled &&
        Math.abs(st.mx - W / 2) <= 0.55 * d &&
        Math.abs(st.my - cy) <= 0.55 * H;
      const targetTiltY = onCover
        ? ((st.mx - W / 2) / (0.55 * d)) * 8
        : ((st.mx - W / 2) / W) * 4;
      const targetTiltX = onCover ? -((st.my - cy) / (H / 2)) * 5 : 0;
      const tiltEase = reduced ? 1 : 1 - Math.exp(-7 * dt);
      st.tiltY += (targetTiltY - st.tiltY) * tiltEase;
      st.tiltX += (targetTiltX - st.tiltX) * tiltEase;

      // Update each virtual book
      for (let v = 0; v < M; v += 1) {
        const node = nodeRefs.current[v];
        if (!node) continue;

        let r = ((v - st.s) % M + M) % M;
        if (r >= M / 2) r -= M;

        const u = F(r);
        if (Math.abs(u) > U * 1.95) {
          node.style.display = 'none';
          continue;
        }
        node.style.display = '';

        const o = smoothstep(Math.max(0, 1 - Math.abs(r)));
        const sc = scl(u);
        const kScale = 1 / sc;

        const isHovered = Math.abs(r) > 0.5 && st.hoverV === v;
        const prevLift = st.lifts.get(v) || 0;
        const nextLift = reduced
          ? isHovered
            ? 1
            : 0
          : prevLift + ((isHovered ? 1 : 0) - prevLift) * (1 - Math.exp(-12 * dt));
        st.lifts.set(v, nextLift);

        const z = P * (1 - kScale) + o * H * 0.1;
        const x = xsc(u) * kScale;
        const y = (H * 0.5 * (1 - sc) * 0.42 + o * H * 0.012 - nextLift * H * 0.05) * kScale;
        const rotY =
          Math.sign(u) * Math.min(1, Math.abs(u) / U) * 26 * (1 - o) -
          90 * o +
          st.tiltY * o;
        const rotX = st.tiltX * o;

        node.style.transform = `translate3d(${x}px, ${y}px, ${z}px) rotateX(${rotX}deg) rotateY(${rotY}deg)`;
        node.style.zIndex = String(Math.round(3000 + z));

        const sp = spineRefs.current[v];
        if (sp) {
          sp.style.width = `${ws}px`;
          sp.style.left = `${-ws / 2}px`;
          sp.style.transform = `translateZ(${d / 2}px)`;
          sp.style.setProperty('--shade', String(Math.min(0.6, o * 0.55 + (1 - sc) * 0.32)));
        }

        const cv = coverRefs.current[v];
        if (cv) {
          cv.style.width = `${d}px`;
          cv.style.left = `${-d / 2}px`;
          cv.style.transform = `rotateY(90deg) translateZ(${ws / 2}px)`;
          cv.style.setProperty('--shade', String((1 - o) * 0.82));
        }
      }

      // Quick-add ring
      if (quickAddRef.current) {
        const qaScale = detailOpen ? 0 : smoothstep(Math.max(0, 1 - Math.abs(st.T - st.s) * 3));
        quickAddRef.current.style.left = `${W / 2 - d / 2 - 6}px`;
        quickAddRef.current.style.top = `${cy + 0.36 * H}px`;
        quickAddRef.current.style.transform = `translate(-50%, -50%) scale(${qaScale})`;
      }

      // Ruler dot
      if (rulerDotRef.current && N > 1) {
        const fIdx = ((Math.floor(st.s) % N) + N) % N;
        const frac = st.s - Math.floor(st.s);
        let targetDot = fIdx + frac;
        if (fIdx === N - 1) {
          targetDot = frac >= 0.5 ? 0 : N - 1;
        }
        if (Math.abs(targetDot - st.dotIdx) > 6 || reduced) {
          st.dotIdx = targetDot;
        } else {
          st.dotIdx += (targetDot - st.dotIdx) * (1 - Math.exp(-14 * dt));
        }
        rulerDotRef.current.style.left = `${(st.dotIdx / (N - 1)) * 100}%`;
      }

      // Custom cursor
      if (cursorRef.current) {
        const cEase = reduced ? 1 : 1 - Math.exp(-16 * dt);
        st.cx += (st.mx - st.cx) * cEase;
        st.cy += (st.my - st.cy) * cEase;
        cursorRef.current.style.left = `${st.cx}px`;
        cursorRef.current.style.top = `${st.cy}px`;
        cursorRef.current.classList.toggle('open', onCover);
      }

      rafId = requestAnimationFrame(frame);
    }

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [status, N, M, detailOpen]);

  // Pointer & keyboard listeners
  useEffect(() => {
    function onPointerMove(e) {
      animRef.current.mx = e.clientX;
      animRef.current.my = e.clientY;
      if (cursorRef.current) {
        const target = e.target;
        const isBtn = Boolean(target?.closest('button, a, .ruler'));
        const isSpine = !isBtn && Boolean(target?.closest('.sp'));
        cursorRef.current.classList.toggle('btn', isBtn);
        cursorRef.current.classList.toggle('spine', isSpine);
      }
    }

    function onKeyDown(e) {
      if (detailOpen) return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        animRef.current.T -= 1;
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        animRef.current.T += 1;
      } else if (e.key === 'Enter' && status === 'ready') {
        animRef.current.T = Math.round(animRef.current.T);
        setDetailOpen(true);
      }
    }

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [detailOpen, status]);

  function handleShelfPointerDown(e) {
    if (detailOpen) return;
    animRef.current.dragging = true;
    animRef.current.dragStartX = e.clientX;
    animRef.current.dragT0 = animRef.current.T;
    animRef.current.dragMoved = false;
  }

  function handleShelfPointerMove(e) {
    if (!animRef.current.dragging) return;
    const dx = e.clientX - animRef.current.dragStartX;
    if (Math.abs(dx) > 5) {
      animRef.current.dragMoved = true;
      const H = probeRef.current?.getBoundingClientRect().height || 300;
      const step = H * 0.17 + H * 0.035;
      animRef.current.T = animRef.current.dragT0 - dx / step;
    }
  }

  function handleShelfPointerUp() {
    if (!animRef.current.dragging) return;
    animRef.current.dragging = false;
    if (animRef.current.dragMoved) {
      animRef.current.T = Math.round(animRef.current.T);
    }
  }

  function handleWheel(e) {
    if (detailOpen) return;
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    const H = probeRef.current?.getBoundingClientRect().height || 300;
    const step = H * 0.17 + H * 0.035;
    animRef.current.T += (delta / step) * 0.5;
    clearTimeout(animRef.current.wheelTimer);
    animRef.current.wheelTimer = setTimeout(() => {
      animRef.current.T = Math.round(animRef.current.T);
    }, 160);
  }

  function handleBookClick(v) {
    if (animRef.current.dragMoved) return;
    let r = ((v - animRef.current.s) % M + M) % M;
    if (r >= M / 2) r -= M;
    if (Math.abs(r) < 0.5) {
      animRef.current.T = Math.round(animRef.current.T);
      setDetailOpen(true);
    } else {
      animRef.current.T = Math.round(animRef.current.T + r);
    }
  }

  function handleRulerClick(e) {
    if (!rulerRef.current || N <= 1) return;
    const rect = rulerRef.current.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const targetIdx = Math.round(ratio * (N - 1));
    const curIdx = ((Math.round(animRef.current.T) % N) + N) % N;
    let diff = targetIdx - curIdx;
    if (diff > N / 2) diff -= N;
    if (diff < -N / 2) diff += N;
    animRef.current.T = Math.round(animRef.current.T) + diff;
  }

  async function handleQuickAdd() {
    const book = books[activeIdx];
    if (!book) return;
    const avail = (book.formats || []).filter((f) => f.availableCopies > 0);
    if (avail.length === 1) {
      try {
        await addItem(book._id, avail[0].format, 1);
        setToast('Added to cart');
        setTimeout(() => setToast(''), 2200);
      } catch {
        setDetailOpen(true);
      }
    } else {
      setDetailOpen(true);
    }
  }

  const getActiveCoverRect = useCallback(() => {
    const v = ((Math.round(animRef.current.s) % M) + M) % M;
    const cv = coverRefs.current[v];
    return cv ? cv.getBoundingClientRect() : null;
  }, [M]);

  const activeBook = books[activeIdx] || null;
  const activeAvail = (activeBook?.formats || []).some((f) => f.availableCopies > 0);

  // Ruler ticks
  const rulerTicks = useMemo(() => {
    let prevChar = '';
    return books.map((b, i) => {
      const ch = (b.title || '?').trim().charAt(0).toUpperCase();
      const major = ch !== prevChar;
      prevChar = ch;
      return { i, ch, major };
    });
  }, [books]);

  return (
    <div className="home-root">
      <div ref={probeRef} className="h-probe" aria-hidden="true" />

      <header className="home-topbar">
        <Link to="/" className="home-brand">
          <span className="lbl">{LIBRARY_NAME}</span>
          <span className="home-brand-line" aria-hidden="true" />
          <span className="lbl">{LIBRARY_TAG}</span>
        </Link>

        <nav className="home-nav" aria-label="Primary">
          <Link to="/books" className="lbl">
            BOOKS
          </Link>
          <Link to="/cart" className="lbl">
            CART ({totalItems})
          </Link>
          {isAuthenticated ? (
            <span className="lbl">{user?.name?.split(' ')[0]?.toUpperCase() || 'ACCOUNT'}</span>
          ) : (
            <Link to="/login" className="lbl">
              LOGIN
            </Link>
          )}
          <button
            type="button"
            className="home-burger"
            aria-label="Menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((o) => !o)}
          >
            <span />
            <span />
          </button>
        </nav>
      </header>

      {menuOpen && (
        <div className="home-dropdown" role="menu">
          <Link to="/books" className="lbl home-dropdown-mobile-only" onClick={() => setMenuOpen(false)}>
            Books
          </Link>
          <Link to="/cart" className="lbl home-dropdown-mobile-only" onClick={() => setMenuOpen(false)}>
            Cart ({totalItems})
          </Link>
          {isAuthenticated ? (
            <>
              <Link to="/orders" className="lbl" onClick={() => setMenuOpen(false)}>
                My orders
              </Link>
              <button
                type="button"
                className="lbl"
                style={{ textAlign: 'left' }}
                onClick={() => {
                  logout();
                  setMenuOpen(false);
                }}
              >
                Log out
              </button>
            </>
          ) : (
            <>
              <Link to="/register" className="lbl" onClick={() => setMenuOpen(false)}>
                Register
              </Link>
              <Link to="/login" className="lbl" onClick={() => setMenuOpen(false)}>
                Log in
              </Link>
            </>
          )}
        </div>
      )}

      <div className="halftone halftone--read" aria-hidden="true">
        READ
      </div>
      <div className="halftone halftone--rent" aria-hidden="true">
        RENT
      </div>

      <div className="floor-shadow" aria-hidden="true" />

      {status === 'ready' && (
        <section
          className="shelf"
          role="listbox"
          aria-label="Book shelf"
          onPointerDown={handleShelfPointerDown}
          onPointerMove={handleShelfPointerMove}
          onPointerUp={handleShelfPointerUp}
          onPointerCancel={handleShelfPointerUp}
          onWheel={handleWheel}
        >
          <div className="stage">
            {virtualBooks.map(({ book, v }) => {
              const hue = spineHue(book._id || '');
              const unavail = !(book.formats || []).some((f) => f.availableCopies > 0);
              const coverUrl = `${API_BASE_URL}/api/books/${book._id}/cover`;
              const hasErr = coverErrors[book._id];

              return (
                <div
                  key={v}
                  ref={(el) => {
                    nodeRefs.current[v] = el;
                  }}
                  className="book-node"
                  role="option"
                  aria-selected={v % N === activeIdx}
                  onPointerEnter={() => {
                    animRef.current.hoverV = v;
                  }}
                  onPointerLeave={() => {
                    if (animRef.current.hoverV === v) animRef.current.hoverV = -1;
                  }}
                  onClick={() => handleBookClick(v)}
                >
                  <div
                    ref={(el) => {
                      spineRefs.current[v] = el;
                    }}
                    className="face sp"
                    style={{ backgroundColor: `hsl(${hue}, 42%, 30%)` }}
                  >
                    <span className="sp-ring" aria-hidden="true" />
                    <span className="sp-title">{book.title}</span>
                    <div className="sp-bottom">
                      <span className="sp-author">{surnameOf(book.author)}</span>
                      <span className="sp-fmts">
                        {formatInitials(book.formats).map((abbr) => (
                          <span key={abbr} style={{ display: 'block' }}>
                            {abbr}
                          </span>
                        ))}
                      </span>
                    </div>
                    {unavail && <span className="sp-unavail" aria-hidden="true" />}
                  </div>

                  <div
                    ref={(el) => {
                      coverRefs.current[v] = el;
                    }}
                    className={`face cv ${unavail ? 'is-unavail' : ''}`}
                  >
                    {hasErr ? (
                      <div
                        className="cv-fallback"
                        style={{ backgroundColor: `hsl(${hue}, 42%, 30%)` }}
                      >
                        {book.title}
                      </div>
                    ) : (
                      <img
                        src={coverUrl}
                        alt={book.title}
                        draggable={false}
                        onError={() =>
                          setCoverErrors((prev) => ({ ...prev, [book._id]: true }))
                        }
                      />
                    )}
                    {unavail && <span className="cv-unavail-badge">UNAVAILABLE</span>}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {status === 'ready' && activeAvail && (
        <button
          ref={quickAddRef}
          type="button"
          className="quick-add"
          aria-label="Quick add to cart"
          onClick={handleQuickAdd}
        />
      )}

      {toast && (
        <div className="toast-mask" role="status">
          <div className="lbl toast-inner">{toast}</div>
        </div>
      )}

      <div className="caption-wrap" aria-live="polite">
        {status === 'loading' && (
          <div className="caption-mask">
            <span className="lbl" style={{ color: 'var(--cobalt)' }}>
              LOADING THE SHELF
            </span>
          </div>
        )}
        {status === 'error' && (
          <>
            <div className="caption-mask">
              <span className="lbl" style={{ color: 'var(--danger)' }}>
                COULD NOT LOAD BOOKS
              </span>
            </div>
            <button type="button" className="box" onClick={loadBooks}>
              TRY AGAIN
            </button>
          </>
        )}
        {status === 'empty' && (
          <div className="caption-mask">
            <span className="lbl" style={{ color: 'var(--muted)' }}>
              THE SHELF IS EMPTY
            </span>
          </div>
        )}
        {status === 'ready' && (
          <>
            <div ref={captionTitleRef} className="caption-mask caption-title" />
            <div ref={captionAuthorRef} className="caption-mask lbl caption-author" />
            <div className="caption-rule" aria-hidden="true" />
            <div ref={captionInfoRef} className="caption-mask caption-info" />
          </>
        )}
      </div>

      {status === 'ready' && (
        <>
          <button
            type="button"
            className="shelf-arrow shelf-arrow--prev"
            aria-label="Previous book"
            onClick={() => {
              animRef.current.T -= 1;
            }}
          >
            <svg width="24" height="12" viewBox="0 0 24 12" fill="none">
              <path d="M6 1L1 6l5 5M1 6h23" stroke="currentColor" strokeWidth="1.2" />
            </svg>
          </button>

          <button
            type="button"
            className="shelf-arrow shelf-arrow--next"
            aria-label="Next book"
            onClick={() => {
              animRef.current.T += 1;
            }}
          >
            <svg width="24" height="12" viewBox="0 0 24 12" fill="none">
              <path d="M18 1l5 5-5 5M23 6H0" stroke="currentColor" strokeWidth="1.2" />
            </svg>
          </button>

          <div
            ref={rulerRef}
            className="ruler"
            role="slider"
            aria-label="Book index"
            aria-valuemin={1}
            aria-valuemax={N}
            aria-valuenow={activeIdx + 1}
            tabIndex={0}
            onClick={handleRulerClick}
          >
            <div className="ruler-line" />
            {rulerTicks.map(({ i, ch, major }, idx) => {
              const leftPct = N > 1 ? (i / (N - 1)) * 100 : 50;
              return (
                <div key={i}>
                  <span
                    className={`ruler-tick ${major ? 'ruler-tick--major' : 'ruler-tick--minor'}`}
                    style={{ left: `${leftPct}%` }}
                  />
                  {major && (
                    <span
                      className={`ruler-letter ${
                        i === 0 ? 'ruler-letter--first' : i === N - 1 ? 'ruler-letter--last' : ''
                      } ${idx % 2 === 1 ? 'ruler-letter--odd' : ''}`}
                      style={{ left: `${leftPct}%` }}
                    >
                      {ch}
                    </span>
                  )}
                </div>
              );
            })}
            <div ref={rulerDotRef} className="ruler-dot" />
          </div>
        </>
      )}

      <footer className="home-footer">
        <span className="lbl">© {LIBRARY_NAME}. ALL RIGHTS RESERVED.</span>
        <span className="lbl">RENTAL PERIOD: {RENTAL_DAYS} DAYS</span>
      </footer>

      <div ref={cursorRef} className="custom-cursor" aria-hidden="true">
        <span className="cursor-ring" />
        <span className="cursor-dot" />
        <span className="cursor-label">OPEN</span>
      </div>

      <DetailSheet
        book={activeBook}
        open={detailOpen}
        getCoverRect={getActiveCoverRect}
        onCloseComplete={() => setDetailOpen(false)}
      />
    </div>
  );
}
