<script setup lang="ts">
// Scène isométrique de la landing : un « îlot » de blocs en fil de fer (81 cubes,
// hauteurs ondulantes quantifiées, accent bleu sur les sommets) en projection
// orthographique isométrique. three.js est chargé à la demande, côté client —
// le SSR ne rend que le conteneur. Les maths de hauteurs viennent de
// `~/utils/isoScene` (pures, testées).
import { onBeforeUnmount, onMounted, ref } from "vue"
import type { LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial } from "three"
import {
  ISO_COLS,
  ISO_ROWS,
  ISO_SPACING,
  isoAccentMix,
  isoGridSegments,
  isoHeight,
  isoX,
  isoZ,
} from "~/utils/isoScene"

const hostRef = ref<HTMLElement | null>(null)

let teardown: (() => void) | null = null

onMounted(async () => {
  const host = hostRef.value
  if (!host) return

  // WebGL indisponible → on laisse le halo CSS de la scène
  const probe = document.createElement("canvas")
  if (!(probe.getContext("webgl2") || probe.getContext("webgl"))) return

  const THREE = await import("three")
  if (!host.isConnected) return

  const reduced =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.setClearColor(0x000000, 0)
  const canvas = renderer.domElement
  canvas.style.display = "block"
  canvas.style.width = "100%"
  canvas.style.height = "100%"
  canvas.style.pointerEvents = "none"
  canvas.setAttribute("aria-hidden", "true")
  host.appendChild(canvas)

  const scene = new THREE.Scene()
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200)
  camera.position.set(20, 20, 20) // (1,1,1) → azimuth 45°, élévation 35.264° (isométrie vraie)
  camera.lookAt(0, 0, 0)

  const group = new THREE.Group()
  scene.add(group)

  // Palette synchronisée avec le thème clair/sombre de la page (classe `.dark` sur <html>)
  const PALETTE = {
    dark: { line: 0x9db0d0, lineOpacity: 0.34, grid: 0x6f81a0, gridOpacity: 0.22, accent: 0x5aa2ff },
    light: { line: 0x4b5a70, lineOpacity: 0.3, grid: 0x94a3b8, gridOpacity: 0.3, accent: 0x1976d2 },
  }
  const palette = () =>
    document.documentElement.classList.contains("dark") ? PALETTE.dark : PALETTE.light

  // — Grille du sol (un seul LineSegments → une seule couleur) —
  const gridGeo = new THREE.BufferGeometry()
  gridGeo.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(isoGridSegments(ISO_COLS, ISO_ROWS, ISO_SPACING), 3),
  )
  const gridMat = new THREE.LineBasicMaterial({
    color: palette().grid,
    transparent: true,
    opacity: palette().gridOpacity,
  })
  group.add(new THREE.LineSegments(gridGeo, gridMat))

  // — Les cubes : arêtes (EdgesGeometry partagée) + face supérieure translucide —
  const boxGeo = new THREE.BoxGeometry(1, 1, 1)
  const edgesGeo = new THREE.EdgesGeometry(boxGeo)
  const topGeo = new THREE.PlaneGeometry(0.94, 0.94)
  topGeo.rotateX(-Math.PI / 2)

  interface Cell {
    i: number
    j: number
    edges: LineSegments
    edgeMat: LineBasicMaterial
    top: Mesh
    topMat: MeshBasicMaterial
  }
  const cells: Cell[] = []

  for (let i = 0; i < ISO_COLS; i++) {
    for (let j = 0; j < ISO_ROWS; j++) {
      const edgeMat = new THREE.LineBasicMaterial({
        color: palette().line,
        transparent: true,
        opacity: palette().lineOpacity,
      })
      const edges = new THREE.LineSegments(edgesGeo, edgeMat)
      const topMat = new THREE.MeshBasicMaterial({
        color: palette().accent,
        transparent: true,
        opacity: 0.1,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
      const top = new THREE.Mesh(topGeo, topMat)
      edges.position.set(isoX(i), 0, isoZ(j))
      top.position.set(isoX(i), 0, isoZ(j))
      group.add(edges, top)
      cells.push({ i, j, edges, edgeMat, top, topMat })
    }
  }

  const applyHeights = (time: number) => {
    const base = palette().lineOpacity
    for (const c of cells) {
      const h = isoHeight(c.i, c.j, time)
      c.edges.scale.y = h
      c.edges.position.y = h / 2
      c.top.position.y = h + 0.004
      const mix = isoAccentMix(h)
      c.topMat.opacity = 0.03 + mix * 0.22
      c.edgeMat.opacity = base + mix * 0.3
    }
  }

  const applyPalette = () => {
    const p = palette()
    gridMat.color.setHex(p.grid)
    gridMat.opacity = p.gridOpacity
    for (const c of cells) {
      c.edgeMat.color.setHex(p.line)
      c.topMat.color.setHex(p.accent)
    }
  }

  // — Cadrage : couvre au moins la scène (16.8 × 11.5) quel que soit l'aspect —
  const resize = () => {
    const w = host.clientWidth || 1
    const h = host.clientHeight || 1
    renderer.setSize(w, h, false)
    const aspect = w / h
    const view = Math.max(11.5, 16.8 / aspect)
    camera.left = (-view * aspect) / 2
    camera.right = (view * aspect) / 2
    camera.top = view / 2
    camera.bottom = -view / 2
    camera.updateProjectionMatrix()
  }

  // — Parallaxe douce : pointeur sur la scène + balancement automatique —
  const pointer = { x: 0, y: 0 }
  const smooth = { rotY: 0, camY: 20 }
  const onPointerMove = (e: PointerEvent) => {
    const rect = host.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
    pointer.y = ((e.clientY - rect.top) / rect.height) * 2 - 1
  }
  const onPointerLeave = () => {
    pointer.x = 0
    pointer.y = 0
  }
  host.addEventListener("pointermove", onPointerMove)
  host.addEventListener("pointerleave", onPointerLeave)

  // — Boucle —
  let t = 0
  let lastTs = 0
  let raf = 0
  let running = false

  const frame = (ts: number) => {
    raf = requestAnimationFrame(frame)
    const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016
    lastTs = ts
    t += dt

    const targetRot = Math.sin(t * 0.18) * 0.16 + pointer.x * 0.22
    smooth.rotY += (targetRot - smooth.rotY) * Math.min(1, dt * 3.2)
    group.rotation.y = smooth.rotY

    const targetCamY = 20 + pointer.y * 2.4
    smooth.camY += (targetCamY - smooth.camY) * Math.min(1, dt * 3.2)
    camera.position.y = smooth.camY
    camera.lookAt(0, 0, 0)

    applyHeights(t)
    renderer.render(scene, camera)
  }

  const start = () => {
    if (running) return
    running = true
    raf = requestAnimationFrame(frame)
  }
  const stop = () => {
    running = false
    if (raf) cancelAnimationFrame(raf)
    raf = 0
    lastTs = 0
  }

  const renderStill = () => {
    applyHeights(0.6)
    renderer.render(scene, camera)
  }

  const ro = new ResizeObserver(() => {
    resize()
    if (!running) renderStill()
  })
  ro.observe(host)
  resize()

  // Pause quand la scène sort de l'écran
  const io = new IntersectionObserver(
    (entries) => {
      const visible = entries[0]?.isIntersecting ?? true
      if (visible) start()
      else stop()
    },
    { threshold: 0.02 },
  )
  io.observe(host)

  // Changement de thème (clair/sombre) à chaud
  const mo = new MutationObserver(() => applyPalette())
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] })

  if (reduced) renderStill()
  else start()

  teardown = () => {
    stop()
    ro.disconnect()
    io.disconnect()
    mo.disconnect()
    host.removeEventListener("pointermove", onPointerMove)
    host.removeEventListener("pointerleave", onPointerLeave)
    renderer.dispose()
    gridGeo.dispose()
    gridMat.dispose()
    edgesGeo.dispose()
    boxGeo.dispose()
    topGeo.dispose()
    for (const c of cells) {
      c.edgeMat.dispose()
      c.topMat.dispose()
    }
    if (canvas.parentElement === host) host.removeChild(canvas)
  }
})

onBeforeUnmount(() => {
  teardown?.()
  teardown = null
})
</script>

<template>
  <section class="landing-iso">
    <UiContainer>
      <div class="mx-auto max-w-2xl text-center">
        <p class="text-sm font-semibold tracking-wide text-primary uppercase">Live 3D</p>
        <h2 class="mt-2 text-3xl font-bold tracking-tight text-balance sm:text-4xl">
          An isometric view of the design system
        </h2>
        <p class="mt-3 text-muted-foreground">
          One block per component — an orthographic isometric island rendered with
          <code class="font-mono text-sm">three.js</code>. Move the pointer to tilt the scene.
        </p>
      </div>
    </UiContainer>

    <div class="landing-iso__stage">
      <div class="landing-iso__halo" aria-hidden="true" />
      <div ref="hostRef" class="landing-iso__canvas" />
    </div>
  </section>
</template>

<style scoped>
.landing-iso {
  position: relative;
  overflow: hidden;
  padding-top: 4rem;
}

.landing-iso__stage {
  position: relative;
  height: 340px;
  margin-top: 1.5rem;
  /* fondu des bords haut/bas : la scène se fond dans la page */
  -webkit-mask-image: linear-gradient(to bottom, transparent 0%, #000 12%, #000 84%, transparent 100%);
  mask-image: linear-gradient(to bottom, transparent 0%, #000 12%, #000 84%, transparent 100%);
}

.landing-iso__halo {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background:
    radial-gradient(52% 58% at 50% 44%, rgb(25 118 210 / 0.18), transparent 70%),
    radial-gradient(30% 30% at 50% 52%, rgb(49 204 236 / 0.12), transparent 70%);
}

.landing-iso__canvas {
  position: absolute;
  inset: 0;
}

@media (min-width: 640px) {
  .landing-iso__stage {
    height: 500px;
  }
}
</style>
