import { LiquidField } from './liquid.js';
import { filledMl } from '../domain/recipes.js';

// Presentation only. The CPU path is ready before an adapter or pipeline exists.
export class LiquidSurface {
  constructor(canvas, recipe, reduced) {
    this.host = canvas; this.recipe = recipe; this.reduced = reduced;
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.canvas.height = 256;
    this.ctx = this.canvas.getContext('2d');
    this.buffer = document.createElement('canvas');
    this.bufferCtx = this.buffer.getContext('2d');
    this.image = this.bufferCtx.createImageData(128,128);
    this.reset();
    canvas.dataset.fluid = reduced ? 'reduced' : 'waves';
    if (!reduced && navigator.gpu) this.enableGPU();
  }
  async enableGPU(tier) {
    try {
      const { createParticleSurface } = await import('../fluid/webgpu.js');
      if (this.disposed) return;
      const surface = await createParticleSurface({ tier, onFailure:() => this.fallback() });
      if (!surface) return;
      if (this.disposed) { surface.dispose(); return; }
      this.gpu = surface;
      this.gpuImage = new ImageData(surface.pixels,surface.size);
      this.host.dataset.fluid = 'webgpu';
      this.host.dataset.particles = surface.count;
    } catch { this.fallback(); }
  }
  fallback() {
    const tier = this.gpu?.quality;
    this.gpu?.dispose(); this.gpu = null;
    this.host.dataset.fluid = 'waves';
    delete this.host.dataset.particles;
    if (!this.disposed && tier === 'high') this.enableGPU('medium');
  }
  reset() {
    this.gpu?.reset();
    this.field = new LiquidField(128,this.recipe.viscosityMpaS);
    this.energy = 0;
  }
  inject(x,z,added) {
    if (this.reduced) return;
    this.gpu?.inject();
    this.field.inject(x,z,Math.min(1,.55+added*.09));
  }
  paint(image) {
    // Texture dimensions must stay constant after the first WebGL upload.
    if (this.buffer.width!==image.width) this.buffer.width=this.buffer.height=image.width;
    this.bufferCtx.putImageData(image,0,0);
    this.ctx.drawImage(this.buffer,0,0,256,256);
  }
  draw(dt,drive,control,flow,point,base,amount) {
    const r=this.recipe;
    if (this.gpu) {
      try {
        this.gpu.draw({ dt,drive,roll:control.roll || 0,pitch:control.pitch || 0,flow,
          ...point,base,ink:r.add,viscosity:r.viscosityMpaS,fill:filledMl(r,amount)/r.capacityMl });
        if (this.gpu.pixels[3]) {
          this.paint(this.gpuImage);
          this.energy = 0;
          return;
        }
      } catch { this.fallback(); }
    }
    if (!this.reduced) this.energy = this.field.step(dt,drive);
    this.field.paint(this.image.data,base,r.add);
    this.paint(this.image);
  }
  dispose() { this.disposed = true; this.gpu?.dispose(); }
}
