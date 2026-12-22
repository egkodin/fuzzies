// The same implicit surfaces define the skin, the coat roots and the shading normals.
const fuzzies = (() => {
  const TAU = Math.PI * 2
  const {sin, cos, sqrt, abs, min, max} = Math
  const eyes = [
    [-.228,-.154,.5, .074,-.09,.513],
    [-.184,.226,.572, .136,.16,.58],
    [-.18,-.075,.579, .136,-.023,.58],
    [-.18,-.023,.412, .13,-.087,.412]
  ]
  const palettes = [
    [63,8,2, 176,34,2, 246,78,3, 255,130,16, 255,214,105],
    [23,5,72, 65,32,144, 131,87,239, 185,151,255, 244,213,255],
    [12,39,4, 57,110,3, 157,199,0, 210,246,39, 255,255,164],
    [3,12,76, 9,57,158, 10,126,244, 74,189,255, 186,250,255]
  ]
  const length = (x,y,z) => sqrt(x*x+y*y+z*z)
  const clamp = x => min(1,max(0,x))

  // Soft tapered limbs, specified from the root to the tip.
  function limb(x,y,z, a,b,c, r,s,k) {
    const u=a-x, v=b-y, w=c-z
    const scale=1/(u*u+v*v+w*w)
    return (p,q,h,d) => {
      p-=x; q-=y; h-=z
      const t=clamp((p*u+q*v+h*w)*scale)
      const other=length(p-t*u,q-t*v,h-t*w)-r+(r-s)*t
      const overlap=max(0,k-abs(other-d))
      return min(d,other)-overlap*overlap/(4*k)
    }
  }
  const limbs = [
    [limb(0,-.21,0, .17,-.65,-.04,.275,.166,.23),
     limb(-.15,-.08,0, -.712,-.195,.065,.269,.144,.18),
     limb(.22,0,0, .69,.048,-.10,.25,.148,.2),
     limb(-.105,.16,0, -.51,.537,-.06,.253,.169,.173),
     limb(.117,.18,0, .304,.663,.095,.249,.177,.185)],
    [limb(-.255,0,0, -.53,-.63,0,.252,.184,.17),
     limb(.251,0,0, .255,-.707,-.082,.229,.158,.21)],
    Array.from({length:7},(_,i) => {
      const a=i*TAU/7-.1, x=cos(a), y=sin(a), z=.12*sin(2*a), r=.59+.037*sin(i*7)
      return limb(x*.3,y*.3,z*.3, x*r,y*r,z*r,.211,.209,.135)
    }),
    [limb(-.38,-.22,0, -.503,-.547,0,.21,.159,.105),
     limb(.2,-.33,0, .283,-.659,0,.23,.155,.12)]
  ]
  function field(id,x,y,z) {
    let d
    switch (id) {
      case 0: z*=1.08; d=length(x,y,z)-.442; break
      case 1: d=length(x,(y-.265)*1.21,z*1.28)-.657; break
      case 2: d=length(x,y,z)-.522; break
      case 3: d=length(max(0,abs(.953*x-.16*y)-.342),max(0,abs(.953*y+.16*x-.112)-.243),z)-.323
    }
    for (const add of limbs[id]) d=add(x,y,z,d)
    return d
  }

  // Surface nets: one vertex per intersected cell, one quad per crossing edge.
  function skin(id) {
    const n=48, step=2/n, stride=[1,n,n*n]
    const values=new Float32Array(n**3), indices=new Uint16Array(n**3)
    const points=[], faces=[]
    let i=0
    for(let z=0;z<n;z++)for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      values[i++]=field(id,x*step-1,y*step-1,z*step-1)
    }
    for(let z=0;z<n-1;z++)for(let y=0;y<n-1;y++)for(let x=0;x<n-1;x++){
      const index=x+y*n+z*n*n
      if(abs(values[index])>step*2.6) continue
      const center=[0,0,0]
      let count=0
      for(let corner=0;corner<8;corner++){
        const a=corner&1,b=(corner>>1)&1,c=corner>>2
        const base=index+a+b*n+c*n*n
        for(let axis=0;axis<3;axis++){
          if(corner & (1<<axis)) continue
          const v=values[base], w=values[base+stride[axis]]
          if((v<0)===(w<0)) continue
          center[0]+=a; center[1]+=b; center[2]+=c
          center[axis]+=v/(v-w)
          count++
        }
      }
      if(!count) continue
      const X=(x+center[0]/count)*step-1,Y=(y+center[1]/count)*step-1,Z=(z+center[2]/count)*step-1
      const e=.001,d=field(id,X,Y,Z)
      const u=field(id,X+e,Y,Z)-d,v=field(id,X,Y+e,Z)-d,w=field(id,X,Y,Z+e)-d
      const l=length(u,v,w)
      const a=u/l,b=v/l,c=w/l
      let ao=0
      for(const r of [.12,.28,.46])ao+=.22*clamp(1-field(id,X+a*r,Y+b*r,Z+c*r)/r)
      const j=indices[index]=points.length
      points.push([X,Y,Z,a,b,c,ao])
      for(let axis=0;axis<3;axis++){
        if((values[index]<0)===(values[index+stride[axis]]<0)) continue
        const s=stride[(axis+1)%3],t=stride[(axis+2)%3]
        const opposite=indices[index-s-t]
        faces.push(j,indices[index-s],opposite,j,opposite,indices[index-t])
      }
    }
    return {points,faces}
  }

  function wave(x,y,z){
    return sin(y+sin(z))*cos(.88*z+.64*x)
  }
  function comb(x,y,z){
    return wave(x*10,y*10,z*10)+.45*wave(x*22,y*22,z*22)+.39*wave(x*51,y*51,z*51)+.26*wave(x*123,y*123,z*123)
  }
  function coat({points,faces},id) {
    let seed=id+12
    function random(){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0
      return seed/4294967296
    }
    const density=31000
    const data=new Float32Array(240000*12)
    let offset=0
    for(let i=0;i<faces.length;i+=3){
      const p=points[faces[i]],q=points[faces[i+1]],r=points[faces[i+2]]
      const a=q[0]-p[0], b=q[1]-p[1], c=q[2]-p[2]
      const d=r[0]-p[0], e=r[1]-p[1], f=r[2]-p[2]
      const area=.5*length(b*f-c*e,c*d-a*f,a*e-b*d)
      const count=Math.floor(area*density+random())
      for(let j=0;j<count;j++){
        let s=random(),t=random()
        if(s+t>1){s=1-s;t=1-t}
        const h=1-s-t
        const x=p[0]+s*a+t*d, y=p[1]+s*b+t*e, z=p[2]+s*c+t*f
        const u=comb(x,y,z),v=comb(y,z,x),w=comb(z,x,y)
        data[offset++]=x;data[offset++]=y;data[offset++]=z
        data[offset++]=(.076+random()*.035+.021*v)*(random()<.035?1.32:1)
        for(let k=3;k<=5;k++)data[offset++]=h*p[k]+s*q[k]+t*r[k]
        data[offset++]=u*.083+w*.056+(random()-.5)*.19-(h*p[6]+s*q[6]+t*r[6])
        data[offset++]=-.24+.4*x+u+.48*(random()-.5)
        data[offset++]=.65+.3*y+v+.48*(random()-.5)
        data[offset++]=w+.48*(random()-.5)
        data[offset++]=random()*TAU
      }
    }
    return data.slice(0,offset)
  }

  function makeModel(id){
    const body=skin(id)
    const vertices=[], triangles=body.faces.slice()
    for(const [x,y,z,a,b,c,ao] of body.points)vertices.push(x,y,z,0,a,b,c,-ao)
    for(let eye=0;eye<2;eye++){
      const [x,y,z]=eyes[id].slice(eye*3)
      for(let j=0;j<=32;j++)for(let i=0;i<=64;i++){
        const lat=Math.PI*j/32,lon=i*TAU/64
        const a=sin(lat)*cos(lon),b=cos(lat),c=sin(lat)*sin(lon)
        const k=vertices.length/8
        vertices.push(x+a*.162,y+b*.162,z+c*.162,eye+1,a,b,c,0)
        if(i&&j)triangles.push(k,k-1,k-66,k,k-66,k-65)
      }
    }
    return {vertices:new Float32Array(vertices),indices:new Uint16Array(triangles),hair:coat(body,id)}
  }

  const vertex=`#version 300 es
    layout(location=0) in vec4 root;
    layout(location=1) in vec4 surface;
    layout(location=2) in vec4 flow;
    uniform mat3 rotation;
    uniform bool hair;
    uniform vec3 eyes[2];
    uniform float lift, sway;
    out float light;
    out vec3 normal;
    flat out float eye;
    void main(){
      vec3 p=root.xyz, n=normalize(surface.xyz);
      eye=hair ? 0. : root.w;
      float t=0.;
      if(hair){
        t=float(gl_VertexID)/3.;
        vec3 lean=flow.xyz-n*dot(flow.xyz,n);
        vec3 curl=cross(n,lean)*sin(5.*t+flow.w)*.095;
        p+=n*(root.w*t-.015)+root.w*(lean*t*(.44+.31*t)+curl);
        p.x+=sway*t*t*(.5+.5*n.z);
      }
      normal=n;
      vec3 N=rotation*n;
      float key=dot(N,normalize(vec3(-.55,-.77,.5)));
      float dist=min(distance(p,eyes[0]),distance(p,eyes[1]));
      light=.44+.45*key+.11*N.z+.068*pow(1.-min(1.,abs(N.z)),4.)
        +surface.w+.41*(t-.68)-.62*exp(-max(0.,dist-.162)*14.);
      vec3 pos=rotation*p;
      gl_Position=vec4(pos.x*.85,.027-pos.y*.85+lift,-pos.z*.82,1.);
    }`
  const fragment=`#version 300 es
    precision highp float;
    uniform vec3 palette[5],eyes[2];
    uniform mat3 rotation;
    uniform vec2 gaze;
    in float light;
    in vec3 normal;
    flat in float eye;
    out vec4 color;
    void main(){
      if(eye<.5){
        float s=clamp(light*3.,0.,3.999);
        int i=int(s);
        color=vec4(mix(palette[i],palette[i+1],fract(s))/255.,1.);
        return;
      }
      vec3 n=normalize(normal),N=rotation*n;
      int i=int(eye)-1;
      float ao=clamp((distance(eyes[i]+n*.162,eyes[1-i])-.162)*4.,0.,1.);
      float l=clamp(.265+.51*dot(N,normalize(vec3(-.55,-.77,.5)))+.28*N.z+.15*ao,0.,1.);
      vec3 white=mix(vec3(.54,.42,.47),vec3(1.,.992,.96),l);
      vec3 axis=normalize(vec3(gaze,1.));
      vec3 right=normalize(cross(vec3(0,1,0),axis));
      vec2 uv=vec2(dot(n,right),dot(n,cross(axis,right)))/vec2(.55,.61);
      float d=length(uv);
      float pupil=(1.-smoothstep(.97,1.02,d))*step(.0,dot(n,axis));
      vec3 black=vec3(.025,.022,.035)+.075*pow(min(1.,d),6.)+.15*exp(-7.*dot(N.xy+vec2(.19,.48),N.xy+vec2(.19,.48)));
      vec3 albedo=mix(white,black,pupil);
      float glint=1.-smoothstep(.069,.092,length(N.xy+vec2(.26,.26)));
      glint+=1.-smoothstep(.018,.04,length(N.xy+vec2(.1,.33)));
      color=vec4(mix(albedo,vec3(1.),glint*.98),1.);
    }`

  const models=[]
  function renderer(canvas){
    const gl=canvas.getContext('webgl2',{alpha:true,antialias:true})
    if(!gl)return null
    const program=gl.createProgram()
    for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const shader=gl.createShader(type)
      gl.shaderSource(shader,src)
      gl.compileShader(shader)
      gl.attachShader(program,shader)
      gl.deleteShader(shader)
    }
    gl.linkProgram(program)
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
    gl.useProgram(program)
    gl.enable(gl.DEPTH_TEST)
    const uniforms={}
    for(const key of ['rotation','eyes','palette','hair','gaze','lift','sway'])uniforms[key]=gl.getUniformLocation(program,key)
    function buffer(type){
      const buf=gl.createBuffer()
      gl.bindBuffer(type,buf)
      return buf
    }
    function attributes(count,divisor){
      const vao=gl.createVertexArray()
      gl.bindVertexArray(vao)
      const storage=buffer(gl.ARRAY_BUFFER)
      for(let i=0;i<count;i++){
        gl.enableVertexAttribArray(i)
        gl.vertexAttribPointer(i,4,gl.FLOAT,false,count*16,i*16)
        gl.vertexAttribDivisor(i,divisor)
      }
      return {vao,storage}
    }
    const mesh=attributes(2,0)
    buffer(gl.ELEMENT_ARRAY_BUFFER)
    const strands=attributes(3,1)
    let active=-1
    return (id,yaw,pitch,x,y,lift,sway)=>{
      const model=models[id] ??= makeModel(id)
      if(active!==id){
        gl.bindVertexArray(mesh.vao)
        gl.bindBuffer(gl.ARRAY_BUFFER,mesh.storage)
        gl.bufferData(gl.ARRAY_BUFFER,model.vertices,gl.STATIC_DRAW)
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,model.indices,gl.STATIC_DRAW)
        gl.bindBuffer(gl.ARRAY_BUFFER,strands.storage)
        gl.bufferData(gl.ARRAY_BUFFER,model.hair,gl.STATIC_DRAW)
        gl.uniform3fv(uniforms.eyes,eyes[id])
        gl.uniform3fv(uniforms.palette,palettes[id])
        active=id
      }
      const a=cos(yaw),b=sin(yaw),c=cos(pitch),d=sin(pitch)
      gl.uniformMatrix3fv(uniforms.rotation,false,[a,-b*d,-b*c,0,c,-d,b,a*d,a*c])
      gl.uniform2f(uniforms.gaze,x,y)
      gl.uniform1f(uniforms.lift,lift)
      gl.uniform1f(uniforms.sway,sway)
      gl.viewport(0,0,canvas.width,canvas.height)
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
      gl.uniform1i(uniforms.hair,0)
      gl.bindVertexArray(mesh.vao)
      gl.drawElements(gl.TRIANGLES,model.indices.length,gl.UNSIGNED_SHORT,0)
      gl.uniform1i(uniforms.hair,1)
      gl.bindVertexArray(strands.vao)
      gl.drawArraysInstanced(gl.LINE_STRIP,0,4,model.hair.length/12)
    }
  }
  return {renderer}
})()
