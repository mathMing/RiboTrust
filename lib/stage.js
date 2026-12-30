/* RiboView, adapted for RiboTrust. Mesh dimensions in Å. */
import * as T from "three";
const V = T.Vector3,
  vec = (a) => new V(a.x, a.y, a.z);
const at = (r, n) => r.atoms.find((a) => a.name === n),
  anchor = (r) => at(r, "CA") || at(r, "C4'") || at(r, "P") || r.atoms[0];
const mean = (ps) =>
  ps.reduce((v, p) => v.add(p), new V()).multiplyScalar(1 / ps.length);
const up = new V(0, 1, 0),
  q = new T.Quaternion(),
  mat = new T.Matrix4();
const elements = { O: 0xef5159, N: 0x345cc7, P: 0xeb7226, S: 0xe5ba39 },
  radius = { N: 1.55, O: 1.52, C: 1.7, S: 1.8, P: 1.8 };
function material(c, shine = 43) {
  return new T.MeshPhongMaterial({
    color: c,
    shininess: shine,
    specular: 0x505860,
    side: T.DoubleSide,
  });
}
function mesh(g, geo, m) {
  const o = new T.Mesh(geo, m);
  g.add(o);
  return o;
}
function destroy(g) {
  g.traverse((o) => {
    o.geometry?.dispose();
    o.material?.dispose();
    if (o.isInstancedMesh) o.dispose();
  });
  g.clear();
}
function batch(g, balls, rods) {
  function add(geo, arr, rod) {
    if (!arr.length) {
      geo.dispose();
      return;
    }
    const im = new T.InstancedMesh(geo, material(0xffffff, 32), arr.length);
    arr.forEach(([p, r, c, b], i) => {
      if (rod) {
        const d = b.clone().sub(p),
          l = d.length();
        q.setFromUnitVectors(up, d.normalize());
        mat.compose(p.clone().lerp(b, 0.5), q, new V(r, l, r));
      } else mat.makeScale(r, r, r).setPosition(p);
      im.setMatrixAt(i, mat);
      im.setColorAt(i, new T.Color(c));
    });
    g.add(im);
  }
  add(
    new T.SphereGeometry(
      1,
      balls.length > 8000 ? 12 : 20,
      balls.length > 8000 ? 8 : 14,
    ),
    balls,
    false,
  );
  add(new T.CylinderGeometry(1, 1, 1, 10), rods, true);
}
function atomic(g, rs, c, mode) {
  const balls = [],
    rods = [],
    space = mode === "space",
    focus = mode === "focus";
  let last = [];
  for (const r of rs) {
    const aa = r.atoms.map((a) => ({
      p: vec(a),
      e: a.element,
      c: space ? c : elements[a.element] || c,
    }));
    for (let i = 0; i < aa.length; i++) {
      const a = aa[i];
      balls.push([a.p, space ? radius[a.e] || 1.7 : focus ? 0.36 : 0.31, a.c]);
      if (space) continue;
      const connect = (b) => {
        const d = a.p.distanceToSquared(b.p),
          lim = /[SP]/.test(a.e + b.e) ? 2.08 : 1.91;
        if (d > 0.16 && d < lim * lim) {
          const mid = a.p.clone().lerp(b.p, 0.5),
            rad = focus ? 0.17 : 0.13;
          rods.push([a.p, rad, a.c, mid], [b.p, rad, b.c, mid]);
        }
      };
      for (let j = 0; j < i; j++) connect(aa[j]);
      for (const b of last) connect(b);
    }
    last = aa;
  }
  batch(g, balls, rods);
}
function smooth(a, i, w) {
  return a[i]
    .clone()
    .multiplyScalar(1 - w)
    .addScaledVector(a[Math.max(0, i - 1)], w / 2)
    .addScaledVector(a[Math.min(a.length - 1, i + 1)], w / 2);
}
function surface(g, c, pos, ind) {
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setIndex(ind);
  geo.computeVertexNormals();
  mesh(g, geo, material(c));
}
// Elliptic ribbon swept along a C-alpha spline. Strand frames use backbone carbonyl directions.
function protein(g, rs, c) {
  const n = rs.length;
  if (n < 4) return atomic(g, rs, c, "stick");
  const a = rs.map((r) => vec(anchor(r))),
    kind = rs.map((r) => r.ss || "c");
  if (!kind.some((v) => v !== "c")) {
    for (let i = 0; i < n - 3; i++) {
      const d = a[i].distanceTo(a[i + 3]),
        d2 = a[i].distanceTo(a[i + 2]);
      if (d > 4.6 && d < 5.9 && d2 > 4.8 && d2 < 6.1)
        kind[i + 1] = kind[i + 2] = "h";
      else if (d > 8.9 && d2 > 6.1) kind[i + 1] = kind[i + 2] = "s";
    }
  }
  const p = a.map((v, i) =>
    smooth(a, i, kind[i] === "s" ? 0.47 : kind[i] === "h" ? 0.14 : 0.19),
  );
  const curve = new T.CatmullRomCurve3(p, false, "catmullrom", 0.5);
  const widths = [],
    thicks = [],
    dirs = [];
  let before;
  for (let i = 0; i < n; i++) {
    const k = kind[i],
      h = k === "h",
      s = k === "s",
      tangent = curve.getTangent(i / (n - 1));
    const co = at(rs[i], "O"),
      ca = at(rs[i], "C");
    let dir;
    if (h) {
      const l = Math.max(0, Math.min(n - 4, i - 2));
      dir = p[l + 3].clone().sub(p[l]);
    } else if (s && co && ca) dir = vec(co).sub(vec(ca));
    else dir = before ? before.clone() : new V(0, 1, 0);
    dir.addScaledVector(tangent, -dir.dot(tangent));
    if (dir.lengthSq() < 0.001)
      dir = tangent
        .clone()
        .cross(Math.abs(tangent.z) > 0.9 ? up : new V(0, 0, 1));
    dir.normalize();
    if (before && dir.dot(before) < 0) dir.negate();
    dirs.push(dir);
    before = dir;
    widths.push(h ? 1.52 : s ? 1.39 : 0.445);
    thicks.push(h || s ? 0.25 : 0.445);
  }
  const frames = dirs.map((v, i) =>
    smooth(dirs, i, kind[i] === "h" ? 0.42 : 0.55).normalize(),
  );
  const N = (n - 1) * (n > 900 ? 5 : 11),
    K = 20,
    pos = [],
    ind = [];
  let prev;
  for (let i = 0; i <= N; i++) {
    const t = i / N,
      l = (n - 1) * t,
      j = Math.min(n - 2, Math.floor(l)),
      u = l - j,
      f = u * u * (3 - 2 * u);
    let w = T.MathUtils.lerp(widths[j], widths[j + 1], f),
      b = T.MathUtils.lerp(thicks[j], thicks[j + 1], f);
    if (kind[j] === "s" && kind[j + 1] !== "s") {
      w = 2.06 * (1 - u) + 0.34 * u;
      b = 0.27 + 0.1 * u;
    }
    if (kind[j + 1] === "s" && kind[j + 2] !== "s" && u > 0.9)
      w = T.MathUtils.lerp(w, 2.06, (u - 0.9) * 10);
    const center = curve.getPoint(t),
      tang = curve.getTangent(t);
    let normal = frames[j].clone().lerp(frames[j + 1], u);
    normal.addScaledVector(tang, -tang.dot(normal)).normalize();
    if (prev && prev.dot(normal) < 0) normal.negate();
    prev = normal;
    const binormal = tang.clone().cross(normal).normalize();
    for (let k = 0; k < K; k++) {
      const ang = (k / K) * Math.PI * 2;
      const v = center
        .clone()
        .addScaledVector(normal, w * Math.cos(ang))
        .addScaledVector(binormal, b * Math.sin(ang));
      pos.push(...v.toArray());
      const m = i * K + k,
        next = i * K + ((k + 1) % K);
      if (i) ind.push(m - K, next - K, m, next - K, next, m);
    }
  }
  for (let k = 1; k < K - 1; k++)
    ind.push(0, k + 1, k, N * K, N * K + k, N * K + k + 1);
  surface(g, c, pos, ind);
  batch(
    g,
    [
      [p[0], 0.42, c],
      [p.at(-1), 0.42, c],
    ],
    [],
  );
}
function nucleic(g, rs, c) {
  const balls = [],
    rods = [],
    ps = rs.map((r) => vec(anchor(r)));
  const light = new T.Color(c).lerp(new T.Color(0xffeeff), 0.13);
  if (ps.length > 1) {
    mesh(
      g,
      new T.TubeGeometry(
        new T.CatmullRomCurve3(ps),
        Math.min(10000, rs.length * 12),
        0.73,
        24,
        false,
      ),
      material(c),
    );
    balls.push([ps[0], 0.72, c], [ps.at(-1), 0.72, c]);
  }
  for (let i = 0; i < rs.length; i++) {
    const r = rs[i],
      pur = !!at(r, "N9"),
      base = at(r, pur ? "N9" : "N1");
    if (!base) {
      balls.push([ps[i], 0.72, c]);
      continue;
    }
    const from = vec(at(r, "C1'") || base),
      to = vec(base);
    rods.push([ps[i], 0.32, c, from], [from, 0.28, c, to]);
    balls.push([from, 0.32, c]);
    const rings = [["N1", "C2", "N3", "C4", "C5", "C6"]];
    if (pur) rings.push(["C4", "C5", "N7", "C8", "N9"]);
    for (const ring of rings) {
      const aa = ring.map((n) => at(r, n));
      if (aa.some((x) => !x)) continue;
      const pts = aa.map(vec),
        mid = mean(pts);
      const normal = pts[1]
        .clone()
        .sub(pts[0])
        .cross(pts[2].clone().sub(pts[0]))
        .normalize();
      const pos = [],
        ind = [],
        k = pts.length;
      for (const sign of [-1, 1]) {
        for (const p of pts)
          pos.push(
            ...p
              .clone()
              .addScaledVector(normal, sign * 0.19)
              .toArray(),
          );
        pos.push(
          ...mid
            .clone()
            .addScaledVector(normal, sign * 0.19)
            .toArray(),
        );
      }
      for (let l = 0; l < k; l++) {
        const t = (l + 1) % k;
        ind.push(k, t, l, k * 2 + 1, l + k + 1, t + k + 1);
        balls.push([pts[l], 0.205, light]);
        rods.push([pts[l], 0.205, light, pts[t]]);
      }
      surface(g, light, pos, ind);
    }
    for (const [u, v] of [
      ["C6", "O6"],
      ["C6", "N6"],
      ["C2", "N2"],
      ["C2", "O2"],
      ["C4", "O4"],
      ["C4", "N4"],
    ]) {
      const a = at(r, u),
        b = at(r, v);
      if (a && b) {
        rods.push([vec(a), 0.19, light, vec(b)]);
        balls.push([vec(b), 0.23, light]);
      }
    }
  }
  batch(g, balls, rods);
}
function drawChain(g, ch, mode) {
  if (mode !== "ribbon") return atomic(g, ch.residues, ch.color, mode);
  let rs = [];
  const prot = ch.type === "protein";
  const flush = () => {
    if (rs.length) (prot ? protein : nucleic)(g, rs, ch.color);
    rs = [];
  };
  for (const r of ch.residues) {
    if (
      rs.length &&
      vec(anchor(r)).distanceTo(vec(anchor(rs.at(-1)))) > (prot ? 5.4 : 10)
    )
      flush();
    rs.push(r);
  }
  flush();
}
export function createStage(canvas, ui) {
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-50, 50, 50, -50, 0.05, 5000);
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: true,
  });
  cam.position.z = 2000;
  cam.updateMatrixWorld();
  const root = new T.Group(),
    model = new T.Group(),
    sel = new T.Group();
  root.add(model, sel);
  scene.add(root);
  scene.add(new T.HemisphereLight(0xf3faff, 0x748cc4, 0.82));
  function sun(col, intensity, x, y, z) {
    const lamp = new T.DirectionalLight(col, intensity);
    lamp.position.set(x, y, z).normalize().multiplyScalar(250);
    scene.add(lamp);
    return lamp;
  }
  const keyLight = sun(0xf9ffff, 2.35, -4, 7, 4);
  sun(0xbbc9ff, 0.78, 5, 1, 3);
  sun(0xe6efff, 2.52, 1, 3, -4);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.normalBias = 0.14;
  keyLight.shadow.bias = -0.00016;
  keyLight.shadow.intensity = 0.56;
  let width = 1,
    height = 1,
    zoom = 1,
    initialZoom = 1,
    scale = 1,
    rotation = false,
    mode = "ribbon",
    dirty = true,
    animate = null;
  const origin = new V(),
    initialOrientation = new T.Quaternion(),
    orientation = new T.Quaternion(),
    pan = new V();
  let chains = [],
    list = [],
    current = [],
    panTool = false;
  function rotateBy(rot) {
    if (current.length) {
      const offset = mean(current.flatMap((e) => e.r.atoms.map(vec)))
        .sub(origin)
        .applyQuaternion(root.quaternion);
      pan.add(offset).sub(offset.clone().applyQuaternion(rot));
    }
    root.quaternion.premultiply(rot).normalize();
  }
  function fit() {
    const box = new T.Box3();
    for (const e of list)
      for (const a of e.r.atoms)
        box.expandByPoint(vec(a).applyQuaternion(orientation));
    origin.copy(
      box.getCenter(new V()).applyQuaternion(orientation.clone().invert()),
    );
    const size = box.getSize(new V());
    const small = width < 600;
    scale = Math.min(
      (width * (small ? 0.94 : 0.81)) / (size.x + 2),
      (height * (small ? 0.74 : 0.775)) / (size.y + 1),
    );
    const radius = Math.max(15, size.length() * 0.64);
    Object.assign(keyLight.shadow.camera, {
      top: radius,
      bottom: -radius,
      left: -radius,
      right: radius,
      far: 500,
    });
    keyLight.shadow.camera.updateProjectionMatrix();
  }
  function resize() {
    const b = canvas.getBoundingClientRect();
    if (!b.width || !b.height) return;
    width = b.width;
    height = b.height;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    cam.left = -width / 2;
    cam.right = width / 2;
    cam.top = height / 2;
    cam.bottom = -height / 2;
    if (list.length) fit();
    dirty = true;
  }
  function project(v) {
    const p = v.clone().sub(origin).applyQuaternion(root.quaternion).add(pan);
    return {
      x: width / 2 + p.x * scale * zoom,
      y: height / 2 - p.y * scale * zoom,
      z: p.z,
    };
  }
  function paint() {
    cam.zoom = scale * zoom;
    cam.updateProjectionMatrix();
    root.position
      .copy(origin)
      .applyQuaternion(root.quaternion)
      .negate()
      .add(pan);
    renderer.render(scene, cam);
    dirty = false;
    ui.draw({
      width,
      height,
      zoom,
      project,
      orientation: root.quaternion,
      list,
      scale: scale * zoom,
    });
  }
  function move(to, z, orient) {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      pan.copy(to);
      zoom = z;
      if (orient) root.quaternion.copy(orient);
      animate = null;
      dirty = true;
      return;
    }
    animate = {
      t: performance.now(),
      a: pan.clone(),
      b: to,
      z0: zoom,
      z1: z,
      o: root.quaternion.clone(),
      orient,
    };
  }
  // Share offsets from each panel's independently framed pose. This changes
  // cameras only, never the source coordinates or correspondence of atoms.
  function cameraState() {
    const unit = Math.min(width, height) / scale;
    return {
      rotation: root.quaternion.clone().multiply(orientation.clone().invert()),
      x: pan.x / unit,
      y: pan.y / unit,
      zoom,
    };
  }
  function syncCamera(state) {
    const unit = Math.min(width, height) / scale;
    root.quaternion.copy(state.rotation).multiply(orientation).normalize();
    pan.set(state.x * unit, state.y * unit, 0);
    zoom = state.zoom;
    animate = null;
    dirty = true;
  }
  function viewEuler(x, y, z, factor = 1) {
    if (!list.length) return;
    initialZoom = factor;
    orientation
      .copy(initialOrientation)
      .premultiply(
        new T.Quaternion().setFromEuler(new T.Euler(x, y, z, "XYZ")),
      );
    fit();
    reset(true);
  }
  function reset(now) {
    if (now) {
      pan.set(0, 0, 0);
      zoom = initialZoom;
      root.quaternion.copy(orientation);
      animate = null;
      dirty = true;
    } else move(new V(), initialZoom, orientation);
  }
  function redraw() {
    destroy(model);
    for (const c of chains)
      if (c.visible) {
        const g = new T.Group();
        model.add(g);
        drawChain(g, c, mode);
      }
    model.traverse((o) => {
      if (o.isMesh) o.castShadow = o.receiveShadow = true;
    });
    highlight();
    dirty = true;
  }
  function set(cs, id) {
    chains = cs;
    list = chains.flatMap((ch) =>
      ch.residues.map((r) => ({ r, ch, v: vec(anchor(r)) })),
    );
    orientation.identity();
    if (id === "1URN")
      orientation
        .setFromRotationMatrix(
          new T.Matrix4().set(
            0.6229,
            0.0665,
            0.7794,
            0,
            -0.304,
            0.9386,
            0.163,
            0,
            -0.7208,
            -0.3385,
            0.6049,
            0,
            0,
            0,
            0,
            1,
          ),
        )
        .normalize();
    else if (chains.length > 1) {
      const l = chains.find((c) => c.type === "protein") || chains[0],
        r = chains.find((c) => c.type !== "protein") || chains[1];
      const mid = (c) => mean(c.residues.map((x) => vec(anchor(x))));
      orientation.setFromUnitVectors(
        mid(r).sub(mid(l)).normalize(),
        new V(0.83, 0.48, 0.28).normalize(),
      );
    }
    if (id === "1URN")
      orientation.premultiply(
        new T.Quaternion().setFromEuler(new T.Euler(-0.09, -0.32, 0.12, "ZXY")),
      );
    if (canvas.clientWidth < 570)
      orientation.premultiply(
        new T.Quaternion().setFromAxisAngle(new V(0, 0, 1), 0.47),
      );
    initialZoom = 1;
    initialOrientation.copy(orientation);
    current = [];
    resize();
    reset(true);
    redraw();
  }
  function highlight() {
    destroy(sel);
    const active = current.length > 0;
    model.traverse((o) => {
      if (o.material) {
        o.material.transparent = active;
        o.material.opacity = active ? 0.12 : 1;
        o.material.depthWrite = !active;
        o.material.needsUpdate = true;
      }
    });
    if (active) {
      const balls = [],
        rods = [];
      for (const e of current) {
        atomic(sel, [e.r], e.ch.color, "focus");
        balls.push([e.v, 0.6, e.ch.color]);
      }
      batch(sel, balls, rods);
    }
    dirty = true;
  }
  function choose(rs) {
    const was = current.length;
    current = rs.map((r) => list.find((e) => e.r === r)).filter(Boolean);
    highlight();
    if (!current.length) {
      if (was) move(new V(), initialZoom);
      return;
    }
    const center = mean(current.flatMap((e) => e.r.atoms.map(vec)));
    move(
      center.clone().sub(origin).applyQuaternion(root.quaternion).negate(),
      Math.max(1.15, Math.min(10, Math.min(width, height) / (21 * scale))),
    );
  }
  function pick(x, y) {
    let best = null,
      d = Infinity;
    for (const e of list) {
      if (!e.ch.visible) continue;
      const p = project(e.v),
        q = Math.hypot(x - p.x, y - p.y);
      if (q > Math.max(28, scale * zoom * 10)) continue;
      const pts =
        mode === "ribbon" && e.ch.type === "protein"
          ? [p]
          : e.r.atoms.map((a) => project(vec(a)));
      for (const v of pts) {
        const dist = Math.hypot(x - v.x, y - v.y);
        if (
          dist >
          Math.max(
            8,
            (mode === "space" ? 1.7 : mode === "stick" ? 0.5 : 1.32) *
              scale *
              zoom,
          )
        )
          continue;
        const score = dist - v.z * scale * zoom * 0.075;
        if (score < d) {
          best = e;
          d = score;
        }
      }
    }
    return best;
  }
  function magnify(f) {
    animate = null;
    zoom = Math.max(0.22, Math.min(18, zoom * f));
    ui.cameraChanged?.(cameraState());
    dirty = true;
  }
  const pointers = new Map();
  let drag = null;
  const span = () => {
    const [a, b] = [...pointers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y) || 1;
  };
  canvas.onpointerdown = (e) => {
    if (e.button > 2) return;
    canvas.setPointerCapture(e.pointerId);
    animate = null;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    drag = {
      x: e.clientX,
      y: e.clientY,
      shift: panTool || e.button !== 0 || e.shiftKey,
      moved: pointers.size > 1,
    };
    ui.hover?.(null);
  };
  canvas.onpointermove = (e) => {
    if (!drag || !pointers.has(e.pointerId)) {
      if (!ui.hover) return;
      const a = pick(e.offsetX, e.offsetY);
      ui.hover(a, e.offsetX, e.offsetY);
      return;
    }
    const p = pointers.get(e.pointerId),
      x = e.clientX,
      y = e.clientY,
      dx = x - p.x,
      dy = y - p.y;
    const l = pointers.size === 2 ? span() : 0;
    pointers.set(e.pointerId, { x, y });
    if (l) {
      magnify(span() / l);
      return;
    }
    if (Math.abs(x - drag.x) + Math.abs(y - drag.y) > 3) drag.moved = true;
    if (drag.shift) {
      pan.x += dx / (scale * zoom);
      pan.y -= dy / (scale * zoom);
    } else
      rotateBy(
        new T.Quaternion().setFromEuler(
          new T.Euler(dy * 0.008, dx * 0.008, 0, "YXZ"),
        ),
      );
    ui.cameraChanged?.(cameraState());
    dirty = true;
  };
  canvas.onpointerup = canvas.onpointercancel = (e) => {
    pointers.delete(e.pointerId);
    if (drag && !drag.moved && !drag.shift && e.type === "pointerup")
      ui.pick?.(pick(e.offsetX, e.offsetY));
    if (!pointers.size) drag = null;
  };
  canvas.onpointerleave = () => ui.hover?.(null);
  canvas.oncontextmenu = (e) => e.preventDefault();
  const wheel = (e) => {
    e.preventDefault();
    magnify(Math.exp(-Math.max(-250, Math.min(250, e.deltaY)) * 0.0013));
  };
  canvas.addEventListener("wheel", wheel, { passive: false });
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  let prev = 0,
    frame = 0;
  function loop(t) {
    frame = requestAnimationFrame(loop);
    if (animate) {
      const a = animate,
        f = Math.min(1, Math.max(0, (t - a.t) / 440)),
        k = f * f * (3 - 2 * f);
      pan.copy(a.a).lerp(a.b, k);
      zoom = T.MathUtils.lerp(a.z0, a.z1, k);
      if (a.orient) root.quaternion.copy(a.o).slerp(a.orient, k);
      if (f === 1) animate = null;
      dirty = true;
    } else if (rotation && !drag && canvas.offsetWidth) {
      rotateBy(
        new T.Quaternion().setFromAxisAngle(
          up,
          Math.min(t - prev, 50) * 0.00029,
        ),
      );
      dirty = true;
    }
    prev = t;
    if (dirty && canvas.offsetWidth) paint();
  }
  frame = requestAnimationFrame(loop);
  return {
    set,
    cameraState,
    syncCamera,
    viewEuler,
    redraw,
    choose,
    reset,
    magnify,
    paint,
    resize,
    mode(v) {
      if (v !== mode) {
        mode = v;
        redraw();
      }
    },
    spin(v) {
      rotation = v;
    },
    panTool(v) {
      panTool = v;
    },
    dispose() {
      cancelAnimationFrame(frame);
      observer.disconnect();
      canvas.removeEventListener("wheel", wheel);
      canvas.onpointerdown =
        canvas.onpointermove =
        canvas.onpointerup =
        canvas.onpointercancel =
          null;
      canvas.onpointerleave = canvas.oncontextmenu = null;
      destroy(model);
      destroy(sel);
      keyLight.shadow.dispose();
      renderer.dispose();
    },
  };
}
