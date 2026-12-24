// A shallow 3D layer in a cylindrical vessel. x/y are the liquid plane, z is
// height. This is a visual solver. Neither count nor dye can set a game dose.
export function seedLayer(spacing, layers) {
  const points = [], n = Math.floor(.965/spacing);
  for (let k=0;k<layers;k++) for (let y=-n;y<=n;y++) for (let x=-n;x<=n;x++) {
    if ((x*x+y*y)*spacing*spacing > .965**2) continue;
    points.push(x*spacing,y*spacing,(k+.5)*spacing,0, 0,0,0,0);
  }
  return new Float32Array(points);
}

// Dimensionless poly6 kernel. Match the rest density to a uniform lattice.
export function latticeDensity(ratio) {
  let rho = 0;
  for (let z=-2;z<=2;z++) for (let y=-2;y<=2;y++) for (let x=-2;x<=2;x++) {
    rho += Math.max(0,1-(x*x+y*y+z*z)/(ratio*ratio))**3;
  }
  return rho;
}
export const parameters = `
struct Settings {
  shape: vec4f,   // smoothing radius, time step, reference density, particle spacing
  motion: vec4f,  // signed swirl, lateral tilt, pitch, flow
  impact: vec4f,  // point on disk, ink, time
  base: vec4f,    // current colour, dynamic viscosity
  ink: vec4f,     // additive colour, fill fraction
}
struct Particle { pos: vec4f, vel: vec4f }
@group(0) @binding(0) var<uniform> u: Settings;
`;

// Generate identical traversals for the constraint and velocity kernels.
// Atomics build linked lists with one entry per particle, no fixed cell occupancy.
const neighbours = body => `
  let cell = locate(p);
  for(var z=-1;z<=1;z++) {
    for(var y=-1;y<=1;y++) {
      for(var x=-1;x<=1;x++) {
        var next = atomicLoad(&links[key(cell+vec3i(x,y,z))]);
        while(next!=0u) {
          let j = next-1u;
          next = atomicLoad(&links[headCount+j]);
          let diff = p-pred[j].xyz;
          let t = 1.0-dot(diff,diff)/(h*h);
          if(t>0.0 && j!=i) { ${body} }
        }
      }
    }
  }`;
const kernel = (name,code) => `
@compute @workgroup_size(64) fn ${name}(@builtin(global_invocation_id) id: vec3u) {
  let i=id.x;
  if(i>=arrayLength(&particles)){return;}
  let h=u.shape.x;
  let dt=u.shape.y;
  let rho=u.shape.z;
  ${code}
}`;

export const solver = parameters + `
@group(0) @binding(1) var<storage,read_write> particles: array<Particle>;
@group(0) @binding(2) var<storage,read_write> pred: array<vec4f>;
@group(0) @binding(3) var<storage,read_write> links: array<atomic<u32>>;
@group(0) @binding(4) var<storage,read_write> lambda: array<f32>;
@group(0) @binding(5) var<storage,read_write> delta: array<vec4f>;
@group(0) @binding(6) var<storage,read_write> smoothed: array<vec4f>;
@group(0) @binding(7) var<storage,read_write> curl: array<vec4f>;
const headCount = 28u*28u*12u;
fn locate(p:vec3f)->vec3i {
  return clamp(vec3i(floor((p+vec3f(1,1,0))/u.shape.x))+vec3i(1),vec3i(1),vec3i(26,26,10));
}
fn key(c:vec3i)->u32 { return u32(c.x+28*c.y+784*c.z); }
fn bound(v:vec3f,m:f32)->vec3f { return v*min(1.0,m/max(length(v),0.00001)); }
fn project(p:vec3f)->vec3f {
  // Analytic signed distances to an inset circular wall, floor and rim.
  let margin = u.shape.w*.5;
  let wall = length(p.xy)-(1.0-margin);
  let xy = p.xy - max(0.0,wall)*p.xy/max(length(p.xy),.00001);
  return vec3f(xy,clamp(p.z,margin,.80-margin));
}
fn grad(d:vec3f,t:f32)->vec3f {return (-6.0*t*t/(u.shape.x*u.shape.x*u.shape.z))*d;}
` +
kernel('predict',`
  let item=particles[i];
  let p=item.pos.xyz;
  let arm=p.xy-u.impact.xy;
  let jet=exp(-dot(arm,arm)*46.0)*smoothstep(.12,.32,p.z);
  let tangent=vec2f(-p.y,p.x);
  let stir=u.motion.x*3.7*tangent*(1.25-.55*dot(p.xy,p.xy));
  let slosh=vec2f(u.motion.y,-u.motion.z)*.92;
  let horizontal=stir+slosh+jet*u.motion.w*(arm*50.0+vec2f(-arm.y,arm.x)*24.0);
  let acc=vec3f(horizontal,-4.6-jet*u.motion.w*6.0);
  let v=bound(item.vel.xyz*exp(-dt*.92)+dt*acc,2.4);
  let ink=clamp(item.pos.w*exp(-dt*.65)+jet*u.impact.z,0.0,1.0);
  pred[i]=vec4f(project(p+v*dt),ink);
`) +
kernel('grid',`
  let slot=key(locate(pred[i].xyz));
  let old=atomicExchange(&links[slot],i+1u);
  atomicStore(&links[headCount+i],old);
`) +
kernel('constraint',`
  let p=pred[i].xyz;
  var density=1.0;
  var sum=vec3f(0);
  var squared=0.0;
  ${neighbours(`
    let g=grad(diff,t);
    density+=t*t*t;
    sum+=g;
    squared+=dot(g,g);`)}
  let compression=max(0.0,density/rho-1.0);
  lambda[i]=-compression/(squared+dot(sum,sum)+8.0);
`) +
kernel('correction',`
  let p=pred[i].xyz;
  var shift=vec3f(0);
  ${neighbours(`
    let w=t*t*t;
    let pressure=lambda[i]+lambda[j]-.00002*w*w*w*w;
    shift+=grad(diff,t)*pressure;`)}
  delta[i]=vec4f(bound(shift,.23*h),0);
`) +
kernel('apply',`
  pred[i]=vec4f(project(pred[i].xyz+delta[i].xyz),pred[i].w);
`) +
kernel('velocity',`
  let p=pred[i].xyz;
  let v=(p-particles[i].pos.xyz)/dt;
  var visc=vec3f(0);
  var omega=vec3f(0);
  var dye=0.0;
  ${neighbours(`
    let dv=(pred[j].xyz-particles[j].pos.xyz)/dt-v;
    let w=t*t*t/rho;
    visc+=w*dv;
    dye+=w*(pred[j].w-pred[i].w);
    omega+=cross(dv,grad(diff,t));`)}
  smoothed[i]=vec4f(v+visc*min(.32,u.base.w*.041),clamp(pred[i].w+.04*dye,0.0,1.0));
  curl[i]=vec4f(omega,length(omega));
`) +
kernel('confine',`
  let p=pred[i].xyz;
  var eta=vec3f(0);
  ${neighbours('eta+=grad(diff,t)*(curl[j].w-curl[i].w);')}
  let normal=eta/max(length(eta),.0001);
  let v=smoothed[i].xyz+dt*.033*cross(normal,curl[i].xyz);
  particles[i]=Particle(vec4f(p,smoothed[i].w),vec4f(bound(v,2.4),0));
`);
