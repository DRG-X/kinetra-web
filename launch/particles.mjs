// Adapted from React Bits Particles-JS-CSS (see react-bits-license.txt).
// One point per sample. The two angular parameters wrap around the axis
// and the section of a twisted ring. Independent seeds stay attached as it turns.
const vertex = `
attribute vec4 seed;
uniform float time, pixel, collapse;
uniform vec3 pointer;
uniform vec2 gaze;
varying vec4 tint;
mat2 rot(float a) {
  return mat2(cos(a),sin(a),-sin(a),cos(a));
}
void main() {
  float t=time*.23;
  float u=seed.x*6.28318+t*.32;
  float v=seed.y*6.28318+t;
  float a=seed.z, b=seed.w;
  v+=.032*sin(v*30.+u*12.)+.09*sin(9.*v+9.*u+t);
  float wave=2.*u+t;
  float twist=3.*u+v*2.+t;
  float dust=pow(b,11.);
  float plume=dust*(.065+.61*pow(.5+.5*sin(5.*u+v),2.));
  float r=.292+.061*cos(twist)+.04*sin(wave)+.017*cos(5.*u+v+t);
  r+=.009*sin(19.*v+20.*u+t)+.003*sin(9.*u+34.*v)+.012*(a-.5);
  r+=plume*(a*1.6-.4);
  float radius=.701+r*cos(v)+.04*sin(wave);
  vec3 p=vec3(cos(u)*radius,sin(u)*radius,r*sin(v)+.225*sin(wave+.7));
  p+=plume*vec3(sin(a*184.),cos(b*370.),sin(433.*a));
  p.yz=rot(-.53+.07*sin(t)+gaze.y*.23)*p.yz;
  p.xz=rot(.24+.14*cos(t)+gaze.x*.26)*p.xz;
  p.xy=rot(.18+.13*sin(t*.7)+collapse*1.8)*p.xy;
  vec2 delta=p.xy-pointer.xy;
  float falloff=exp(-dot(delta,delta)/.055);
  vec2 away=delta/max(.001,length(delta));
  p.xy+=rot(.8+a)*away*falloff*pointer.z*(.05+.22*b);
  p.xy=mix(p.xy,vec2(cos(u),sin(u))*(.84+.11*cos(v)),collapse);
  p.xy*=1.-collapse*.83;
  p.xy+=collapse*dust*(a-.5)*vec2(cos(v*7.),sin(v*7.))*1.4;
  gl_Position=vec4(p.xy*.72,-p.z*.45,1.);
  float gleam=.5+.5*cos(1.9*v+2.*u+.7*sin(4.*u)+t);
  float blue=smoothstep(.61,.97,gleam+.12*a+.1*sin(u+t));
  vec3 ink=mix(vec3(.006,.017,.045),vec3(.015,.15,.96),blue);
  ink+=.11*pow(a,5.);
  float size=(1.58+2.8*a*a+.9*pow(a,30.))*pixel*(1.-dust*.6)*(1.+p.z*.23);
  size*=1.-collapse*.62;
  gl_PointSize=max(size,1.);
  tint=vec4(ink,(.76+.22*a)*min(1.,size*size));
}`;
const fragment = `
precision mediump float;
varying vec4 tint;
void main() {
  float d = length(gl_PointCoord-.5);
  gl_FragColor = vec4(tint.rgb, tint.a*(1.-smoothstep(.25,.5,d)));
}`;

export function particles(canvas) {
  const gl = canvas.getContext("webgl", {
    antialias: false,
    depth: false,
    powerPreference: "low-power",
  });
  if (!gl) return;
  const program = gl.createProgram();
  for (const [type, src] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);
  const count = matchMedia("(max-width:700px)").matches ? 76000 : 186000;
  let samples = count,
    slowFrames = 0,
    lastTime = 0;
  const data = new Float32Array(count * 4);
  let seed = 82;
  for (let i = 0; i < data.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    data[i] = seed / 4294967296;
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  const attr = gl.getAttribLocation(program, "seed");
  gl.enableVertexAttribArray(attr);
  gl.vertexAttribPointer(attr, 4, gl.FLOAT, false, 0, 0);
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(
    gl.SRC_ALPHA,
    gl.ONE_MINUS_SRC_ALPHA,
    gl.ONE,
    gl.ONE_MINUS_SRC_ALPHA,
  );
  const [time, pixel, pointer, gaze, collapse] = [
    "time",
    "pixel",
    "pointer",
    "gaze",
    "collapse",
  ].map((k) => gl.getUniformLocation(program, k));
  return (t, x, y, strength, pan, tilt, phase) => {
    // Preserve density on slower devices with fewer, wider samples.
    slowFrames = t - lastTime > 0.054 ? slowFrames + 1 : 0;
    lastTime = t;
    if (slowFrames === 6 && samples > 52000) {
      samples = Math.floor(samples * 0.72);
      slowFrames = 0;
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(time, t);
    gl.uniform1f(pixel, (canvas.width / 920) * Math.sqrt(186000 / samples));
    gl.uniform3f(pointer, x, y, strength);
    gl.uniform2f(gaze, pan, tilt);
    gl.uniform1f(collapse, phase);
    gl.drawArrays(gl.POINTS, 0, samples);
  };
}
