import * as THREE from 'three/webgpu'
import { float, floor, hash, mix, screenUV, sin, smoothstep, step, time, uniform, vec2, vec3 } from 'three/tsl'
import type { SkyId } from './config'

interface SkyLook { top: string; bottom: string; hemi: string; key: string; keyI: number; aurora: number; stars: number; bloom: number }

const LOOKS: Record<SkyId, SkyLook> = {
  dawn: { top: '#2d3b6b', bottom: '#f4ae8c', hemi: '#ffd9c2', key: '#ffc79a', keyI: 2.2, aurora: 0, stars: 0.2, bloom: 0.16 },
  dusk: { top: '#170f33', bottom: '#b04f78', hemi: '#e6a6c7', key: '#ff9db5', keyI: 1.6, aurora: 0, stars: 0.6, bloom: 0.2 },
  night: { top: '#02030a', bottom: '#142342', hemi: '#8fa6d9', key: '#aac4ff', keyI: 1.0, aurora: 0, stars: 1, bloom: 0.27 },
  aurora: { top: '#01060b', bottom: '#0c2a33', hemi: '#8fe0c8', key: '#9fffe0', keyI: 1.1, aurora: 1, stars: 1, bloom: 0.29 },
}

export class Sky {
  readonly hemi = new THREE.HemisphereLight('#ffffff', '#ffffff', 0.7)
  readonly key = new THREE.DirectionalLight('#ffffff', 1)
  readonly bloomStrength = { value: 0.5 }

  private top = uniform(new THREE.Color())
  private bottom = uniform(new THREE.Color())
  private aurora = uniform(0)
  private stars = uniform(0)
  private target: SkyLook = LOOKS.night
  private c = new THREE.Color()

  constructor(scene: THREE.Scene) {
    const uv = screenUV
    const grad = mix(this.bottom, this.top, smoothstep(0.0, 1.0, uv.y))

    // stars
    const cell = floor(uv.mul(vec2(420, 260)))
    const star = step(0.9965, hash(cell.x.add(cell.y.mul(431))))
      .mul(sin(time.mul(2).add(hash(cell.x.mul(7).add(cell.y))).mul(40)).mul(0.4).add(0.6))
      .mul(smoothstep(0.35, 0.9, uv.y))
      .mul(this.stars)

    // aurora ribbons
    const wave = sin(uv.x.mul(5).add(time.mul(0.15)).add(sin(uv.x.mul(11).sub(time.mul(0.2))).mul(0.6)))
    const bandY = float(0.68).add(wave.mul(0.08))
    const band = smoothstep(0.16, 0.0, uv.y.sub(bandY).abs())
    const shimmer = sin(uv.x.mul(90).add(time.mul(1.5))).mul(0.25).add(0.75)
    const auroraCol = mix(vec3(0.15, 1.0, 0.6), vec3(0.6, 0.3, 1.0), smoothstep(0.6, 0.85, uv.y))
    const aur = auroraCol.mul(band).mul(shimmer).mul(this.aurora).mul(0.9)

    scene.backgroundNode = grad.add(vec3(star)).add(aur)

    this.key.position.set(2.5, 4, 3)
    scene.add(this.hemi, this.key)
    this.apply(1)
  }

  set(id: SkyId, instant = false) {
    this.target = LOOKS[id]
    if (instant) this.apply(1)
  }

  update(dt: number) {
    this.apply(1 - Math.exp(-dt * 3))
  }

  private apply(k: number) {
    const t = this.target
    this.top.value.lerp(this.c.set(t.top), k)
    this.bottom.value.lerp(this.c.set(t.bottom), k)
    this.hemi.color.lerp(this.c.set(t.hemi), k)
    this.key.color.lerp(this.c.set(t.key), k)
    this.key.intensity += (t.keyI - this.key.intensity) * k
    this.aurora.value += (t.aurora - this.aurora.value) * k
    this.stars.value += (t.stars - this.stars.value) * k
    this.bloomStrength.value += (t.bloom - this.bloomStrength.value) * k
  }
}
