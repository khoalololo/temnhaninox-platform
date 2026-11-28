import {
  AfterViewInit,
  Component,
  ElementRef,
  Input,
  OnChanges,
  OnDestroy,
  SimpleChanges,
  ViewChild,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

type CameraPreset = 'front' | 'iso' | 'edge';
type LightingPreset = 'studio' | 'workshop' | 'dramatic';

@Component({
  selector: 'app-nameplate-3d-viewer',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="relative h-[min(72vh,820px)] min-h-[440px] w-full overflow-hidden select-none rounded-[10px] border border-border bg-bg sm:min-h-[540px]">
      <div #canvasHost class="h-full w-full" [class.hidden]="!!webglError()"></div>

      <!-- Technical Dimension Overlay -->
      <div class="viewer-info absolute left-3 top-3 space-y-1 rounded-[6px] px-3 py-2.5 text-[11px] font-mono pointer-events-none">
        <div class="viewer-title font-semibold uppercase">MÔ PHỎNG VẬT LIỆU 3D (PBR)</div>
        <div class="viewer-detail tabular-nums">Dài × Rộng: {{ widthMm }} × {{ heightMm }} mm</div>
        <div class="viewer-detail tabular-nums">Độ dày phôi: {{ thicknessMm }} mm</div>
        <div class="viewer-surface">Bề mặt: {{ materialName || 'Inox 304' }} · {{ processName || 'Gia công' }}</div>
        @if (cadFileName) {
          <div class="viewer-cad inline-flex items-center gap-1 mt-1 rounded px-2 py-0.5 font-bold text-[10px]">
            TỆP ĐÍNH KÈM: {{ cadFileName }}
          </div>
        }
      </div>

      <!-- Lighting Presets (Top-Right) -->
      @if (!webglError()) {
        <div class="absolute right-3 top-3 flex flex-wrap justify-end gap-1" role="group" aria-label="Chế độ ánh sáng 3D">
          <button
            type="button"
            (click)="setLightingPreset('studio')"
            class="viewer-camera-action"
            [class.ring-2]="lightingPreset() === 'studio'"
            [class.ring-accent]="lightingPreset() === 'studio'"
            [attr.aria-pressed]="lightingPreset() === 'studio'"
          >
            Studio
          </button>
          <button
            type="button"
            (click)="setLightingPreset('workshop')"
            class="viewer-camera-action"
            [class.ring-2]="lightingPreset() === 'workshop'"
            [class.ring-accent]="lightingPreset() === 'workshop'"
            [attr.aria-pressed]="lightingPreset() === 'workshop'"
          >
            Xưởng sáng
          </button>
          <button
            type="button"
            (click)="setLightingPreset('dramatic')"
            class="viewer-camera-action"
            [class.ring-2]="lightingPreset() === 'dramatic'"
            [class.ring-accent]="lightingPreset() === 'dramatic'"
            [attr.aria-pressed]="lightingPreset() === 'dramatic'"
          >
            Ánh nghiêng
          </button>
        </div>
      }

      <!-- Camera Controls -->
      @if (!webglError()) {
        <div class="absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2">
          <span class="viewer-instruction text-[11px] font-mono px-2.5 py-1.5 rounded-[6px]">
            Kéo để xoay 360° · Cuộn/Chụm để phóng to
          </span>
          <div class="flex flex-wrap items-center gap-1.5" role="group" aria-label="Góc nhìn camera">
            <button
              type="button"
              (click)="setCameraPreset('front')"
              class="viewer-camera-action"
              [attr.aria-pressed]="cameraPreset() === 'front'"
            >
              Mặt trước
            </button>
            <button
              type="button"
              (click)="setCameraPreset('iso')"
              class="viewer-camera-action"
              [attr.aria-pressed]="cameraPreset() === 'iso'"
            >
              Góc nghiêng 3D
            </button>
            <button
              type="button"
              (click)="setCameraPreset('edge')"
              class="viewer-camera-action"
              [attr.aria-pressed]="cameraPreset() === 'edge'"
            >
              Soi độ dày
            </button>
          </div>
        </div>
      }

      <!-- WebGL Unavailable Fallback Preview -->
      @if (webglError()) {
        <div class="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-surface p-6 text-center">
          <div
            class="relative flex items-center justify-center overflow-hidden rounded-[6px] border-2 border-text-primary/40 shadow-md"
            [style.width.px]="fallbackWidthPx()"
            [style.height.px]="fallbackHeightPx()"
            [style.background]="fallbackBackground()"
          >
            @if (artworkDataUrl) {
              <img
                [src]="artworkDataUrl"
                alt="Xem trước bản vẽ trên tem"
                class="max-h-[78%] max-w-[78%] object-contain"
                [style.transform]="fallbackArtworkTransform()"
              />
            } @else {
              <span class="px-3 font-mono text-xs font-bold text-text-primary">{{ previewText.split('\n')[0] }}</span>
            }
          </div>
          <p class="max-w-md text-xs text-text-secondary">
            {{ webglError() }} Đang hiển thị bản xem trước 2D theo tỷ lệ {{ widthMm }} × {{ heightMm }} mm.
          </p>
        </div>
      }
    </div>
  `,
})
export class Nameplate3dViewerComponent implements AfterViewInit, OnChanges, OnDestroy {
  @ViewChild('canvasHost', { static: true }) canvasHost!: ElementRef<HTMLDivElement>;

  @Input() widthMm = 80;
  @Input() heightMm = 40;
  @Input() thicknessMm = 0.8;
  @Input() materialCode = 'INOX_304';
  @Input() materialName = 'Inox 304';
  @Input() processCode = 'ETCHING';
  @Input() processName = 'Ăn mòn điện hóa';
  @Input() previewText = 'MÁY BƠM CÔNG NGHIỆP\nMODEL: TNI-304-PRO\nS/N: 2026-00849';
  @Input() cornerRivets = true;
  @Input() artworkDataUrl: string | null = null;
  @Input() artworkScale = 1;
  @Input() artworkOffsetX = 0;
  @Input() artworkOffsetY = 0;
  @Input() artworkRotation = 0;
  @Input() cadFileName: string | null = null;

  readonly webglError = signal('');
  readonly lightingPreset = signal<LightingPreset>('studio');
  readonly cameraPreset = signal<CameraPreset>('iso');

  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private renderer!: THREE.WebGLRenderer;
  private controls!: OrbitControls;
  private plateGroup!: THREE.Group;
  private ambientLight!: THREE.AmbientLight;
  private keyLight!: THREE.DirectionalLight;
  private rimLight!: THREE.DirectionalLight;
  private fillLight!: THREE.PointLight;
  private gridHelper?: THREE.GridHelper;
  private resizeObserver?: ResizeObserver;
  private animFrameId = 0;
  private cachedArtworkSrc: string | null = null;
  private cachedArtworkImg: HTMLImageElement | null = null;
  private readonly reducedMotion =
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  ngAfterViewInit(): void {
    this.initScene();
    if (!this.webglError()) {
      this.rebuildPlate();
      this.fitCamera();
      this.animate();
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['artworkDataUrl']) {
      this.loadArtworkImage();
    }
    if (this.scene && !this.webglError()) {
      this.rebuildPlate();
      if (changes['widthMm'] || changes['heightMm'] || changes['thicknessMm']) {
        this.fitCamera();
      }
    }
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.animFrameId);
    this.resizeObserver?.disconnect();
    this.disposePlateGroup();
    if (this.gridHelper) {
      this.gridHelper.geometry.dispose();
      const mat = this.gridHelper.material;
      if (Array.isArray(mat)) {
        mat.forEach((m) => m.dispose());
      } else {
        mat.dispose();
      }
    }
    this.controls?.dispose();
    this.renderer?.dispose();
  }

  setCameraPreset(preset: CameraPreset): void {
    this.cameraPreset.set(preset);
    if (!this.camera || !this.controls) return;
    const dist = this.cameraDistance();

    if (preset === 'front') {
      this.camera.position.set(0, 0, dist);
    } else if (preset === 'edge') {
      this.camera.position.set(dist * 0.95, dist * 0.18, dist * 0.35);
    } else {
      this.camera.position.set(dist * 0.55, dist * 0.45, dist * 0.85);
    }
    this.controls.target.set(0, 0, 0);
    this.controls.update();
  }

  setLightingPreset(preset: LightingPreset): void {
    this.lightingPreset.set(preset);
    if (!this.ambientLight || !this.keyLight || !this.rimLight || !this.fillLight) return;

    if (preset === 'workshop') {
      this.ambientLight.intensity = 1.15;
      this.keyLight.color.setHex(0xffffff);
      this.keyLight.intensity = 2.6;
      this.keyLight.position.set(2, 9, 7);
      this.rimLight.intensity = 1.2;
      this.fillLight.intensity = 1.5;
    } else if (preset === 'dramatic') {
      this.ambientLight.intensity = 0.45;
      this.keyLight.color.setHex(0xffe4b5);
      this.keyLight.intensity = 3.2;
      this.keyLight.position.set(8, 3, 4);
      this.rimLight.intensity = 2.1;
      this.fillLight.intensity = 0.7;
    } else {
      this.ambientLight.intensity = 0.75;
      this.keyLight.color.setHex(0xfff7ed);
      this.keyLight.intensity = 2.4;
      this.keyLight.position.set(5, 7, 6);
      this.rimLight.intensity = 1.5;
      this.fillLight.intensity = 1.1;
    }
  }

  fallbackWidthPx(): number {
    const w = Math.max(5, Number(this.widthMm) || 80);
    const h = Math.max(5, Number(this.heightMm) || 40);
    return Math.round(240 * Math.min(1, w / Math.max(w, h)));
  }

  fallbackHeightPx(): number {
    const w = Math.max(5, Number(this.widthMm) || 80);
    const h = Math.max(5, Number(this.heightMm) || 40);
    return Math.max(90, Math.round(240 * Math.min(1, h / Math.max(w, h))));
  }

  fallbackBackground(): string {
    return this.resolveMaterialPalette().baseHex;
  }

  fallbackArtworkTransform(): string {
    const s = Math.max(0.25, Math.min(2, Number(this.artworkScale) || 1));
    const tx = Number(this.artworkOffsetX) || 0;
    const ty = -(Number(this.artworkOffsetY) || 0);
    const rot = Number(this.artworkRotation) || 0;
    return `translate(${tx}%, ${ty}%) rotate(${rot}deg) scale(${s})`;
  }

  private loadArtworkImage(): void {
    if (!this.artworkDataUrl) {
      this.cachedArtworkSrc = null;
      this.cachedArtworkImg = null;
      return;
    }
    if (this.cachedArtworkSrc === this.artworkDataUrl && this.cachedArtworkImg) {
      return;
    }
    const src = this.artworkDataUrl;
    const img = new Image();
    img.onload = () => {
      if (this.artworkDataUrl === src) {
        this.cachedArtworkSrc = src;
        this.cachedArtworkImg = img;
        if (this.scene && !this.webglError()) {
          this.rebuildPlate();
        }
      }
    };
    img.src = src;
  }

  private initScene(): void {
    const host = this.canvasHost.nativeElement;
    const width = host.clientWidth || 600;
    const height = host.clientHeight || 420;

    try {
      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color('#090d16');

      this.camera = new THREE.PerspectiveCamera(38, width / height, 0.05, 100);
      this.camera.position.set(0, 0, 8);

      this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
      this.renderer.setSize(width, height);
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.25;
      this.renderer.domElement.style.touchAction = 'none';
      host.appendChild(this.renderer.domElement);

      this.controls = new OrbitControls(this.camera, this.renderer.domElement);
      this.controls.enableDamping = !this.reducedMotion;
      this.controls.dampingFactor = 0.07;
      this.controls.minDistance = 3;
      this.controls.maxDistance = 24;
      this.controls.touches = {
        ONE: THREE.TOUCH.ROTATE,
        TWO: THREE.TOUCH.DOLLY_PAN,
      };

      this.ambientLight = new THREE.AmbientLight(0xffffff, 0.75);
      this.scene.add(this.ambientLight);

      this.keyLight = new THREE.DirectionalLight(0xfff7ed, 2.4);
      this.keyLight.position.set(5, 7, 6);
      this.scene.add(this.keyLight);

      this.rimLight = new THREE.DirectionalLight(0x93c5fd, 1.5);
      this.rimLight.position.set(-6, -3, -4);
      this.scene.add(this.rimLight);

      this.fillLight = new THREE.PointLight(0xf59e0b, 1.1, 20);
      this.fillLight.position.set(-3, 4, 4);
      this.scene.add(this.fillLight);

      this.gridHelper = new THREE.GridHelper(14, 28, 0x334155, 0x1e293b);
      this.gridHelper.position.y = -2.2;
      this.scene.add(this.gridHelper);

      this.plateGroup = new THREE.Group();
      this.scene.add(this.plateGroup);

      this.resizeObserver = new ResizeObserver(() => {
        const w = host.clientWidth;
        const h = host.clientHeight;
        if (w > 0 && h > 0) {
          this.camera.aspect = w / h;
          this.camera.updateProjectionMatrix();
          this.renderer.setSize(w, h);
          this.fitCamera();
        }
      });
      this.resizeObserver.observe(host);
    } catch {
      this.webglError.set('Trình duyệt không hỗ trợ WebGL 3D.');
    }
  }

  private disposePlateGroup(): void {
    if (!this.plateGroup) return;
    while (this.plateGroup.children.length > 0) {
      const child = this.plateGroup.children[0] as THREE.Mesh;
      child.geometry?.dispose();
      const materials = Array.isArray(child.material) ? child.material : [child.material];
      for (const mat of materials) {
        if (!mat) continue;
        const std = mat as THREE.MeshStandardMaterial;
        std.map?.dispose();
        std.bumpMap?.dispose();
        std.roughnessMap?.dispose();
        mat.dispose();
      }
      this.plateGroup.remove(child);
    }
  }

  private rebuildPlate(): void {
    if (!this.plateGroup) return;
    this.disposePlateGroup();

    const widthMm = Math.max(5, Number(this.widthMm) || 80);
    const heightMm = Math.max(5, Number(this.heightMm) || 40);
    const scale = 5 / Math.max(widthMm, heightMm);
    const w = widthMm * scale;
    const h = heightMm * scale;
    const t = Math.max(0.2, Number(this.thicknessMm) || 1.0) * scale;

    const palette = this.resolveMaterialPalette();
    const { faceTex, bumpTex, roughnessTex } = this.createPlateTextures(palette);

    const sideMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(palette.baseHex),
      metalness: palette.metalness,
      roughness: palette.roughness,
    });

    const frontMat = new THREE.MeshStandardMaterial({
      map: faceTex,
      bumpMap: bumpTex,
      bumpScale: palette.bumpScale,
      roughnessMap: roughnessTex,
      metalness: palette.metalness,
      roughness: palette.roughness,
    });

    const boxGeo = new THREE.BoxGeometry(w, h, t);
    const plateMesh = new THREE.Mesh(boxGeo, [sideMat, sideMat, sideMat, sideMat, frontMat, sideMat]);
    this.plateGroup.add(plateMesh);

    if (this.cornerRivets) {
      const r = Math.min(w, h) * 0.032;
      const holeGeo = new THREE.CylinderGeometry(r, r, t + 0.01, 20);
      holeGeo.rotateX(Math.PI / 2);
      const holeMat = new THREE.MeshStandardMaterial({
        color: 0x090d16,
        metalness: 0.1,
        roughness: 0.9,
      });

      const marginX = w / 2 - r * 2.4;
      const marginY = h / 2 - r * 2.4;
      const offsets = [
        [-marginX, marginY],
        [marginX, marginY],
        [-marginX, -marginY],
        [marginX, -marginY],
      ];

      for (const [ox, oy] of offsets) {
        const rivet = new THREE.Mesh(holeGeo, holeMat);
        rivet.position.set(ox, oy, 0);
        this.plateGroup.add(rivet);
      }
    }
  }

  private cameraDistance(): number {
    if (!this.camera) return 8;
    const width = 5;
    const height = (5 * Math.max(5, Number(this.heightMm) || 40)) / Math.max(5, Number(this.widthMm) || 80);
    const fitHeight = Math.max(height, width / Math.max(this.camera.aspect, 0.1));
    return Math.max(7, (fitHeight / (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)))) * 1.35);
  }

  private fitCamera(): void {
    this.setCameraPreset(this.cameraPreset());
  }

  private resolveMaterialPalette(): {
    baseHex: string;
    inkHex: string;
    borderHex: string;
    metalness: number;
    roughness: number;
    bumpScale: number;
    isUvPrint: boolean;
  } {
    const code = (this.materialCode || this.materialName || '').toUpperCase();
    const proc = (this.processCode || this.processName || '').toUpperCase();

    let baseHex = '#cbd5e1';
    let metalness = 0.88;
    let roughness = 0.26;
    let bumpScale = 0.018;

    if (code.includes('DONG') || code.includes('BRASS') || code.includes('COPPER')) {
      baseHex = '#d97706';
      metalness = 0.86;
      roughness = 0.28;
    } else if (code.includes('NHOM') || code.includes('ALUM')) {
      baseHex = '#e2e8f0';
      metalness = 0.82;
      roughness = 0.34;
    } else if (code.includes('MICA') || code.includes('ACRYLIC')) {
      baseHex = '#1e293b';
      metalness = 0.08;
      roughness = 0.18;
      bumpScale = 0.012;
    }

    let inkHex = '#0f172a';
    let borderHex = '#1e293b';
    const isUvPrint = proc.includes('UV');

    if (code.includes('MICA')) {
      inkHex = '#f8fafc';
      borderHex = '#f59e0b';
    } else if (proc.includes('LASER')) {
      inkHex = '#18181b';
      borderHex = '#27272a';
      bumpScale = 0.014;
    } else if (isUvPrint) {
      inkHex = '#b91c1c';
      borderHex = '#0f172a';
      bumpScale = 0.008;
    }

    return { baseHex, inkHex, borderHex, metalness, roughness, bumpScale, isUvPrint };
  }

  private createPlateTextures(palette: {
    baseHex: string;
    inkHex: string;
    borderHex: string;
    isUvPrint: boolean;
  }): {
    faceTex: THREE.CanvasTexture;
    bumpTex: THREE.CanvasTexture;
    roughnessTex: THREE.CanvasTexture;
  } {
    const cw = 1024;
    const ch = Math.max(256, Math.round(1024 * ((this.heightMm || 50) / (this.widthMm || 80))));

    const faceCanvas = document.createElement('canvas');
    faceCanvas.width = cw;
    faceCanvas.height = ch;
    const ctx = faceCanvas.getContext('2d')!;

    const bumpCanvas = document.createElement('canvas');
    bumpCanvas.width = cw;
    bumpCanvas.height = ch;
    const bCtx = bumpCanvas.getContext('2d')!;

    const roughCanvas = document.createElement('canvas');
    roughCanvas.width = cw;
    roughCanvas.height = ch;
    const rCtx = roughCanvas.getContext('2d')!;

    // Base surface
    ctx.fillStyle = palette.baseHex;
    ctx.fillRect(0, 0, cw, ch);

    bCtx.fillStyle = '#888888';
    bCtx.fillRect(0, 0, cw, ch);

    rCtx.fillStyle = '#505050';
    rCtx.fillRect(0, 0, cw, ch);

    // Brushed grain
    for (let y = 0; y < ch; y += 2) {
      ctx.globalAlpha = 0.07;
      ctx.fillStyle = y % 4 === 0 ? '#ffffff' : '#000000';
      ctx.fillRect(0, y, cw, 1);

      const bv = 122 + ((y * 17) % 24);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(0, y, cw, 1);
    }
    ctx.globalAlpha = 1;

    const pad = Math.round(Math.min(cw, ch) * 0.06);
    ctx.strokeStyle = palette.borderHex;
    ctx.lineWidth = 8;
    ctx.strokeRect(pad, pad, cw - pad * 2, ch - pad * 2);

    bCtx.strokeStyle = '#383838';
    bCtx.lineWidth = 8;
    bCtx.strokeRect(pad, pad, cw - pad * 2, ch - pad * 2);

    const headerH = Math.round(ch * 0.22);
    ctx.fillStyle = palette.borderHex;
    ctx.fillRect(pad, pad, cw - pad * 2, headerH);
    bCtx.fillStyle = '#4a4a4a';
    bCtx.fillRect(pad, pad, cw - pad * 2, headerH);
    rCtx.fillStyle = '#b8b8b8';
    rCtx.fillRect(pad, pad, cw - pad * 2, headerH);

    const lines = (this.previewText || 'TEM NHÃN INOX 304')
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    ctx.fillStyle = palette.baseHex;
    ctx.font = `bold ${Math.max(24, Math.round(headerH * 0.52))}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(lines[0] || 'TEM THÔNG SỐ KỸ THUẬT', cw / 2, pad + headerH / 2, cw - pad * 3);

    if (this.cachedArtworkImg) {
      this.drawArtworkLayer(ctx, bCtx, rCtx, cw, ch, pad, headerH, palette);
    } else {
      ctx.fillStyle = palette.inkHex;
      bCtx.fillStyle = '#363636';
      rCtx.fillStyle = '#cfcfcf';
      const bodyLines = lines.slice(1);
      const bodyTop = pad + headerH + 24;
      const bodyHeight = ch - bodyTop - pad;
      const lineStep = bodyHeight / Math.max(1, bodyLines.length);

      bodyLines.forEach((line, idx) => {
        const fontSize = Math.max(20, Math.min(44, Math.round(lineStep * 0.45)));
        const font = `600 ${fontSize}px "JetBrains Mono", monospace`;
        ctx.font = font;
        bCtx.font = font;
        rCtx.font = font;
        bCtx.textAlign = 'center';
        bCtx.textBaseline = 'middle';
        rCtx.textAlign = 'center';
        rCtx.textBaseline = 'middle';

        const ly = bodyTop + lineStep * (idx + 0.5);
        ctx.fillText(line, cw / 2, ly, cw - pad * 3);
        bCtx.fillText(line, cw / 2, ly, cw - pad * 3);
        rCtx.fillText(line, cw / 2, ly, cw - pad * 3);
      });
    }

    const faceTex = new THREE.CanvasTexture(faceCanvas);
    faceTex.colorSpace = THREE.SRGBColorSpace;
    const bumpTex = new THREE.CanvasTexture(bumpCanvas);
    const roughnessTex = new THREE.CanvasTexture(roughCanvas);
    return { faceTex, bumpTex, roughnessTex };
  }

  private drawArtworkLayer(
    ctx: CanvasRenderingContext2D,
    bCtx: CanvasRenderingContext2D,
    rCtx: CanvasRenderingContext2D,
    cw: number,
    ch: number,
    pad: number,
    headerH: number,
    palette: { baseHex: string; inkHex: string; isUvPrint: boolean }
  ): void {
    const img = this.cachedArtworkImg!;
    const areaTop = pad + headerH + 14;
    const areaW = cw - pad * 2 - 24;
    const areaH = ch - areaTop - pad - 14;
    if (areaW <= 0 || areaH <= 0) return;

    const iw = img.naturalWidth || img.width || 1;
    const ih = img.naturalHeight || img.height || 1;
    const baseFit = Math.min(areaW / iw, areaH / ih);
    const scale = Math.max(0.25, Math.min(2, Number(this.artworkScale) || 1));
    const drawW = iw * baseFit * scale;
    const drawH = ih * baseFit * scale;

    const cx = cw / 2 + ((Number(this.artworkOffsetX) || 0) / 100) * areaW;
    const cy = areaTop + areaH / 2 - ((Number(this.artworkOffsetY) || 0) / 100) * areaH;
    const rotRad = ((Number(this.artworkRotation) || 0) * Math.PI) / 180;

    // Offscreen mask for etched/engraved bump + roughness
    const maskCanvas = document.createElement('canvas');
    maskCanvas.width = cw;
    maskCanvas.height = ch;
    const mCtx = maskCanvas.getContext('2d')!;
    mCtx.save();
    mCtx.translate(cx, cy);
    mCtx.rotate(rotRad);
    mCtx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
    mCtx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.rect(pad + 6, areaTop, cw - pad * 2 - 12, ch - areaTop - pad - 6);
    ctx.clip();
    ctx.globalCompositeOperation = palette.isUvPrint ? 'source-over' : 'multiply';
    ctx.drawImage(maskCanvas, 0, 0);
    ctx.restore();

    // Recessed bump + matte roughness wherever artwork alpha > 0
    bCtx.save();
    bCtx.beginPath();
    bCtx.rect(pad + 6, areaTop, cw - pad * 2 - 12, ch - areaTop - pad - 6);
    bCtx.clip();
    bCtx.globalAlpha = 0.65;
    bCtx.filter = 'brightness(0.35)';
    bCtx.drawImage(maskCanvas, 0, 0);
    bCtx.restore();

    rCtx.save();
    rCtx.beginPath();
    rCtx.rect(pad + 6, areaTop, cw - pad * 2 - 12, ch - areaTop - pad - 6);
    rCtx.clip();
    rCtx.globalAlpha = 0.75;
    rCtx.filter = 'brightness(1.6)';
    rCtx.drawImage(maskCanvas, 0, 0);
    rCtx.restore();
  }

  private animate = (): void => {
    this.animFrameId = requestAnimationFrame(this.animate);
    this.controls?.update();
    if (this.renderer && this.scene && this.camera) {
      this.renderer.render(this.scene, this.camera);
    }
  };
}
