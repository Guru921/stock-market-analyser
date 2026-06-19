import { SciChartSurface } from 'scichart'

// Load SciChart WASM from CDN (no Vite config needed)
// For production without internet: copy scichart.wasm + scichart.js to /public
// and use SciChartSurface.configure({ wasmUrl: '/scichart.wasm', dataUrl: '/scichart.data' })
SciChartSurface.useWasmFromCDN()

// IMPORTANT: SciChart requires a runtime license for commercial use.
// Without a key a "SciChart Trial" watermark appears on every chart.
// Get your key at: https://scichart.com/licensing-scichart-js/
// Then uncomment and set:
// SciChartSurface.setRuntimeLicenseKey('YOUR_RUNTIME_LICENSE_KEY')
