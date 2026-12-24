// Mobile fallback. Semi-Lagrangian dye transport plus a damped height field.
// The reflective circular wall and fixed step bound keep waves inside the cup.
export class LiquidField {
  constructor(size=128, viscosity=2) {
    this.size=size;
    const field=()=>new Float32Array(size*size);
    this.dye=field(); this.next=field(); this.height=field(); this.speed=field();
    this.spin=0; this.time=0; this.energy=0; this.viscosity=viscosity;
    this.impact=0; this.cx=0; this.cy=0;
  }
  inject(x=.12,y=-.28,strength=.85) {
    const n=this.size;
    this.impact=Math.min(1,this.impact+strength);
    this.cx=x; this.cy=y;
    for(let j=1;j<n-1;j++)for(let i=1;i<n-1;i++){
      const xx=i/(n-1)*2-1,yy=j/(n-1)*2-1;
      const d=((xx-x)**2/.006+(yy-y)**2/.003);
      if(d>10 || xx*xx+yy*yy>=.98)continue;
      const k=j*n+i,ink=Math.exp(-d)*strength;
      this.dye[k]=Math.min(1,this.dye[k]+ink);
      this.speed[k]-=ink*.6;
    }
    this.energy=1;
  }
  step(dt,drive=0) {
    dt=Math.min(.05,Math.max(0,dt));this.time+=dt;
    const previous=this.spin;
    this.spin+=(drive-this.spin)*(1-Math.exp(-dt*(drive?6:this.viscosity*.65)));
    this.impact*=Math.exp(-dt*3);
    const n=this.size,a=this.dye,b=this.next,w=this.height,v=this.speed;
    const decay=Math.exp(-dt*.6),s=Math.min(.58,dt*16),damping=Math.exp(-dt*2.35);
    let energy=0;
    for(let j=1;j<n-1;j++)for(let i=1;i<n-1;i++){
      const x=i/(n-1)*2-1,y=j/(n-1)*2-1,r2=x*x+y*y,k=j*n+i;
      if(r2>=.99){b[k]=0;continue;}
      // Wave equation with a restoring term. A reversal sends a wave across
      // the surface even if there is no new ingredient to advect.
      const lap=w[k-1]+w[k+1]+w[k-n]+w[k+n]-4*w[k];
      v[k]=(v[k]+s*(lap-.006*w[k])+.038*x*(this.spin-previous))*damping;
      const dx=x-this.cx,dy=y-this.cy;
      const jet=this.impact/(1+18*(dx*dx+dy*dy));
      const omega=this.spin*(4.2-3.7*r2)+this.impact*(2.8-2.8*r2);
      const eddy=(1-r2)*(.22+.18*Math.abs(this.spin));
      const vx=-y*omega+eddy*Math.sin(y*8+x*3+this.time)+jet*(2*dx-8*dy);
      const vy=x*omega+eddy*Math.cos(x*9-y*2-this.time)+jet*(2*dy+8*dx);
      const sx=Math.max(1,Math.min(n-2,i-vx*dt*n*.5)),sy=Math.max(1,Math.min(n-2,j-vy*dt*n*.5));
      const x0=Math.floor(sx),y0=Math.floor(sy),tx=sx-x0,ty=sy-y0;
      const sample=(a[y0*n+x0]*(1-tx)+a[y0*n+x0+1]*tx)*(1-ty)+(a[(y0+1)*n+x0]*(1-tx)+a[(y0+1)*n+x0+1]*tx)*ty;
      b[k]=Math.max(0,Math.min(1,sample*decay));
      energy=Math.max(energy,b[k],Math.abs(v[k]));
    }
    for(let k=n;k<w.length-n;k++)w[k]=Math.max(-2,Math.min(2,w[k]+v[k]*s));
    this.dye=b;this.next=a;this.energy=Math.max(energy,Math.abs(this.spin)*.2);
    return this.energy;
  }
  paint(pixels,base,ink) {
    const n=this.size,w=this.height,a=this.dye;
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const k=j*n+i,p=k*4,x=i/(n-1)*2-1,y=j/(n-1)*2-1,r2=x*x+y*y;
      if(r2>1 || j===0 || j===n-1 || i===0 || i===n-1){pixels[p+3]=0;continue;}
      const dx=(w[k+1]-w[k-1])*.65,dy=(w[k+n]-w[k-n])*.65;
      const q=Math.max(0,Math.min(a.length-1,k+Math.round(dx*6)+n*Math.round(dy*6)));
      const alpha=Math.min(1,a[q]*1.55);
      const rim=Math.max(0,(r2-.73)*3.7);
      const arc=Math.max(0,1-14*(y+.55-.32*x*x+dy)**2-1.65*(x+.18+dx)**2);
      const shine=arc**4*34+rim*rim*18+Math.min(34,Math.abs(dx+dy)*86);
      for(let c=0;c<3;c++)pixels[p+c]=base[c]+(ink[c]-base[c])*alpha+shine*(1-c*.14);
      pixels[p+3]=255;
    }
  }
}
