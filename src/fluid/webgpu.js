import { seedLayer, latticeDensity, solver } from './particles.js';
import { splat, smooth, shade } from './surface.js';

export const tiers = Object.freeze({
  high: { spacing:.05, layers:9, size:256, iterations:2 },
  medium: { spacing:.066, layers:7, size:192, iterations:2 },
  low: { spacing:.09, layers:5, size:128, iterations:1 }
});
const stages = ['predict','grid','constraint','correction','apply','velocity','confine'];
const headBytes = 28*28*12*4;
const blend = operation => {
  const channel = { operation, srcFactor:'one', dstFactor:'one' };
  return { color:channel, alpha:channel };
};

// The simulation has no access to the engine, DOM controls or native sensors.
// On device loss or sustained overload the caller can resume its CPU surface.
export async function createParticleSurface({ tier, onFailure = () => {} } = {}) {
  const adapter = await navigator.gpu?.requestAdapter({powerPreference:'low-power'});
  if (!adapter) return null;
  const software = adapter.info?.isFallbackAdapter || adapter.info?.architecture === 'swiftshader';
  if (software && !tier) return null;
  const quality = tier ?? 'high';
  const device = await adapter.requestDevice();
  try {
    let disposed = false;
    const fail = e => { if (!disposed) onFailure(e); };
    const surface = await setup(device,quality,fail);
    device.lost.then(fail);
    device.addEventListener('uncapturederror',e => fail(e.error));
    return { ...surface, quality, dispose() {
      if (disposed) return;
      disposed = true;
      surface.cancel();
      device.destroy();
    }};
  } catch (err) { device.destroy(); throw err; }
}

async function setup(device,quality,onFailure) {
  const { spacing,layers,size,iterations } = tiers[quality];
  // A small asynchronous colour copy bridges WebGPU and Three's WebGL
  // context. Only the finished texture crosses this boundary, never particles.
  const format = 'rgba8unorm';
  const target = device.createTexture({size:[size,size],format,
    usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_SRC});
  const read = device.createBuffer({size:size*size*4,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});
  const pixels = new Uint8ClampedArray(size*size*4);
  const seed = seedLayer(spacing,layers), count = seed.length / 8;
  const storage = GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST;
  const buffer = (bytes,usage=storage) => device.createBuffer({ size:bytes,usage });
  const settings = buffer(80,GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST);
  const data = buffer(seed.byteLength), grid = buffer(headBytes+4*count);
  const buffers = [settings,data,buffer(16*count),grid,buffer(4*count),buffer(16*count),buffer(16*count),buffer(16*count)];
  const bind = (pipe,resources) => device.createBindGroup({layout:pipe.getBindGroupLayout(0),
    entries:resources.map((resource,binding) => ({binding,resource}))});
  const layout = device.createBindGroupLayout({entries:buffers.map((_,binding) =>
    ({binding,visibility:GPUShaderStage.COMPUTE,buffer:{type:binding?'storage':'uniform'}}))});
  const group = device.createBindGroup({layout,entries:buffers.map((buffer,binding) => ({binding,resource:{buffer}}))});
  const shared = device.createPipelineLayout({bindGroupLayouts:[layout]});
  const module = code => device.createShaderModule({code});
  const [physics,spheres,filter,lighting] = [solver,splat,smooth,shade].map(module);
  const render = (module,entryPoint,targets) => device.createRenderPipelineAsync({
    layout:'auto',vertex:{module,entryPoint:'vs'},fragment:{module,entryPoint,targets}
  });
  const fp = 'rgba16float';
  const [pipelines,geometry,across,down,finish] = await Promise.all([
    Promise.all(stages.map(entryPoint => device.createComputePipelineAsync({layout:shared,compute:{module:physics,entryPoint}}))),
    render(spheres,'fs',[{format:'r16float',blend:blend('max')},{format:fp,blend:blend('add')}]),
    render(filter,'horizontal',[{format:fp}]),render(filter,'vertical',[{format:fp}]),render(lighting,'fs',[{format}])
  ]);
  const compute = Object.fromEntries(stages.map((s,i) => [s,pipelines[i]]));
  const texture = (format=fp) => device.createTexture({size:[size,size],format,
    usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING}).createView();
  const front = texture('r16float'), thickness = texture(), temp = texture(), layer = texture();
  const scene = bind(geometry,[{buffer:settings},{buffer:data}]);
  const xGroup = bind(across,[front,thickness]), yGroup = bind(down,[temp,thickness]);
  const composite = bind(finish,[{buffer:settings},layer]);
  const uniform = new Float32Array(20);
  uniform.set([spacing*1.95,0,latticeDensity(1.95),spacing]);
  let busy = false, generation = 0, cancelled = false, slow = 0, clock = 0, pulse = 0;
  const reset = () => { generation++; pixels.fill(0); device.queue.writeBuffer(data,0,seed); clock = 0; pulse = 0; };
  reset();
  return { pixels, size, count, reset, cancel() { cancelled = true; },
    inject() { pulse = 1.2; },
    draw({dt,drive,roll,pitch,flow,x,z,base,ink,viscosity,fill}) {
      if (busy || cancelled) return false;
      const frame = generation;
      const start = performance.now();
      const step = Math.min(.024,Math.max(.006,dt));
      clock += step;
      uniform[1] = step;
      uniform.set([drive,roll/45,pitch/45,flow,x,z,pulse,clock,
        ...base.map(v => v/255),viscosity,...ink.map(v => v/255),fill],4);
      pulse *= Math.exp(-step*9);
      device.queue.writeBuffer(settings,0,uniform);
      const encoder = device.createCommandEncoder();
      const run = (...names) => {
        const pass = encoder.beginComputePass();
        pass.setBindGroup(0,group);
        for (const name of names) { pass.setPipeline(compute[name]); pass.dispatchWorkgroups(Math.ceil(count/64)); }
        pass.end();
      };
      run('predict');
      for (let i=0;i<iterations;i++) {
        encoder.clearBuffer(grid,0,headBytes);
        run('grid','constraint','correction','apply');
      }
      run('velocity','confine');
      const draw = (pipe,bindings,views,vertices=3,instances=1) => {
        const pass = encoder.beginRenderPass({colorAttachments:views.map(view =>
          ({view,loadOp:'clear',storeOp:'store',clearValue:[0,0,0,0]}))});
        pass.setPipeline(pipe); pass.setBindGroup(0,bindings); pass.draw(vertices,instances); pass.end();
      };
      draw(geometry,scene,[front,thickness],6,count);
      draw(across,xGroup,[temp]);
      draw(down,yGroup,[layer]);
      draw(finish,composite,[target.createView()]);
      encoder.copyTextureToBuffer({texture:target},{buffer:read,bytesPerRow:size*4},[size,size]);
      device.queue.submit([encoder.finish()]);
      busy = true;
      read.mapAsync(GPUMapMode.READ).then(() => {
        if (cancelled) return;
        if (frame === generation) pixels.set(new Uint8Array(read.getMappedRange()));
        read.unmap();
        busy = false;
        slow = performance.now()-start > 55 ? slow+1 : Math.max(0,slow-1);
        if (slow === 10) onFailure(new Error('Fluid frame budget exceeded'));
      },e => { if (!cancelled) onFailure(e); });
      return true;
    }
  };
}
