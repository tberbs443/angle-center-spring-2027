const landing = document.querySelector('.landing');
const art = document.querySelector('.landing-art');
const image = art.querySelector('img');
const canvas = art.querySelector('canvas');
const output = canvas.getContext('2d');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

const cellSize = 9;
const contrast = 1.58;
const density = 0.2;
const animationSpeed = 1;
const animationIntensity = 0.6;
const ditherThresholds = [0, 7, 3, 6, 5, 2, 4, 1, 8];
const base = document.createElement('canvas');
const sample = document.createElement('canvas');
const baseContext = base.getContext('2d');
const sampleContext = sample.getContext('2d', {willReadFrequently: true});
let accents = [];
let frameId = 0;
let lastFrame = 0;

function forwardDashboardAnchor() {
  if (!location.hash) return;
  const dashboard = new URL(landing.href);
  dashboard.hash = location.hash;
  location.replace(dashboard);
}

forwardDashboardAnchor();
window.addEventListener('hashchange', forwardDashboardAnchor);

let exitTimer;
function openDashboard() {
  clearTimeout(exitTimer);
  art.removeEventListener('animationend', openDashboard);
  location.assign(landing.href);
}

landing.addEventListener('click', event => {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || reducedMotion.matches) return;

  event.preventDefault();
  if (landing.classList.contains('is-leaving')) return;

  art.addEventListener('animationend', openDashboard);
  landing.classList.add('is-leaving');
  // Continue if the browser suppresses the animation event.
  exitTimer = setTimeout(openDashboard, 560);
});

window.addEventListener('pageshow', () => {
  clearTimeout(exitTimer);
  art.removeEventListener('animationend', openDashboard);
  landing.classList.remove('is-leaving');
});

function averageCell(pixels, width, height, left, top) {
  let red = 0;
  let green = 0;
  let blue = 0;
  let alphaSum = 0;
  const right = Math.min(left + cellSize, width);
  const bottom = Math.min(top + cellSize, height);

  for (let y = top; y < bottom; y += 1) {
    for (let x = left; x < right; x += 1) {
      const index = (y * width + x) * 4;
      const alpha = pixels[index + 3] / 255;
      red += pixels[index] * alpha;
      green += pixels[index + 1] * alpha;
      blue += pixels[index + 2] * alpha;
      alphaSum += alpha;
    }
  }

  const opacity = alphaSum / ((right - left) * (bottom - top));
  if (opacity < 0.03) return null;

  return {red: red / alphaSum, green: green / alphaSum, blue: blue / alphaSum, opacity};
}

function drawDither() {
  const width = Math.round(art.clientWidth);
  const height = Math.round(art.clientHeight);
  const scale = Math.min(window.devicePixelRatio || 1, 2);
  if (!width || !height) return;

  sample.width = width;
  sample.height = height;
  canvas.width = base.width = Math.round(width * scale);
  canvas.height = base.height = Math.round(height * scale);
  baseContext.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
  output.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);

  const fit = Math.min(width / image.naturalWidth, height / image.naturalHeight) * 0.96;
  const imageWidth = image.naturalWidth * fit;
  const imageHeight = image.naturalHeight * fit;
  sampleContext.drawImage(image, (width - imageWidth) / 2, (height - imageHeight) / 2, imageWidth, imageHeight);
  const pixels = sampleContext.getImageData(0, 0, width, height).data;

  const spacing = cellSize / 3;
  accents = [];
  for (let y = 0; y < height; y += cellSize) {
    for (let x = 0; x < width; x += cellSize) {
      const color = averageCell(pixels, width, height, x, y);
      if (!color) continue;

      const luminance = (0.2126 * color.red + 0.7152 * color.green + 0.0722 * color.blue) / 255;
      const tone = Math.max(0, Math.min(1, (luminance - 0.5) * contrast + 0.5));
      const ink = (density + tone * (1 - density)) * color.opacity;

      // Lift the dark navy enough to keep the logo legible on the dark page.
      const red = Math.round(color.red * 0.89 + 25);
      const green = Math.round(color.green * 0.89 + 27);
      const blue = Math.round(color.blue * 0.86 + 35);
      baseContext.fillStyle = `rgb(${red} ${green} ${blue})`;

      for (let dot = 0; dot < ditherThresholds.length; dot += 1) {
        const threshold = ditherThresholds[dot] / 9;
        const alpha = Math.max(0, Math.min(1, (ink - threshold) * 4));
        if (!alpha) continue;

        const dotX = x + (dot % 3) * spacing;
        const dotY = y + Math.floor(dot / 3) * spacing;
        baseContext.globalAlpha = alpha * color.opacity;
        baseContext.fillRect(dotX + 0.35, dotY + 0.35, 1.25 + tone, 1.25 + tone);

        if (dot === 4 && tone > 0.13 && color.opacity > 0.5) {
          accents.push({x: dotX, y: dotY, phase: (x * 0.19 + y * 0.29) % (Math.PI * 2)});
        }
      }
    }
  }

  paintFrame(0);
  art.classList.add('is-rendered');
}

function paintFrame(time) {
  const width = sample.width;
  const height = sample.height;
  output.clearRect(0, 0, width, height);
  output.globalAlpha = 1;
  output.drawImage(base, 0, 0, width, height);
  if (reducedMotion.matches) return;

  output.fillStyle = '#e8f5ff';
  for (const dot of accents) {
    const shimmer = Math.sin(time * 0.008 * animationSpeed + dot.phase + dot.y * 0.015);
    if (shimmer < 0.45) continue;
    output.globalAlpha = (shimmer - 0.45) * animationIntensity;
    output.fillRect(dot.x + 0.35, dot.y + 0.35, 2, 2);
  }
  output.globalAlpha = 1;
}

function animate(time) {
  if (time - lastFrame >= 33) {
    paintFrame(time);
    lastFrame = time;
  }
  frameId = requestAnimationFrame(animate);
}

function syncMotion() {
  cancelAnimationFrame(frameId);
  if (reducedMotion.matches) paintFrame(0);
  else if (!document.hidden) frameId = requestAnimationFrame(animate);
}

if (output && sampleContext && baseContext && !location.hash) {
  image.decode().then(() => {
    const resize = new ResizeObserver(drawDither);
    resize.observe(art);
    document.addEventListener('visibilitychange', syncMotion);
    reducedMotion.addEventListener('change', syncMotion);
    drawDither();
    syncMotion();
  }).catch(() => {
    // The image and dashboard link remain usable when Canvas cannot render.
  });
}
