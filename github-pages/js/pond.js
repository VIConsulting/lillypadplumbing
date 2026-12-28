// The opening pond: a WebGL2 ripple simulation with three lily pads on it.
// Pad positions come from the real links in the page, so CSS stays in charge.
(function () {
  'use strict';
  var hero = document.querySelector('.pond'), canvas = document.querySelector('.pond-canvas');
  var gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) return;

  var VERT = '#version 300 es\nin vec2 a;out vec2 uv;void main(){uv=a*.5+.5;gl_Position=vec4(a,0,1);}';

  var SIM = `#version 300 es
  precision highp float;
  in vec2 uv; out vec4 o;
  uniform sampler2D s; uniform vec2 grid; uniform vec4 drops[8]; uniform float n;
  void main(){
    vec2 e=1./grid; vec4 c=texture(s,uv);
    float sum=texture(s,uv+vec2(e.x,0)).r+texture(s,uv-vec2(e.x,0)).r+texture(s,uv+vec2(0,e.y)).r+texture(s,uv-vec2(0,e.y)).r;
    float h=(sum*.5-c.g)*.986;
    for(int i=0;i<8;i++){ if(float(i)>=n)break; vec4 d=drops[i]; vec2 q=(uv*grid-d.xy)/d.z; h+=d.w*exp(-dot(q,q)); }
    o=vec4(clamp(h,-2.,2.),c.r,0,1);
  }`;

  var DRAW = `#version 300 es
  precision highp float;
  in vec2 uv; out vec4 o;
  uniform sampler2D s; uniform vec2 grid,res; uniform float t; uniform vec4 pads[3]; uniform vec3 beads[9];
  uniform float hover[3];
  const vec2 L=vec2(-.62,-.78);

  float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
  float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
  // Light bent by the surface onto the pond floor: soft wandering threads.
  float thread(vec2 p){float n=noise(p)*.68+noise(p*2.03+5.)*.32;return 1.-smoothstep(0.,.15,abs(n-.5));}
  float caustic(vec2 p){
    vec2 w=p+1.1*vec2(noise(p*.7+t*.13),noise(p*.7+20.-t*.11));
    float a=thread(w+t*.06), b=thread(w*1.35+vec2(9.-t*.07,3.));
    return a*a*.55+b*b*.35+a*b*.9;
  }
  float smax(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return max(a,b)+h*h*k*.25;}
  mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}

  // Notched circle in pad units: negative inside.
  float leaf(vec2 q){
    float a=atan(q.y,q.x);
    float d=length(q)-(1.+.014*sin(a*3.+1.)+.009*sin(a*7.));
    float w=(q.x-.16)*sin(.27)-abs(q.y)*cos(.27);
    return smax(d,w,.09);
  }

  vec3 water(vec2 p,vec2 g){
    float big=noise(p*.0035+t*.03);
    vec3 c=mix(vec3(.030,.170,.140),vec3(.055,.330,.270),big);
    vec2 q=p+g*150.;
    c+=vec3(.09,.31,.27)*caustic(q*.0085)*(.30+.80*big);
    vec3 n=normalize(vec3(-g*3.2,1.));
    float lit=dot(n.xy,L);
    c+=vec3(.45,.78,.90)*max(lit,0.)*.62;
    c*=1.-.55*max(-lit,0.);
    float sp=pow(max(dot(n,normalize(vec3(L*.55,1.))),0.),110.)*smoothstep(.02,.25,length(g));
    return c+vec3(.95,1.,1.)*sp*.7;
  }

  void main(){
    vec2 p=vec2(uv.x,1.-uv.y)*res, e=1./grid;
    float hC=texture(s,uv).r;
    vec2 g=vec2(texture(s,uv+vec2(e.x,0)).r-texture(s,uv-vec2(e.x,0)).r, texture(s,uv-vec2(0,e.y)).r-texture(s,uv+vec2(0,e.y)).r);
    vec3 c=water(p,g);

    // Shadows and firelight on the water
    for(int i=0;i<3;i++){
      vec4 P=pads[i];
      float d=leaf(rot(-P.w)*((p+g*26.-P.xy-vec2(.05,.09)*P.z)/P.z));
      c*=1.-.62*smoothstep(.13,-.06,d);
    }
    vec4 G=pads[1];
    float gd=length(p+g*40.-G.xy)/G.z;
    float flick=.88+.12*noise(vec2(t*7.,3.));
    c+=vec3(.06,.30,1.)*exp(-abs(gd-1.05)*4.6)*smoothstep(.5,1.05,gd)*.6*flick;

    for(int i=0;i<3;i++){
      vec4 P=pads[i];
      vec2 v=(p+g*7.-P.xy)/P.z;
      if(dot(v,v)>2.6)continue;
      vec2 q=rot(-P.w)*v;
      float d=leaf(q), aa=1.5/P.z, len=length(q), ang=atan(q.y,q.x);
      float in_=smoothstep(aa,-aa,d);
      float light=dot(normalize(v+1e-4),L)*len;
      vec3 k;

      // Veins run from the notch to the rim; on the fan they sweep round as blades.
      float n=i==2?7.:11.;
      float sw=i==2?len*1.15-t*(.55+hover[2]*1.6):0.;
      float f=fract((ang+sw)/6.28318*n+(i==2?0.:.5));
      float vw=abs(f-.5)*6.28318/n*len;
      float vein=smoothstep(.017,.006,vw-.012*(1.-len))*smoothstep(.98,.7,len);

      if(i==0){
        k=mix(vec3(.43,.66,.17),vec3(.60,.82,.27),.5+.5*light);
        k-=vec3(.10,.13,.05)*vein; k+=.05*(noise(q*9.)-.5);
        k=mix(k,vec3(.33,.46,.16),smoothstep(-.085,-.06,d));
      } else if(i==1){
        k=mix(vec3(.075,.115,.12),vec3(.15,.215,.22),.5+.5*light);
        k+=vec3(.05,.08,.085)*vein;
        float ring=abs(len-.80);
        k=mix(k,vec3(.05,.075,.085),smoothstep(.085,.07,ring));
        float port=length(vec2((fract(ang/6.28318*44.)-.5)*6.28318/44.*len,len-.80));
        k+=vec3(.25,.65,1.)*smoothstep(.028,.012,port)*.9;
        k+=vec3(.05,.28,.95)*smoothstep(.62,1.,len)*.75*flick;
      } else {
        k=mix(vec3(.55,.80,.70),vec3(.80,.95,.88),.5+.5*light);
        float blade=smoothstep(0.,.95,f)*smoothstep(1.,.95,f);
        k=mix(k*.70,k*1.06,blade);
        k-=.10*smoothstep(.05,.0,1.-f)*smoothstep(.1,.3,len);
        k=mix(k,vec3(.33,.55,.45),smoothstep(-.085,-.06,d));
        k=mix(k,vec3(.86,.96,.91),smoothstep(.17,.155,len)*.0);
      }
      k+=.10*smoothstep(-.03,-.005,d)*max(light,0.);
      k*=1.+hover[i]*.07;
      k+=vec3(.5,.6,.6)*clamp(dot(g,L)*-.35,-.05,.12);

      if(i==0)for(int b=0;b<9;b++){
        vec3 B=beads[b]; if(B.z<.004)continue;
        vec2 m=(v-B.xy)/B.z; float r=length(m);
        k*=1.-.38*smoothstep(1.35,.7,length(m-vec2(.22,.32)))*step(1.,r);
        float cov=smoothstep(1.+aa/B.z,1.-aa/B.z,r);
        if(cov>0.){
          vec3 bc=mix(vec3(.45,.78,.93),vec3(.80,.95,1.),smoothstep(-.7,.9,dot(m,-L)));
          bc=mix(bc,vec3(.16,.52,.72),smoothstep(.55,1.,r)*smoothstep(-.2,1.,dot(m,L)));
          bc+=smoothstep(.27,.12,length(m-L*.52));
          k=mix(k,bc,cov*.93);
        }
      }
      c=mix(c,k,in_);

      if(i==1){
        // Flame tongues leaving the rim, one per port, drawn over water and pad edge.
        float cellA=ang/6.28318*44., id=floor(cellA), fx=abs(fract(cellA)-.5)*2.;
        float away=smoothstep(.18,.34,abs(ang));
        float H=(.21+hover[1]*.12)*(.78+.30*noise(vec2(id*1.7,t*6.))+.16*noise(vec2(id*.35,t*2.5)));
        float y=(len-.90)/H;
        float body=smoothstep(0.,.08,y)*smoothstep(1.,.25,y)*smoothstep(1.,.15,fx/(1.-.55*clamp(y,0.,1.)));
        float core=smoothstep(0.,.08,y)*smoothstep(.55,.1,y)*smoothstep(.75,.0,fx);
        vec3 fl=vec3(.10,.34,1.)*body*1.25+vec3(.45,.85,1.)*core*.95+vec3(.9,.45,.15)*body*smoothstep(.5,1.,y)*.35;
        c+=fl*away*step(0.,y);
      }
    }
    c*=1.-.26*pow(length(uv-.5)*1.25,3.);
    o=vec4(c+(hash(p+t)-.5)/255.,1);
  }`;

  function program(frag) {
    var p = gl.createProgram();
    [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]].forEach(function (x) {
      var s = gl.createShader(x[0]); gl.shaderSource(s, x[1]); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    });
    gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    var cache = {};
    return { p: p, u: function (n) { return n in cache ? cache[n] : (cache[n] = gl.getUniformLocation(p, n)); } };
  }
  var sim, draw;
  try { sim = program(SIM); draw = program(DRAW); } catch (e) { console.warn('Pond fell back to still pads: ' + e.message); return; }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  var CELL = 4.5, size = { w: 0, h: 0 }, grid = [0, 0], buf = [];
  function target(w, h) {
    var tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    var fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    return { tex: tex, fb: fb };
  }

  var links = Array.prototype.slice.call(document.querySelectorAll('.pad'));
  var notch = [-35, -120, 150].map(function (d) { return d * Math.PI / 180; });
  var pads = [], hover = [0, 0, 0], hot = [0, 0, 0];
  links.forEach(function (a, i) {
    ['pointerenter', 'focus'].forEach(function (n) { a.addEventListener(n, function () { hot[i] = 1; }); });
    ['pointerleave', 'blur'].forEach(function (n) { a.addEventListener(n, function () { hot[i] = 0; }); });
  });

  function measure() {
    size = LP.size(canvas, innerWidth < 800 ? 1.5 : 1.25, LP.quality.pond);
    var w = Math.ceil(size.w / CELL), h = Math.ceil(size.h / CELL);
    if (w !== grid[0] || h !== grid[1]) {
      buf.forEach(function (b) { gl.deleteTexture(b.tex); gl.deleteFramebuffer(b.fb); });
      grid = [w, h]; buf = [target(w, h), target(w, h)];
    }
    pads = links.map(function (a, i) {
      return [a.offsetLeft + a.offsetWidth / 2, a.offsetTop + a.offsetHeight / 2, a.offsetWidth / 2, notch[i]];
    });
  }

  var queue = [];
  function drop(x, y, radius, force) { if (queue.length < 40) queue.push([x / CELL, (size.h - y) / CELL, radius / CELL, force]); }

  function step() {
    gl.useProgram(sim.p); gl.viewport(0, 0, grid[0], grid[1]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, buf[1].fb); gl.bindTexture(gl.TEXTURE_2D, buf[0].tex);
    var now = queue.splice(0, 8), flat = new Float32Array(32);
    now.forEach(function (d, i) { flat.set(d, i * 4); });
    gl.uniform2fv(sim.u('grid'), grid); gl.uniform4fv(sim.u('drops'), flat); gl.uniform1f(sim.u('n'), now.length);
    gl.drawArrays(gl.TRIANGLES, 0, 3); buf.reverse();
  }

  // Beads of water rolling on the first pad, in pad units.
  var beads = [];
  for (var i = 0; i < 9; i++) beads.push({ x: Math.cos(i * 2.4) * (0.25 + i * 0.065), y: Math.sin(i * 2.4) * (0.25 + i * 0.065), u: 0, v: 0, r: 0.035 + (i * 37 % 9) * 0.008, grow: 1 });
  var mouse = { x: -1e4, y: -1e4, t: 0 };

  function roll(t, dt) {
    var P = pads[0], ax = Math.cos(t * 0.31) * 0.10, ay = Math.sin(t * 0.23) * 0.10;
    beads.forEach(function (b, n) {
      var mx = b.x - (mouse.x - P[0]) / P[2], my = b.y - (mouse.y - P[1]) / P[2], md = Math.hypot(mx, my);
      var push = md < 0.35 && md > 0.001 ? (0.35 - md) * 9 : 0;
      b.u += (ax + push * mx / (md || 1)) * dt; b.v += (ay + push * my / (md || 1)) * dt;
      beads.forEach(function (c, m) {
        if (m <= n) return;
        var dx = c.x - b.x, dy = c.y - b.y, d = Math.hypot(dx, dy) || 0.001, gap = b.r + c.r - d;
        if (gap > 0) { dx /= d; dy /= d; b.x -= dx * gap / 2; b.y -= dy * gap / 2; c.x += dx * gap / 2; c.y += dy * gap / 2; b.u -= dx * 0.02; b.v -= dy * 0.02; c.u += dx * 0.02; c.v += dy * 0.02; }
      });
      var f = Math.exp(-0.5 * dt); b.u *= f; b.v *= f; b.x += b.u * dt; b.y += b.v * dt;
      b.grow = Math.min(1, b.grow + dt * 0.7);
      var ca = Math.cos(-P[3]), sa = Math.sin(-P[3]), qx = b.x * ca - b.y * sa, qy = b.x * sa + b.y * ca;
      var inNotch = (qx - 0.18) * 0.267 - Math.abs(qy) * 0.964 > -0.01;
      if (Math.hypot(b.x, b.y) > 1 || inNotch) {
        drop(P[0] + b.x * P[2] * 1.04, P[1] + b.y * P[2] * 1.04, 11, 0.9);
        var a = Math.random() * 6.28, q = 0.1 + Math.random() * 0.5;
        b.x = Math.cos(P[3] + Math.PI) * 0.35 + Math.cos(a) * q * 0.6; b.y = Math.sin(P[3] + Math.PI) * 0.35 + Math.sin(a) * q * 0.6;
        b.u = b.v = 0; b.grow = 0;
      }
    });
  }

  function render(t) {
    gl.useProgram(draw.p); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height); gl.bindTexture(gl.TEXTURE_2D, buf[0].tex);
    var flat = []; pads.forEach(function (p) { flat.push.apply(flat, p); });
    var bf = []; beads.forEach(function (b) { bf.push(b.x, b.y, b.r * b.grow); });
    gl.uniform2fv(draw.u('grid'), grid); gl.uniform2f(draw.u('res'), size.w, size.h); gl.uniform1f(draw.u('t'), t);
    gl.uniform4fv(draw.u('pads'), flat); gl.uniform3fv(draw.u('beads'), bf); gl.uniform1fv(draw.u('hover'), hover);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  hero.addEventListener('pointermove', function (e) {
    var r = hero.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    var d = Math.hypot(x - mouse.x, y - mouse.y);
    if (d > 5) { if (d < 300) drop(x, y, 13, Math.min(0.32, d * 0.012)); mouse.x = x; mouse.y = y; }
  });
  hero.addEventListener('pointerdown', function (e) {
    var r = hero.getBoundingClientRect(); drop(e.clientX - r.left, e.clientY - r.top, 17, 1.1);
  });
  hero.addEventListener('pointerleave', function () { mouse.x = mouse.y = -1e4; });

  var acc = 0, nextRain = 0, nextFan = 0, live = true;
  function frame(t, dt) {
    if (!live) return;
    measure();
    for (var i = 0; i < 3; i++) hover[i] += (hot[i] - hover[i]) * Math.min(1, dt * 5);
    roll(t, dt);
    if (t > nextRain) { nextRain = t + 0.9 + Math.random() * 1.8; drop(Math.random() * size.w, Math.random() * size.h, 9, 0.75); }
    if (t > nextFan) {
      nextFan = t + 0.16; var A = pads[2], a = -t * 0.55 * 1.7;
      drop(A[0] + Math.cos(a) * A[2] * 1.03, A[1] + Math.sin(a) * A[2] * 1.03, 14, 0.13);
    }
    acc = Math.min(acc + dt * 60, 4);
    while (acc >= 1) { step(); acc--; }
    render(t);
  }
  function still() {
    if (!live) return;
    measure(); queue = [];
    drop(size.w * 0.44, size.h * 0.52, 12, 1.4);
    for (var i = 0; i < 26; i++) step();
    drop(size.w * 0.66, size.h * 0.2, 11, 1.4);
    for (i = 0; i < 26; i++) step();
    render(4);
  }
  canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); live = false; document.documentElement.classList.remove('gl'); });
  document.documentElement.classList.add('gl');
  LP.loop('pond', hero, frame, still);
})();
