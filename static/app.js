const FORMAT_SIZES = {
  "1080x1920": [1080, 1920],
  "1080x1080": [1080, 1080],
  "1920x1080": [1920, 1080],
  "336x280": [336, 280],
  "300x600": [300, 600],
  "300x250": [300, 250],
};

const SOCIAL_FORMATS = [
  ["1080x1920", "9:16 · 1080x1920"],
  ["1080x1080", "1:1 · 1080x1080"],
  ["1920x1080", "16:9 · 1920x1080"],
];

const GOOGLE_FORMATS = [
  ["336x280", "336x280"],
  ["300x600", "300x600"],
  ["300x250", "300x250"],
];

const IDS = [
  "channel",
  "hook",
  "bullets",
  "bridge",
  "cta",
  "font_family",
  "cta_preset",
  "background_color",
  "cta_background_color",
  "cta_text_color",
];

const LAYOUT = {
  contentHeight: 1350,
  minSafeMarginX: 42,
  maxSafeMarginX: 120,
  gapAfterHook: 34,
  gapAfterBullets: 30,
  gapAfterBridge: 38,
  bulletItemGap: 12,
  ctaWidthInset: 980,
  ctaHeight: 144,
  ctaRadiusInset: 26,
  ctaBottomMargin: 34,
};

const canvas = document.getElementById("preview");
const tabs = document.getElementById("tabs");
const warnings = document.getElementById("warnings");
const installButton = document.getElementById("install");
const installStatus = document.getElementById("install-status");
const defaults = Object.fromEntries(IDS.map((id) => [id, document.getElementById(id).value]));

let activeFormat = "1080x1920";
let deferredInstallPrompt = null;
let refreshId = 0;

function byId(id) {
  return document.getElementById(id);
}

function state() {
  return Object.fromEntries(IDS.map((id) => [id, byId(id).value]));
}

function currentFormats() {
  return byId("channel").value === "Google Display" ? GOOGLE_FORMATS : SOCIAL_FORMATS;
}

function font(family, size, weight = 400) {
  return `${weight} ${size}px "${family}", Arial, sans-serif`;
}

function tokens(draft, formatKey) {
  const family = draft.font_family || "Montserrat";
  if (formatKey === "300x600") {
    return {
      hook: font(family, 34, 700),
      bullet: font(family, 22),
      bridge: font(family, 22),
      cta: font(family, 34, 700),
      hookSpacing: 4,
      bulletSpacing: 6,
      bridgeSpacing: 3,
    };
  }
  if (formatKey === "336x280") {
    return {
      hook: font(family, 27, 700),
      bullet: font(family, 18),
      bridge: font(family, 18),
      cta: font(family, 30, 700),
      hookSpacing: 2,
      bulletSpacing: 4,
      bridgeSpacing: 2,
    };
  }
  if (formatKey === "300x250") {
    return {
      hook: font(family, 22, 700),
      bullet: font(family, 15),
      bridge: font(family, 15),
      cta: font(family, 24, 700),
      hookSpacing: 2,
      bulletSpacing: 3,
      bridgeSpacing: 2,
    };
  }
  return {
    hook: font(family, 78, 700),
    bullet: font(family, 58),
    bridge: font(family, 70),
    cta: font(family, 88, 700),
    hookSpacing: 8,
    bulletSpacing: 14,
    bridgeSpacing: 6,
  };
}

function textMetrics(draft, formatKey) {
  const [width] = FORMAT_SIZES[formatKey];
  if (["336x280", "300x600", "300x250"].includes(formatKey)) {
    return [12, Math.max(40, width - 24)];
  }
  const safe = Math.max(LAYOUT.minSafeMarginX, Math.min(LAYOUT.maxSafeMarginX, 60));
  return [safe, width - safe * 2];
}

function lineHeight(ctx, textFont) {
  ctx.font = textFont;
  const metrics = ctx.measureText("Ag");
  return Math.ceil(metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent) || 32;
}

function wrapText(ctx, text, textFont, maxWidth) {
  ctx.font = textFont;
  const output = [];
  const paragraphs = String(text || "").split(/\n/);
  for (const paragraph of paragraphs.length ? paragraphs : [""]) {
    const words = paragraph.trim().split(/\s+/).filter(Boolean);
    if (!words.length) {
      output.push("");
      continue;
    }
    let current = words[0];
    for (const word of words.slice(1)) {
      const candidate = `${current} ${word}`;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        output.push(current);
        current = word;
      }
    }
    output.push(current);
  }
  return output;
}

function measureWrapped(ctx, text, textFont, maxWidth, spacing) {
  const lines = wrapText(ctx, text, textFont, maxWidth);
  if (!lines.length) return 0;
  return lines.length * lineHeight(ctx, textFont) + Math.max(0, lines.length - 1) * spacing;
}

function drawWrapped(ctx, text, textFont, x, y, maxWidth, spacing, color = "#000000") {
  const lines = wrapText(ctx, text, textFont, maxWidth);
  const lh = lineHeight(ctx, textFont);
  ctx.font = textFont;
  ctx.fillStyle = color;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  lines.forEach((line, index) => ctx.fillText(line, x, y + index * (lh + spacing)));
  return lines.length * lh + Math.max(0, lines.length - 1) * spacing;
}

function bulletLines(text) {
  return String(text || "")
    .split(/\n/)
    .map((line) => line.replace(/^•/, "").trim())
    .filter(Boolean)
    .slice(0, 3);
}

function measureBullets(ctx, text, textFont, maxWidth, spacing) {
  const lines = bulletLines(text);
  return lines.reduce((total, line, index) => {
    const h = measureWrapped(ctx, `• ${line}`, textFont, maxWidth, spacing);
    return total + h + (index < lines.length - 1 ? LAYOUT.bulletItemGap : 0);
  }, 0);
}

function drawBullets(ctx, text, textFont, x, y, maxWidth, spacing) {
  let currentY = y;
  for (const line of bulletLines(text)) {
    currentY += drawWrapped(ctx, `• ${line}`, textFont, x, currentY, maxWidth, spacing);
    currentY += LAYOUT.bulletItemGap;
  }
  return Math.max(0, currentY - y - LAYOUT.bulletItemGap);
}

function contentBounds(formatKey) {
  const [, height] = FORMAT_SIZES[formatKey];
  if (formatKey !== "1080x1920") return [0, height];
  const top = Math.floor((height - LAYOUT.contentHeight) / 2);
  return [top, top + LAYOUT.contentHeight];
}

function ctaRect(textBottomY, draft, formatKey, columnX = null, columnWidth = null) {
  const [width] = FORMAT_SIZES[formatKey];
  const [, contentBottom] = contentBounds(formatKey);
  const ctaY = Math.min(
    textBottomY + LAYOUT.gapAfterBridge,
    contentBottom - LAYOUT.ctaHeight - LAYOUT.ctaBottomMargin
  );
  if (draft.cta_preset === "Full") {
    return [0, ctaY, width, ctaY + LAYOUT.ctaHeight];
  }
  if (columnX !== null && columnWidth !== null) {
    const w = Math.max(320, columnWidth - 60);
    const x = columnX + Math.floor((columnWidth - w) / 2);
    return [x, ctaY, x + w, ctaY + LAYOUT.ctaHeight];
  }
  const w = Math.min(LAYOUT.ctaWidthInset, width - 40);
  const x = Math.floor((width - w) / 2);
  return [x, ctaY, x + w, ctaY + LAYOUT.ctaHeight];
}

function roundRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function drawCta(ctx, draft, textFont, rect, radius = null, maxLines = 1, paddingX = 0) {
  const [x0, y0, x1, y1] = rect;
  const ctaRadius = radius ?? (draft.cta_preset === "Full" ? 0 : LAYOUT.ctaRadiusInset);
  roundRect(ctx, x0, y0, x1 - x0, y1 - y0, ctaRadius);
  ctx.fillStyle = draft.cta_background_color;
  ctx.fill();

  const availableWidth = Math.max(20, x1 - x0 - paddingX * 2);
  let lines = wrapText(ctx, String(draft.cta || "").toUpperCase().trim(), textFont, availableWidth);
  if (maxLines === 1) {
    lines = [lines.join(" ")];
  } else if (lines.length > maxLines) {
    const split = Math.max(1, Math.floor(lines.length / 2));
    lines = [lines.slice(0, split).join(" "), lines.slice(split).join(" ")];
  }

  const lh = lineHeight(ctx, textFont);
  const gap = 4;
  const blockHeight = lines.length * lh + Math.max(0, lines.length - 1) * gap;
  let y = y0 + (y1 - y0 - blockHeight) / 2;
  ctx.font = textFont;
  ctx.fillStyle = draft.cta_text_color;
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  for (const line of lines) {
    ctx.fillText(line, (x0 + x1) / 2, y);
    y += lh + gap;
  }
}

function clearCanvas(ctx, draft, width, height) {
  ctx.fillStyle = draft.background_color;
  ctx.fillRect(0, 0, width, height);
}

function renderPortrait(ctx, draft, formatKey) {
  const [width, height] = FORMAT_SIZES[formatKey];
  const t = tokens(draft, formatKey);
  clearCanvas(ctx, draft, width, height);
  const [contentTop] = contentBounds(formatKey);
  const [x, textWidth] = textMetrics(draft, formatKey);
  const hookHeight = measureWrapped(ctx, draft.hook.trim(), t.hook, textWidth, t.hookSpacing);
  const bulletsHeight = measureBullets(ctx, draft.bullets, t.bullet, textWidth, t.bulletSpacing);
  const bridgeText = draft.bridge.trim();
  const bridgeHeight = bridgeText ? measureWrapped(ctx, bridgeText, t.bridge, textWidth, t.bridgeSpacing) : 0;
  const blockHeight = hookHeight + LAYOUT.gapAfterHook + bulletsHeight + LAYOUT.gapAfterBullets + bridgeHeight + LAYOUT.gapAfterBridge + LAYOUT.ctaHeight;
  let y = contentTop + Math.max(0, Math.floor((LAYOUT.contentHeight - blockHeight) / 2) - 18);
  y += drawWrapped(ctx, draft.hook.trim(), t.hook, x, y, textWidth, t.hookSpacing) + LAYOUT.gapAfterHook;
  y += drawBullets(ctx, draft.bullets, t.bullet, x, y, textWidth, t.bulletSpacing) + LAYOUT.gapAfterBullets;
  if (bridgeText) y += drawWrapped(ctx, bridgeText, t.bridge, x, y, textWidth, t.bridgeSpacing);
  drawCta(ctx, draft, t.cta, ctaRect(y, draft, formatKey));
}

function renderSquare(ctx, draft, formatKey) {
  const [width, height] = FORMAT_SIZES[formatKey];
  const t = tokens(draft, formatKey);
  clearCanvas(ctx, draft, width, height);
  const [x, textWidth] = textMetrics(draft, formatKey);
  const hookHeight = measureWrapped(ctx, draft.hook.trim(), t.hook, textWidth, t.hookSpacing);
  const bulletsHeight = measureBullets(ctx, draft.bullets, t.bullet, textWidth, t.bulletSpacing);
  const gapAfterHook = 24;
  const blockHeight = hookHeight + gapAfterHook + bulletsHeight + LAYOUT.gapAfterBridge + LAYOUT.ctaHeight;
  let y = Math.max(20, Math.floor((height - blockHeight) / 2) - 12);
  y += drawWrapped(ctx, draft.hook.trim(), t.hook, x, y, textWidth, t.hookSpacing) + gapAfterHook;
  y += drawBullets(ctx, draft.bullets, t.bullet, x, y, textWidth, t.bulletSpacing);
  drawCta(ctx, draft, t.cta, ctaRect(y, draft, formatKey));
}

function renderLandscape(ctx, draft, formatKey) {
  const [width, height] = FORMAT_SIZES[formatKey];
  const t = tokens(draft, formatKey);
  clearCanvas(ctx, draft, width, height);
  const safe = 60;
  const gutter = 40;
  const colWidth = Math.floor((width - safe * 2 - gutter) / 2);
  const leftX = safe;
  const rightX = leftX + colWidth + gutter;

  const hookHeight = measureWrapped(ctx, draft.hook.trim(), t.hook, colWidth, t.hookSpacing);
  const bulletsHeight = measureBullets(ctx, draft.bullets, t.bullet, colWidth, t.bulletSpacing);
  const leftTotal = hookHeight + 30 + bulletsHeight;
  let leftY = Math.max(32, Math.floor((height - leftTotal) / 2) - 10);
  leftY += drawWrapped(ctx, draft.hook.trim(), t.hook, leftX, leftY, colWidth, t.hookSpacing) + 30;
  leftY += drawBullets(ctx, draft.bullets, t.bullet, leftX, leftY, colWidth, t.bulletSpacing);

  const bridgeText = draft.bridge.trim();
  const bridgeHeight = bridgeText ? measureWrapped(ctx, bridgeText, t.bridge, colWidth, t.bridgeSpacing) : 0;
  const includeCta = draft.cta_preset !== "Full";
  const rightBlock = bridgeHeight + (bridgeText ? 28 : 0) + (includeCta ? LAYOUT.ctaHeight : 0);
  let rightY = Math.max(64, Math.floor((height - rightBlock) / 2) - 8);
  let rightBottom = rightY;
  if (bridgeText) {
    const drawn = drawWrapped(ctx, bridgeText, t.bridge, rightX, rightY, colWidth, t.bridgeSpacing);
    rightBottom = rightY + drawn;
    rightY += drawn + 28;
  }
  const rect = draft.cta_preset === "Full"
    ? ctaRect(Math.max(leftY, rightBottom), draft, formatKey)
    : ctaRect(rightY - LAYOUT.gapAfterBridge, draft, formatKey, rightX, colWidth);
  drawCta(ctx, draft, t.cta, rect);
}

function renderGoogle(ctx, draft, formatKey) {
  const [width, height] = FORMAT_SIZES[formatKey];
  const t = tokens(draft, formatKey);
  clearCanvas(ctx, draft, width, height);
  const [x, textWidth] = textMetrics(draft, formatKey);
  const hook = draft.hook.trim();
  const bridge = draft.bridge.trim();
  const showBridge = formatKey === "300x600" && bridge;
  const hookHeight = measureWrapped(ctx, hook, t.hook, textWidth, t.hookSpacing);
  const bulletsHeight = measureBullets(ctx, draft.bullets, t.bullet, textWidth, t.bulletSpacing);
  const bridgeHeight = showBridge ? measureWrapped(ctx, bridge, t.bridge, textWidth, t.bridgeSpacing) : 0;
  const gapHook = formatKey === "300x600" ? 14 : 10;
  const gapBullets = formatKey === "300x600" ? 14 : 10;
  const gapBridge = 12;
  const ctaHeight = formatKey === "336x280" ? 58 : formatKey === "300x250" ? 52 : 92;
  const bulletGap = Math.min(LAYOUT.bulletItemGap, formatKey === "300x250" ? 6 : 10);
  const blockHeight = hookHeight + gapHook + bulletsHeight + (bridgeHeight ? gapBullets + bridgeHeight : 0) + gapBridge + ctaHeight;
  let y = Math.max(8, Math.floor((height - blockHeight) / 2));
  y += drawWrapped(ctx, hook, t.hook, x, y, textWidth, t.hookSpacing) + gapHook;
  const originalBulletGap = LAYOUT.bulletItemGap;
  LAYOUT.bulletItemGap = bulletGap;
  y += drawBullets(ctx, draft.bullets, t.bullet, x, y, textWidth, t.bulletSpacing);
  LAYOUT.bulletItemGap = originalBulletGap;
  if (bridgeHeight) {
    y += gapBullets;
    y += drawWrapped(ctx, bridge, t.bridge, x, y, textWidth, t.bridgeSpacing);
  }
  y += gapBridge;
  const ctaY = Math.min(y, height - ctaHeight - 10);
  const rect = draft.cta_preset === "Full"
    ? [0, ctaY, width, ctaY + ctaHeight]
    : [Math.floor((width - Math.max(220, width - 24)) / 2), ctaY, Math.floor((width + Math.max(220, width - 24)) / 2), ctaY + ctaHeight];
  drawCta(ctx, draft, t.cta, rect, draft.cta_preset === "Full" ? 0 : 18, formatKey === "300x600" ? 2 : 1, 14);
}

function renderTo(canvasElement, formatKey, draft) {
  const [width, height] = FORMAT_SIZES[formatKey];
  canvasElement.width = width;
  canvasElement.height = height;
  const ctx = canvasElement.getContext("2d");
  ctx.imageSmoothingEnabled = true;
  if (formatKey === "1080x1920") renderPortrait(ctx, draft, formatKey);
  else if (formatKey === "1080x1080") renderSquare(ctx, draft, formatKey);
  else if (formatKey === "1920x1080") renderLandscape(ctx, draft, formatKey);
  else renderGoogle(ctx, draft, formatKey);
}

function updateWarnings(draft) {
  const notes = [];
  if (draft.hook.length > 110) notes.push("Hook oltre 110 caratteri");
  if (draft.bridge.length > 54) notes.push("Bridge oltre 54 caratteri");
  if (draft.cta.length > 24) notes.push("CTA oltre 24 caratteri");
  if (bulletLines(draft.bullets).length > 3) notes.push("Uso solo le prime 3 bullet");
  warnings.textContent = notes.join(" · ");
}

function renderPreview() {
  window.clearTimeout(refreshId);
  refreshId = window.setTimeout(async () => {
    await document.fonts.ready;
    const draft = state();
    renderTo(canvas, activeFormat, draft);
    updateWarnings(draft);
  }, 40);
}

function buildTabs() {
  tabs.innerHTML = "";
  const formats = currentFormats();
  if (!formats.some(([key]) => key === activeFormat)) {
    activeFormat = formats[0][0];
  }
  for (const [key, label] of formats) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "tab";
    button.textContent = label;
    button.role = "tab";
    button.setAttribute("aria-selected", key === activeFormat ? "true" : "false");
    button.addEventListener("click", () => {
      activeFormat = key;
      buildTabs();
      renderPreview();
    });
    tabs.appendChild(button);
  }
}

function downloadCanvas(canvasElement, filename) {
  canvasElement.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, "image/png");
}

async function exportFormat(formatKey) {
  await document.fonts.ready;
  const output = document.createElement("canvas");
  renderTo(output, formatKey, state());
  downloadCanvas(output, `facebook-banner-${formatKey}.png`);
}

function resetAll() {
  for (const [id, value] of Object.entries(defaults)) {
    byId(id).value = value;
  }
  activeFormat = currentFormats()[0][0];
  buildTabs();
  renderPreview();
}

function bindInputs() {
  for (const id of IDS) {
    byId(id).addEventListener("input", () => {
      if (id === "channel") {
        activeFormat = currentFormats()[0][0];
        buildTabs();
      }
      renderPreview();
    });
  }
  byId("reset").addEventListener("click", resetAll);
  byId("download_active").addEventListener("click", () => exportFormat(activeFormat));
  byId("download_all").addEventListener("click", async () => {
    for (const [formatKey] of currentFormats()) {
      await exportFormat(formatKey);
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  });
}

function setupInstall() {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredInstallPrompt = event;
    installButton.classList.remove("hidden");
    installStatus.textContent = "Installabile";
  });

  installButton.addEventListener("click", async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    installButton.classList.add("hidden");
  });

  window.addEventListener("appinstalled", () => {
    installStatus.textContent = "Installata";
  });
}

async function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  try {
    const registration = await navigator.serviceWorker.register("./sw.js");
    installStatus.textContent = registration.active ? "Offline attivo" : "Offline in preparazione";
  } catch {
    installStatus.textContent = "Offline non disponibile";
  }
}

bindInputs();
setupInstall();
buildTabs();
renderPreview();
registerServiceWorker();
