import assert from 'node:assert/strict'
import test from 'node:test'
import layout from '../public/editor-layout.js'

const { captureLayout, centeredLayout } = layout
const retina = {
  bounds: { x: 1470, y: 0, width: 2560, height: 1440 },
  workArea: { x: 1470, y: 30, width: 2560, height: 1410 },
  scaleFactor: 2
}
const mac = { getDisplayNearestPoint: () => retina }

function canvasRect({ frame, cssWidth, cssHeight, placement, viewScale }) {
  return {
    x: frame.x + placement.left,
    y: frame.y + placement.top,
    width: cssWidth * viewScale,
    height: cssHeight * viewScale
  }
}

test('Retina 上保留选区的逻辑尺寸，超宽选区不缩小', () => {
  for (const rect of [
    { x: 1800, y: 300, width: 401, height: 201 },
    { x: 1470, y: 30, width: 36, height: 28 },
    { x: 1500, y: 100, width: 2400, height: 45 }
  ]) {
    const result = captureLayout(rect, mac, 'darwin')
    assert.deepEqual(canvasRect(result), rect)
    assert.ok(result.frame.y >= retina.workArea.y)
    assert.ok(result.frame.y + result.placement.toolbarTop >= rect.y + rect.height)
  }
})

test('右下角选区保持原位，工具栏移至选区上方', () => {
  const rect = { x: 3950, y: 1370, width: 80, height: 70 }
  const result = captureLayout(rect, mac, 'darwin')
  assert.deepEqual(canvasRect(result), rect)
  const { frame, placement } = result
  assert.ok(frame.y + placement.toolbarTop + 50 <= rect.y)
  assert.ok(frame.x + frame.width <= 4030)
  assert.ok(frame.y + frame.height <= 1440)
})

test('全屏保留菜单栏区域，工具栏在可用工作区内', () => {
  const result = captureLayout(retina.bounds, mac, 'darwin')
  assert.deepEqual(canvasRect(result), retina.bounds)
  assert.deepEqual(result.frame, retina.bounds)
  assert.equal(result.placement.toolbarTop + 50, 1440)
})

test('Windows 150% 缩放的负坐标副屏，以该屏原点换算选区', () => {
  const api = {
    screenToDipPoint: ({ x, y }) => ({ x: -1280 + Math.round((x + 1920) / 1.5), y: Math.round(y / 1.5) }),
    getDisplayNearestPoint: () => ({
      bounds: { x: -1280, y: 0, width: 1280, height: 720 },
      scaleFactor: 1.5
    })
  }
  const result = captureLayout({ x: -600, y: 150, width: 600, height: 300 }, api, 'win32')
  assert.deepEqual(canvasRect(result), { x: -400, y: 100, width: 400, height: 200 })
  assert.equal(result.frame.x + result.frame.width, 0)
})

test('Windows 跨越 125% 和 100% 两块屏幕时换算两个端点', () => {
  const api = {
    screenToDipPoint: ({ x, y }) => x < 2000
      ? { x: Math.round(x / 1.25), y: Math.round(y / 1.25) }
      : { x: 1600 + x - 2000, y },
    getDisplayNearestPoint: ({ x }) => x < 1600
      ? { bounds: { x: 0, y: 0, width: 1600, height: 900 }, scaleFactor: 1.25 }
      : { bounds: { x: 1600, y: 0, width: 1920, height: 1080 }, scaleFactor: 1 }
  }
  const result = captureLayout({ x: 1875, y: 0, width: 325, height: 180 }, api, 'win32')
  assert.deepEqual(canvasRect(result), { x: 1500, y: 0, width: 300, height: 180 })
})

test('无选区或无效选区保留图片导入的居中布局', () => {
  assert.equal(captureLayout(undefined, mac, 'darwin'), null)
  assert.equal(captureLayout({ x: 0, y: 0, width: 0, height: 20 }, mac, 'darwin'), null)
  const result = centeredLayout({ width: 800, height: 400 }, { x: 2000, y: 500 }, retina.bounds, 2)
  assert.deepEqual(result.frame, { x: 1670, y: 359, width: 660, height: 282 })
  assert.equal(result.placement, undefined)
})
