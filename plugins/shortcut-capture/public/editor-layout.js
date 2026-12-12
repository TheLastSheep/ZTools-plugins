const TOOLBAR_WIDTH = 660; // 含左右留白，窄选区也要能放下整条工具栏。
const TOOLBAR_HEIGHT = 50;
const TOOLBAR_GAP = 4;
const SHADOW_SPACE = 18;

function clamp(value, min, max) {
  return Math.max(min, Math.min(value, max));
}

// macOS 直接返回全局逻辑坐标。Windows 选区是物理像素，转换时要保留副屏原点。
function selectionInDip(bounds, api, platform) {
  if (!bounds) return null;
  const { x, y, width, height } = bounds;
  if (![x, y, width, height].every(Number.isFinite) || width <= 0 || height <= 0) return null;
  if (platform !== "win32") return bounds;
  if (typeof api.screenToDipPoint !== "function") return null;

  const origin = api.screenToDipPoint({ x, y });
  const display = api.getDisplayNearestPoint(origin);
  const scale = display.scaleFactor || 1;
  const w = Math.max(1, Math.round(width / scale));
  const h = Math.max(1, Math.round(height / scale));
  // 单屏选区的右、下边界可能恰好落在另一块屏幕，优先按选区所在屏幕换算尺寸。
  const screen = display.bounds;
  if (origin.x + w <= screen.x + screen.width && origin.y + h <= screen.y + screen.height) {
    return { ...origin, width: w, height: h };
  }
  const end = api.screenToDipPoint({ x: x + width, y: y + height });
  return { ...origin, width: end.x - origin.x, height: end.y - origin.y };
}

/**
 * 固定画布的屏幕坐标，只调整工具栏和透明窗口的范围。
 * 缺少有效选区时由调用方沿用导入图片的居中布局。
 */
function captureLayout(bounds, api, platform) {
  const selection = selectionInDip(bounds, api, platform);
  if (!selection || selection.width <= 0 || selection.height <= 0) return null;
  const { x, y, width, height } = selection;
  const center = { x: x + Math.floor(width / 2), y: y + Math.floor(height / 2) };
  const display = api.getDisplayNearestPoint(center);
  const work = display.workArea || display.bounds;

  const barWidth = Math.min(TOOLBAR_WIDTH, work.width);
  const barX = clamp(center.x - Math.floor(barWidth / 2), work.x, work.x + work.width - barWidth);
  const below = Math.max(work.y, y + height + TOOLBAR_GAP);
  const above = y - TOOLBAR_GAP - TOOLBAR_HEIGHT;
  const lastTop = work.y + work.height - TOOLBAR_HEIGHT;
  // 下方放不下时翻到上方。上下都不足（如全屏）时浮在工作区底部。
  const barY = below <= lastTop ? below : above >= work.y ? Math.min(above, lastTop) : lastTop;

  // 仅裁掉放不下的阴影留白，不能因此挪动选区。
  const left = Math.min(barX, x - clamp(x - work.x, 0, 12));
  const firstTop = Math.min(y, barY);
  const top = firstTop - clamp(firstTop - work.y, 0, 8);
  const endX = x + width;
  const right = Math.max(barX + barWidth, endX + clamp(work.x + work.width - endX, 0, 12));
  const bottom = Math.max(y + height, barY + TOOLBAR_HEIGHT);
  const shadow = clamp(work.y + work.height - bottom, 0, SHADOW_SPACE);
  return {
    frame: { x: left, y: top, width: right - left, height: bottom - top + shadow },
    cssWidth: width,
    cssHeight: height,
    viewScale: 1,
    placement: {
      left: x - left,
      top: y - top,
      toolbarCenter: barX + barWidth / 2 - left,
      toolbarTop: barY - top
    }
  };
}

// 导入图片和旧版宿主没有选区信息，保留原有的鼠标居中、限制预览大小逻辑。
function centeredLayout(size, point, bounds, scale) {
  const cssWidth = Math.ceil(size.width / scale);
  const cssHeight = Math.ceil(size.height / scale);
  const heightBasedMaxWidth = Math.max(TOOLBAR_WIDTH - 40, Math.ceil(cssHeight * 5));
  const availableContentWidth = Math.min(bounds.width - 80, heightBasedMaxWidth);
  const availableContentHeight = bounds.height - 140;
  const viewScale = Math.min(1, availableContentWidth / cssWidth, availableContentHeight / cssHeight);
  const width = Math.max(TOOLBAR_WIDTH, Math.ceil(cssWidth * viewScale) + 24);
  const height = Math.max(260, Math.ceil(cssHeight * viewScale) + 64 + SHADOW_SPACE);
  return {
    frame: {
      x: clamp(point.x - Math.floor(width / 2), bounds.x, bounds.x + bounds.width - width),
      y: clamp(point.y - Math.floor(height / 2), bounds.y, bounds.y + bounds.height - height),
      width,
      height
    },
    cssWidth,
    cssHeight,
    viewScale
  };
}

module.exports = { captureLayout, centeredLayout };
