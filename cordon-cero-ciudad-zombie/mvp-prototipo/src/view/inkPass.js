import * as THREE from '../../vendor/three.module.js';

// A single full screen triangle inks the silhouettes of all opaque objects.
// Depth curvature rejects gently sloped streets and flat walls. Distances are
// in metres, so switching to the rifle's 8 cm near plane preserves the effect.
export class InkPass {
  constructor(renderer) {
    this.renderer=renderer;
    let maxSamples=Math.min(2,renderer.capabilities.maxSamples || 0);
    if(typeof window!=='undefined' && window.devicePixelRatio>=1.25) {
      maxSamples=0;
    } else if(maxSamples>0) {
      const gl=renderer.getContext?.();
      if(gl) {
        const dbg=gl.getExtension('WEBGL_debug_renderer_info');
        const name=dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : String(gl.getParameter(gl.RENDERER) || '');
        if(/SwiftShader|llvmpipe|Intel.*HD|Intel.*UHD|Mali|Adreno/i.test(name)) maxSamples=0;
      }
    }
    this.maxSamples=maxSamples;
    this.target=new THREE.WebGLRenderTarget(1,1,{
      colorSpace:THREE.SRGBColorSpace,
      samples:this.maxSamples,
      depthTexture:new THREE.DepthTexture(1,1,THREE.UnsignedIntType),
    });
    this.scene=new THREE.Scene();
    this.camera=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0, 3,-1,0, -1,3,0],3));
    this.uniforms={
      picture:{value:this.target.texture}, zBuffer:{value:this.target.depthTexture},
      stepUV:{value:new THREE.Vector2()}, clip:{value:new THREE.Vector2()}, strength:{value:1},
    };
    this.mat=new THREE.ShaderMaterial({
      uniforms:this.uniforms, depthTest:false, depthWrite:false, toneMapped:false,
      vertexShader:`
        varying vec2 vUv;
        void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position,1.); }
      `,
      fragmentShader:`
        uniform sampler2D picture;
        uniform highp sampler2D zBuffer;
        uniform vec2 stepUV, clip;
        uniform float strength;
        varying vec2 vUv;
        float metres(vec2 uv) {
          float d=texture2D(zBuffer,uv).r;
          return clip.x*clip.y / (clip.y - d*(clip.y-clip.x));
        }
        void main() {
          vec2 x=vec2(stepUV.x,0.), y=vec2(0.,stepUV.y);
          float d=metres(vUv);
          vec4 nb=vec4(metres(vUv-x),metres(vUv+x),metres(vUv-y),metres(vUv+y));
          vec4 gap=(nb-d)/max(.038,.004*d);
          float line=max(abs(gap.x+gap.y),abs(gap.z+gap.w));
          float edge=smoothstep(.57,2.1,line);
          vec3 col=texture2D(picture,vUv).rgb;
          // Round the stepped corners of the line without blurring the wall texture.
          vec4 across=smoothstep(vec4(.5),vec4(2.),abs(gap));
          float corner=max(across.x,across.y)*max(across.z,across.w);
          edge*=1.-.28*corner;
          // Retain the warm practical lights against cool shadow planes.
          float luma=dot(col,vec3(.21,.72,.07));
          vec3 ink=vec3(.007,.009,.023);
          vec3 hue=max(vec3(.0),mix(vec3(luma),col,1.19));
          float l=sqrt(luma);
          float bands=(floor(l*9.)+smoothstep(.26,.76,fract(l*9.)))/9.;
          float q=(bands+.1)/(l+.1);
          hue*=mix(1.,q*q,.31);
          col=hue*vec3(1.1,1.04,1.085)+vec3(.006,.008,.018)*(1.-luma);
          float fade=1.-smoothstep(68.,145.,d)*.52;
          float outside=smoothstep(.1,2.,max(max(-gap.x,-gap.y),max(-gap.z,-gap.w)));
          float alpha=edge*mix(.48,.91,outside)*strength*fade;
          // Transparent muzzle flashes and fire don't write depth. Suppress
          // occluded outlines where the warm foreground completely covers them.
          float flame=smoothstep(.78,.97,col.r)*smoothstep(.05,.23,col.g);
          alpha*=(1.-smoothstep(.56,.94,luma)*.87)*(1.-flame*.97);
          col=mix(col,ink,alpha);
          vec2 xy=vUv-.5;
          col*=1.-.33*dot(xy,xy);
          gl_FragColor=vec4(col,1.);
          #include <colorspace_fragment>
        }
      `,
    });
    this.triangle=new THREE.Mesh(geo,this.mat);
    this.triangle.frustumCulled=false;
    this.scene.add(this.triangle);
    renderer.info.autoReset=false;
    this.size=new THREE.Vector2();
    this.frameMs=16;
    this.scale=1;
    this.slowTime=0;
    this.fastTime=0;
    this.last=0;
    this.warmupFrames=3;
  }
  render(scene,camera,adaptEnabled=true) {
    const r=this.renderer;
    const now=performance.now(), rawElapsed=now-this.last;
    this.last=now;
    // Hysteresis prevents repeated reallocations on a single late frame.
    if(this.warmupFrames>0) {
      this.warmupFrames--;
    } else if(adaptEnabled && rawElapsed>0 && rawElapsed<500 && document.visibilityState==='visible') {
      const elapsed=Math.min(rawElapsed,100);
      this.frameMs+=(elapsed-this.frameMs)*.07;
      this.slowTime=this.frameMs>21?this.slowTime+elapsed:0;
      this.fastTime=this.frameMs<17.5?this.fastTime+elapsed:0;
      if(this.slowTime>1200 && this.scale>.7) {
        this.scale=Math.max(.7,this.scale-.15); this.slowTime=0; this.fastTime=0;
      } else if(this.fastTime>7000 && this.scale<1) {
        this.scale=Math.min(1,this.scale+.15); this.fastTime=0; this.slowTime=0;
      }
    }
    const size=r.getDrawingBufferSize(this.size);
    // Drop multisampling before reducing pixel count on slow GPUs.
    const samples=this.scale===1?this.maxSamples:0;
    if (samples!==this.target.samples) {
      this.target.dispose();
      this.target.samples=samples;
    }
    const budget=Math.min(1,Math.sqrt(2350000/(size.x*size.y)))*this.scale;
    const width=Math.max(1,Math.floor(size.x*budget)), height=Math.max(1,Math.floor(size.y*budget));
    this.target.setSize(width,height);
    this.uniforms.stepUV.value.set(1/width,1/height);
    this.uniforms.clip.value.set(camera.near,camera.far);
    this.uniforms.strength.value=THREE.MathUtils.clamp(1.13-camera.position.y*.009,.55,1);
    r.info.reset();
    r.setRenderTarget(this.target);
    r.render(scene,camera);
    r.setRenderTarget(null);
    r.render(this.scene,this.camera);
  }
  dispose() {
    this.target.dispose();
    this.triangle.geometry.dispose();
    this.mat.dispose();
  }
}
