// Load only one graphics backend. Node-based rules tests use the WebGL build.
import { openSave } from './rules.js'
export const profile = typeof window !== 'undefined' ? await openSave() : null
let engine
if (profile?.data.config?.renderer === 'webgpu' && typeof navigator !== 'undefined' && navigator.gpu) {
  try {
    const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' })
    if (adapter) engine = await import('./vendor/webgpu.js')
  } catch (error) {
    console.warn('WebGPU unavailable', error)
  }
}
export default engine || (await import('./vendor/three.js'))
