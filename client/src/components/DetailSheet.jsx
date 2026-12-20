import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  API_BASE_URL,
  CURRENCY_LABEL,
  LIBRARY_NAME,
  LIBRARY_TAG,
  RENTAL_DAYS,
} from '../constants';
import { useCart } from '../context/CartContext';

const INK_CIRCLES = [
  { cx: 190, cy: 330, delay: 0 },
  { cx: 430, cy: 600, delay: 120 },
  { cx: 320, cy: 120, delay: 220 },
  { cx: 110, cy: 760, delay: 300 },
  { cx: 510, cy: 250, delay: 360 },
  { cx: 330, cy: 860, delay: 420 },
  { cx: 290, cy: 470, delay: 180 },
];

export default function DetailSheet({
  book,
  open,
  getCoverRect,
  onCloseComplete,
}) {
  const { addItem } = useCart();
  const sheetRef = useRef(null);
  const closeBtnRef = useRef(null);
  const circleRefs = useRef([]);
  const lineRefs = useRef([]);
  const animsRef = useRef([]);
  const prevFocusRef = useRef(null);
  const closingRef = useRef(false);

  const [selectedFormat, setSelectedFormat] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null); // { ok: boolean, message: string }

  const formats = book?.formats || [];
  const availableFormats = formats.filter((f) => f.availableCopies > 0);
  const activeFmtObj = formats.find((f) => f.format === selectedFormat);
  const maxQty = activeFmtObj
    ? Math.min(5, Math.max(1, activeFmtObj.availableCopies))
    : 1;

  // Reset rental controls when book changes or sheet opens
  useEffect(() => {
    if (!book) return;
    const firstAvail = (book.formats || []).find((f) => f.availableCopies > 0);
    setSelectedFormat(firstAvail ? firstAvail.format : '');
    setQuantity(1);
    setResult(null);
  }, [book, open]);

  // Open animation
  useEffect(() => {
    if (!open || !book || !sheetRef.current) return;
    closingRef.current = false;
    prevFocusRef.current = document.activeElement;

    const sheet = sheetRef.current;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const rect = getCoverRect?.() || {
      top: window.innerHeight * 0.25,
      left: window.innerWidth * 0.35,
      right: window.innerWidth * 0.65,
      bottom: window.innerHeight * 0.75,
    };

    const top = Math.max(0, rect.top);
    const right = Math.max(0, window.innerWidth - rect.right);
    const bottom = Math.max(0, window.innerHeight - rect.bottom);
    const left = Math.max(0, rect.left);

    animsRef.current.forEach((a) => a.cancel());
    animsRef.current = [];

    sheet.style.visibility = 'visible';
    sheet.style.pointerEvents = 'auto';

    // Clip-path grow from cover rect
    const clipAnim = sheet.animate(
      [
        { clipPath: `inset(${top}px ${right}px ${bottom}px ${left}px round 3px)` },
        { clipPath: 'inset(0px 0px 0px 0px round 0px)' },
      ],
      {
        duration: reduced ? 1 : 1050,
        easing: 'cubic-bezier(0.76, 0, 0.18, 1)',
        fill: 'both',
      }
    );
    animsRef.current.push(clipAnim);

    // Masked text lines rise
    lineRefs.current.forEach((el, i) => {
      if (!el) return;
      const a = el.animate(
        [{ transform: 'translateY(110%)' }, { transform: 'translateY(0%)' }],
        {
          duration: reduced ? 1 : 900,
          delay: reduced ? 0 : 620 + i * 75,
          easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
          fill: 'both',
        }
      );
      animsRef.current.push(a);
    });

    // Ink-blot circles
    circleRefs.current.forEach((circle, i) => {
      if (!circle) return;
      const spec = INK_CIRCLES[i];
      if (reduced) {
        circle.setAttribute('r', '720');
      } else {
        circle.setAttribute('r', '0');
        const a = circle.animate(
          [{ r: 0 }, { r: 720 }],
          {
            duration: 1250,
            delay: 520 + spec.delay,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            fill: 'both',
          }
        );
        animsRef.current.push(a);
      }
    });

    // Focus close button
    closeBtnRef.current?.focus({ preventScroll: true });
  }, [open, book, getCoverRect]);

  function handleClose() {
    if (closingRef.current || !sheetRef.current) return;
    closingRef.current = true;
    const sheet = sheetRef.current;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const rect = getCoverRect?.() || {
      top: window.innerHeight * 0.25,
      left: window.innerWidth * 0.35,
      right: window.innerWidth * 0.65,
      bottom: window.innerHeight * 0.75,
    };
    const top = Math.max(0, rect.top);
    const right = Math.max(0, window.innerWidth - rect.right);
    const bottom = Math.max(0, window.innerHeight - rect.bottom);
    const left = Math.max(0, rect.left);

    const closeAnim = sheet.animate(
      [
        { clipPath: 'inset(0px 0px 0px 0px round 0px)' },
        { clipPath: `inset(${top}px ${right}px ${bottom}px ${left}px round 3px)` },
      ],
      {
        duration: reduced ? 1 : 850,
        easing: 'cubic-bezier(0.76, 0, 0.18, 1)',
        fill: 'both',
      }
    );

    closeAnim.onfinish = () => {
      sheet.style.visibility = 'hidden';
      sheet.style.pointerEvents = 'none';
      animsRef.current.forEach((a) => a.cancel());
      animsRef.current = [];
      closingRef.current = false;
      if (prevFocusRef.current && typeof prevFocusRef.current.focus === 'function') {
        prevFocusRef.current.focus({ preventScroll: true });
      }
      onCloseComplete?.();
    };
  }

  // Escape & focus trap
  useEffect(() => {
    if (!open) return;
    function onKeyDown(e) {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleClose();
        return;
      }
      if (e.key === 'Tab' && sheetRef.current) {
        const focusables = sheetRef.current.querySelectorAll(
          'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  async function handleAddToCart(e) {
    e.preventDefault();
    if (!book || !selectedFormat || submitting) return;
    setSubmitting(true);
    setResult(null);
    try {
      await addItem(book._id, selectedFormat, quantity);
      setResult({ ok: true, message: 'ADDED.' });
    } catch (err) {
      setResult({ ok: false, message: err.message || 'Could not add to cart.' });
    } finally {
      setSubmitting(false);
    }
  }

  const formatSummary = formats.map((f) => f.format.toUpperCase()).join(' · ');

  return (
    <section
      ref={sheetRef}
      className="detail"
      role="dialog"
      aria-modal="true"
      aria-label={book ? `${book.title} details` : 'Book details'}
      aria-hidden={!open}
    >
      <button
        ref={closeBtnRef}
        type="button"
        className="box detail-close"
        onClick={handleClose}
      >
        CLOSE
      </button>

      <div className="detail-brand" aria-hidden="true">
        <span className="lbl">{LIBRARY_NAME}</span>
        <span className="detail-brand-line" />
        <span className="lbl">{LIBRARY_TAG}</span>
      </div>

      {book && (
        <div className="detail-grid">
          <div className="detail-left">
            <div className="detail-mask">
              <div
                ref={(el) => {
                  lineRefs.current[0] = el;
                }}
                className="lbl detail-author"
              >
                {book.author}
              </div>
            </div>

            <div className="detail-mask">
              <h2
                ref={(el) => {
                  lineRefs.current[1] = el;
                }}
                className="detail-title"
              >
                {book.title}
              </h2>
            </div>

            <div className="detail-mask">
              <div
                ref={(el) => {
                  lineRefs.current[2] = el;
                }}
                className="lbl detail-meta"
              >
                {book.category} / {formatSummary}
              </div>
            </div>

            <div className="detail-mask">
              <p
                ref={(el) => {
                  lineRefs.current[3] = el;
                }}
                className="detail-desc"
              >
                {book.description}
              </p>
            </div>

            <div className="detail-mask">
              <p
                ref={(el) => {
                  lineRefs.current[4] = el;
                }}
                className="detail-note"
              >
                Rental fee {CURRENCY_LABEL} {book.rentalFee} per copy. Return within{' '}
                {RENTAL_DAYS} days of checkout.
              </p>
            </div>

            <div className="detail-mask">
              <form
                ref={(el) => {
                  lineRefs.current[5] = el;
                }}
                className="detail-form"
                onSubmit={handleAddToCart}
              >
                <div className="detail-formats" role="group" aria-label="Format">
                  {formats.map((f) => {
                    const out = f.availableCopies <= 0;
                    const active = selectedFormat === f.format;
                    return (
                      <button
                        key={f.format}
                        type="button"
                        disabled={out}
                        className={`box detail-fmt-btn ${active ? 'is-selected' : ''} ${
                          out ? 'is-out' : ''
                        }`}
                        onClick={() => {
                          setSelectedFormat(f.format);
                          setQuantity((q) =>
                            Math.min(q, Math.min(5, Math.max(1, f.availableCopies)))
                          );
                        }}
                      >
                        {out
                          ? `${f.format} — OUT OF STOCK`
                          : `${f.format} (${f.availableCopies} left)`}
                      </button>
                    );
                  })}
                </div>

                <div className="detail-actions">
                  <div className="detail-stepper" aria-label="Quantity">
                    <button
                      type="button"
                      className="box"
                      disabled={quantity <= 1 || availableFormats.length === 0}
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      aria-label="Decrease quantity"
                    >
                      −
                    </button>
                    <span className="lbl detail-qty">{quantity}</span>
                    <button
                      type="button"
                      className="box"
                      disabled={quantity >= maxQty || availableFormats.length === 0}
                      onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                      aria-label="Increase quantity"
                    >
                      +
                    </button>
                  </div>

                  <button
                    type="submit"
                    className="btn-primary detail-add-btn"
                    disabled={availableFormats.length === 0 || submitting}
                  >
                    {submitting ? 'ADDING...' : 'ADD TO RENTAL CART'}
                  </button>
                </div>

                {result && (
                  <p
                    className={`lbl detail-result ${
                      result.ok ? 'is-ok' : 'is-err'
                    }`}
                    role="status"
                  >
                    {result.message}{' '}
                    {result.ok && (
                      <Link to="/cart" className="form-link">
                        VIEW CART
                      </Link>
                    )}
                  </p>
                )}
              </form>
            </div>
          </div>

          <div className="detail-right">
            <svg
              className="detail-poster"
              viewBox="0 0 600 900"
              aria-label={`${book.title} cover`}
            >
              <defs>
                <filter id="ink-blot">
                  <feTurbulence
                    type="fractalNoise"
                    baseFrequency="0.011"
                    numOctaves="3"
                    seed="7"
                    result="noise"
                  />
                  <feDisplacementMap
                    in="SourceGraphic"
                    in2="noise"
                    scale="120"
                    xChannelSelector="R"
                    yChannelSelector="G"
                  />
                </filter>
                <mask id="ink-mask">
                  <rect width="600" height="900" fill="black" />
                  <g filter="url(#ink-blot)">
                    {INK_CIRCLES.map((c, idx) => (
                      <circle
                        key={idx}
                        ref={(el) => {
                          circleRefs.current[idx] = el;
                        }}
                        cx={c.cx}
                        cy={c.cy}
                        r="0"
                        fill="white"
                      />
                    ))}
                  </g>
                </mask>
              </defs>
              <image
                href={`${API_BASE_URL}/api/books/${book._id}/cover`}
                x="0"
                y="0"
                width="600"
                height="900"
                preserveAspectRatio="xMidYMid slice"
                mask="url(#ink-mask)"
              />
            </svg>
          </div>
        </div>
      )}
    </section>
  );
}
