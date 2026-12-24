import { parameters } from './particles.js';

// Orthographic, cup-local screen space. The resulting disk is projected onto
// the existing 3D vessel so the rim, stream and opaque yolks still occlude it.
export const splat = parameters + `
@group(0) @binding(1) var<storage,read> particles: array<Particle>;
struct Vertex {
  @builtin(position) pos:vec4f,
  @location(0) corner:vec2f,
  @location(1) heightDye:vec2f,
}
@vertex fn vs(@builtin(vertex_index) i:u32,@builtin(instance_index) j:u32)->Vertex {
  let corners=array<vec2f,6>(vec2f(-1,-1),vec2f(1,-1),vec2f(1,1),vec2f(-1,-1),vec2f(1,1),vec2f(-1,1));
  let c=corners[i];
  let p=particles[j].pos;
  let xy=p.xy+c*u.shape.w*.95;
  return Vertex(vec4f(xy.x,-xy.y,0,1),c,p.zw);
}
struct Layers { @location(0) height:vec4f, @location(1) optical:vec4f }
@fragment fn fs(in:Vertex)->Layers {
  let r=dot(in.corner,in.corner);
  if(r>=1.0){discard;}
  let z=sqrt(1.0-r)*u.shape.w*.95;
  let w=(1.0-r)*(1.0-r)*smoothstep(.1,.4,in.heightDye.x);
  return Layers(vec4f(in.heightDye.x+z),vec4f(z*2.0,w*in.heightDye.y,w,0));
}`;

const triangle = `
@vertex fn vs(@builtin(vertex_index) id:u32)->@builtin(position) vec4f {
  let pts=array<vec2f,3>(vec2f(-1,-1),vec2f(3,-1),vec2f(-1,3));
  return vec4f(pts[id],0,1);
}
`;
export const smooth = triangle + `
@group(0) @binding(0) var depth:texture_2d<f32>;
@group(0) @binding(1) var density:texture_2d<f32>;
fn readPixel(q:vec2i,horizontal:bool)->vec4f {
  let v=textureLoad(depth,q,0);
  if(horizontal){return vec4f(v.x,textureLoad(density,q,0).xyz);}
  return v;
}
fn blur(p:vec2i,axis:vec2i)->vec4f {
  let horizontal=axis.x==1;
  let center=readPixel(p,horizontal);
  if(center.x==0.0){return center;}
  var sum=vec4f(0);
  var total=0.0;
  let size=vec2i(textureDimensions(depth));
  for(var i=-6;i<=6;i++){
    let v=readPixel(clamp(p+axis*i,vec2i(0),size-vec2i(1)),horizontal);
    let dz=(v.x-center.x)*14.0;
    let weight=exp(-f32(i*i)*.048-dz*dz);
    total+=weight;
    sum+=v*weight;
  }
  return sum/total;
}
@fragment fn horizontal(@builtin(position) p:vec4f)->@location(0) vec4f {return blur(vec2i(p.xy),vec2i(1,0));}
@fragment fn vertical(@builtin(position) p:vec4f)->@location(0) vec4f {return blur(vec2i(p.xy),vec2i(0,1));}
`;

export const shade = parameters + triangle + `
@group(0) @binding(1) var layer:texture_2d<f32>;
fn sampleLayer(q:vec2i)->vec4f {
  return textureLoad(layer,clamp(q,vec2i(0),vec2i(textureDimensions(layer))-vec2i(1)),0);
}
fn hash(p:vec2f)->f32 {
  let v=fract(vec3f(p.xyx)*vec3f(.1031,.1030,.0973));
  let w=v+dot(v,v.yzx+vec3f(33.33));
  return fract((w.x+w.y)*w.z);
}
@fragment fn fs(@builtin(position) pos:vec4f)->@location(0) vec4f {
  let p=vec2i(pos.xy);
  let size=f32(textureDimensions(layer).x);
  let xy=pos.xy*2.0/size-vec2f(1);
  let r=length(xy);
  let dx=sampleLayer(p+vec2i(2,0)).x-sampleLayer(p-vec2i(2,0)).x;
  let dy=sampleLayer(p+vec2i(0,2)).x-sampleLayer(p-vec2i(0,2)).x;
  let slope=vec2f(dx,dy)*(size/8.0);
  let normal=normalize(vec3f(-slope*.46,1));
  let eye=normalize(vec3f(0,.75,.67));
  let spec=normalize(eye+normalize(vec3f(-.48,-.8,1.0)));
  let fresnel=.025+.975*pow(1.0-clamp(dot(normal,eye),0.0,1.0),5.0);
  // Opaque ingredients refract the underlying dye layer over a short path.
  let ray=refract(-eye,normal,.75);
  let refracted=sampleLayer(p+vec2i((ray.xy+vec2f(0,.42))*.085*size));
  let ink=clamp(refracted.z/max(refracted.w,.015)*2.5,0.0,1.0);
  let depth=sampleLayer(p).y*(.32+.68*u.ink.w);
  let transmittance=exp(-vec3f(.08,.13,.19)*depth);
  let colour=mix(u.base.rgb,u.ink.rgb,ink)*mix(vec3f(1),transmittance,.55);
  let rim=smoothstep(.82,.99,r);
  let fleck=smoothstep(.86,1.0,hash(floor(xy*85.0)))*rim;
  let light=pow(max(0.0,dot(normal,spec)),72.0);
  let reflected=vec3f(1,.91,.77)*(.36*light+.28*fresnel+.19*fleck+.045*rim);
  return vec4f(colour+reflected,1);
}`;
