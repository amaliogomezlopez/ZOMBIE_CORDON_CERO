import * as THREE from '../../vendor/three.module.js';

// El alfa del color identifica la capa: .05 piezas encendidas, .25 infectados, .5 unidades propias,
// .75 atrezo de combate y 1 ciudad. Humo y fuego lo acercan a 1 y anulan el realce.
const fullscreen=`
  varying vec2 vUv;
  void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position,1.); }
`;
const depthGLSL=`
  uniform highp sampler2D zBuffer;
  uniform vec2 clip;
  float metres(vec2 uv) {
    float d=texture2D(zBuffer,uv).r;
    return clip.x*clip.y / (clip.y - d*(clip.y-clip.x));
  }
`;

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
      halo:{value:null}, day:{value:0}, time:{value:0}, eye:{value:new THREE.Vector3()}, unproject:{value:new THREE.Matrix4()},
    };
    this.buildHalo();
    this.mat=new THREE.ShaderMaterial({
      uniforms:this.uniforms, depthTest:false, depthWrite:false, toneMapped:false,
      vertexShader:fullscreen,
      fragmentShader:depthGLSL+`
        uniform sampler2D picture, halo;
        uniform vec2 stepUV;
        uniform float strength, day, time;
        uniform vec3 eye;
        uniform mat4 unproject;
        float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
        float mist(vec2 p){
          vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
          return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);
        }
        varying vec2 vUv;
        void main() {
          vec2 x=vec2(stepUV.x,0.), y=vec2(0.,stepUV.y);
          float d=metres(vUv);
          vec4 nb=vec4(metres(vUv-x),metres(vUv+x),metres(vUv-y),metres(vUv+y));
          vec4 gap=(nb-d)/max(.038,.004*d);
          float line=max(abs(gap.x+gap.y),abs(gap.z+gap.w));
          float edge=smoothstep(.57,2.1,line);
          vec4 texel=texture2D(picture,vUv);
          vec3 col=texel.rgb;
          vec4 soft=texture2D(halo,vUv);
          // Round the stepped corners of the line without blurring the wall texture.
          vec4 across=smoothstep(vec4(.5),vec4(2.),abs(gap));
          float corner=max(across.x,across.y)*max(across.z,across.w);
          edge*=1.-.28*corner;
          float actor=1.-smoothstep(.55,.72,texel.a);
          // Contacto: el pie de cada objeto se asienta con una sombra violácea.
          col*=mix(vec3(1.),vec3(.34,.33,.52),(1.-soft.a)*mix(.86,.45,actor));
          float luma=dot(col,vec3(.21,.72,.07));
          vec3 ink=vec3(.007,.006,.02);
          // La ciudad cede saturación y luz para que manden los personajes.
          // Solo rojos, brasas y letreros conservan el color. El resto se apaga.
          float chroma=max(col.r,max(col.g,col.b))-min(col.r,min(col.g,col.b));
          vec3 hue=max(vec3(.0),mix(vec3(luma),col,mix(mix(.62,1.15,smoothstep(.1,.5,chroma)),1.08,actor)));
          float l=sqrt(luma);
          float bands=(floor(l*9.)+smoothstep(.26,.76,fract(l*9.)))/9.;
          float q=(bands+.1)/(l+.1);
          hue*=mix(1.,q*q,.24*(1.-actor*.6));
          // Curva con más cuerpo y virado partido: sombras frías, luces cálidas.
          hue=mix(hue,hue*hue*(3.-2.*min(hue,vec3(1.))),.3);
          float low=1.-smoothstep(.0,.32,luma), high=smoothstep(.22,.85,luma);
          vec3 night=mix(vec3(1.),vec3(.8,.96,1.14),low)*mix(vec3(1.),vec3(1.12,1.,.82),high);
          vec3 sun=mix(vec3(1.),vec3(.9,.98,1.04),low)*mix(vec3(1.),vec3(1.1,1.,.8),high);
          col=hue*mix(night,sun,day)*mix(mix(1.06,.92,day),1.14,actor)+vec3(.002,.005,.014)*(1.-luma);
          float fade=1.-smoothstep(68.,145.,d)*.52;
          float outside=smoothstep(.1,2.,max(max(-gap.x,-gap.y),max(-gap.z,-gap.w)));
          float alpha=edge*mix(.48,.91,outside)*strength*fade;
          // Transparent muzzle flashes and fire don't write depth. Suppress
          // occluded outlines where the warm foreground completely covers them.
          float flame=smoothstep(.78,.97,col.r)*smoothstep(.05,.23,col.g);
          alpha*=(1.-smoothstep(.56,.94,luma)*.87)*(1.-flame*.97);
          // Trazo exterior de los personajes, más grueso que el de la ciudad.
          vec2 d1=stepUV*1.45;
          vec4 ids=vec4(texture2D(picture,vUv+d1).a,texture2D(picture,vUv-d1).a,
            texture2D(picture,vUv+vec2(d1.x,-d1.y)).a,texture2D(picture,vUv+vec2(-d1.x,d1.y)).a);
          float nearest=min(min(ids.x,ids.y),min(ids.z,ids.w));
          float sticker=smoothstep(.12,.2,texel.a-nearest)*(1.-smoothstep(.52,.72,nearest))*step(.62,texel.a);
          alpha=max(alpha,sticker*.94*(1.-flame*.9));
          col=mix(col,ink,alpha);
          // Niebla a ras de suelo, reconstruida desde la profundidad. Las brasas la
          // atraviesan y la tiñen, y el terreno sigue leyéndose bajo ella.
          float raw=texture2D(zBuffer,vUv).r;
          vec4 world=unproject*vec4(vec3(vUv,raw)*2.-1.,1.);
          world.xyz/=world.w;
          vec2 drift=vec2(time*.16,time*.07);
          float cloud=mist(world.xz*.19+drift)*.62+mist(world.xz*.53-drift*1.7)*.38;
          float depth=length(world.xyz-eye);
          float bank=smoothstep(1.55,.0,world.y)*smoothstep(-1.5,-.3,world.y)*smoothstep(.3,.78,cloud);
          bank*=(1.-exp(-depth*.07))*step(raw,.99999)*mix(1.,.4,actor)*(1.-smoothstep(.2,.05,texel.a)*.85);
          vec3 vapour=mix(vec3(.105,.125,.165),vec3(.34,.29,.235),day)+soft.rgb*.55;
          col=mix(col,vapour,bank*mix(.58,.5,day));
          col+=soft.rgb*mix(1.3,.7,day);
          vec2 xy=vUv-.5;
          col*=1.-.72*dot(xy,xy);
          // Grano fino en las sombras.
          col+=(fract(sin(dot(floor(gl_FragCoord.xy)+fract(time)*61.,vec2(12.9898,78.233)))*43758.5453)-.5)*.006*(1.-luma);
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
  // Resplandor y oclusión comparten una textura a un cuarto de resolución: el color
  // guarda las luces y el alfa la sombra de contacto. Un desenfoque sirve a ambos.
  buildHalo() {
    const make=()=>new THREE.WebGLRenderTarget(1,1,{colorSpace:THREE.SRGBColorSpace,depthBuffer:false});
    this.halos=[make(),make()];
    this.haloUniforms={
      picture:{value:this.target.texture}, zBuffer:{value:this.target.depthTexture},
      stepUV:this.uniforms.stepUV, clip:this.uniforms.clip, day:this.uniforms.day,
      reach:{value:new THREE.Vector2()},
    };
    const material=(uniforms,fragmentShader)=>new THREE.ShaderMaterial({uniforms,fragmentShader,
      vertexShader:fullscreen,depthTest:false,depthWrite:false,toneMapped:false,blending:THREE.NoBlending});
    this.gather=material(this.haloUniforms,depthGLSL+`
      uniform sampler2D picture;
      uniform vec2 stepUV, reach;
      uniform float day;
      varying vec2 vUv;
      vec3 bright(vec2 uv) {
        vec4 t=texture2D(picture,uv);
        vec3 c=t.rgb;
        float top=max(c.r,max(c.g,c.b)), low=min(c.r,min(c.g,c.b));
        // De día los muros claros no brillan: se exige además color saturado.
        float key=smoothstep(.62,1.,top)*mix(1.,smoothstep(.35,.8,top-low),mix(.8,1.,day));
        // Personajes y atrezo solo brillan donde su modelo marca una pieza encendida.
        key*=smoothstep(.8,.95,t.a);
        key=max(key,1.-smoothstep(.06,.18,t.a));
        return c*key;
      }
      void main() {
        vec2 o=stepUV*1.5;
        vec3 light=(bright(vUv+o)+bright(vUv-o)+bright(vUv+vec2(o.x,-o.y))+bright(vUv+vec2(-o.x,o.y)))*.25;
        float d=metres(vUv), shade=0.;
        // En 1/z un plano es lineal. La curvatura cóncava indica un rincón o un apoyo.
        for(int i=0;i<8;i++) {
          float a=float(i)*.7854+.39, r=i%2==0?1.:.46;
          vec2 v=vec2(cos(a),sin(a))*reach*r/d;
          v=clamp(v,-.09,.09);
          float p=metres(vUv+v), n=metres(vUv-v);
          float valid=(1.-smoothstep(1.,2.2,abs(p-d)))*(1.-smoothstep(1.,2.2,abs(n-d)));
          shade+=valid*smoothstep(.02,.42,(d/p+d/n-2.)*d*.5);
        }
        float far=1.-smoothstep(60.,120.,d);
        gl_FragColor=vec4(light,1.-min(1.,shade*.24)*far);
        #include <colorspace_fragment>
      }`);
    this.blurUniforms={source:{value:null},along:{value:new THREE.Vector2()}};
    this.blur=material(this.blurUniforms,`
      uniform sampler2D source;
      uniform vec2 along;
      varying vec2 vUv;
      void main() {
        vec4 sum=texture2D(source,vUv)*.227;
        sum+=(texture2D(source,vUv+along*1.385)+texture2D(source,vUv-along*1.385))*.316;
        sum+=(texture2D(source,vUv+along*3.231)+texture2D(source,vUv-along*3.231))*.0703;
        gl_FragColor=sum;
        #include <colorspace_fragment>
      }`);
  }
  renderHalo(width,height,camera) {
    const r=this.renderer, w=Math.max(1,width>>2), h=Math.max(1,height>>2);
    for(const t of this.halos) t.setSize(w,h);
    const p=camera.projectionMatrix.elements;
    this.haloUniforms.reach.value.set(p[0]*.5,p[5]*.5).multiplyScalar(.62);
    const draw=(mat,to)=>{ this.triangle.material=mat; r.setRenderTarget(to); r.render(this.scene,this.camera); };
    draw(this.gather,this.halos[0]);
    for(const spread of [1,2.1]) for(const vertical of [0,1]) {
      this.blurUniforms.source.value=this.halos[vertical].texture;
      this.blurUniforms.along.value.set(vertical?0:spread/w,vertical?spread/h:0);
      draw(this.blur,this.halos[1-vertical]);
    }
    this.triangle.material=this.mat;
    this.uniforms.halo.value=this.halos[0].texture;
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
    this.uniforms.eye.value.setFromMatrixPosition(camera.matrixWorld);
    this.uniforms.unproject.value.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse);
    r.info.reset();
    r.setRenderTarget(this.target);
    r.render(scene,camera);
    this.renderHalo(width,height,camera);
    r.setRenderTarget(null);
    r.render(this.scene,this.camera);
  }
  dispose() {
    this.target.dispose();
    for(const t of this.halos) t.dispose();
    this.gather.dispose(); this.blur.dispose();
    this.triangle.geometry.dispose();
    this.mat.dispose();
  }
}
