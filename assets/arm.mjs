// Rotational profiles in model space. Each part gets its own rigid transform.
// Mount the tool on the front face of the forearm so it can swing across the links.
const toolDepth = 165;
const TAU = 2 * Math.PI;
const { sin, cos, hypot } = Math;
const black = 49, rubber = 21, steel = 142, ceramic = 224, orange = -1;

export function createArm() {
  const parts = [];
  let vertices = [];
  function finish() {
    parts.push(new Float32Array(vertices));
    vertices = [];
  }

  // Sweep a radius profile around a local axis. Low side counts give the
  // flats of the machined housings and the parallel faces of the gripper.
  function turn(origin, axis, profile, sides = 48) {
    const [x, y, z] = origin;
    const [a, b, c] = axis;
    const len = hypot(a, b);
    const u = len ? b / len : 1, v = len ? -a / len : 0;
    for (let i = 1; i < profile.length; i++) {
      const [start, r0] = profile[i - 1];
      const [end, r1, paint = black] = profile[i];
      const h = end - start, dr = r1 - r0, edge = hypot(h, dr);
      const nx = h / edge, ny = -dr / edge;
      const flat = sides <= 12;
      const vertex = (along, radius, angle, normal) => {
        const p = radius * cos(angle), q = radius * sin(angle);
        const sn = nx * sin(normal), cs = nx * cos(normal);
        vertices.push(
          x + a * along + u * p - c * v * q,
          y + b * along + v * p + c * u * q,
          z + c * along - len * q,
          a * ny + u * cs - c * v * sn,
          b * ny + v * cs + c * u * sn,
          c * ny - len * sn, paint,
        );
      };
      const step = TAU / sides;
      const adjust = 1 / cos(step / 2);
      for (let k = 0; k < sides; k++) {
        const mid = step * k, a0 = mid - step / 2, a1 = mid + step / 2;
        vertex(start, r0 * adjust, a0, flat ? mid : a0);
        vertex(end, r1 * adjust, a0, flat ? mid : a0);
        vertex(end, r1 * adjust, a1, flat ? mid : a1);
        vertex(start, r0 * adjust, a1, flat ? mid : a1);
      }
    }
  }
  const up = [0, 1, 0], front = [0, 0, 1];
  function bolts(r, z, size, count) {
    for (let i = 0; i < count; i++) {
      const t = i * TAU / count;
      turn([cos(t) * r, sin(t) * r, z], front,
        [[0, size], [2, size, rubber], [3, size * 0.8, steel], [3, size * 0.54, steel], [3, 0, rubber]], 6);
    }
  }
  function motor(r, back, face, paint) {
    turn([0, 0, 0], front, [
      [back, 0], [back, r - 15, black], [back + 2, r - 10, black],
      [back + 5, r - 6, black], [back + 9, r - 3, black], [back + 14, r - 1, black],
      [back + 22, r, black], [back + 24, r, steel], [back + 26, r, rubber],
      [face - 29, r, paint], [face - 28, r - 3, steel], [face - 26, r - 3, rubber],
      [face - 25, r, black], [face - 19, r, black],
      [face - 18, r, steel], [face - 17, r, rubber], [face - 12, r, black],
      [face - 9, r - 2, black], [face - 8, r - 5, steel],
      [face - 8, r - 8, black], [face - 6, r - 8, steel], [face - 6, r - 11, paint],
      [face - 5, r - 11, black], [face - 5, r * 0.55, paint],
      [face - 2, r * 0.55, rubber], [face - 1, r * 0.52, steel], [face, r * 0.49, steel],
      [face, r * 0.46, black], [face + 1, r * 0.45, rubber], [face + 2, r * 0.42, black],
      [face + 2, r * 0.39, steel], [face + 3, r * 0.37, black],
      [face + 5, r * 0.32, black], [face + 5, 0, rubber],
    ]);
    bolts(r * 0.7, face - 5, r * 0.066, 12);
    turn([0, 0, face + 5], front, [[0, 5], [0.5, 5, steel], [0.5, 3.3, black], [0.5, 0, orange]], 24);
  }
  function hose(start, control, end, radius) {
    let prev = start;
    for (let i = 1; i <= 24; i++) {
      const t = i / 24, s = 1 - t;
      const next = start.map((x, n) => s * s * x + 2 * s * t * control[n] + t * t * end[n]);
      const delta = next.map((x, n) => x - prev[n]);
      const length = hypot(...delta);
      turn(prev, delta.map(value => value / length),
        [[-0.4, radius], [length, radius, rubber]], 10);
      prev = next;
    }
  }
  function link(z, length, radius) {
    const r = radius;
    turn([0, 0, z], up, [
      [24, r], [63, r, black], [74, r - 2, black], [76, r - 2, steel], [79, r - 2, rubber],
      [81, r, steel], [91, r, black], [93, r - 1, steel], [95, r - 2, rubber], [97, r - 3, steel],
      [110, r - 3, 174], [120, r - 3, 204],
      [length - 131, r - 10, ceramic], [length - 106, r - 10, 173], [length - 102, r - 10, black],
      [length - 100, r - 10, steel], [length - 93, r - 10, orange],
      [length - 90, r - 10, black], [length - 84, r - 6, steel],
      [length - 64, r - 6, black], [length - 62, r - 5, steel], [length - 30, r - 3, black],
    ]);
    if (z > 0) {
      hose([0, 35, z], [188, 220, z - 26], [20, length - 44, z - 5], 8);
      hose([0, 32, z], [156, 280, z - 30], [24, length - 54, z - 20], 4);
      turn([40, 86, z - 9], [0.6, 0.8, 0], [[-11, 13], [12, 13, black], [14, 11, steel], [14, 0, black]]);
    }
    hose([0, 44, z - r / 2], [-r * 2.7, length * 0.58, z - r], [0, length - 40, z], 7);
    hose([0, 24, z - r / 2], [-r * 2.25, length * 0.6, z - r], [0, length - 24, z], 4);
  }

  // Pedestal and rotary base.
  turn([0, 0, 0], up, [
    [0, 108], [10, 108, rubber], [12, 106, steel], [12, 90, black],
    [24, 90, black], [31, 84, steel], [33, 84, black], [41, 84, orange],
    [43, 84, black], [46, 81, steel], [52, 81, rubber], [55, 80, steel],
    [94, 76, black], [99, 75, steel], [102, 75, black], [105, 75, steel], [156, 75, black],
  ]);
  for (let i = 0; i < 16; i++) {
    turn([98 * cos(i * TAU / 16), 12, 98 * sin(i * TAU / 16)], up,
      [[0, 5], [6, 5, black], [6, 0, steel]], 6);
  }
  finish();
  link(-42, 444, 60);
  motor(83, -108, 95, black);
  finish();
  link(52, 418, 49);
  motor(72, -103, 131, black);
  finish();
  turn([0, 0, toolDepth], up, [
    [0, 48], [60, 48, black], [66, 44, steel], [72, 44, black],
    [77, 44, orange], [79, 44, rubber], [83, 43, steel], [137, 40, ceramic],
    [142, 40, steel], [145, 39, black], [172, 38, black],
  ]);
  motor(58, -12, toolDepth + 58, black);
  hose([30, 0, toolDepth], [102, 52, toolDepth - 40], [24, 158, toolDepth - 20], 6);
  finish();
  turn([0, 0, 0], up, [
    [0, 42], [44, 42, black], [48, 39, steel], [58, 39, black],
    [60, 39, steel], [64, 39, black], [67, 39, steel], [70, 36, black],
    [78, 36, rubber], [80, 36, steel], [91, 36, black],
  ]);
  motor(47, -51, 51, black);
  turn([0, 0, 0], up, [[90, 30], [95, 30, steel], [96, 30, rubber], [120, 30, black],
    [123, 28, steel], [124, 28, rubber], [126, 29, black], [126, 0, steel]], 4);
  turn([0, 121, 0], [1, 0, 0], [[-50, 0], [-50, 14, black], [50, 14, rubber], [50, 0, black]], 4);
  for (let i = -2; i < 3; i++) {
    turn([i * 9, 102, 29], front, [[0, 3], [2, 3, steel], [2, 0, rubber]], 8);
  }
  finish();
  for (const side of [-1, 1]) {
    turn([0, 0, 0], up, [
      [0, 12], [17, 12, black], [19, 11, steel], [25, 11, black], [26, 10, steel],
      [44, 10, ceramic], [55, 9, steel], [74, 8, ceramic], [78, 7, orange], [87, 7, rubber], [88, 0, black],
    ], 4);
    turn([0, 80, 0], [-side, 0, 0], [[0, 8], [13, 8, black], [15, 9, steel], [20, 9, rubber], [20, 0, black]], 4);
    turn([0, 14, 0], front, [[11, 5], [14, 5, steel], [14, 0, black]], 6);
    finish();
  }
  return parts;
}

// Undo the orthographic projection at the jaw plane.
// The camera tilts around X after orbiting Y, just as in the vertex shader.
export function aim(u, v, camera) {
  const x = (880 * u - 506 - toolDepth * sin(camera)) / cos(camera);
  const y = (760 * (0.91 - v) - 0.23770 * (sin(camera) * x - toolDepth * cos(camera))) / 0.97134;

  // Keep the wrist clear of the base. Far targets extend the tool along
  // their bearing. Inside its reach, bend the wrist to meet the cursor.
  const wx = -185 - 22 * Math.tanh((x + 185) / 390);
  const wy = 350 - 68 * Math.tanh((y - 350) / 300);
  const reach = hypot(wx, wy - 158);
  const bearing = Math.atan2(-wx, wy - 158);
  const shoulder = bearing - triangle(444, 418, reach);
  const elbow = bearing + triangle(418, 444, reach);

  const dx = x - wx, dy = y - wy;
  const distance = Math.max(125, hypot(dx, dy));
  const direction = Math.atan2(-dx, dy);
  const wrist = direction - triangle(165, 204, distance);
  // For close targets, limit the bend and point from the actual palm position.
  const tool = Math.atan2(-dx - 165 * sin(wrist), dy - 165 * cos(wrist));
  return [shoulder, elbow, wrist, tool];
}

function triangle(link, opposite, distance) {
  const ratio = (link * link + distance * distance - opposite * opposite) / (2 * link * distance);
  return Math.acos(Math.max(-1, Math.min(1, ratio)));
}

function idle(time) {
  return [-0.49 + 0.045 * sin(time * 0.49), 1.74 + 0.13 * sin(time * 0.49),
    2.26 + 0.07 * sin(time * 0.87), 2.69 - 0.115 * sin(time * 0.73)];
}

export function pose(time, angles = idle(time)) {
  function child([x, y, z, angle], length, offset, rotation) {
    return [x - sin(angle) * length, y + cos(angle) * length, z + offset, rotation];
  }
  const shoulder = [0, 158, 0, angles[0]];
  const elbow = child(shoulder, 444, 0, angles[1]);
  const wrist = child(elbow, 418, 0, angles[2]);
  const angle = angles[3];
  const palm = child(wrist, 165, toolDepth, angle);
  const grip = child(palm, 124, 0, angle - Math.PI / 2);
  const spread = 38 + 7 * sin(time);
  return [
    [0, 0, 0, 0], shoulder, elbow, wrist, palm,
    child(grip, -spread, 0, angle), child(grip, spread, 0, angle),
  ];
}

const vertexSource = `
  attribute vec3 position;
  attribute vec3 normal;
  attribute float material;
  uniform vec4 joint;
  uniform vec2 camera;
  varying vec3 surface;
  varying float paint;
  varying float height;

  vec3 view(vec3 v) {
    vec2 xz = mat2(camera.x, -camera.y, camera.y, camera.x) * v.xz;
    return vec3(xz.x, mat2(0.97134, 0.23770, -0.23770, 0.97134) * vec2(v.y, xz.y));
  }
  void main() {
    float c = cos(joint.w), s = sin(joint.w);
    mat2 turn = mat2(c, s, -s, c);
    vec3 p = view(joint.xyz + vec3(turn * position.xy, position.z));
    surface = view(vec3(turn * normal.xy, normal.z));
    paint = material;
    height = p.y / 760.0 + 0.09;
    gl_Position = vec4(p.x / 440.0 + 0.15, height * 2.0 - 1.0, -p.z / 850.0, 1.0);
  }
`;

const fragmentSource = `
  precision highp float;
  varying vec3 surface;
  varying float paint;
  varying float height;
  uniform float sweep;
  uniform bool edges;
  uniform vec3 accent;
  void main() {
    vec3 n = normalize(surface);
    float light = max(0.0, dot(n, vec3(-0.38, 0.84, 0.38)));
    float panel = 1.0 - abs(dot(n, vec3(0.76, -0.23, 0.59)));
    float rim = 1.0 - abs(dot(n, vec3(-0.27, 0.0, 0.95)));
    float stripe = max(0.0, 1.0 - abs(n.y + n.x * 0.22 - 0.69));
    float reflection = max(0.0, 1.0 - abs(dot(n, vec3(0.45, -0.64, 0.48))));
    float spec = 175.0 * pow(panel, 6.0) * light + 170.0 * pow(rim, 8.0)
      + 100.0 * pow(stripe, 16.0) + 52.0 * pow(reflection, 18.0);
    float value = 4.0 + paint * (0.18 + light * 0.89) + spec * (paint < 30.0 ? 0.22 : 1.0);
    float grain = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.00584))));
    vec3 color = (vec3(min(240.0, value) + 11.0 * (grain - 0.5)) + vec3(0.0, 2.0, 3.0)) / 255.0;
    if (paint < 0.0) color = accent + vec3(0., light * .22, 0.);
    if (edges) {
      if (height > sweep) discard;
      color = vec3(0.15, 0.17, 0.19);
    } else if (height < sweep) {
      color = mix(color, vec3(1.0), 0.89);
    }
    if (abs(height - sweep) < 0.006) color = vec3(1.0, 0.29, 0.08);
    gl_FragColor = vec4(color, 1.0);
  }
`;

// Allocate geometry once. A second, depth-tested pass traces the original
// profile edges, without drawing the diagonals used to fill the quads.
function renderer(gl) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertexSource], [gl.FRAGMENT_SHADER, fragmentSource]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  const accent = gl.canvas.closest('.film') ? [0.06, 0.18, 1] : [1, 0.18, 0.058];
  gl.uniform3fv(gl.getUniformLocation(program, 'accent'), accent);

  const buffer = (target, data) => {
    const id = gl.createBuffer();
    gl.bindBuffer(target, id);
    gl.bufferData(target, data, gl.STATIC_DRAW);
    return id;
  };
  const parts = createArm().map((vertices) => {
    const faces = [], edges = [];
    for (let i = 0; i < vertices.length / 7; i += 4) {
      faces.push(i, i + 1, i + 2, i, i + 2, i + 3);
      edges.push(i, i + 1, i + 1, i + 2);
    }
    return {
      data: buffer(gl.ARRAY_BUFFER, vertices),
      indices: buffer(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array([...faces, ...edges])),
      faces: faces.length, edges: edges.length,
    };
  });
  const attributes = ['position', 'normal', 'material'].map(name => gl.getAttribLocation(program, name));
  for (const location of attributes) gl.enableVertexAttribArray(location);
  const [joint, camera, sweep, edges] = ['joint', 'camera', 'sweep', 'edges'].map(name =>
    gl.getUniformLocation(program, name));
  return (time, angle, scan, joints) => {
    const transforms = pose(time, joints);
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform2f(camera, cos(angle), sin(angle));
    gl.uniform1f(sweep, scan * 1.1 - 0.05);
    for (let pass = 0; pass < (scan > 0 ? 2 : 1); pass++) {
      gl.uniform1i(edges, pass);
      if (pass === 0) {
        gl.enable(gl.POLYGON_OFFSET_FILL);
        gl.polygonOffset(1, 1);
      } else {
        gl.disable(gl.POLYGON_OFFSET_FILL);
      }
      parts.forEach((part, i) => {
        gl.bindBuffer(gl.ARRAY_BUFFER, part.data);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, part.indices);
        gl.vertexAttribPointer(attributes[0], 3, gl.FLOAT, false, 28, 0);
        gl.vertexAttribPointer(attributes[1], 3, gl.FLOAT, false, 28, 12);
        gl.vertexAttribPointer(attributes[2], 1, gl.FLOAT, false, 28, 24);
        gl.uniform4fv(joint, transforms[i]);
        if (pass) gl.drawElements(gl.LINES, part.edges, gl.UNSIGNED_SHORT, part.faces * 2);
        else gl.drawElements(gl.TRIANGLES, part.faces, gl.UNSIGNED_SHORT, 0);
      });
    }
  };
}

function smooth(current, goal, dt) {
  return current + (goal - current) * (1 - Math.exp(-12 * dt));
}

export function mountArm(stage, motion, setPaused) {
  const canvas = stage.querySelector('canvas');
  const toggle = stage.querySelector('[data-scan]');
  let gl, draw;
  let time = 0, scan = 0, wire = 0, pointer;
  const joints = idle(0);
  let visible = false, frame = 0, last = 0;
  let limit = 1440, slowFrames = 0;
  function initialize(automatic) {
    if (gl) return;
    gl = canvas.getContext('webgl', {
      antialias: true, alpha: true, powerPreference: 'low-power',
      failIfMajorPerformanceCaveat: automatic && !stage.closest('.film'),
    });
    if (gl) draw = renderer(gl);
    else if (automatic && !stage.closest('.film')) setPaused(true);
    else stage.classList.add('static-model');
  }
  const request = () => {
    if (visible && !document.hidden && !frame && draw) frame = requestAnimationFrame(tick);
  };
  function tick(now) {
    frame = 0;
    if (!visible || !draw || document.hidden) return;
    // The arm moves slowly. Limit idle rendering to 30 fps on fast displays.
    if (!motion.paused && now - last < 32) {
      request();
      return;
    }
    // Reduce fill work when the device repeatedly misses the frame budget.
    slowFrames = last && now - last > 64 ? slowFrames + 1 : 0;
    if (slowFrames >= 5 && limit > 540) {
      limit = Math.max(540, Math.round(canvas.width * 0.75));
      slowFrames = 0;
      resize();
    }
    const dt = Math.min((now - last) / 1000, 0.09);
    last = now;
    if (!motion.paused) time += dt;
    const step = dt * 1.65;
    scan = motion.paused ? wire : scan + Math.max(-step, Math.min(step, wire - scan));
    const camera = 0.48;
    if (!motion.paused) {
      const bounds = canvas.getBoundingClientRect();
      const goals = pointer
        ? aim((pointer.x - bounds.left) / bounds.width, (pointer.y - bounds.top) / bounds.height, camera)
        : idle(time);
      joints.forEach((angle, i) => {
        // Take the shorter path across the angle wrap when crossing the wrist.
        const delta = goals[i] - angle;
        joints[i] = smooth(angle, angle + Math.atan2(sin(delta), cos(delta)), dt);
      });
    }
    draw(time, camera, scan, joints);
    stage.classList.add('rendered');
    if (!motion.paused) request();
  }
  function resize() {
    const width = Math.min(limit, Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 1.6)));
    if (width !== canvas.width) {
      canvas.width = width;
      canvas.height = Math.round(width * 760 / 880);
    }
    request();
  }
  toggle.addEventListener('click', () => {
    initialize(false);
    wire = 1 - wire;
    toggle.setAttribute('aria-pressed', String(Boolean(wire)));
    stage.classList.toggle('scanning', Boolean(wire));
    request();
  });
  window.addEventListener('pointermove', event => {
    if (!visible || motion.paused || event.pointerType === 'touch') return;
    pointer = { x: event.clientX, y: event.clientY };
  }, { passive: true });
  const release = () => { pointer = null; };
  document.documentElement.addEventListener('pointerleave', release);
  window.addEventListener('blur', release);
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    draw = null;
    stage.classList.remove('rendered');
  });
  canvas.addEventListener('webglcontextrestored', () => {
    draw = renderer(gl);
    request();
  });
  motion.addEventListener('change', () => {
    release();
    if (!motion.paused) initialize(false);
    request();
  });
  // Let the browser present the poster and text before allocating mesh buffers.
  const start = () => {
    if (visible && !motion.paused && !gl) {
      initialize(true);
      request();
    }
  };
  document.addEventListener('visibilitychange', request);
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (!visible) return release();
    resize();
    if (gl || motion.paused) return;
    if ('requestIdleCallback' in window) window.requestIdleCallback(start, { timeout: 1200 });
    else requestAnimationFrame(start);
  }).observe(stage);
}
