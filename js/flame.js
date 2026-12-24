// The hob: two rows of gas jets drawn by a shader. The knob sets the height,
// the choice sets whether the gas burns cleanly.
(function () {
  'use strict';
  var root = document.querySelector('.burner'), canvas = root.querySelector('canvas');
  var knob = document.getElementById('knob'), turn = document.querySelector('.knob-turn');
  var picks = Array.prototype.slice.call(document.querySelectorAll('[name=flame]')), notes = Array.prototype.slice.call(document.querySelectorAll('[data-flame]'));
  var power = 0.62, bad = 0, loop = null, draw = function () {};

  function wanted() { return picks[1].checked ? 1 : 0; }
  function controls() {
    turn.setAttribute('transform', 'rotate(' + (knob.value / 100 * 270 - 135) + ')');
    notes.forEach(function (n) { n.hidden = (n.dataset.flame === 'bad') !== !!wanted(); });
    if (loop) loop.redraw(); else fallback();
  }
  function fallback() {
    var c = canvas.getContext('2d'); if (!c) return;
    var s = LP.size(canvas, 2), H = s.h * 0.75 * knob.value / 100; c.setTransform(s.k, 0, 0, s.k, 0, 0); c.clearRect(0, 0, s.w, s.h);
    for (var x = 28; x < s.w; x += 56) [[1, wanted() ? '#ff9d2e' : '#2a72ff', 20], [0.5, wanted() ? '#ffe08a' : '#9be6ff', 10]].forEach(function (f) {
      c.fillStyle = f[1]; c.beginPath(); c.moveTo(x, s.h - H * f[0]); c.quadraticCurveTo(x + f[2] * 1.5, s.h - H * f[0] * 0.3, x + f[2] * 0.4, s.h);
      c.lineTo(x - f[2] * 0.4, s.h); c.quadraticCurveTo(x - f[2] * 1.5, s.h - H * f[0] * 0.3, x, s.h - H * f[0]); c.fill();
    });
  }
  knob.addEventListener('input', controls);
  picks.forEach(function (p) { p.addEventListener('change', controls); });

  var gl = canvas.getContext('webgl2', { antialias: false, alpha: false });
  var FRAG = `#version 300 es
  precision highp float;
  out vec4 o; uniform vec2 res; uniform float k,t,power,bad;
  float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
  float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
  float fbm(vec2 p){return noise(p)*.55+noise(p*2.1+3.)*.3+noise(p*4.3+7.)*.15;}
  void main(){
    vec2 p=gl_FragCoord.xy/k;
    float on=smoothstep(0.,.05,power), sp=58.;
    float tall=mix(30.+res.y*.74*power, 46.+res.y*.80*power, bad);
    vec3 c=vec3(.063,.075,.090);
    float wob=.9+.1*noise(vec2(t*5.,1.));
    c+=mix(vec3(.05,.17,.62),vec3(.62,.27,.05),bad)*exp(-p.y/(tall*.8+20.))*.62*wob*on*(.35+.65*power);
    for(int row=1;row>=0;row--){
      float R=float(row), y=p.y-R*20.-2.;
      if(y<0.)continue;
      vec3 add=vec3(0.); float cover=0.;
      float base=floor(p.x/sp+R*.5);
      for(int j=-1;j<=1;j++){
        float id=base+float(j), cx=(id+.5-R*.5)*sp, rnd=hash(vec2(id,R+3.));
        float H=tall*(.84+.22*rnd)*(1.-R*.10)*(1.+(noise(vec2(t*mix(8.,3.2,bad)+rnd*40.,id))-.5)*mix(.13,.62,bad));
        float v=y/H; if(v>1.25)continue;
        float sway=(fbm(vec2(id*3.1+R*9., y*.011-t*mix(3.6,1.9,bad)))-.5)*mix(13.,120.,bad)*pow(v,1.25);
        float dx=(p.x-cx-sway);
        dx+=(noise(vec2(p.x*.03,y*.03-t*4.))-.5)*mix(3.,20.,bad)*v;
        float x=clamp(v,0.,1.);
        float wide=sp*mix(.47,.62,bad)*(.34+.66*pow(sin(3.14159*pow(x*.94+.03,.62)),.8))*(1.-.55*smoothstep(.6,1.05,v));
        float e=abs(dx)/max(wide,1.);
        float fade=smoothstep(1.08,.50,v+.10*noise(vec2(p.x*.06,y*.03-t*5.)));
        float body=smoothstep(1.05,.45,e)*fade;
        float shell=(.30+.95*smoothstep(.10,.62,e))*body;
        float lick=.82+.36*noise(vec2(p.x*.085+rnd*9.,y*.018-t*3.4));
        float cone=smoothstep(1.,.25,abs(dx)/(sp*.19*sqrt(max(.36-v,0.)/.36)+.5))*smoothstep(.38,.26,v);
        vec3 blue=mix(vec3(.08,.42,1.),vec3(.22,.20,.95),smoothstep(.1,.9,v))*shell*lick*(1.25-.55*v)+vec3(.42,.86,1.)*cone*.95;
        blue+=vec3(.42,.20,.50)*body*smoothstep(.55,1.,v)*.35;
        vec3 hot=mix(vec3(1.,.80,.30),vec3(.95,.26,.03),smoothstep(.15,.95,v+e*.28));
        vec3 yellow=hot*body*(1.15-.55*v)+vec3(.12,.28,.85)*body*smoothstep(.16,.0,v)*.8;
        add=max(add,mix(blue,yellow,bad)); cover=max(cover,body);
      }
      add*=on*(1.-R*.38);
      c=mix(c,c*.55,cover*on*(1.-R)*.55)+add*(1.-c*.35);
    }
    float smoke=fbm(vec2(p.x*.008,p.y*.010-t*.55))*smoothstep(tall*.55,tall*1.15,p.y)*bad*power;
    c=mix(c,vec3(.035,.03,.03),smoke*.6);
    c=mix(vec3(.063,.075,.090),c,smoothstep(0.,.22,1.-p.y/res.y));
    o=vec4(c+(hash(p+fract(t))-.5)/255.,1);
  }`;
  if (gl) {
    var make = function (type, src) {
      var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    try {
      var p = gl.createProgram();
      gl.attachShader(p, make(gl.VERTEX_SHADER, '#version 300 es\nin vec2 a;void main(){gl_Position=vec4(a,0,1);}'));
      gl.attachShader(p, make(gl.FRAGMENT_SHADER, FRAG));
      gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); gl.useProgram(p);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      var u = {}; ['res', 'k', 't', 'power', 'bad'].forEach(function (n) { u[n] = gl.getUniformLocation(p, n); });
      draw = function (t) {
        var s = LP.size(canvas, 1.5, LP.quality.flame); gl.viewport(0, 0, canvas.width, canvas.height);
        gl.uniform2f(u.res, s.w, s.h); gl.uniform1f(u.k, s.k); gl.uniform1f(u.t, t % 1000);
        gl.uniform1f(u.power, power); gl.uniform1f(u.bad, bad); gl.drawArrays(gl.TRIANGLES, 0, 3);
      };
      canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); draw = function () {}; });
      loop = LP.loop('flame', root, function (t, dt) {
        power += (knob.value / 100 - power) * Math.min(1, dt * 7);
        bad += (wanted() - bad) * Math.min(1, dt * 3.5);
        draw(t);
      }, function () { power = knob.value / 100; bad = wanted(); draw(3); });
    } catch (e) { console.warn('Flame shader did not start: ' + e.message); }
  } else {
    new ResizeObserver(fallback).observe(root);
  }
  controls();
})();
