/**
 * The neck as a file: a standalone SVG, a PNG of it, and the download itself (TICKET-035).
 * Nothing here touches the DOM on import, because `Fretboard` is also rendered in Node.
 */

const MAX_SLUG = 80;
const ACCIDENTALS: [string, string][] = [
  ['♯', 'sharp'],
  ['♭', 'flat'],
  ['𝄪', 'double-sharp'],
  ['𝄫', 'double-flat'],
];

/** A view's name as a file name, without the extension. */
export function fileSlug(name: string): string {
  let slug = name.toLowerCase();
  for (const [sign, word] of ACCIDENTALS) slug = slug.replaceAll(sign, word);
  slug = slug.replace(/[^a-z0-9]+/g, '-').replace(/^-/, '');
  // Trimmed after the cut, which can itself end on a dash.
  return slug.slice(0, MAX_SLUG).replace(/-$/, '') || 'guitar-map';
}

const TITLE_SIZE = 20;
const MIN_TITLE_SIZE = 12;

/** The title at the largest size that fits `max`; too long even at the smallest, it is cut with `…`. */
export function fitTitle(
  title: string,
  max: number,
  measure: (text: string, size: number) => number,
): { text: string; size: number } {
  for (let size = TITLE_SIZE; size >= MIN_TITLE_SIZE; size--) {
    if (measure(title, size) <= max) return { text: title, size };
  }
  // Whole code points, so that 𝄫 is never halved. Halving the range each time
  // matters because a tuning name from a shared link can be very long.
  const chars = [...title];
  const cut = (n: number) => `${chars.slice(0, n).join('').trimEnd()}…`;
  let fits = 0;
  let tooLong = chars.length;
  while (tooLong - fits > 1) {
    const mid = (fits + tooLong) >> 1;
    if (measure(cut(mid), MIN_TITLE_SIZE) <= max) fits = mid;
    else tooLong = mid;
  }
  return { text: cut(fits), size: MIN_TITLE_SIZE };
}

/** A serialised SVG has neither the stylesheet nor the CSS variables, so these travel inline. */
const STYLES = [
  'fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'opacity', 'stop-color',
  'font-family', 'font-size', 'font-weight', 'text-anchor', 'paint-order',
];
const TITLE_BAND = 36;
/** Lines the title up with the left edge of the wood. */
const TITLE_MARGIN = 23;
/** Characters XML does not allow, even escaped. */
const NOT_XML = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g;

/** The live neck as SVG text that looks the same outside the app, with `title` above it. */
export function standaloneSvg(svg: SVGSVGElement, title: string): string {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  const live = [svg, ...svg.querySelectorAll<SVGElement>('*')];
  const copies = [clone, ...clone.querySelectorAll<SVGElement>('*')];
  // Every pair is styled before anything is removed, or the two lists would shift.
  live.forEach((el, i) => {
    const computed = getComputedStyle(el);
    for (const name of STYLES) {
      copies[i].removeAttribute(name);
      copies[i].style.setProperty(name, computed.getPropertyValue(name));
    }
  });
  for (const el of clone.querySelectorAll('.marquee, .fretzone')) el.remove();
  for (const el of copies) {
    el.removeAttribute('class');
    el.removeAttribute('tabindex');
    // Nothing can be pressed in a picture.
    if (el.getAttribute('role') === 'button') el.setAttribute('role', 'img');
  }

  const { width, height } = svg.viewBox.baseVal;
  const total = height + TITLE_BAND;
  clone.setAttribute('viewBox', `0 ${-TITLE_BAND} ${width} ${total}`);
  clone.setAttribute('width', String(width));
  clone.setAttribute('height', String(total));

  const root = getComputedStyle(svg);
  const add = (tag: 'rect' | 'text', attributes: Record<string, string | number>) => {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [name, value] of Object.entries(attributes)) el.setAttribute(name, String(value));
    return el;
  };
  const background = add('rect', {
    x: 0, y: -TITLE_BAND, width, height: total, fill: root.getPropertyValue('--panel').trim(),
  });

  const family = root.getPropertyValue('--font-ui').trim();
  const pen = document.createElement('canvas').getContext('2d')!;
  const fitted = fitTitle(title.replace(NOT_XML, ''), width - 2 * TITLE_MARGIN, (text, size) => {
    pen.font = `700 ${size}px ${family}`;
    return pen.measureText(text).width;
  });
  const heading = add('text', {
    x: TITLE_MARGIN, y: -8, fill: root.getPropertyValue('--ink').trim(),
    'font-family': family, 'font-size': fitted.size, 'font-weight': 700, 'text-anchor': 'start',
  });
  // Text, never markup: a tuning name can come from a shared link.
  heading.textContent = fitted.text;
  clone.prepend(background, heading);

  // The serialiser writes `xmlns` itself, from the element's namespace.
  return new XMLSerializer().serializeToString(clone);
}

export const svgBlob = (svg: string) => new Blob([svg], { type: 'image/svg+xml' });

/** A `standaloneSvg` drawn at twice its size. */
export async function pngBlob(svg: string): Promise<Blob> {
  const url = URL.createObjectURL(svgBlob(svg));
  try {
    const image = new Image();
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = () => reject(new Error('The SVG could not be drawn'));
      image.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth * 2;
    canvas.height = image.naturalHeight * 2;
    canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
    return await new Promise((resolve, reject) =>
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('The PNG could not be made')))),
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function downloadBlob(blob: Blob, filename: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  // Not at once: some browsers read the URL only after the click has been handled.
  setTimeout(() => URL.revokeObjectURL(link.href), 0);
}
