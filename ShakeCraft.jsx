// ShakeCraft.jsx - dockable shake + transition toolkit for EffectCraft (storytold/effectcraft)
// Shakes and transitions are baked as per-frame keyframes (no expressions), sampled along bezier speed curves.
// Motion blur is derived from the real motion: Directional Blur follows the move direction, Radial Blur handles zoom/spin.
(function (thisObj) {
    var TOP_PAD = 40;            // if tab content overlaps the tab strip, raise this; if there is a gap, lower it
    var BLUR_ANGLE_OFFSET = 0;   // After Effects: Directional Blur 0 = vertical, 90 = horizontal. If blur looks 90 degrees off, set this to 90
    var isPanel = (typeof Panel !== "undefined") && (thisObj instanceof Panel);
    var win = isPanel ? thisObj : new Window("palette", "ShakeCraft", undefined, { resizeable: true });

    // ---------- styling helpers (safe fallbacks) ----------
    function rgb(h) { return [parseInt(h.substr(1, 2), 16) / 255, parseInt(h.substr(3, 2), 16) / 255, parseInt(h.substr(5, 2), 16) / 255, 1]; }
    function paint(c, bg, fg) {
        try {
            var g = c.graphics;
            if (bg) g.backgroundColor = g.newBrush(g.BrushType.SOLID_COLOR, rgb(bg));
            if (fg) g.foregroundColor = g.newPen(g.PenType.SOLID_COLOR, rgb(fg), 1);
        } catch (e) {}
    }
    function fmt(n, d) { var m = Math.pow(10, d); return String(Math.round(n * m) / m); }

    // ================= SHAKE PRESETS =================
    var CI = "Impacts & Hits", CC = "Camera & Handheld", CD = "Directional & Bounce", CG = "Glitch & Stylized", CS = "Skew & Warp", CR = "Rhythm & Pulse";
    // mkS(name, cat, amp px, freq Hz, decay, x%, y%, rot deg, zoom%, skew deg, opts) opts: m=mirror fl=flash q=hold fps dg=diagonal st=noise style b=motion blur
    // noise styles: 0 smooth, 1 rough, 2 sine, 3 random steps, 4 bounce, 5 pendulum
    function mkS(n, c, a, f, d, x, y, r, z, k, o) {
        o = o || {};
        return { n: n, c: c, a: a, f: f, d: d, x: x, y: y, r: r, z: z, k: k, m: o.m || 0, fl: o.fl || 0, q: o.q || 0, dg: o.dg || 0, st: o.st || 0, b: o.b || 0 };
    }
    var PRESETS = [
        mkS("Heavy Impact", CI, 60, 12, 5, 100, 100, 2, 6, 0, { m: 1, fl: 1, b: 1 }),
        mkS("Hard Slam", CI, 90, 10, 7, 40, 100, 3, 10, 0, { m: 1 }),
        mkS("Bass Drop Hit", CI, 70, 8, 3.5, 30, 100, 1.5, 12, 0, { m: 1, fl: 1 }),
        mkS("Gun Recoil", CI, 45, 18, 9, 40, 100, 3, 5, 0, { fl: 1 }),
        mkS("Punch Impact", CI, 55, 14, 8, 100, 60, 4, 4, 1, { b: 1 }),
        mkS("Explosion Shockwave", CI, 110, 16, 3, 100, 100, 4, 15, 0, { m: 1, fl: 1, b: 1 }),
        mkS("Sub-Bass Thump", CI, 25, 6, 3, 0, 100, 0, 8, 0),
        mkS("Quick Tap", CI, 20, 20, 12, 60, 100, 1, 2, 0),
        mkS("Cannon Blast", CI, 130, 9, 3, 50, 100, 3, 12, 0, { m: 1, fl: 1, st: 1 }),
        mkS("Door Slam", CI, 50, 11, 8, 100, 40, 1.5, 3, 0, { st: 1 }),
        mkS("Body Hit", CI, 75, 13, 9, 100, 70, 5, 5, 2, { b: 1, st: 1 }),
        mkS("Meteor Strike", CI, 150, 7, 2.5, 100, 100, 5, 18, 0, { m: 1, fl: 1, b: 1, st: 1 }),
        mkS("Car Crash", CI, 100, 11, 4, 100, 100, 6, 8, 3, { m: 1, fl: 1, st: 1 }),
        mkS("Thunder Clap", CI, 60, 15, 4.5, 40, 100, 2, 6, 0, { fl: 1 }),
        mkS("Stomp", CI, 35, 5, 6, 0, 100, 0, 5, 0),
        mkS("Kick Hit", CI, 40, 16, 10, 100, 50, 2, 3, 0, { b: 1 }),
        mkS("Micro Handheld", CC, 4, 2.5, 0.4, 100, 100, 0.4, 0, 0),
        mkS("Documentary Cam", CC, 9, 1.8, 0.3, 100, 100, 0.8, 0, 0),
        mkS("Breathing Float", CC, 14, 0.5, 0.25, 30, 100, 0.6, 1.2, 0),
        mkS("Action Chase", CC, 22, 4.5, 0.35, 100, 100, 2, 1.5, 0, { m: 1 }),
        mkS("Vehicle Vibration", CC, 6, 14, 0.3, 40, 100, 0.5, 0, 0),
        mkS("Earthquake", CC, 40, 7, 0.35, 100, 100, 3, 1.5, 0, { m: 1, st: 1 }),
        mkS("Cinematic Rumble", CC, 12, 9, 0.5, 60, 100, 0.8, 0.8, 0),
        mkS("Nervous Jitter", CC, 7, 9, 0.4, 100, 100, 1, 0, 0),
        mkS("Steadicam Drift", CC, 10, 0.8, 0.2, 80, 100, 0.3, 0.5, 0),
        mkS("Running Cam", CC, 28, 3.2, 0.3, 60, 100, 1.5, 1, 0, { m: 1 }),
        mkS("Boat Sway", CC, 30, 0.6, 0.25, 60, 100, 4, 0, 0, { st: 5 }),
        mkS("Helicopter Rumble", CC, 10, 11, 0.3, 50, 100, 0.6, 0.4, 0),
        mkS("Drunk Cam", CC, 45, 0.9, 0.25, 100, 100, 6, 2, 2, { m: 1 }),
        mkS("Found Footage", CC, 16, 3, 0.3, 100, 100, 1.2, 0.5, 0, { st: 1 }),
        mkS("Shoulder Cam", CC, 12, 2.2, 0.3, 100, 100, 0.9, 0.3, 0),
        mkS("Tremor Fear", CC, 5, 16, 0.35, 100, 100, 0.3, 0, 0),
        mkS("Vertical Bounce", CD, 50, 5, 3, 0, 100, 0, 4, 0, { st: 4 }),
        mkS("Horizontal Rattle", CD, 40, 12, 3, 100, 0, 1, 0, 0),
        mkS("Diagonal Whip", CD, 70, 9, 4, 100, 100, 3, 0, 0, { m: 1, dg: 1, b: 1 }),
        mkS("Elastic Pop Shake", CD, 30, 10, 4, 100, 100, 2, 10, 0),
        mkS("Pendulum Sway", CD, 35, 1.5, 1.2, 100, 0, 6, 0, 0, { st: 5 }),
        mkS("Drop & Bounce", CD, 60, 4, 3.5, 0, 100, 0, 5, 0, { st: 4 }),
        mkS("Side-to-Side Slam", CD, 80, 6, 4, 100, 0, 2, 0, 0, { m: 1, b: 1 }),
        mkS("Zoom Pulse Shake", CD, 15, 8, 3, 100, 100, 1, 14, 0),
        mkS("Ping Pong", CD, 55, 7, 2.5, 100, 0, 0, 0, 0, { st: 2, b: 1 }),
        mkS("Up Kick", CD, 65, 8, 6, 0, 100, 0, 3, 0, { st: 4 }),
        mkS("Corner Jab", CD, 70, 9, 7, 100, 100, 3, 2, 0, { dg: 1, b: 1 }),
        mkS("Spring Wobble", CD, 25, 6, 2.2, 100, 100, 5, 6, 0, { st: 2 }),
        mkS("Seesaw", CD, 20, 2, 1.4, 40, 100, 9, 0, 0, { st: 5 }),
        mkS("Jackhammer", CD, 18, 24, 3, 0, 100, 0, 0, 0),
        mkS("Twitch Hit", CG, 35, 15, 10, 100, 100, 3, 2, 0, { fl: 1, q: 12 }),
        mkS("Digital Glitch Jitter", CG, 45, 20, 6, 100, 30, 0, 0, 0, { q: 12, st: 3 }),
        mkS("Strobe Shake", CG, 30, 18, 5, 100, 100, 2, 5, 0, { fl: 1, q: 8 }),
        mkS("Frame Skip Rattle", CG, 40, 12, 3, 100, 100, 2, 0, 0, { m: 1, q: 6 }),
        mkS("High-Freq Buzz", CG, 8, 30, 2.5, 100, 100, 0.5, 0, 0),
        mkS("Chaos Jolt", CG, 85, 22, 4, 100, 100, 8, 10, 0, { m: 1, st: 1 }),
        mkS("Cyber Snap", CG, 65, 14, 8, 100, 0, 3, 6, 0, { fl: 1, q: 15, dg: 1 }),
        mkS("Warp Vibrato", CG, 18, 16, 1.5, 100, 100, 4, 8, 0),
        mkS("Stutter Step", CG, 50, 10, 4, 100, 100, 0, 0, 0, { q: 6, st: 3 }),
        mkS("VHS Tracking", CG, 14, 6, 2, 100, 15, 0.5, 0, 6, { q: 24, st: 3 }),
        mkS("Data Corrupt", CG, 60, 14, 5, 100, 100, 2, 3, 8, { q: 10, st: 3, fl: 1 }),
        mkS("Static Burst", CG, 25, 28, 4, 100, 100, 1.5, 2, 0, { st: 3, q: 20 }),
        mkS("Retro Rattle", CG, 20, 10, 3, 100, 100, 1, 1, 2, { q: 12, st: 1 }),
        mkS("Pixel Shake", CG, 30, 12, 3.5, 100, 100, 0, 0, 0, { q: 8, st: 3 }),
        mkS("Skew Hit", CS, 40, 10, 5, 100, 40, 1.5, 4, 10, { m: 1 }),
        mkS("Skew Whip", CS, 60, 9, 4.5, 100, 30, 2, 3, 18, { m: 1, b: 1 }),
        mkS("Rubber Wobble", CS, 20, 7, 2, 100, 100, 3, 6, 14, { st: 2 }),
        mkS("Jelly Shake", CS, 25, 5, 2.2, 100, 100, 4, 10, 12),
        mkS("Warp Slam", CS, 80, 10, 6, 100, 100, 3, 8, 16, { m: 1, fl: 1 }),
        mkS("Lean Snap", CS, 30, 12, 7, 100, 0, 2, 2, 20, { b: 1 }),
        mkS("Perspective Shear", CS, 15, 6, 2.5, 100, 100, 0, 2, 12, { st: 5 }),
        mkS("Bend Quake", CS, 35, 8, 3, 100, 100, 3, 2, 10, { m: 1 }),
        mkS("Taffy Pull", CS, 45, 4, 2, 100, 100, 2, 12, 22, { m: 1 }),
        mkS("Wavy Dream", CS, 12, 1.2, 0.4, 60, 100, 1.5, 2, 6, { st: 2 }),
        mkS("Glitch Shear", CS, 30, 18, 5, 100, 100, 0, 0, 25, { q: 12, st: 3 }),
        mkS("Whip Shear", CS, 90, 8, 4, 100, 0, 0, 4, 28, { m: 1, b: 1 }),
        mkS("Skew Rattle", CS, 10, 16, 3, 100, 100, 1, 0, 8),
        mkS("Funhouse", CS, 40, 3, 1.5, 100, 100, 6, 8, 18, { m: 1, st: 2 }),
        mkS("Beat Pulse", CR, 0, 4, 4, 0, 0, 0, 10, 0),
        mkS("Bass Pump", CR, 8, 3, 3.5, 0, 100, 0, 12, 0, { fl: 1 }),
        mkS("Heartbeat", CR, 5, 1.6, 2, 0, 100, 0, 9, 0),
        mkS("Snare Snap", CR, 25, 16, 10, 100, 100, 1, 6, 0, { fl: 1 }),
        mkS("Hi-Hat Tick", CR, 4, 24, 14, 100, 100, 0.3, 1.5, 0),
        mkS("Drop Slam", CR, 120, 7, 6, 40, 100, 2, 16, 0, { m: 1, fl: 1, b: 1 }),
        mkS("Rave Strobe", CR, 15, 14, 2, 100, 100, 1, 6, 0, { fl: 1, q: 10 }),
        mkS("Wobble Bass", CR, 30, 3, 1.2, 0, 100, 3, 5, 6, { st: 2 }),
        mkS("Cinematic Boom", CR, 45, 5, 2, 50, 100, 0.5, 8, 0, { m: 1, b: 1 }),
        mkS("Pulse Wave", CR, 12, 5, 1.8, 0, 0, 0, 12, 0)
    ];
    var SCATS = ["All", CI, CC, CD, CG, CS, CR];
    var STYLES = ["Smooth noise", "Rough noise", "Sine", "Random steps", "Bounce", "Pendulum"];

    // ================= TRANSITIONS =================
    // Tracks (f = 0..1 of duration): p=[f,dx,dy,hold] (fractions of comp W/H) s=[f,%] r=[f,deg] k=[f,skew deg] x=[f,exposure] bp=[f,blur px]
    // Two entries at the same f = an instant cut between frames. hold flag = value is held until the next key.
    // bk = blur kind: d directional (follows motion), z radial zoom, s radial spin, b box, n none. bm = blur multiplier. sty = easing style.
    var ZO = "Zooms", WP = "Whip Pans", SL = "Slides & Pushes", SP = "Spins & Rotations", FL = "Flashes & Stylized", GL = "Glitch Cuts";
    var DIRS = [["Left", 1, 0], ["Right", -1, 0], ["Up", 0, 1], ["Down", 0, -1], ["Top-Left", 1, 1], ["Top-Right", -1, 1], ["Bottom-Left", 1, -1], ["Bottom-Right", -1, -1]];
    function dvec(D, f) { var dg = D[1] && D[2]; return [D[1] * (dg ? 0.15 : 0.19) * f, D[2] * (dg ? 0.22 : 0.3) * f]; }
    function whip(n, c, d, dx, dy, o) {
        o = o || {};
        var pk = o.pk || Math.round(108 + 200 * Math.max(Math.abs(dx), Math.abs(dy)));
        var T = { n: n, c: c, d: d, sty: o.sty || "expo", bk: "d", bm: o.bm || 1,
            p: [[0, 0, 0], [0.5, -dx, -dy, 1], [0.5, dx, dy], [1, 0, 0]],
            s: [[0, 100], [0.5, pk, 1], [0.5, pk], [1, 100]] };
        if (o.r) T.r = [[0, 0], [0.5, -o.r, 1], [0.5, o.r], [1, 0]];
        if (o.k) { T.k = [[0, 0], [0.5, o.k, 1], [0.5, -o.k], [1, 0]]; T.ka = dx === 0 ? 90 : 0; }
        return T;
    }
    function spin(n, d, deg, pk, sty, bm) {
        return { n: n, c: SP, d: d, sty: sty || "expo", bk: "s", bm: bm || 1, r: [[0, 0], [0.5, deg, 1], [0.5, -deg], [1, 0]], s: [[0, 100], [0.5, pk, 1], [0.5, pk], [1, 100]] };
    }
    var Z_ = [
        { n: "Smooth Zoom In", c: ZO, d: 1, sty: "smooth", bk: "z", s: [[0, 100], [0.5, 300, 1], [0.5, 300], [1, 100]] },
        { n: "Smooth Zoom Out", c: ZO, d: 1, sty: "smooth", bk: "z", s: [[0, 100], [0.5, 125, 1], [0.5, 400], [1, 100]] },
        { n: "Hard Punch Zoom In", c: ZO, d: 0.5, sty: "expo", bk: "z", s: [[0, 100], [0.35, 190], [1, 100]] },
        { n: "Snap Zoom Out", c: ZO, d: 0.5, sty: "expo", bk: "z", s: [[0, 100], [0.2, 100, 1], [0.2, 300], [1, 100]] },
        { n: "Crash Zoom In", c: ZO, d: 0.4, sty: "expo", bk: "z", bm: 1.2, s: [[0, 100], [0.55, 280, 1], [0.55, 280], [1, 100]] },
        { n: "Crash Zoom Out", c: ZO, d: 0.4, sty: "expo", bk: "z", bm: 1.2, s: [[0, 100], [0.55, 100, 1], [0.55, 350], [1, 100]] },
        { n: "Elastic Zoom Pop", c: ZO, d: 0.8, sty: "back", bk: "z", s: [[0, 100], [0.25, 150], [1, 100]] },
        { n: "Lens Push In", c: ZO, d: 1.2, sty: "smooth", bk: "z", s: [[0, 100], [0.5, 200, 1], [0.5, 200], [1, 100]], r: [[0, 0], [0.5, -3, 1], [0.5, -3], [1, 0]] },
        { n: "Warp Zoom Out", c: ZO, d: 0.9, sty: "expo", bk: "z", s: [[0, 100], [0.45, 180, 1], [0.45, 500], [1, 100]], r: [[0, 0], [0.45, 6, 1], [0.45, -6], [1, 0]] },
        { n: "Slow Push In", c: ZO, d: 1.6, sty: "soft", bk: "z", bm: 0.5, s: [[0, 100], [0.5, 160, 1], [0.5, 160], [1, 100]] },
        { n: "Pulse Zoom", c: ZO, d: 0.8, sty: "soft", bk: "z", bm: 0.7, s: [[0, 100], [0.25, 125], [0.5, 100], [0.75, 125], [1, 100]] },
        { n: "Heartbeat Zoom", c: ZO, d: 0.9, sty: "smooth", bk: "z", bm: 0.7, s: [[0, 100], [0.15, 112], [0.3, 100], [0.45, 118], [0.7, 100]] },
        { n: "Zoom Spin In", c: ZO, d: 0.9, sty: "expo", bk: "z", s: [[0, 100], [0.5, 250, 1], [0.5, 250], [1, 100]], r: [[0, 0], [0.5, 25, 1], [0.5, -25], [1, 0]] },
        { n: "Dolly Pop", c: ZO, d: 0.9, sty: "smooth", bk: "z", bm: 0.8, s: [[0, 100], [0.3, 135], [0.5, 125], [1, 100]] },
        { n: "Zoom Flash", c: ZO, d: 0.7, sty: "expo", bk: "z", s: [[0, 100], [0.4, 220, 1], [0.4, 220], [1, 100]], x: [[0, 0], [0.4, 3], [1, 0]] },
        { n: "Hyper Zoom In", c: ZO, d: 0.6, sty: "expo", bk: "z", bm: 1.2, s: [[0, 100], [0.5, 700, 1], [0.5, 700], [1, 100]] },
        { n: "Zoom Rebound", c: ZO, d: 0.9, sty: "back", bk: "z", s: [[0, 100], [0.4, 180], [0.7, 95], [1, 100]] }
    ];
    var W_ = [], SL_ = [], i_, j_, D_, V_, v_;
    var VARS = [["", 0.7, 1, "expo"], [" (Fast)", 0.45, 0.85, "expo"], [" (Smooth)", 1, 1.1, "smooth"]];
    for (i_ = 0; i_ < DIRS.length; i_++) {
        for (j_ = 0; j_ < VARS.length; j_++) {
            D_ = DIRS[i_]; V_ = VARS[j_]; v_ = dvec(D_, V_[2]);
            W_.push(whip("Whip Pan " + D_[0] + V_[0], WP, V_[1], v_[0], v_[1], { sty: V_[3] }));
        }
    }
    W_.push(
        { n: "Double Whip Bounce", c: WP, d: 1, sty: "expo", bk: "d",
            p: [[0, 0, 0], [0.2, -0.19, 0, 1], [0.2, 0.19, 0], [0.45, 0, 0], [0.65, 0.19, 0, 1], [0.65, -0.19, 0], [1, 0, 0]],
            s: [[0, 100], [0.2, 146], [0.65, 146], [1, 100]] },
        { n: "Triple Whip", c: WP, d: 1.2, sty: "expo", bk: "d",
            p: [[0, 0, 0], [0.15, -0.19, 0, 1], [0.15, 0.19, 0], [0.35, -0.19, 0, 1], [0.35, 0.19, 0], [0.55, -0.19, 0, 1], [0.55, 0.19, 0], [1, 0, 0]],
            s: [[0, 100], [0.15, 146], [0.55, 146], [1, 100]] },
        whip("Whip Overshoot Left", WP, 0.8, 0.19, 0, { sty: "back" }), whip("Whip Overshoot Right", WP, 0.8, -0.19, 0, { sty: "back" }),
        whip("Whip Tilt Left", WP, 0.7, 0.19, 0, { r: 6 }), whip("Whip Tilt Right", WP, 0.7, -0.19, 0, { r: -6 }),
        whip("Rolling Whip Left", WP, 0.8, 0.19, 0, { r: 14, pk: 160 }), whip("Rolling Whip Right", WP, 0.8, -0.19, 0, { r: -14, pk: 160 }),
        whip("Whip Zoom Left", WP, 0.7, 0.19, 0, { pk: 200 }), whip("Whip Zoom Right", WP, 0.7, -0.19, 0, { pk: 200 }),
        { n: "Snap Back Whip Left", c: WP, d: 0.8, sty: "back", bk: "d", p: [[0, 0, 0], [0.3, -0.19, 0], [1, 0, 0]], s: [[0, 100], [0.3, 146], [1, 100]] },
        { n: "Snap Back Whip Right", c: WP, d: 0.8, sty: "back", bk: "d", p: [[0, 0, 0], [0.3, 0.19, 0], [1, 0, 0]], s: [[0, 100], [0.3, 146], [1, 100]] },
        whip("Skew Whip Left", WP, 0.7, 0.19, 0, { k: 22 }), whip("Skew Whip Right", WP, 0.7, -0.19, 0, { k: -22 })
    );
    for (i_ = 0; i_ < 4; i_++) {
        D_ = DIRS[i_];
        v_ = dvec(D_, 0.55); SL_.push(whip("Slide " + D_[0], SL, 1, v_[0], v_[1], { sty: "smooth", bm: 0.6 }));
        v_ = dvec(D_, 0.35); SL_.push(whip("Glide " + D_[0], SL, 1.5, v_[0], v_[1], { sty: "soft", bm: 0.4 }));
        v_ = dvec(D_, 1.15); SL_.push(whip("Push " + D_[0], SL, 0.6, v_[0], v_[1], { sty: "expo", k: D_[2] === 0 ? 8 * D_[1] : 0 }));
    }
    var SP_ = [
        spin("Spin Blur CW (180°)", 0.9, 90, 220), spin("Spin Blur CCW (180°)", 0.9, -90, 220), spin("360° Whip Spin", 1, 180, 220),
        spin("Quarter Turn CW", 0.7, 45, 160, "smooth", 0.8), spin("Quarter Turn CCW", 0.7, -45, 160, "smooth", 0.8),
        spin("Fast Spin CW", 0.5, 90, 200), spin("Slow Spin CCW", 1.4, -90, 200, "smooth", 0.8),
        spin("Roll Left", 0.8, 25, 180, "expo", 0.8), spin("Roll Right", 0.8, -25, 180, "expo", 0.8),
        spin("Spin Zoom In", 0.9, 60, 300), spin("Spin Zoom Out", 0.9, -60, 420),
        { n: "Corner Tilt Snap", c: SP, d: 0.6, sty: "expo", bk: "s", r: [[0, 0], [0.3, 8, 1], [0.3, -8], [1, 0]], s: [[0, 100], [0.3, 140, 1], [0.3, 140], [1, 100]] },
        { n: "Dutch Tilt Snap", c: SP, d: 0.6, sty: "expo", bk: "s", r: [[0, 0], [0.3, -12, 1], [0.3, 12], [1, 0]], s: [[0, 100], [0.3, 150, 1], [0.3, 150], [1, 100]] },
        { n: "Pendulum Swing Cut", c: SP, d: 1, sty: "smooth", bk: "s", bm: 0.8, r: [[0, 0], [0.25, 12], [0.5, -12], [0.75, 6], [1, 0]], s: [[0, 100], [0.25, 150], [0.75, 150], [1, 100]] }
    ];
    var FL_ = [
        { n: "Impact White Flash", c: FL, d: 0.5, sty: "expo", bk: "n", x: [[0, 0], [0.25, 6], [1, 0]], s: [[0, 100], [0.25, 112], [1, 100]] },
        { n: "Exposure Bloom Cut", c: FL, d: 0.8, sty: "smooth", bk: "b", x: [[0, 0], [0.5, 3.5], [1, 0]], bp: [[0, 0], [0.5, 30], [1, 0]], s: [[0, 100], [0.5, 108], [1, 100]] },
        { n: "Strobe Flicker Cut", c: FL, d: 0.6, bk: "n", x: [[0, 0, 1], [0.1, 3, 1], [0.2, 0, 1], [0.3, 3, 1], [0.4, 0, 1], [0.5, 3, 1], [0.6, 0, 1], [0.7, 3, 1], [0.8, 0, 1], [1, 0]] },
        { n: "Shake Transition", c: FL, d: 0.6, sty: "soft", bk: "d", bm: 0.8,
            p: [[0, 0, 0], [0.1, 0.05, 0.03], [0.2, -0.06, -0.03], [0.3, 0.04, -0.05], [0.4, -0.05, 0.04], [0.5, 0.06, 0], [0.6, -0.04, 0.05], [0.7, 0.05, -0.04], [0.8, -0.03, 0.03], [0.9, 0.02, -0.02], [1, 0, 0]],
            r: [[0, 0], [0.25, 2], [0.5, -2], [0.75, 2], [1, 0]], s: [[0, 100], [0.1, 120], [0.9, 120], [1, 100]] },
        { n: "Blur Dissolve Snap", c: FL, d: 0.7, sty: "smooth", bk: "b", bp: [[0, 0], [0.5, 80], [1, 0]], s: [[0, 100], [0.5, 108], [1, 100]], x: [[0, 0], [0.5, 1], [1, 0]] },
        { n: "Double Flash", c: FL, d: 0.6, sty: "expo", bk: "n", x: [[0, 0], [0.15, 5], [0.3, 0], [0.5, 6], [1, 0]] },
        { n: "Flash Frame", c: FL, d: 0.3, bk: "n", x: [[0, 0, 1], [0.4, 8, 1], [0.6, 0, 1], [1, 0]] },
        { n: "Dip To Black", c: FL, d: 1, sty: "smooth", bk: "n", x: [[0, 0], [0.5, -8, 1], [0.5, -8], [1, 0]] },
        { n: "Dip To White", c: FL, d: 1, sty: "smooth", bk: "n", x: [[0, 0], [0.5, 8, 1], [0.5, 8], [1, 0]] },
        { n: "Pop Flash Zoom", c: FL, d: 0.6, sty: "expo", bk: "z", s: [[0, 100], [0.3, 150], [1, 100]], x: [[0, 0], [0.3, 5], [1, 0]] },
        { n: "Overexpose Pulse", c: FL, d: 0.9, sty: "soft", bk: "n", x: [[0, 0], [0.3, 2.5], [0.6, 0], [0.8, 1.5], [1, 0]] }
    ];
    var GL_ = [
        { n: "Glitch Slide Cut", c: GL, d: 0.6, bk: "d", bm: 0.8, p: [[0, 0, 0, 1], [0.15, 0.06, 0, 1], [0.3, -0.08, 0, 1], [0.45, 0.04, 0, 1], [0.6, -0.03, 0, 1], [0.75, 0, 0, 1], [1, 0, 0]], s: [[0, 100], [0.1, 125], [0.9, 125], [1, 100]] },
        { n: "Jitter Cut", c: GL, d: 0.6, bk: "d", bm: 0.7, p: [[0, 0, 0, 1], [0.1, 0.03, -0.02, 1], [0.2, -0.04, 0.03, 1], [0.3, 0.02, 0.04, 1], [0.4, -0.03, -0.03, 1], [0.5, 0.05, 0, 1], [0.6, -0.02, 0.02, 1], [0.7, 0.02, -0.02, 1], [1, 0, 0]], s: [[0, 100], [0.05, 115], [0.95, 115], [1, 100]] },
        { n: "Stutter Cut", c: GL, d: 0.7, bk: "d", bm: 0.8, p: [[0, 0, 0, 1], [0.2, 0.1, 0, 1], [0.35, -0.1, 0, 1], [0.5, 0.15, 0, 1], [0.6, 0, 0, 1], [1, 0, 0]], s: [[0, 100], [0.1, 135], [0.9, 135], [1, 100]] },
        { n: "Skew Glitch Cut", c: GL, d: 0.6, bk: "n", k: [[0, 0, 1], [0.15, 18, 1], [0.3, -22, 1], [0.45, 14, 1], [0.6, -8, 1], [0.75, 0, 1], [1, 0]], s: [[0, 100], [0.1, 122], [0.9, 122], [1, 100]] },
        { n: "Digital Tear", c: GL, d: 0.6, bk: "d", bm: 0.8, p: [[0, 0, 0, 1], [0.2, 0.07, 0, 1], [0.4, -0.09, 0, 1], [0.6, 0.05, 0, 1], [0.8, 0, 0, 1], [1, 0, 0]], k: [[0, 0, 1], [0.2, 16, 1], [0.4, -20, 1], [0.6, 10, 1], [0.8, 0, 1], [1, 0]], s: [[0, 100], [0.1, 128], [0.9, 128], [1, 100]] },
        { n: "Rattle Cut", c: GL, d: 0.6, bk: "n", r: [[0, 0, 1], [0.12, 3, 1], [0.25, -4, 1], [0.38, 2.5, 1], [0.5, -2, 1], [0.65, 1, 1], [0.8, 0, 1], [1, 0]], s: [[0, 100], [0.1, 118], [0.9, 118], [1, 100]] },
        { n: "Frame Drop Cut", c: GL, d: 0.6, bk: "d", bm: 0.6, p: [[0, 0, 0, 1], [0.25, 0.04, 0.02, 1], [0.5, -0.05, -0.02, 1], [0.75, 0.02, 0.01, 1], [1, 0, 0]], x: [[0, 0, 1], [0.25, 1.5, 1], [0.5, 0, 1], [0.75, 1.5, 1], [1, 0]], s: [[0, 100], [0.1, 118], [0.9, 118], [1, 100]] },
        { n: "VHS Slip", c: GL, d: 0.8, sty: "smooth", bk: "d", bm: 0.5, p: [[0, 0, 0], [0.3, 0.05, 0], [0.6, -0.03, 0], [1, 0, 0]], k: [[0, 0], [0.3, 10], [0.6, -6], [1, 0]], s: [[0, 100], [0.3, 112], [0.9, 112], [1, 100]] },
        { n: "Shear Snap", c: GL, d: 0.6, sty: "expo", bk: "d", p: [[0, 0, 0], [0.35, -0.1, 0, 1], [0.35, 0.1, 0], [1, 0, 0]], k: [[0, 0], [0.35, 30, 1], [0.35, -30], [1, 0]], s: [[0, 100], [0.35, 130, 1], [0.35, 130], [1, 100]] }
    ];
    // ---- Basic presets (simple, 1-click; the 3 macros scale them) ----
    var BT = "Basic";
    function mkB(n, a, f, d, x, y, r, z, k, o) { var p = mkS(n, BT, a, f, d, x, y, r, z, k, o); p.j = (o && o.j) || 0; return p; }
    var BASIC_S = [
        mkB("Soft Jiggle", 10, 7, 3.5, 100, 100, 0.6, 0, 0, { st: 2, j: 1 }),
        mkB("Beat Bounce", 28, 4, 5, 0, 100, 0, 6, 0, { st: 4 }),
        mkB("Pop Bounce", 34, 5, 6, 0, 100, 0, 9, 0, { st: 4 }),
        mkB("Heartbeat Thump", 12, 2.2, 4.5, 0, 100, 0, 10, 0, { st: 4 }),
        mkB("Light Tap", 16, 11, 7, 100, 100, 0.8, 2, 0, {}),
        mkB("Tiny Tremor", 4, 22, 2.2, 100, 100, 0, 0, 0, { st: 1 }),
        mkB("Gentle Sway", 18, 1.6, 1.2, 100, 40, 1.2, 2, 0, { st: 2, j: 1 }),
        mkB("Wobble Roll", 8, 3, 3, 40, 40, 4, 3, 0, { st: 5, j: 1 }),
        mkB("Rubber Wiggle", 14, 6, 3.2, 100, 100, 2, 0, 6, { st: 2, j: 1 }),
        mkB("Camera Breathe", 10, 0.9, 0.6, 40, 100, 0.4, 3, 0, { st: 2 }),
        mkB("Slow Drift", 22, 0.7, 0.5, 100, 50, 0.6, 0, 0, { st: 0, j: 1 }),
        mkB("Sideways Nudge", 30, 6, 6.5, 100, 0, 0, 0, 0, { st: 4 })
    ];
    function bt(T) { T.c = BT; return T; }
    var BASIC_T = [
        { n: "Quick Zoom In", c: BT, d: 0.5, sty: "expo", bk: "z", s: [[0, 100], [0.5, 220, 1], [0.5, 220], [1, 100]] },
        { n: "Quick Zoom Out", c: BT, d: 0.5, sty: "expo", bk: "z", s: [[0, 100], [0.3, 100, 1], [0.3, 260], [1, 100]] },
        { n: "Simple Flash", c: BT, d: 0.4, sty: "expo", bk: "n", x: [[0, 0], [0.4, 5], [1, 0]] },
        { n: "Smooth Slide", c: BT, d: 0.8, sty: "smooth", bk: "d", bm: 0.6, p: [[0, 0, 0], [0.5, -0.19, 0, 1], [0.5, 0.19, 0], [1, 0, 0]], s: [[0, 100], [0.5, 112, 1], [0.5, 112], [1, 100]] },
        { n: "Smooth Slide Up", c: BT, d: 0.8, sty: "smooth", bk: "d", bm: 0.6, p: [[0, 0, 0], [0.5, 0, -0.3, 1], [0.5, 0, 0.3], [1, 0, 0]], s: [[0, 100], [0.5, 112, 1], [0.5, 112], [1, 100]] },
        bt(whip("Simple Whip Left", BT, 0.6, 0.19, 0, { sty: "smooth" })),
        bt(whip("Simple Whip Right", BT, 0.6, -0.19, 0, { sty: "smooth" })),
        bt(spin("Soft Spin", 0.9, 30, 130, "smooth", 0.7)),
        { n: "Pop Zoom", c: BT, d: 0.6, sty: "back", bk: "z", bm: 0.7, s: [[0, 100], [0.3, 135], [1, 100]] },
        { n: "Bounce Slide", c: BT, d: 0.8, sty: "back", bk: "d", bm: 0.5, p: [[0, 0, 0], [0.45, -0.16, 0], [0.7, 0.04, 0], [1, 0, 0]] },
        { n: "Dip Fade White", c: BT, d: 0.8, sty: "smooth", bk: "n", x: [[0, 0], [0.5, 6, 1], [0.5, 6], [1, 0]] },
        { n: "Blur Push", c: BT, d: 0.7, sty: "smooth", bk: "b", bp: [[0, 0], [0.5, 50], [1, 0]], s: [[0, 100], [0.5, 120], [1, 100]] }
    ];

    // ---- Advanced (pro) shakes: wv/ww/wa = wave warp height/width/angle, tb = turbulence, fe = fisheye, rgb = RGB split px ----
    function mkA(n, c, a, f, d, x, y, r, z, k, o) {
        var p = mkS(n, c, a, f, d, x, y, r, z, k, o); o = o || {};
        p.wv = o.wv || 0; p.ww = o.ww || 0; p.wa = o.wa || 0; p.tb = o.tb || 0; p.fe = o.fe || 0; p.rgb = o.rgb || 0; p.att = o.att || 0; p.pin = o.pin || 0;
        return p;
    }
    var AL = "Liquid & Jiggle", AG = "Glitch & RGB", AR = "Rubber & Elastic", AO = "Optics & Warp", AI = "Anime Impact";
    var ADV_S = [
        mkA("Jiggly Liquid Wave", AL, 14, 3.2, 2.2, 100, 100, 0.6, 3, 0, { st: 2, wv: 42, ww: 150, m: 1 }),
        mkA("Jelly Wobble", AL, 18, 4.5, 3, 100, 100, 1.5, 5, 4, { st: 2, wv: 30, ww: 110, wa: 90, m: 1 }),
        mkA("Seasick Sway", AL, 26, 1.1, 0.9, 100, 60, 3, 4, 0, { st: 2, wv: 34, ww: 240, wa: 20, m: 1 }),
        mkA("Water Ripple Hit", AL, 20, 5, 4, 100, 100, 0, 6, 0, { tb: 28, wv: 20, ww: 90, m: 1 }),
        mkA("Gelatin Slam", AL, 40, 5.5, 4.5, 0, 100, 0, 12, 6, { st: 4, wv: 36, ww: 100, wa: 90, m: 1, b: 1 }),
        mkA("Twitch RGB Glitch", AG, 22, 14, 6, 100, 100, 0, 3, 0, { st: 3, q: 12, rgb: 16, m: 1 }),
        mkA("RGB Slam Split", AG, 36, 9, 5, 100, 20, 1, 8, 0, { rgb: 30, fl: 1, m: 1, b: 1 }),
        mkA("Chroma Tear", AG, 18, 16, 7, 100, 10, 0, 4, 10, { st: 3, q: 15, rgb: 22, m: 1 }),
        mkA("Datamosh Jitter", AG, 26, 20, 6, 100, 100, 3, 6, 8, { st: 3, q: 10, rgb: 12, tb: 14, m: 1 }),
        mkA("Elastic Rubber-Band", AR, 30, 3.4, 2.6, 100, 100, 3, 14, 10, { st: 4, wv: 16, m: 1, b: 1 }),
        mkA("Rubber Snap", AR, 44, 5, 4.2, 100, 0, 2, 10, 14, { st: 4, m: 1, b: 1 }),
        mkA("Spring Zoom Bounce", AR, 8, 3, 2.4, 40, 40, 0, 20, 0, { st: 4, m: 1 }),
        mkA("Stretch Pop", AR, 20, 4, 4, 0, 100, 0, 12, 20, { st: 4, m: 1, b: 1 }),
        mkA("Fisheye Warp Zoom", AO, 10, 3, 3.2, 100, 100, 0, 16, 0, { fe: 90, m: 1, st: 4 }),
        mkA("Lens Pulse", AO, 6, 2.4, 2.8, 100, 100, 0, 10, 0, { fe: 50, m: 1, st: 2 }),
        mkA("Barrel Punch", AO, 24, 6, 5, 100, 100, 1, 12, 0, { fe: 120, m: 1, fl: 1, b: 1 }),
        mkA("Warp Throb", AO, 12, 2, 2.2, 100, 100, 0, 8, 0, { fe: 70, wv: 18, ww: 200, m: 1, st: 2 }),
        mkA("Impact Frame Slam", AI, 70, 12, 5.5, 100, 100, 3, 10, 0, { fl: 1, rgb: 14, m: 1, b: 1, dg: 1 }),
        mkA("Shockwave Ripple", AI, 30, 7, 3.6, 100, 100, 0, 12, 0, { tb: 34, wv: 26, ww: 120, fl: 1, m: 1, b: 1 }),
        mkA("Power-Up Rumble", AI, 12, 24, 0.9, 100, 100, 2, 4, 0, { st: 1, q: 24, rgb: 8, tb: 10, m: 1 }),
        mkA("Hit-Stop Shudder", AI, 36, 18, 6, 100, 100, 1.5, 4, 0, { q: 12, st: 3, rgb: 10, m: 1 }),
        mkA("Vibration Burst", AI, 70, 20, 12, 100, 100, 0, 0, 0, { st: 1, att: 3, b: 1, m: 1, pin: 1 }),
        mkA("Vibration Burst Hard", AI, 120, 24, 10, 100, 100, 1.5, 6, 0, { st: 1, att: 2, b: 1, m: 1, fl: 1, pin: 1 }),
        mkA("Fast Rumble Pulse", AI, 55, 16, 4, 100, 100, 1, 4, 0, { st: 1, att: 4, b: 1, m: 1, pin: 1 })
    ];

    // ---- Jiggly warped zooms (adjustment layer: Transform + Wave Warp / Turbulent Displace / Optics Compensation, mirrored edges) ----
    // extra tracks: w = wave height, fe = fisheye FOV, tb = turbulence amount. mir = mirror edges, ww = wave width, wa = wave angle
    var JW = "Jiggly Warps", WP2 = "Shape & Line Wipes";
    var JZ_ = [
        { n: "Jiggly Elastic Zoom", c: JW, d: 0.9, sty: "back", bk: "z", mir: 1, ww: 160, s: [[0, 100], [0.3, 180], [0.55, 92], [0.78, 106], [1, 100]], w: [[0, 0], [0.3, 46], [0.6, 28], [1, 0]] },
        { n: "Fisheye Warp Zoom In", c: JW, d: 0.8, sty: "expo", bk: "z", mir: 1, s: [[0, 100], [0.5, 240, 1], [0.5, 240], [1, 100]], fe: [[0, 0], [0.5, 110, 1], [0.5, 110], [1, 0]] },
        { n: "Fisheye Warp Zoom Out", c: JW, d: 0.8, sty: "expo", bk: "z", mir: 1, s: [[0, 100], [0.4, 100, 1], [0.4, 300], [1, 100]], fe: [[0, 0], [0.4, 90, 1], [0.4, 90], [1, 0]] },
        { n: "Liquid Zoom Wobble", c: JW, d: 1, sty: "smooth", bk: "z", mir: 1, ww: 200, s: [[0, 100], [0.5, 170, 1], [0.5, 170], [1, 100]], w: [[0, 0], [0.25, 50], [0.5, 20], [0.75, 50], [1, 0]], r: [[0, 0], [0.5, 5, 1], [0.5, -5], [1, 0]] },
        { n: "Wave Warp Slam", c: JW, d: 0.6, sty: "expo", bk: "z", mir: 1, ww: 90, wa: 90, s: [[0, 100], [0.4, 150], [1, 100]], w: [[0, 0], [0.4, 90], [1, 0]] },
        { n: "Optics Pinch Pop", c: JW, d: 0.6, sty: "expo", bk: "z", mir: 1, s: [[0, 100], [0.35, 130], [1, 100]], fe: [[0, 0], [0.35, 150], [1, 0]] },
        { n: "Ripple Pop", c: JW, d: 0.8, sty: "smooth", bk: "z", mir: 1, s: [[0, 100], [0.3, 140], [1, 100]], tb: [[0, 0], [0.3, 40], [1, 0]], x: [[0, 0], [0.3, 1.5], [1, 0]] },
        { n: "Jelly Zoom Out", c: JW, d: 0.9, sty: "back", bk: "z", mir: 1, s: [[0, 100], [0.4, 100, 1], [0.4, 260], [0.7, 90], [1, 100]], w: [[0, 0], [0.45, 50], [0.8, 18], [1, 0]] },
        { n: "Turbulent Zoom Rush", c: JW, d: 0.7, sty: "expo", bk: "z", mir: 1, s: [[0, 100], [0.5, 320, 1], [0.5, 320], [1, 100]], tb: [[0, 0], [0.5, 60], [1, 0]], w: [[0, 0], [0.5, 30], [1, 0]] },
        { n: "Warp Spin Zoom", c: JW, d: 0.9, sty: "expo", bk: "s", mir: 1, s: [[0, 100], [0.5, 230, 1], [0.5, 230], [1, 100]], r: [[0, 0], [0.5, 40, 1], [0.5, -40], [1, 0]], fe: [[0, 0], [0.5, 80, 1], [0.5, 80], [1, 0]] }
    ];

    // ---- Procedural line / shape wipes (built from solids and shape layers with a neon glow) ----
    // nl = speed lines, sl = katana slashes [angle, delay], flash = white flash on the cut, gx/gy = grid cells, dia = diamond cells,
    // iris / tri = shape layers, imp = impact-frame pattern (W white, K black, I inverted)
    function wipe(n, d, o) { o.n = n; o.c = WP2; o.d = d; o.wipe = 1; o.bk = "n"; o.sty = o.sty || "expo"; return o; }
    var WIPES = [
        wipe("Radial Speed Lines", 0.7, { nl: 30, flash: 1 }),
        wipe("Speed Lines Burst", 0.6, { nl: 54, flash: 1 }),
        wipe("Katana Slash", 0.6, { sl: [[-28, 0]], flash: 1 }),
        wipe("Katana X-Slash", 0.7, { sl: [[-28, 0], [28, 0.14]], flash: 1 }),
        wipe("Katana Speed-Line Slash", 0.8, { sl: [[-24, 0.05], [30, 0.18]], nl: 24, flash: 1 }),
        wipe("Impact Frame Flash", 0.4, { imp: "WIKW", nl: 20 }),
        wipe("Staggered Neon Grid Wipe", 0.9, { gx: 6, gy: 4 }),
        wipe("Staggered Diamond Wipe", 0.9, { gx: 6, gy: 4, dia: 1 }),
        wipe("Neon Bars Wipe", 0.7, { gx: 10, gy: 1 }),
        wipe("Venetian Neon Blinds", 0.7, { gx: 1, gy: 8 }),
        wipe("Neon Iris Wipe", 0.8, { iris: 1 }),
        wipe("Neon Triangle Burst", 0.9, { tri: 1 })
    ];
    // calibration: presets are given a visible minimum so nothing is a no-op, and hits keep a readable tail.
    // pin:1 presets (taken straight from tutorial values) are left alone.
    function calibrate(list) {
        var i, p, sus, fl;
        for (i = 0; i < list.length; i++) {
            p = list[i]; if (p.pin || !(p.a > 0)) continue;
            sus = p.d < 2.7;
            fl = p.c == BT ? (sus ? 20 : 34) : (p.c == CR ? 30 : (sus ? 26 : 46));
            if (p.a < fl) p.a = fl;
            if (!sus && p.d > 6) p.d = 6;
            if (p.st == 3 && p.d > 3.5) p.d = 3.5;
            if (sus && p.r > 0 && p.r < 0.8) p.r = 0.8;
        }
    }
    calibrate(PRESETS); calibrate(BASIC_S); calibrate(ADV_S);
    // Fisheye whips in all 8 directions + fisheye punch / spin variants
    (function () {
        var q, D, vx, vy, dg;
        for (q = 0; q < DIRS.length; q++) {
            D = DIRS[q]; dg = D[1] && D[2]; vx = -D[1] * (dg ? 0.22 : 0.3); vy = -D[2] * (dg ? 0.22 : 0.3);
            JZ_.push({ n: "Fisheye Whip " + D[0], c: JW, d: 0.7, sty: "expo", bk: "d", mir: 1, p: [[0, 0, 0], [0.5, vx, vy, 1], [0.5, -vx, -vy], [1, 0, 0]], s: [[0, 100], [0.5, 170, 1], [0.5, 170], [1, 100]], fe: [[0, 0], [0.5, 100, 1], [0.5, 100], [1, 0]] });
        }
        JZ_.push({ n: "Fisheye Spin Whip CW", c: JW, d: 0.8, sty: "expo", bk: "s", mir: 1, s: [[0, 100], [0.5, 200, 1], [0.5, 200], [1, 100]], r: [[0, 0], [0.5, 90, 1], [0.5, -90], [1, 0]], fe: [[0, 0], [0.5, 110, 1], [0.5, 110], [1, 0]] });
        JZ_.push({ n: "Fisheye Spin Whip CCW", c: JW, d: 0.8, sty: "expo", bk: "s", mir: 1, s: [[0, 100], [0.5, 200, 1], [0.5, 200], [1, 100]], r: [[0, 0], [0.5, -90, 1], [0.5, 90], [1, 0]], fe: [[0, 0], [0.5, 110, 1], [0.5, 110], [1, 0]] });
        JZ_.push({ n: "Fisheye Punch In", c: JW, d: 0.5, sty: "expo", bk: "z", mir: 1, s: [[0, 100], [0.3, 150], [1, 100]], fe: [[0, 0], [0.3, 140], [1, 0]] });
        JZ_.push({ n: "Fisheye Bounce", c: JW, d: 0.9, sty: "back", bk: "z", mir: 1, s: [[0, 100], [0.3, 160], [0.55, 95], [0.8, 108], [1, 100]], fe: [[0, 0], [0.3, 120], [0.6, 40], [0.8, 70], [1, 0]] });
    })();

    // ---- Time-slice transitions (native: masked strips of the frame pushed out and back with staggered timing) ----
    var TSL = "Time Slice";
    function slice(n, d, o) { o.n = n; o.c = TSL; o.d = d; o.wipe = 1; o.slice = 1; o.bk = "n"; o.sty = o.sty || "expo"; return o; }
    function tsl(n, d, bands, ang, D, o) { o = o || {}; o.td = 1; o.bands = bands; o.ang = ang; o.D = D; o.n8 = Math.min(5, bands); o.ax = ang == "h" ? 1 : 0; o.ord = "seq"; o.amt = 0.5; return slice(n, d, o); }
    // real time slice: one Time Displacement on the clip + one hidden posterized-gradient map layer (2 layers in total)
    var SLICES = [
        tsl("Time Slice Vertical 6", 1, 6, "v", 0.6), tsl("Time Slice Vertical 10", 1.1, 10, "v", 0.8), tsl("Time Slice Vertical 16", 1.2, 16, "v", 1),
        tsl("Time Slice Horizontal 6", 1, 6, "h", 0.6), tsl("Time Slice Horizontal 10", 1.1, 10, "h", 0.8), tsl("Time Slice Horizontal 16", 1.2, 16, "h", 1),
        tsl("Time Slice Diagonal 10", 1.1, 10, "d", 0.8), tsl("Time Slice Diagonal 16", 1.2, 16, "d", 1),
        tsl("Time Slice Radial 8", 1.1, 8, "r", 0.8), tsl("Time Slice Reverse Vertical", 1.1, 10, "v", 0.8, { rev: 1 }),
        tsl("Time Slice Long Echo", 1.6, 12, "v", 2), tsl("Time Slice Quick Glitch", 0.6, 8, "v", 0.3)
    ];
    var TRANS = Z_.concat(W_, SL_, SP_, FL_, GL_, JZ_, WIPES, SLICES);
    var TCATS = ["All", ZO, WP, SL, SP, FL, GL, JW, WP2, "Time Slice"];
    var EZ_NAMES = ["Auto (per transition)", "Linear", "Soft", "Smooth", "Expo (snappy)", "Back (overshoot)"], EZ_KEYS = ["auto", "lin", "soft", "smooth", "expo", "back"];

    // easing styles: cubic-bezier control points [x1,y1,x2,y2] for approach (i), settle (o) and plain (m) segments
    var STY = {
        lin: { i: [0, 0, 1, 1], o: [0, 0, 1, 1], m: [0, 0, 1, 1] },
        soft: { i: [0.12, 0, 0.39, 0], o: [0.61, 1, 0.88, 1], m: [0.37, 0, 0.63, 1] },
        smooth: { i: [0.32, 0, 0.67, 0], o: [0.33, 1, 0.68, 1], m: [0.65, 0, 0.35, 1] },
        expo: { i: [0.7, 0, 0.84, 0], o: [0.16, 1, 0.3, 1], m: [0.87, 0, 0.13, 1] },
        back: { i: [0.36, 0, 0.66, -0.56], o: [0.34, 1.56, 0.64, 1], m: [0.68, -0.6, 0.32, 1.6] }
    };
    function bez(c, t) {
        if (t <= 0) return 0;
        if (t >= 1) return 1;
        var lo = 0, hi = 1, s = t, i, x, u;
        for (i = 0; i < 28; i++) {
            u = 1 - s;
            x = 3 * u * u * s * c[0] + 3 * u * s * s * c[2] + s * s * s;
            if (Math.abs(x - t) < 0.000005) break;
            if (x < t) lo = s; else hi = s;
            s = (lo + hi) / 2;
        }
        u = 1 - s;
        return 3 * u * u * s * c[1] + 3 * u * s * s * c[3] + s * s * s;
    }

    // effect match-name candidates (first one that works is used)
    var FXT = ["ADBE Geometry2", "ADBE Geometry", "ADBE Transform", "Transform"];
    var FXB = ["ADBE Box Blur2", "ADBE Box Blur", "ADBE Gaussian Blur 2"];
    var FXD = ["ADBE Motion Blur", "ADBE Directional Blur"];
    var FXR = ["ADBE Radial Blur"];
    var FXE = ["ADBE Exposure2", "ADBE Exposure"];
    var FXM = ["ADBE Tile", "Motion Tile"];
    var FXW = ["ADBE Wave Warp"], FXTB = ["ADBE Turbulent Displace"], FXO = ["ADBE Optics Compensation"], FXG = ["ADBE Glo2", "ADBE Glow"], FXC = ["ADBE CHANNEL MIXER", "ADBE Channel Mixer"];

    // ================= CORE HELPERS =================
    var LOG = [], TAU = 6.2832, PI = 3.14159265, START_MODE = "clip";
    function note(s) { var i; for (i = 0; i < LOG.length; i++) if (LOG[i] === s) return; LOG.push(s); }
    function run(needLayer, fn) {
        var c = app.project ? app.project.activeItem : null;
        if (!(c instanceof CompItem)) { alert("ShakeCraft: Please open and activate a composition first."); return false; }
        if (needLayer && c.selectedLayers.length < 1) { alert("ShakeCraft: Please select at least one layer to shake."); return false; }
        var ok = true;
        LOG = [];
        app.beginUndoGroup("ShakeCraft");
        try { fn(c); } catch (err) { ok = false; alert("ShakeCraft error: " + err.toString()); }
        app.endUndoGroup();
        if (ok && LOG.length) alert("ShakeCraft notes:\n- " + LOG.join("\n- ") + "\n\nUse the Report issue button to tell me if this keeps happening.");
        return ok;
    }
    function isVec(v) { return v !== null && typeof v === "object" && typeof v.length === "number"; }
    function arr(v) { var o = [], i; if (isVec(v)) { for (i = 0; i < v.length; i++) o.push(v[i]); return o; } return [v]; }
    function maxAbs(a) { var m = 0, i; for (i = 0; i < a.length; i++) if (Math.abs(a[i]) > m) m = Math.abs(a[i]); return m; }
    function pick(f, names) {
        var i, p;
        for (i = 0; i < names.length; i++) { try { p = f.property(names[i]); if (p) return p; } catch (e) {} }
        return null;
    }
    function addFx(L, cands, label) {
        var ep = null, i, f;
        try { ep = L.property("ADBE Effect Parade"); } catch (e0) {}
        if (!ep) { note(label + ": layer has no effects group"); return null; }
        for (i = 0; i < cands.length; i++) {
            try { f = ep.addProperty(cands[i]); if (f) { try { f.name = "SC " + label; } catch (e1) {} return f; } } catch (e2) {}
        }
        note(label + " effect is not available in this app");
        return null;
    }
    function setp(f, names, v) { var p = pick(f, names); if (p) { try { p.setValue(v); } catch (e) {} } }
    function holdKeys(pr, times) {
        var i, k;
        for (i = 0; i < times.length; i++) {
            try { k = pr.nearestKeyIndex(times[i]); pr.setInterpolationTypeAtKey(k, KeyframeInterpolationType.HOLD, KeyframeInterpolationType.HOLD); } catch (e) {}
        }
    }
    function keyArr(pr, ts, vals, hold) {
        if (!pr) return false;
        var i;
        for (i = 0; i < ts.length; i++) pr.setValueAtTime(ts[i], vals[i]);
        if (hold) holdKeys(pr, ts);
        return pr.numKeys > 0;
    }
    // Bake keyframes onto an existing layer property. fn(baseValue, index) -> new value. Keys inside the window are replaced
    // (their animation is preserved because the base value is sampled first).
    function bake(prop, ts, fn, hold) {
        var i, kt, vals = [], lo = ts[0] - 0.00001, hi = ts[ts.length - 1] + 0.00001;
        for (i = 0; i < ts.length; i++) vals.push(fn(prop.valueAtTime(ts[i], false), i));
        for (i = prop.numKeys; i >= 1; i--) { kt = prop.keyTime(i); if (kt >= lo && kt <= hi) prop.removeKey(i); }
        for (i = 0; i < ts.length; i++) prop.setValueAtTime(ts[i], vals[i]);
        if (hold) holdKeys(prop, ts);
        return prop.numKeys > 0;
    }
    function safe(label, fn) { try { return fn(); } catch (e) { note(label + " failed: " + e.toString()); return false; } }
    function clearOld(p) { try { if (p && p.expressionEnabled && String(p.expression).indexOf("//SC") > -1) p.expression = ""; } catch (e) {} }

    // ================= MOTION-DERIVED BLUR =================
    // px,py = per-frame position (px). Blur length follows speed, direction follows the move (AE: 0 = vertical, 90 = horizontal).
    function velSeries(px, py, mul) {
        var n = px.length, len = [], ang = [], k, d1x, d1y, d2x, d2y, m1, m2, vx, vy, m, last = 0, a;
        for (k = 0; k < n; k++) {
            d1x = k > 0 ? px[k] - px[k - 1] : 0; d1y = k > 0 ? py[k] - py[k - 1] : 0;
            d2x = k < n - 1 ? px[k + 1] - px[k] : 0; d2y = k < n - 1 ? py[k + 1] - py[k] : 0;
            m1 = Math.sqrt(d1x * d1x + d1y * d1y); m2 = Math.sqrt(d2x * d2x + d2y * d2y);
            if (m1 >= m2) { vx = d1x; vy = d1y; m = m1; } else { vx = d2x; vy = d2y; m = m2; }
            len.push(Math.min(600, m * 0.9 * mul));
            if (m > 0.5) {
                a = Math.atan2(vx, -vy) * 180 / PI + BLUR_ANGLE_OFFSET;
                while (a - last > 90) a -= 180;
                while (a - last < -90) a += 180;
                last = a;
            }
            ang.push(last);
        }
        return { kind: "d", v: len, a: ang };
    }
    function rateSeries(kind, vals, mul) {
        var n = vals.length, out = [], k, r1, r2, r;
        for (k = 0; k < n; k++) {
            if (kind == "z") {
                r1 = k > 0 ? Math.abs(vals[k] - vals[k - 1]) / Math.max(1, vals[k - 1]) : 0;
                r2 = k < n - 1 ? Math.abs(vals[k + 1] - vals[k]) / Math.max(1, vals[k]) : 0;
                r = Math.max(r1, r2); out.push(Math.min(100, r * 160 * mul));
            } else {
                r1 = k > 0 ? Math.abs(vals[k] - vals[k - 1]) : 0;
                r2 = k < n - 1 ? Math.abs(vals[k + 1] - vals[k]) : 0;
                r = Math.max(r1, r2); out.push(Math.min(100, r * 0.8 * mul));
            }
        }
        return { kind: kind, v: out, a: [] };
    }
    function blurSeries(T, R, W, H, mul) {
        var kind = T.bk || "n", m = (T.bm || 1) * mul, n = R.N + 1, k, px = [], py = [], sv = [], rv = [], v = [], a, b, c;
        if (kind == "n" || m <= 0) return { kind: "n", v: [], a: [] };
        for (k = 0; k < R.P.length; k++) { px.push(R.P[k][0] * W); py.push(R.P[k][1] * H); }
        for (k = 0; k < R.S.length; k++) sv.push(R.S[k][0]);
        for (k = 0; k < R.R.length; k++) rv.push(R.R[k][0]);
        if (kind == "d" && px.length) return velSeries(px, py, m);
        if (kind == "z" && sv.length) return rateSeries("z", sv, m);
        if (kind == "s" && rv.length) return rateSeries("s", rv, m);
        a = px.length ? velSeries(px, py, 1).v : null;
        b = sv.length ? rateSeries("z", sv, 1).v : null;
        c = rv.length ? rateSeries("s", rv, 1).v : null;
        for (k = 0; k < n; k++) {
            if (R.B.length) v.push(R.B[k][0] * m);
            else v.push(((a ? a[k] * 0.35 : 0) + (b ? b[k] * 0.8 : 0) + (c ? c[k] * 0.8 : 0)) * m);
        }
        return { kind: "b", v: v, a: [] };
    }
    function scaleArr(a, f) { var o = [], i; for (i = 0; i < a.length; i++) o.push(a[i] * f); return o; }
    // builds the blur effect for a series on layer L (falls back to Box Blur if the right effect is missing)
    function addBlur(L, B, ts, label) {
        if (!B || B.kind == "n" || !B.v.length || maxAbs(B.v) < 0.05) return;
        var f, lp, dp, i, vary = false, v = B.v.slice(0), kind = B.kind;
        v[0] = 0; v[v.length - 1] = 0; // blur always starts and ends clean
        if (kind == "d") {
            f = addFx(L, FXD, label);
            if (f) {
                lp = pick(f, ["Blur Length"]); dp = pick(f, ["Direction"]);
                for (i = 1; i < B.a.length; i++) if (Math.abs(B.a[i] - B.a[0]) > 1) vary = true;
                safe(label + " length", function () { return keyArr(lp, ts, v); });
                if (vary) safe(label + " direction", function () { return keyArr(dp, ts, B.a); });
                else if (dp) { try { dp.setValue(B.a.length ? B.a[Math.floor(B.a.length / 2)] : 0); } catch (e) {} }
                return;
            }
            v = scaleArr(v, 0.35); kind = "b";
        } else if (kind == "z" || kind == "s") {
            f = addFx(L, FXR, label);
            if (f) {
                setp(f, ["Type"], kind == "z" ? 2 : 1);
                lp = pick(f, ["Amount"]);
                safe(label + " amount", function () { return keyArr(lp, ts, v); });
                return;
            }
            v = scaleArr(v, 0.8); kind = "b";
        }
        f = addFx(L, FXB, label + " (box)");
        if (f) {
            setp(f, ["Repeat Edge Pixels"], 1);
            lp = pick(f, ["Blur Radius", "Blurriness"]);
            safe(label + " radius", function () { return keyArr(lp, ts, v); });
        }
    }

    // ================= SHAKE =================
    var A_ = [1.7, 4.2, 2.4, 0.9], B_ = [3.1, 0.6, 5.3, 2.2], R1 = [1, 1.13, 0.87, 0.95], R2 = [2.37, 2.91, 2.17, 2.6];
    function hsh(i, k) { var x = Math.sin(i * 12.9898 + k * 78.233 + 1.37) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; }
    function nz(st, ph, k, i) {
        var a = A_[k], b = B_[k], r1 = R1[k], r2 = R2[k];
        if (st == 1) return (Math.sin(ph * r1 + a) + 0.7 * Math.sin(ph * r2 * 1.7 + b) + 0.5 * Math.sin(ph * r2 * 3.1 + a * b)) / 2.2;
        if (st == 2) return Math.sin(ph + k * 1.5708);
        if (st == 3) return hsh(i, k);
        if (st == 4) return k == 1 ? Math.abs(Math.cos(ph * 0.5)) * 2 - 1 : Math.sin(ph) * 0.5;
        if (st == 5) return k == 1 ? 0.25 * Math.sin(ph * 2) : Math.sin(ph);
        return 0.6 * Math.sin(ph * r1 + a) + 0.4 * Math.sin(ph * r2 + b);
    }
    function shDur(P) {
        var b = P.dec > 0.05 ? Math.min(5, Math.max(0.25, 4 / P.dec)) : 3;
        return Math.min(8, b * (P.len || 1));
    }
    function shakeSeries(P, fd) {
        var du = shDur(P), step = P.q > 0 ? 1 / P.q : fd, o = { tau: [], dx: [], dy: [], rot: [], sk: [], zm: [], env: [] }, i, x, e, ph, tl = [];
        var sd = P.seed || 0, sh = sd * 1.7, hi = sd * 131, at = Math.min(2, P.att || 0) * fd, mx = 0, my = 0, mr = 0, mk = 0, c, bs = -1, bm, x0 = 0;
        // start on a strong sample so the shake hits on the very first frame of the clip
        for (c = 0; c < 16; c++) { bm = Math.abs(nz(P.st, c / 16 / Math.max(0.1, P.freq) * P.freq * TAU + sh, 0, hi)) + Math.abs(nz(P.st, c / 16 / Math.max(0.1, P.freq) * P.freq * TAU + sh, 1, hi)); if (bm > bs) { bs = bm; x0 = c / 16 / Math.max(0.1, P.freq); } }
        for (i = 0; i * step < du; i++) tl.push(i * step);
        tl.push(du);
        for (i = 0; i < tl.length; i++) {
            x = tl[i];
            e = x >= du ? 0 : (P.cv ? (1 - bez(P.cv, x / du)) : Math.exp(-P.dec * x)) * Math.min(1, (du - x) / 0.4);
            if (at > 0) e *= Math.min(1, x / at);
            ph = (x + x0) * P.freq * TAU + sh;
            o.tau.push(x); o.env.push(e);
            o.dx.push(nz(P.st, ph, 0, i + hi) * e * P.x / 100);
            o.dy.push((P.diag ? nz(P.st, ph, 0, i + hi) : nz(P.st, ph, 1, i + hi)) * e * P.y / 100);
            o.rot.push(nz(P.st, ph, 2, i + hi) * e);
            o.sk.push(nz(P.st, ph, 3, i + hi) * e);
            o.zm.push(1 + (P.zoom / 100) * e * Math.abs(Math.cos(x * P.freq * 3.1416)));
        }
        // peak-normalise: Amplitude / Rotation / Skew are the real peak values, whatever the noise happens to do
        for (i = 0; i < o.tau.length; i++) { mx = Math.max(mx, Math.abs(o.dx[i])); my = Math.max(my, Math.abs(o.dy[i])); mr = Math.max(mr, Math.abs(o.rot[i])); mk = Math.max(mk, Math.abs(o.sk[i])); }
        for (i = 0; i < o.tau.length; i++) {
            o.dx[i] = mx > 0.0001 ? o.dx[i] / mx * P.amp * P.x / 100 : 0;
            o.dy[i] = my > 0.0001 ? o.dy[i] / my * P.amp * P.y / 100 : 0;
            o.rot[i] = mr > 0.0001 ? o.rot[i] / mr * P.rot : 0;
            o.sk[i] = mk > 0.0001 ? o.sk[i] / mk * P.skew : 0;
        }
        return o;
    }
    // RGB split: two duplicates of the layer, each keeps one colour channel (Channel Mixer) and is Add-blended; red/blue are nudged apart
    function rgbSplit(comp, L, P, ts, ev) {
        var names = ["Red-Red", "Green-Green", "Blue-Blue"], D = [L, null, null], i, k, f, ok = true, amt = P.rgb;
        try { D[1] = L.duplicate(); D[2] = L.duplicate(); } catch (e0) { note("RGB Split needs layer duplication, which is not available here, so it was skipped"); return false; }
        try { D[1].name = "SC RGB Green"; D[2].name = "SC RGB Blue"; } catch (e1) {}
        for (i = 0; i < 3 && ok; i++) {
            f = addFx(D[i], FXC, "Channel Isolate");
            if (!f) { ok = false; break; }
            for (k = 0; k < 3; k++) if (k != i) setp(f, [names[k]], 0);
            if (i > 0) { try { D[i].blendingMode = BlendingMode.ADD; } catch (e2) { note("RGB Split needs the Add blend mode, which is not available here"); ok = false; } }
        }
        if (!ok) { try { D[1].remove(); D[2].remove(); } catch (e3) {} return false; }
        function off(Ly, sg) {
            var p = Ly.property("ADBE Transform Group").property("ADBE Position");
            if (!p || p.dimensionsSeparated) return false;
            return bake(p, ts, function (v, j) { var q = arr(v); q[0] += sg * amt * ev[j]; q[1] += sg * amt * ev[j] * 0.3; return q; }, false);
        }
        return safe("RGB split offset", function () { off(D[0], 1); return off(D[2], -1); });
    }
    // real fisheye: Optics Compensation with Reverse Lens Distortion ON (bulge), then CC Lens, then Spherize as fallbacks
    var FXCL = ["CC Lens"], FXSP = ["ADBE Spherize", "Spherize"];
    function fisheyeFx(L, ts, vals) {
        var f = addFx(L, FXO, "Fisheye Warp"), v = [], q, p;
        if (f) {
            setp(f, ["Reverse Lens Distortion", "Reverse Lens Distortion "], 1);
            p = pick(f, ["Field Of View", "Field of View"]);
            for (q = 0; q < vals.length; q++) v.push(Math.min(180, Math.max(0, vals[q] * 1.15)));
            return safe("Fisheye", function () { return keyArr(p, ts, v); });
        }
        f = addFx(L, FXCL, "Fisheye Lens");
        if (f) {
            p = pick(f, ["Size", "Convergence"]);
            for (q = 0; q < vals.length; q++) v.push(vals[q] * 0.9);
            return safe("Fisheye lens", function () { return keyArr(p, ts, v); });
        }
        f = addFx(L, FXSP, "Fisheye Sphere");
        if (f) {
            p = pick(f, ["Radius"]);
            for (q = 0; q < vals.length; q++) v.push(vals[q] * 4);
            return safe("Fisheye sphere", function () { return keyArr(p, ts, v); });
        }
        return false;
    }
    // wave warp / turbulence / fisheye / motion blur / exposure flash, keyed along the shake envelope (shared by both shake targets)
    function fxStack(comp, L, P, ts, ev, dx, dy, t0) {
        var fd = comp.frameDuration, did = false;
        function env(mul) { var o = [], j; for (j = 0; j < ev.length; j++) o.push(mul * ev[j]); return o; }
        function phase(rate) { var o = [], j; for (j = 0; j < ts.length; j++) o.push((ts[j] - t0) * rate); return o; }
        if (P.wv > 0) {
            var wf = addFx(L, FXW, "Wave Warp");
            if (wf) {
                setp(wf, ["Wave Type"], 1); setp(wf, ["Wave Width"], P.ww || 120); setp(wf, ["Wave Speed"], 0); setp(wf, ["Direction"], P.wa || 0);
                var wh = pick(wf, ["Wave Height"]), wph = pick(wf, ["Phase"]);
                did = safe("Wave Warp", function () { var a = keyArr(wh, ts, env(P.wv)); if (wph) keyArr(wph, ts, phase(P.freq * 360)); return a; }) || did;
            }
        }
        if (P.tb > 0) {
            var tbf = addFx(L, FXTB, "Turbulent Displace");
            if (tbf) {
                setp(tbf, ["Size"], 60);
                var tba = pick(tbf, ["Amount"]), tbe = pick(tbf, ["Evolution"]);
                did = safe("Turbulence", function () { var a = keyArr(tba, ts, env(P.tb)); if (tbe) keyArr(tbe, ts, phase(P.freq * 90)); return a; }) || did;
            }
        }
        if (P.fe > 0) did = fisheyeFx(L, ts, env(P.fe)) || did;
        if (P.bl > 0 && maxAbs(dx) + maxAbs(dy) > 0) { addBlur(L, velSeries(dx, dy, P.bl / 100), ts, "Shake Blur"); did = true; }
        if (P.flash) {
            var ef = addFx(L, FXE, "Impact Flash");
            if (ef) {
                did = safe("Impact flash", function () {
                    var ex = pick(ef, ["Exposure"]);
                    if (!ex) { note("Impact Flash: Exposure property not found"); return false; }
                    if (t0 - fd >= 0) ex.setValueAtTime(t0 - fd, 0);
                    ex.setValueAtTime(t0, Math.min(5, 3 * (P.mult || 1)));
                    ex.setValueAtTime(Math.min(comp.duration, t0 + 0.12), 0);
                    return true;
                }) || did;
            }
        }
        return did;
    }
    // shared timeline for both shake targets
    function shakeTimes(comp, P, t0) {
        var fd = comp.frameDuration, S = shakeSeries(P, fd), K = comp.width / 1920, o = { ts: [], dx: [], dy: [], rt: [], sk: [], zm: [], ev: [] }, i, t;
        if (t0 - fd >= 0) { o.ts.push(t0 - fd); o.dx.push(0); o.dy.push(0); o.rt.push(0); o.sk.push(0); o.zm.push(1); o.ev.push(0); }
        for (i = 0; i < S.tau.length; i++) {
            t = t0 + S.tau[i];
            if (t > comp.duration + 0.0001) break;
            o.ts.push(t); o.dx.push(S.dx[i] * K); o.dy.push(S.dy[i] * K); o.rt.push(S.rot[i]); o.sk.push(S.sk[i]); o.zm.push(S.zm[i]); o.ev.push(S.env[i]);
        }
        // scale needed so the frame edges never show (only used when mirrored tiling is off)
        o.fit = 100;
        if (!P.mir) o.fit = 100 + 200 * Math.max(maxAbs(o.dx) / comp.width, maxAbs(o.dy) / comp.height) + 3.4 * maxAbs(o.rt) + 1.5 * maxAbs(o.sk);
        return o;
    }
    function mirrorFx(L) {
        var tf = addFx(L, FXM, "Mirror Edges");
        if (tf) { setp(tf, ["Mirror Edges"], 1); setp(tf, ["Output Width"], 150); setp(tf, ["Output Height"], 150); }
    }
    // shake on the layer itself (position / rotation / scale keys on the layer, effects on the same layer)
    function shakeLayer(comp, L, P, t0) {
        var tg = L.property("ADBE Transform Group");
        if (!tg) return false;
        var T = shakeTimes(comp, P, t0), ts = T.ts, dx = T.dx, dy = T.dy, rt = T.rt, sk = T.sk, zm = T.zm, ev = T.ev, hold = P.q > 0, did = false, fit = P.fs ? T.fit / 100 : 1;
        if (ts.length < 2) { note("The playhead is too close to the end of the comp for a shake"); return false; }
        var pos = tg.property("ADBE Position"), rot = tg.property("ADBE Rotate Z"), sc = tg.property("ADBE Scale");
        clearOld(pos); clearOld(rot); clearOld(sc);
        if (P.mir) mirrorFx(L);
        if (pos && P.amp > 0 && (P.x > 0 || P.y > 0)) {
            did = safe("Position shake", function () {
                if (pos.dimensionsSeparated) {
                    var px = tg.property("ADBE Position_0"), py = tg.property("ADBE Position_1"), a = false, b = false;
                    if (px) a = bake(px, ts, function (v, j) { return v + dx[j]; }, hold);
                    if (py) b = bake(py, ts, function (v, j) { return v + dy[j]; }, hold);
                    return a || b;
                }
                return bake(pos, ts, function (v, j) { var o = arr(v); o[0] += dx[j]; o[1] += dy[j]; return o; }, hold);
            }) || did;
        }
        if (rot && P.rot > 0) did = safe("Rotation shake", function () { return bake(rot, ts, function (v, j) { return v + rt[j]; }, hold); }) || did;
        if (sc && (P.zoom > 0 || fit > 1)) {
            did = safe("Zoom bounce", function () {
                return bake(sc, ts, function (v, j) { var o = arr(v), m; for (m = 0; m < o.length; m++) o[m] = o[m] * zm[j] * (1 + (fit - 1) * Math.max(0, Math.min(1, ev[j]))); return o; }, hold);
            }) || did;
        }
        if (P.skew > 0) {
            var kf = addFx(L, FXT, "Skew Shake");
            if (kf) {
                var skp = pick(kf, ["Skew"]);
                setp(kf, ["Skew Axis"], P.x >= P.y ? 0 : 90);
                if (!skp) note("Skew property not found on the Transform effect");
                else did = safe("Skew shake", function () { return keyArr(skp, ts, sk, hold); }) || did;
            }
        }
        did = fxStack(comp, L, P, ts, ev, dx, dy, t0) || did;
        if (P.rgb > 0) did = rgbSplit(comp, L, P, ts, ev) || did;
        if (!did && !P.flash && !P.mir) note("Nothing was keyframed on layer '" + L.name + "'");
        return true;
    }
    // shake on an adjustment layer: Transform effect (position / rotation / scale / skew) + warps, shakes every layer underneath.
    // returns { L, ts, ev } or null when the Transform effect is unavailable
    function shakeAdj(comp, P, t0) {
        var fd = comp.frameDuration, T = shakeTimes(comp, P, t0), ts = T.ts, W = comp.width, H = comp.height, hold = P.q > 0, did = false, i;
        if (ts.length < 2) { note("The playhead is too close to the end of the comp for a shake"); return null; }
        var L = comp.layers.addSolid([1, 1, 1], "SC " + (P.name || "Shake"), W, H, comp.pixelAspect, comp.duration);
        L.adjustmentLayer = true; L.startTime = 0; L.inPoint = ts[0]; L.outPoint = Math.min(comp.duration, ts[ts.length - 1] + fd);
        L.moveToBeginning();
        if (P.mir) mirrorFx(L);
        var tf = addFx(L, FXT, "Shake Transform");
        if (!tf) { try { L.remove(); } catch (e0) {} return null; }
        setp(tf, ["Uniform Scale"], 1);
        if (P.skew > 0) setp(tf, ["Skew Axis"], P.x >= P.y ? 0 : 90);
        var pP = pick(tf, ["Position"]), pS = pick(tf, ["Scale", "Scale Height"]), pR = pick(tf, ["Rotation"]), pK = pick(tf, ["Skew"]);
        if (pP && P.amp > 0 && (P.x > 0 || P.y > 0)) did = safe("Shake position", function () { var v = []; for (i = 0; i < ts.length; i++) v.push([W / 2 + T.dx[i], H / 2 + T.dy[i]]); return keyArr(pP, ts, v, hold); }) || did;
        if (pR && P.rot > 0) did = safe("Shake rotation", function () { return keyArr(pR, ts, T.rt, hold); }) || did;
        if (pS && (P.zoom > 0 || T.fit > 100)) did = safe("Shake zoom", function () { var v = []; for (i = 0; i < ts.length; i++) v.push(T.zm[i] * 100 * (1 + (T.fit / 100 - 1) * Math.max(0, Math.min(1, T.ev[i])))); return keyArr(pS, ts, v, hold); }) || did;
        if (pK && P.skew > 0) did = safe("Shake skew", function () { return keyArr(pK, ts, T.sk, hold); }) || did;
        did = fxStack(comp, L, P, ts, T.ev, T.dx, T.dy, t0) || did;
        if (!did) note("Nothing was keyframed by '" + (P.name || "Shake") + "'");
        return { L: L, ts: ts, ev: T.ev };
    }
    function applyShake(comp, P, t) {
        var t0 = (t === undefined) ? comp.time : t, sel = comp.selectedLayers, i, n = 0, A, L, seen = {}, tt, key;
        // default: every shake starts exactly at the in-point of each selected clip
        if (t === undefined && START_MODE == "clip" && sel.length) {
            for (i = 0; i < sel.length; i++) {
                tt = sel[i].inPoint; key = String(Math.round(tt * 1000));
                if (P.target == "layers") { if (shakeLayer(comp, sel[i], P, tt)) n++; continue; }
                if (seen[key]) continue;
                seen[key] = 1;
                A = shakeAdj(comp, P, tt);
                if (A) { n++; if (P.rgb > 0) rgbSplit(comp, sel[i], P, A.ts, A.ev); }
                else { note("The Transform effect is not available, so the shake was keyframed on the selected layers instead"); if (shakeLayer(comp, sel[i], P, tt)) n++; }
            }
            return n;
        }
        if (P.target != "layers") {
            A = shakeAdj(comp, P, t0);
            if (A) {
                if (P.rgb > 0) {
                    if (!sel.length) note("RGB Split needs a selected clip (it duplicates the layer), so only the shake was added");
                    else for (i = 0; i < sel.length; i++) rgbSplit(comp, sel[i], P, A.ts, A.ev);
                }
                return 1;
            }
            note("The Transform effect is not available, so the shake was keyframed on the selected layers instead");
            if (!sel.length) { note("Select a layer to shake"); return 0; }
        }
        for (i = 0; i < sel.length; i++) { if (shakeLayer(comp, sel[i], P, t0)) n++; }
        return n;
    }
    function markerTimes(comp) {
        var o = [], m, i;
        try { m = comp.markerProperty; for (i = 1; i <= m.numKeys; i++) o.push(m.keyTime(i)); } catch (e) { note("Comp markers are not available here"); }
        if (!o.length) note("The comp has no markers. Add markers at the beats first (press * on the numpad).");
        return o;
    }
    function cutTimes(comp) {
        var s = comp.selectedLayers, a = [], o = [], i;
        for (i = 0; i < s.length; i++) a.push(s[i].inPoint);
        a.sort(function (x, y) { return x - y; });
        for (i = 1; i < a.length; i++) if (a[i] - a[i - 1] > comp.frameDuration * 0.5 && (!o.length || a[i] - o[o.length - 1] > comp.frameDuration * 0.5)) o.push(a[i]);
        if (!o.length) note("Select at least two clips that are back to back, then run it again");
        return o;
    }
    // custom transition from the Builder tab
    function buildCustomT(o) {
        var D = o.dir >= 0 ? DIRS[o.dir] : null, dv = D ? dvec(D, o.dist / 100) : null, whipS = o.style != "pop";
        var T = { n: "Custom " + (whipS ? "Whip" : "Pop"), c: "Custom", d: o.dur, sty: "expo", bk: "n", mir: o.mir ? 1 : 0, ww: 130 };
        function trk(v) { return whipS ? [[0, 0], [0.5, -v, 1], [0.5, v], [1, 0]] : [[0, 0], [0.5, v], [1, 0]]; }
        function one(v) { return [[0, 0], [0.5, v], [1, 0]]; }
        if (dv) { T.p = whipS ? [[0, 0, 0], [0.5, -dv[0], -dv[1], 1], [0.5, dv[0], dv[1]], [1, 0, 0]] : [[0, 0, 0], [0.5, dv[0], dv[1]], [1, 0, 0]]; T.bk = "d"; }
        if (o.zoom != 100) { T.s = whipS ? [[0, 100], [0.5, o.zoom, 1], [0.5, o.zoom], [1, 100]] : [[0, 100], [0.5, o.zoom], [1, 100]]; if (!dv) T.bk = "z"; }
        if (o.rot) { T.r = trk(o.rot); if (!dv && o.zoom == 100) T.bk = "s"; }
        if (o.skew) { T.k = trk(o.skew); T.ka = D && D[1] === 0 ? 90 : 0; }
        if (o.flash > 0) T.x = one(o.flash);
        if (o.wave > 0) T.w = one(o.wave);
        if (o.fe > 0) T.fe = one(o.fe);
        if (o.tb > 0) T.tb = one(o.tb);
        if (!(T.p || T.s || T.r || T.k || T.x || T.w || T.fe || T.tb)) return null;
        return T;
    }

    // ================= TRANSITIONS =================
    function frames(list, N) {
        var o = [], prev = -1, i, f;
        for (i = 0; i < list.length; i++) { f = Math.round(list[i][0] * N); if (f <= prev) f = prev + 1; o.push(f); prev = f; }
        return o;
    }
    function evalTrack(list, fis, dim, hi, k, Z) {
        var n = list.length, i = 0, a, b, u, cv, w, o = [], j;
        while (i + 1 < n && fis[i + 1] <= k) i++;
        a = list[i];
        if (i >= n - 1 || a[hi] || k <= fis[i]) { for (j = 0; j < dim; j++) o.push(a[1 + j]); return o; }
        b = list[i + 1];
        u = (k - fis[i]) / (fis[i + 1] - fis[i]);
        cv = b[hi] ? Z.i : ((i > 0 && list[i - 1][hi]) ? Z.o : Z.m);
        w = bez(cv, u);
        for (j = 0; j < dim; j++) o.push(a[1 + j] + (b[1 + j] - a[1 + j]) * w);
        return o;
    }
    function zOf(T, ez, cv) { return (ez == "custom" && cv) ? { i: cv, o: cv, m: cv } : (STY[(ez && ez != "auto") ? ez : (T.sty || "smooth")] || STY.smooth); }
    function clamp01(x) { return x < 0 ? 0 : (x > 1 ? 1 : x); }
    // samples every track of transition T once per frame along its bezier speed curves.
    // cv = custom bezier [x1,y1,x2,y2] (used when ez == "custom"), amp = intensity multiplier, jig = extra wave-warp height (px)
    function tSample(T, fd, durMul, ez, cv, amp, jig) {
        var dur = T.d * durMul, N = Math.max(4, Math.round(dur / fd)), Z = zOf(T, ez, cv);
        var tr = [["p", 2, 3, "P"], ["s", 1, 2, "S"], ["r", 1, 2, "R"], ["k", 1, 2, "K"], ["x", 1, 2, "X"], ["bp", 1, 2, "B"], ["w", 1, 2, "W"], ["fe", 1, 2, "FE"], ["tb", 1, 2, "TB"]];
        var R = { N: N, P: [], S: [], R: [], K: [], X: [], B: [], W: [], FE: [], TB: [] }, F = [], j, k, mxf = N, a;
        for (j = 0; j < tr.length; j++) { F[j] = T[tr[j][0]] ? frames(T[tr[j][0]], N) : null; if (F[j]) mxf = Math.max(mxf, F[j][F[j].length - 1]); }
        R.N = mxf;
        for (j = 0; j < tr.length; j++) if (F[j]) for (k = 0; k <= mxf; k++) R[tr[j][3]].push(evalTrack(T[tr[j][0]], F[j], tr[j][1], tr[j][2], k, Z));
        a = amp || 1;
        if (a != 1) {
            for (k = 0; k < R.P.length; k++) R.P[k] = [R.P[k][0] * a, R.P[k][1] * a];
            for (k = 0; k < R.S.length; k++) R.S[k] = [100 + (R.S[k][0] - 100) * a];
            for (k = 0; k < R.R.length; k++) R.R[k] = [R.R[k][0] * a];
            for (k = 0; k < R.K.length; k++) R.K[k] = [R.K[k][0] * a];
            for (k = 0; k < R.X.length; k++) R.X[k] = [R.X[k][0] * a];
            for (k = 0; k < R.B.length; k++) R.B[k] = [R.B[k][0] * a];
            for (k = 0; k < R.W.length; k++) R.W[k] = [R.W[k][0] * a];
        }
        if (jig > 0 && !R.W.length) for (k = 0; k <= mxf; k++) R.W.push([Math.sin(PI * k / mxf) * jig]);
        return R;
    }
    var NEON_C = [0, 0.96, 0.83], NEON_M = [1, 0, 0.5], NEON_D = [0.03, 0.03, 0.08], NEON_W = [1, 1, 1];
    // procedural line / shape wipe: coloured layers cover the frame around the cut, then clear. A Glow adjustment layer sits on top.
    function makeWipe(comp, T, O) {
        var fd = comp.frameDuration, dur = T.d * O.dur, NT = Math.max(6, Math.round(dur / fd)), W = comp.width, H = comp.height, cx = W / 2, cy = H / 2;
        var Z = zOf(T, O.ez, O.cv), st = Math.max(0, comp.time - NT * fd / 2), ts = [], k, i, j, nm = "SC~" + T.n + " ", shapeFail = false;
        if (st + NT * fd > comp.duration) st = Math.max(0, comp.duration - NT * fd);
        for (k = 0; k <= NT; k++) ts.push(st + k * fd);
        function part(tag, w, h, col, a, b) {
            var L = comp.layers.addSolid(col, nm + tag, Math.max(2, Math.round(w)), Math.max(2, Math.round(h)), comp.pixelAspect, comp.duration);
            L.startTime = 0; L.inPoint = st + a * fd; L.outPoint = st + (b + 1) * fd;
            return L;
        }
        function key(L, id, fn) {
            var p = L.property("ADBE Transform Group").property(id), v = [];
            for (var q = 0; q <= NT; q++) v.push(fn(q / NT));
            return safe("Wipe keyframes", function () { return keyArr(p, ts, v); });
        }
        function stat(L, id, v) { try { L.property("ADBE Transform Group").property(id).setValue(v); } catch (e) {} }
        function ease(u) { return bez(Z.m, clamp01(u)); }
        function lines(n, u0, u1) {
            var cols = [NEON_W, NEON_C, NEON_M, NEON_W], q, a, len, th, r0, L;
            for (q = 0; q < n; q++) {
                a = q * 360 / n + hsh(q, 7) * 6; len = 380 + 420 * Math.abs(hsh(q, 3)); th = 3 + 7 * Math.abs(hsh(q, 5)); r0 = 80 + 380 * Math.abs(hsh(q, 9));
                L = part("line" + q, len, th, cols[q % 4], 0, NT);
                stat(L, "ADBE Rotate Z", a);
                (function (L, a, r0) {
                    var ca = Math.cos(a * PI / 180), sa = Math.sin(a * PI / 180);
                    key(L, "ADBE Position", function (u) { var r = r0 + 1700 * ease((u - u0) / (u1 - u0)); return [cx + ca * r, cy + sa * r]; });
                    key(L, "ADBE Opacity", function (u) { return 100 * clamp01((u - u0) / 0.1) * (1 - clamp01((u - (u1 - 0.25)) / 0.25)); });
                })(L, a, r0);
            }
        }
        function slash(ang, d) {
            var ca = Math.cos(ang * PI / 180), sa = Math.sin(ang * PI / 180), specs = [["core", 1100, 7, NEON_W, 100], ["glow", 1100, 26, NEON_C, 60], ["mag", 1300, 54, NEON_M, 30]], q, L, tp = d + 0.22;
            for (q = 0; q < 3; q++) {
                L = part("slash" + specs[q][0], specs[q][1], specs[q][2], specs[q][3], 0, NT);
                stat(L, "ADBE Rotate Z", ang);
                (function (L, op) {
                    key(L, "ADBE Position", function (u) { var s = -1900 + 3800 * ease((u - d) / 0.45); return [cx + ca * s, cy + sa * s]; });
                    key(L, "ADBE Opacity", function (u) { return u < d ? 0 : op; });
                })(L, specs[q][4]);
            }
            for (q = 0; q < 2; q++) {
                L = part("scar" + q, W * 2.6, q ? 26 : 6, q ? NEON_C : NEON_W, 0, NT);
                stat(L, "ADBE Rotate Z", ang); stat(L, "ADBE Position", [cx, cy]);
                (function (L, mx) { key(L, "ADBE Opacity", function (u) { return u < tp ? 0 : mx * (1 - clamp01((u - tp) / 0.3)); }); })(L, q ? 50 : 100);
            }
        }
        function flash() {
            var L = part("flash", W, H, NEON_W, 0, NT);
            key(L, "ADBE Opacity", function (u) { return 90 * Math.max(0, 1 - Math.abs(u - 0.5) / 0.12); });
        }
        function cover(d, g, h) { return clamp01((g - d) / 0.22) * (1 - clamp01((g - 0.54 - d) / 0.22)) * h; }
        function grid(gx, gy, dia) {
            var cw = W / gx, ch = H / gy, ix, iy, d, sq, rim = 12, mx = Math.max(gx + gy - 2, 1), A, B, px, py;
            for (iy = 0; iy < gy; iy++) for (ix = 0; ix < gx; ix++) {
                d = ((ix + iy) / mx) * 0.24; px = cx - W / 2 + cw * (ix + 0.5); py = cy - H / 2 + ch * (iy + 0.5);
                if (dia) { sq = (cw + ch) / 1.35; A = part("dA" + ix + "_" + iy, sq, sq, NEON_C, 0, NT); B = part("dB" + ix + "_" + iy, sq - rim * 2, sq - rim * 2, NEON_D, 0, NT); stat(A, "ADBE Rotate Z", 45); stat(B, "ADBE Rotate Z", 45); }
                else { A = part("cA" + ix + "_" + iy, cw + 2, ch + 2, NEON_C, 0, NT); B = part("cB" + ix + "_" + iy, Math.max(2, cw + 2 - rim * 2), Math.max(2, ch + 2 - rim * 2), NEON_D, 0, NT); }
                stat(A, "ADBE Position", [px, py]); stat(B, "ADBE Position", [px, py]);
                (function (A, B, d) {
                    var f = function (u) { var s = cover(d, u, 100); return [s, s]; };
                    key(A, "ADBE Scale", f); key(B, "ADBE Scale", function (u) { var s = cover(d + 0.03, u, 100); return [s, s]; });
                })(A, B, d);
            }
        }
        function shp(kind, size, fill, stroke, sw, tag, x, y, rot) {
            var L, g, c, s, f, so;
            try {
                L = comp.layers.addShape(); L.name = nm + tag; L.startTime = 0; L.inPoint = st; L.outPoint = st + (NT + 1) * fd;
                g = L.property("ADBE Root Vectors Group").addProperty("ADBE Vector Group"); c = g.property("ADBE Vectors Group");
                if (kind == "ellipse") { s = c.addProperty("ADBE Vector Shape - Ellipse"); s.property("ADBE Vector Ellipse Size").setValue([size, size]); }
                else { s = c.addProperty("ADBE Vector Shape - Star"); s.property("ADBE Vector Star Type").setValue(2); s.property("ADBE Vector Star Points").setValue(3); s.property("ADBE Vector Star Outer Radius").setValue(size / 2); try { s.property("ADBE Vector Star Rotation").setValue(-90); } catch (er) {} }
                f = c.addProperty("ADBE Vector Graphic - Fill"); f.property("ADBE Vector Fill Color").setValue(fill);
                if (stroke) { so = c.addProperty("ADBE Vector Graphic - Stroke"); so.property("ADBE Vector Stroke Color").setValue(stroke); so.property("ADBE Vector Stroke Width").setValue(sw); }
                stat(L, "ADBE Anchor Point", [0, 0]); stat(L, "ADBE Position", [x, y]); if (rot) stat(L, "ADBE Rotate Z", rot);
                return L;
            } catch (e) { shapeFail = true; return null; }
        }
        function iris() {
            var diag = Math.sqrt(W * W + H * H), spec = [[NEON_M, 0], [NEON_C, 0.04], [NEON_D, 0.08]], q, L, mxs = diag / 1000 * 100 * 1.1;
            for (q = 0; q < 3; q++) {
                L = shp("ellipse", 1000, spec[q][0], null, 0, "iris" + q, cx, cy, 0);
                if (!L) return;
                (function (L, d) { key(L, "ADBE Scale", function (u) { var s = cover(d, u, mxs); return [s, s]; }); })(L, spec[q][1]);
            }
        }
        function tri() {
            var gx = 4, gy = 3, cw = W / gx, ch = H / gy, ix, iy, L, d, mx = gx + gy - 2;
            for (iy = 0; iy < gy; iy++) for (ix = 0; ix < gx; ix++) {
                d = ((ix + iy) / mx) * 0.24;
                L = shp("tri", 760, NEON_D, NEON_C, 10, "tri" + ix + "_" + iy, cw * (ix + 0.5), ch * (iy + 0.5), (ix + iy) % 2 ? 180 : 0);
                if (!L) return;
                (function (L, d) { key(L, "ADBE Scale", function (u) { var s = cover(d, u, 100); return [s, s]; }); })(L, d);
            }
        }
        function impact(pat) {
            var m = pat.length, f0 = Math.max(0, Math.floor(NT / 2 - m / 2)), q, ch, L;
            for (q = 0; q < m; q++) {
                ch = pat.charAt(q);
                if (ch == "I") {
                    L = comp.layers.addSolid(NEON_W, nm + "invert", W, H, comp.pixelAspect, comp.duration);
                    L.adjustmentLayer = true; L.startTime = 0; L.inPoint = st + (f0 + q) * fd; L.outPoint = st + (f0 + q + 1) * fd;
                    addFx(L, ["ADBE Invert"], "Invert");
                } else part("imp" + q, W, H, ch == "W" ? NEON_W : [0, 0, 0], f0 + q, f0 + q);
            }
        }
        if (T.gx) grid(T.gx, T.gy, T.dia);
        if (T.iris) { iris(); if (shapeFail) { note("Shape layers are not available here, so diamond cells were used for this wipe"); grid(6, 4, 1); } }
        if (T.tri) { tri(); if (shapeFail) { note("Shape layers are not available here, so diamond cells were used for this wipe"); grid(6, 4, 1); } }
        if (T.sl) for (i = 0; i < T.sl.length; i++) slash(T.sl[i][0], T.sl[i][1]);
        if (T.nl) lines(T.nl, T.imp ? 0.45 : 0.1, 0.92);
        if (T.imp) impact(T.imp);
        if (T.flash) flash();
        var G = comp.layers.addSolid([1, 1, 1], "SC " + T.n, W, H, comp.pixelAspect, comp.duration);
        G.adjustmentLayer = true; G.startTime = 0; G.inPoint = st; G.outPoint = st + (NT + 1) * fd;
        var gf = addFx(G, FXG, "Neon Glow");
        if (gf) {
            setp(gf, ["Glow Threshold"], 55); setp(gf, ["Glow Radius"], 40);
            var gi = pick(gf, ["Glow Intensity"]), gv = [];
            for (k = 0; k <= NT; k++) gv.push(1.7 * Math.sin(PI * k / NT));
            safe("Glow", function () { return keyArr(gi, ts, gv); });
        }
        G.moveToBeginning();
        return G;
    }
    function stripSlice(comp, T, O) {
        var fd = comp.frameDuration, dur = T.d * O.dur, NT = Math.max(8, Math.round(dur / fd)), W = comp.width, H = comp.height, N = Math.min(5, T.n8), ts = [], k, i, st = Math.max(0, comp.time - NT * fd / 2), masked = true, made = 0;
        if (st + NT * fd > comp.duration) st = Math.max(0, comp.duration - NT * fd);
        for (k = 0; k <= NT; k++) ts.push(st + k * fd);
        var Z = zOf(T, O.ez, O.cv), stag = 0.45, sw = (T.ax ? H : W) / N, ord = [], dl, u, c, amtPx = (T.ax ? H : W) * T.amt * (O.amp || 1) * 0.6;
        for (i = 0; i < N; i++) {
            if (T.ord == "center") dl = Math.abs(i - (N - 1) / 2) / ((N - 1) / 2);
            else if (T.ord == "edges") dl = 1 - Math.abs(i - (N - 1) / 2) / ((N - 1) / 2);
            else if (T.ord == "rand") dl = (hsh(i, 11) + 1) / 2;
            else dl = i / Math.max(1, N - 1);
            ord.push(dl);
        }
        for (i = 0; i < N; i++) {
            var L = comp.layers.addSolid([1, 1, 1], (i == 0 ? "SC " + T.n : "SC~" + T.n + " " + i), W, H, comp.pixelAspect, comp.duration);
            L.adjustmentLayer = true; L.startTime = 0; L.inPoint = st; L.outPoint = st + (NT + 1) * fd;
            L.moveToBeginning();
            // strip mask
            var okm = false;
            try {
                var mk = L.property("ADBE Mask Parade").addProperty("ADBE Mask Atom"), sh = new Shape(), a0 = i * sw, a1 = (i + 1) * sw + 1;
                sh.vertices = T.ax ? [[0, a0], [W, a0], [W, a1], [0, a1]] : [[a0, 0], [a1, 0], [a1, H], [a0, H]];
                sh.inTangents = [[0, 0], [0, 0], [0, 0], [0, 0]]; sh.outTangents = [[0, 0], [0, 0], [0, 0], [0, 0]]; sh.closed = true;
                mk.property("ADBE Mask Shape").setValue(sh);
                okm = true;
            } catch (em) { okm = false; }
            if (!okm) { masked = false; if (i > 0) { try { L.remove(); } catch (er) {} continue; } }
            mirrorFx(L);
            var tf = addFx(L, FXT, "Slice Transform");
            if (!tf) { try { L.remove(); } catch (e0) {} continue; }
            made++;
            var pP = pick(tf, ["Position"]), pR = pick(tf, ["Rotation"]), pS = pick(tf, ["Scale", "Scale Height"]), sg = (T.zig && i % 2) ? -1 : 1, pv = [], rv = [], sv = [], bv = [];
            setp(tf, ["Uniform Scale"], 1);
            for (k = 0; k <= NT; k++) {
                u = clamp01((k / NT - ord[i] * stag) / (1 - stag));
                c = Math.sin(PI * bez(Z.m, u));                      // 0 -> 1 -> 0 pulse, so every strip returns home
                if (T.hit) c = c > 0.5 ? 1 : 0;
                pv.push(T.ax ? [W / 2 + sg * amtPx * c, H / 2] : [W / 2, H / 2 + sg * amtPx * c]);
                rv.push((T.rot || 0) * sg * c); sv.push(100 + 22 * c); bv.push(Math.abs(c));
            }
            if (pP) safe("Slice position", function () { return keyArr(pP, ts, pv); });
            if (pR && T.rot) safe("Slice rotation", function () { return keyArr(pR, ts, rv); });
            if (pS) safe("Slice scale", function () { return keyArr(pS, ts, sv); });
            var bl = addFx(L, FXD, "Slice Blur");
            if (bl) { var bvv = [], q2; for (q2 = 0; q2 < bv.length; q2++) bvv.push(bv[q2] * 40); setp(bl, ["Direction", "Blur Direction"], T.ax ? 90 : 0); safe("Slice blur", function () { return keyArr(pick(bl, ["Blur Length"]), ts, bvv); }); }
        }
        if (!masked) note("Layer masks are not available here, so each slice transforms the whole frame instead of a strip");
        return made > 0;
    }
    function timeSliceReal(comp, T, O, sel) {
        var fd = comp.frameDuration, dur = T.d * O.dur, NT = Math.max(8, Math.round(dur / fd)), W = comp.width, H = comp.height, st = Math.max(0, comp.time - dur / 2), ts = [], k, i, vals = [], map, rp, ps, ramp, post, td, did = 0, x0, y0, x1, y1, c;
        if (st + NT * fd > comp.duration) st = Math.max(0, comp.duration - NT * fd);
        for (k = 0; k <= NT; k++) ts.push(st + k * fd);
        map = comp.layers.addSolid([0.5, 0.5, 0.5], "SC~" + T.n + " map", W, H, comp.pixelAspect, comp.duration);
        ramp = addFx(map, ["ADBE Ramp"], "Slice Ramp");
        if (!ramp) { try { map.remove(); } catch (e0) {} return false; }
        x0 = T.ang == "h" ? W / 2 : (T.ang == "d" ? 0 : (T.ang == "r" ? W / 2 : 0)); y0 = T.ang == "h" ? 0 : (T.ang == "d" ? 0 : (T.ang == "r" ? H / 2 : H / 2));
        x1 = T.ang == "h" ? W / 2 : (T.ang == "d" ? W : (T.ang == "r" ? W : W)); y1 = T.ang == "h" ? H : (T.ang == "d" ? H : (T.ang == "r" ? H / 2 : H / 2));
        setp(ramp, ["Start of Ramp"], [x0, y0]); setp(ramp, ["End of Ramp"], [x1, y1]);
        setp(ramp, ["Start Color"], T.rev ? [1, 1, 1, 1] : [0, 0, 0, 1]); setp(ramp, ["End Color"], T.rev ? [0, 0, 0, 1] : [1, 1, 1, 1]);
        setp(ramp, ["Ramp Shape"], T.ang == "r" ? 2 : 1);
        post = addFx(map, ["ADBE Posterize"], "Slice Bands");
        if (post) setp(post, ["Level"], T.bands);
        try { map.enabled = false; } catch (e1) {}
        for (k = 0; k <= NT; k++) { c = Math.sin(PI * (k / NT)); vals.push(T.D * (O.amp || 1) * Math.pow(c, 0.7)); }
        for (i = 0; i < sel.length; i++) {
            if (sel[i] === map) continue;
            td = addFx(sel[i], ["ADBE Time Displacement", "Time Displacement"], "Time Slice");
            if (!td) continue;
            ps = pick(td, ["Max Displacement Time", "Max Displacement Time (sec)"]);
            rp = pick(td, ["Time Displacement Layer", "Map Layer"]);
            try { rp.setValue(map.index); } catch (e2) { note("Could not link the slice map layer to Time Displacement"); }
            setp(td, ["Time Resolution (fps)", "Time Resolution"], Math.round(1 / fd));
            if (ps && safe("Time slice", function () { return keyArr(ps, ts, vals); })) did++;
        }
        if (!did) { try { map.remove(); } catch (e3) {} return false; }
        return true;
    }
    function makeSlice(comp, T, O) {
        var sel = comp.selectedLayers, i, list = [];
        if (T.td && sel.length) { for (i = 0; i < sel.length; i++) list.push(sel[i]); if (timeSliceReal(comp, T, O, list)) return true; note("Time Displacement or Gradient Ramp is not available, so a 5-strip mask version was used"); }
        else if (T.td) note("Select the clip you want to time-slice first - used a 5-strip mask version instead");
        return stripSlice(comp, T, O);
    }
    function makeTrans(comp, T, O) {
        if (T.slice) return makeSlice(comp, T, O);
        if (T.wipe) return makeWipe(comp, T, O);
        var fd = comp.frameDuration, R = tSample(T, fd, O.dur, O.ez, O.cv, O.amp, O.jig), NT = R.N, dur = NT * fd, t0 = comp.time, W = comp.width, H = comp.height, k, ts = [];
        var st = Math.max(0, t0 - dur / 2);
        if (st + dur > comp.duration) st = Math.max(0, comp.duration - dur);
        for (k = 0; k <= NT; k++) ts.push(st + k * fd);
        var L = comp.layers.addSolid([1, 1, 1], "SC " + T.n, W, H, comp.pixelAspect, comp.duration);
        L.adjustmentLayer = true;
        L.startTime = 0;
        L.inPoint = st;
        L.outPoint = st + dur + fd;
        L.moveToBeginning();

        if ((O.mir || T.mir) && (T.p || T.s || T.r || T.k || R.W.length || R.FE.length || R.TB.length)) {
            var mt = addFx(L, FXM, "Mirror Edges");
            if (mt) { setp(mt, ["Mirror Edges"], 1); setp(mt, ["Output Width"], 150); setp(mt, ["Output Height"], 150); }
        }
        if (T.p || T.s || T.r || T.k) {
            var done = { p: !T.p, s: !T.s, r: !T.r, k: !T.k };
            var tf = addFx(L, FXT, "Transform");
            if (tf) {
                setp(tf, ["Uniform Scale"], 1);
                if (T.k) setp(tf, ["Skew Axis"], T.ka || 0);
                var pP = pick(tf, ["Position"]), pS = pick(tf, ["Scale", "Scale Height"]), pR = pick(tf, ["Rotation"]), pK = pick(tf, ["Skew"]);
                if (T.p && pP) done.p = safe("Transform position", function () { var v = [], i; for (i = 0; i <= NT; i++) v.push([W / 2 + R.P[i][0] * W, H / 2 + R.P[i][1] * H]); return keyArr(pP, ts, v); });
                if (T.s && pS) done.s = safe("Transform scale", function () { var v = [], i; for (i = 0; i <= NT; i++) v.push(R.S[i][0]); return keyArr(pS, ts, v); });
                if (T.r && pR) done.r = safe("Transform rotation", function () { var v = [], i; for (i = 0; i <= NT; i++) v.push(R.R[i][0]); return keyArr(pR, ts, v); });
                if (T.k && pK) done.k = safe("Transform skew", function () { var v = [], i; for (i = 0; i <= NT; i++) v.push(R.K[i][0]); return keyArr(pK, ts, v); });
            }
            if (!(done.p && done.s && done.r)) {
                // fallback: keyframe the layers underneath directly
                var li, c, tg, cnt = 0;
                for (li = 1; li <= comp.numLayers; li++) {
                    c = comp.layer(li);
                    if (c === L || c.adjustmentLayer || String(c.name).indexOf("SC ") === 0 || String(c.name).indexOf("SC~") === 0) continue;
                    if (c.outPoint <= st || c.inPoint >= st + dur) continue;
                    tg = c.property("ADBE Transform Group"); if (!tg) continue;
                    cnt++;
                    (function (tg, nm) {
                        var q = tg.property("ADBE Position"), s2 = tg.property("ADBE Scale"), r2 = tg.property("ADBE Rotate Z");
                        if (!done.p && q && !q.dimensionsSeparated) safe(nm + " position", function () { return bake(q, ts, function (v, i) { var o = arr(v); o[0] += R.P[i][0] * W; o[1] += R.P[i][1] * H; return o; }, false); });
                        if (!done.s && s2) safe(nm + " scale", function () { return bake(s2, ts, function (v, i) { var o = arr(v), j; for (j = 0; j < o.length; j++) o[j] = o[j] * R.S[i][0] / 100; return o; }, false); });
                        if (!done.r && r2) safe(nm + " rotation", function () { return bake(r2, ts, function (v, i) { return v + R.R[i][0]; }, false); });
                    })(tg, c.name);
                }
                note("Transform effect did not work here, so the move was keyframed directly on " + cnt + " layer(s) under the transition");
            }
            if (!done.k) note("Skew needs the Transform effect, which is not available here, so the skew part was skipped");
        }
        function col(a) { var v = [], i; for (i = 0; i <= NT; i++) v.push(a[i][0]); return v; }
        if (R.W.length) {
            var wf = addFx(L, FXW, "Wave Warp");
            if (wf) {
                setp(wf, ["Wave Type"], 1); setp(wf, ["Wave Width"], T.ww || 130); setp(wf, ["Wave Speed"], 0); setp(wf, ["Direction"], T.wa || 0);
                safe("Wave height", function () { return keyArr(pick(wf, ["Wave Height"]), ts, col(R.W)); });
                var wph = pick(wf, ["Phase"]), phv = [];
                for (k = 0; k <= NT; k++) phv.push(k * 40);
                if (wph) safe("Wave phase", function () { return keyArr(wph, ts, phv); });
            }
        }
        if (R.TB.length) {
            var tbf = addFx(L, FXTB, "Turbulent Displace");
            if (tbf) { setp(tbf, ["Size"], 60); safe("Turbulence", function () { return keyArr(pick(tbf, ["Amount"]), ts, col(R.TB)); }); }
        }
        if (R.FE.length) fisheyeFx(L, ts, col(R.FE));
        addBlur(L, blurSeries(T, R, W, H, O.blur), ts, T.bk == "d" ? "Motion Blur" : (T.bk == "z" ? "Zoom Blur" : (T.bk == "s" ? "Spin Blur" : "Blur")));
        if (T.x) {
            var xf = addFx(L, FXE, "Exposure");
            if (xf) {
                var xp = pick(xf, ["Exposure"]);
                safe("Exposure", function () { var v = [], i; for (i = 0; i <= NT; i++) v.push(R.X[i][0]); return keyArr(xp, ts, v); });
            }
        }
        return L;
    }
    function wipePreview(T) {
        var a = [], b = [], n = 30, k, u;
        for (k = 0; k <= n; k++) { u = k / n; a.push(Math.sin(PI * u) * 2 - 1); b.push(clamp01((u - 0.15) / 0.3) * (1 - clamp01((u - 0.55) / 0.3)) * 2 - 1); }
        return [a, b];
    }
    // preview curves (normalised -1..1) for the graphs
    function norm(a) { var m = maxAbs(a), o = [], i; for (i = 0; i < a.length; i++) o.push(m > 0 ? a[i] / m : 0); return o; }
    function trPreview(T, O) {
        if (T.wipe) return wipePreview(T);
        var R = tSample(T, 1 / 30, O.dur, O.ez, O.cv, O.amp, O.jig), main = [], i, a, b, B;
        if (R.P.length) {
            a = []; b = [];
            for (i = 0; i < R.P.length; i++) { a.push(R.P[i][0]); b.push(R.P[i][1]); }
            main = norm(maxAbs(a) >= maxAbs(b) ? a : b);
        } else if (R.S.length) { a = []; for (i = 0; i < R.S.length; i++) a.push(R.S[i][0] - 100); main = norm(a); }
        else if (R.R.length) { a = []; for (i = 0; i < R.R.length; i++) a.push(R.R[i][0]); main = norm(a); }
        else if (R.X.length) { a = []; for (i = 0; i < R.X.length; i++) a.push(R.X[i][0]); main = norm(a); }
        else if (R.K.length) { a = []; for (i = 0; i < R.K.length; i++) a.push(R.K[i][0]); main = norm(a); }
        B = blurSeries(T, R, 1920, 1080, O.blur);
        return [main, norm(B.v)];
    }
    function shPreview(P) {
        var S = shakeSeries(P, 1 / 30), m = Math.max(maxAbs(S.dx), maxAbs(S.dy), 0.0001), a = [], b = [], i;
        for (i = 0; i < S.dx.length; i++) { a.push(S.dx[i] / m); b.push(S.dy[i] / m); }
        if (m <= 0.0001) { a = norm(S.rot); b = norm(S.sk); }
        return [a, b];
    }

    // ================= DIAGNOSTICS =================
    function diagnostics() {
        var out = [], c = app.project ? app.project.activeItem : null, L, i, j, k, f, names, tests, tg, p, r;
        out.push("ShakeCraft diagnostics");
        try { out.push("app.version: " + app.version); } catch (e0) {}
        if (!(c instanceof CompItem)) { showReport("Open a composition first, then run Diagnostics."); return; }
        app.beginUndoGroup("ShakeCraft Diagnostics");
        try {
            L = c.layers.addSolid([0, 0, 0], "SC_DIAG", c.width, c.height, c.pixelAspect, 1);
            tg = L.property("ADBE Transform Group");
            out.push("Transform group: " + (tg ? "ok" : "MISSING"));
            if (tg) {
                names = ["ADBE Position", "ADBE Rotate Z", "ADBE Scale"];
                for (i = 0; i < names.length; i++) out.push("  " + names[i] + ": " + (tg.property(names[i]) ? "ok" : "MISSING"));
                p = tg.property("ADBE Position");
                if (p) {
                    try {
                        p.setValueAtTime(0, [100, 100]); p.setValueAtTime(0.5, [300, 100]);
                        r = p.valueAtTime(0.25, false);
                        out.push("  keyframe test: numKeys=" + p.numKeys + ", value at 0.25s=" + (isVec(r) ? r[0] : r) + " (expect ~200)");
                    } catch (e1) { out.push("  keyframe test FAILED: " + e1.toString()); }
                }
            }
            tests = [["Transform", FXT], ["Box Blur", FXB], ["Directional Blur", FXD], ["Radial Blur", FXR], ["Exposure", FXE], ["Motion Tile", FXM], ["Wave Warp", FXW], ["Turbulent Displace", FXTB], ["Optics Compensation", FXO], ["Glow", FXG], ["Channel Mixer", FXC]];
            for (i = 0; i < tests.length; i++) {
                f = null;
                for (j = 0; j < tests[i][1].length && !f; j++) {
                    try { f = L.property("ADBE Effect Parade").addProperty(tests[i][1][j]); } catch (e2) { f = null; }
                    out.push(tests[i][0] + " <- '" + tests[i][1][j] + "': " + (f ? "OK" : "fail"));
                }
                if (f) {
                    try {
                        for (k = 1; k <= f.numProperties; k++) { p = f.property(k); out.push("     " + p.name + " [" + p.matchName + "]"); }
                    } catch (e3) { out.push("     (could not list properties)"); }
                    if (tests[i][0] == "Exposure") {
                        try {
                            p = f.property("Exposure"); p.setValueAtTime(0, 0); p.setValueAtTime(0.5, 4);
                            r = p.valueAtTime(0.25, false);
                            out.push("     effect keyframe test: numKeys=" + p.numKeys + ", value at 0.25s=" + r + " (expect ~2)");
                        } catch (e4) { out.push("     effect keyframe test FAILED: " + e4.toString()); }
                    }
                }
            }
            try { var SH = c.layers.addShape(); out.push("Shape layers: ok"); SH.remove(); } catch (e6) { out.push("Shape layers: NOT available (iris/triangle wipes fall back to diamonds)"); }
            try { out.push("Layer duplicate: " + (typeof L.duplicate == "function" ? "ok" : "MISSING") + " | Add blend mode: " + (typeof BlendingMode != "undefined" && BlendingMode.ADD !== undefined ? "ok" : "MISSING")); } catch (e7) {}
            try { L.remove(); } catch (e5) { out.push("(could not remove SC_DIAG layer; delete it manually)"); }
        } catch (err) { out.push("Diagnostics error: " + err.toString()); }
        app.endUndoGroup();
        if (LOG.length) out.push("Notes from last action: " + LOG.join(" | "));
        showReport(out.join("\n"));
    }
    function showReport(text) {
        var d = new Window("dialog", "ShakeCraft Diagnostics");
        d.orientation = "column"; d.alignChildren = ["fill", "top"];
        var ed = d.add("edittext", undefined, text, { multiline: true, scrollable: true });
        ed.preferredSize = [520, 340];
        var cb = d.add("button", undefined, "Close"); cb.onClick = function () { d.close(); };
        d.show();
    }

    // ================= UI HELPERS =================
    var C_CYAN = "#00F5D4", C_MAG = "#FF007F", C_LIME = "#B6FF5C", C_TXT = "#D6E4FF", C_VOID = "#07070D";
    function lerp(a, b, t) { return a + (b - a) * t; }
    // neon gradient: cyan -> violet -> magenta
    function neon(t) {
        var a = t < 0.5 ? [0, 0.96, 0.83] : [0.55, 0.3, 1], b = t < 0.5 ? [0.55, 0.3, 1] : [1, 0, 0.5], u = t < 0.5 ? t * 2 : (t - 0.5) * 2;
        return [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u), 1];
    }
    function setFont(c, style, size) { try { c.graphics.font = ScriptUI.newFont("Arial", style, size); } catch (e) {} }
    // glossy neon strip (decoration only; harmless if custom drawing is unsupported)
    function glowStrip(par, h) {
        var g = par.add("group"); g.alignment = ["fill", "top"]; g.preferredSize = [340, h];
        g.onDraw = function () {
            try {
                var gr = this.graphics, w = this.size[0], hh = this.size[1], i, n = 48, x0, x1;
                for (i = 0; i < n; i++) {
                    x0 = w * i / n; x1 = w * (i + 1) / n + 1;
                    gr.newPath(); gr.rectPath(x0, 0, x1 - x0, hh); gr.fillPath(gr.newBrush(gr.BrushType.SOLID_COLOR, neon(i / (n - 1))));
                }
                gr.newPath(); gr.rectPath(0, 0, w, hh / 2); gr.fillPath(gr.newBrush(gr.BrushType.SOLID_COLOR, [1, 1, 1, 0.3]));
            } catch (e) {}
        };
        return g;
    }
    function section(par, text) {
        var g = par.add("group"); g.alignment = ["fill", "top"]; g.spacing = 6; g.margins = [0, 4, 0, 0];
        var t = g.add("statictext", undefined, "▌ " + text); paint(t, null, C_CYAN); setFont(t, "BOLD", 10);
        var s = glowStrip(g, 2); s.alignment = ["fill", "center"]; s.preferredSize = [10, 2];
        return g;
    }
    function addSlider(par, label, mn, mx, v, dec, cb) {
        var g = par.add("group"); g.alignment = ["fill", "top"]; g.spacing = 4;
        var l = g.add("statictext", undefined, label); l.preferredSize.width = 104; paint(l, null, C_TXT);
        var s = g.add("slider", undefined, v, mn, mx); s.preferredSize.width = 130; s.alignment = ["fill", "center"];
        var e = g.add("edittext", undefined, fmt(v, dec)); e.preferredSize.width = 52;
        s.onChanging = s.onChange = function () { e.text = fmt(s.value, dec); if (cb) cb(); };
        e.onChange = function () {
            var n = parseFloat(e.text); if (isNaN(n)) n = s.value;
            n = Math.max(mn, Math.min(mx, n)); s.value = n; e.text = fmt(n, dec); if (cb) cb();
        };
        return { get: function () { return s.value; }, set: function (v) { s.value = v; e.text = fmt(v, dec); } };
    }
    function btn(par, text, color, plain) {
        var b = par.add("button", undefined, text); b.alignment = ["fill", "top"]; b.preferredSize.height = 26;
        paint(b, color, "#FFFFFF"); setFont(b, "BOLD", 11); return b;
    }
    // glowing line graph; series = arrays of values in -1..1
    function mkGraph(par, h, c1, c2) {
        var g = par.add("group"); g.alignment = ["fill", "top"]; g.preferredSize = [320, h];
        var series = [], cols = [c1 || [0, 0.9, 1, 1], c2 || [1, 0.17, 0.84, 1]], widths = [7, 4, 2], alphas = [0.1, 0.22, 1];
        g.onDraw = function () {
            try {
                var gr = this.graphics, w = this.size[0], hh = this.size[1], i, j, k, x, y, pts, pen, c, n = 10, f;
                for (i = 0; i < n; i++) {
                    f = 1 - i / n;
                    gr.newPath(); gr.rectPath(0, hh * i / n, w, hh / n + 1);
                    gr.fillPath(gr.newBrush(gr.BrushType.SOLID_COLOR, [0.03 + 0.05 * f, 0.03 + 0.05 * f, 0.07 + 0.1 * f, 1]));
                }
                pen = gr.newPen(gr.PenType.SOLID_COLOR, [0, 0.96, 0.83, 0.08], 1);
                for (i = 1; i < 4; i++) { gr.newPath(); gr.moveTo(0, hh * i / 4); gr.lineTo(w, hh * i / 4); gr.strokePath(pen); }
                for (i = 1; i < 10; i++) { gr.newPath(); gr.moveTo(w * i / 10, 0); gr.lineTo(w * i / 10, hh); gr.strokePath(pen); }
                pen = gr.newPen(gr.PenType.SOLID_COLOR, [1, 1, 1, 0.22], 1);
                gr.newPath(); gr.moveTo(0, hh / 2); gr.lineTo(w, hh / 2); gr.strokePath(pen);
                for (j = 0; j < series.length; j++) {
                    pts = series[j]; if (!pts || pts.length < 2) continue;
                    c = cols[j % cols.length];
                    for (k = 0; k < 3; k++) {
                        pen = gr.newPen(gr.PenType.SOLID_COLOR, [c[0], c[1], c[2], alphas[k]], widths[k]);
                        gr.newPath();
                        for (i = 0; i < pts.length; i++) {
                            x = 4 + (w - 8) * i / (pts.length - 1); y = hh / 2 - pts[i] * (hh / 2 - 6);
                            if (i == 0) gr.moveTo(x, y); else gr.lineTo(x, y);
                        }
                        gr.strokePath(pen);
                    }
                }
                gr.newPath(); gr.rectPath(0, 0, w, hh * 0.45); gr.fillPath(gr.newBrush(gr.BrushType.SOLID_COLOR, [1, 1, 1, 0.05]));
                pen = gr.newPen(gr.PenType.SOLID_COLOR, [0, 0.96, 0.83, 0.55], 1);
                gr.newPath(); gr.rectPath(0, 0, w, hh); gr.strokePath(pen);
            } catch (e) {}
        };
        return { set: function (s) { series = s; try { g.notify("onDraw"); } catch (e1) {} } };
    }
    // frosted-glass card: translucent gradient, glossy top edge, neon hairline border
    function card(par, title) {
        var g = par.add("group"); g.orientation = "column"; g.alignChildren = ["fill", "top"]; g.alignment = ["fill", "top"]; g.spacing = 2; g.margins = [8, 4, 8, 5];
        g.onDraw = function () {
            try {
                var gr = this.graphics, w = this.size[0], hh = this.size[1], i, n = 14, f;
                for (i = 0; i < n; i++) {
                    f = 1 - i / n;
                    gr.newPath(); gr.rectPath(0, hh * i / n, w, hh / n + 1);
                    gr.fillPath(gr.newBrush(gr.BrushType.SOLID_COLOR, [0.05 + 0.06 * f, 0.06 + 0.07 * f, 0.11 + 0.1 * f, 1]));
                }
                gr.newPath(); gr.rectPath(0, 0, w, hh * 0.2); gr.fillPath(gr.newBrush(gr.BrushType.SOLID_COLOR, [1, 1, 1, 0.07]));
                gr.newPath(); gr.moveTo(1, 1); gr.lineTo(w - 1, 1); gr.strokePath(gr.newPen(gr.PenType.SOLID_COLOR, [1, 1, 1, 0.5], 1));
                gr.newPath(); gr.rectPath(0, 0, w, hh); gr.strokePath(gr.newPen(gr.PenType.SOLID_COLOR, [0, 0.96, 0.83, 0.3], 1));
            } catch (e) {}
        };
        var t = g.add("statictext", undefined, "\u258C " + title); paint(t, null, C_CYAN); setFont(t, "BOLD", 10);
        return g;
    }
    function listTab(tab, cats, items, nameOf, catOf, infoOf, onSel, h) {
        var cur = [], dd = null, g, cl;
        if (cats && cats.length > 1) {
            g = tab.add("group"); g.alignment = ["fill", "top"]; g.spacing = 4;
            
            dd = g.add("dropdownlist", undefined, cats); dd.selection = 0; dd.alignment = ["fill", "center"];
        }
        var g2 = g || tab.add("group"); g2.alignment = ["fill", "top"]; g2.spacing = 4;
        var se = g2.add("edittext", undefined, ""); se.alignment = ["fill", "center"]; se.preferredSize.width = 90;
        try { se.helpTip = "Search"; } catch (eh) {}
        var lb = tab.add("listbox", undefined, []); lb.alignment = ["fill", "fill"]; lb.preferredSize = [300, h || 92];
        paint(lb, "#0C0C1A", "#E6F7FF");
        var inf = tab.add("statictext", undefined, ""); inf.alignment = ["fill", "top"]; paint(inf, null, C_CYAN);
        function sel() { if (lb.selection) { var it = cur[lb.selection.index]; inf.text = infoOf(it); if (onSel) onSel(it); } }
        function fill() {
            var c = dd && dd.selection ? dd.selection.text : "All", q = String(se.text || "").toLowerCase(), i;
            lb.removeAll(); cur = [];
            for (i = 0; i < items.length; i++) {
                if ((c == "All" || catOf(items[i]) == c) && (q == "" || nameOf(items[i]).toLowerCase().indexOf(q) > -1)) { lb.add("item", nameOf(items[i])); cur.push(items[i]); }
            }
            if (lb.items.length) { lb.selection = 0; sel(); } else inf.text = "No matches";
        }
        if (dd) dd.onChange = fill;
        se.onChanging = se.onChange = fill;
        lb.onChange = sel;
        fill();
        return { pick: function () { return lb.selection ? cur[lb.selection.index] : null; }, refresh: sel };
    }

    // ================= UI =================
    function selIdx(dd) { var s = dd ? dd.selection : null; if (s === null || s === undefined) return 0; return typeof s == "number" ? s : (s.index || 0); }
    var opt = { target: "adj" }, tgtDDs = [];
    function shakeFrom(r, m, len, cv, seed) {
        return { name: r.n, target: opt.target, fs: 1, seed: seed || 0, att: r.att || 0, amp: r.a * m, freq: r.f, dec: r.d, x: r.x, y: r.y, rot: r.r * m, zoom: r.z * m, skew: r.k * m, mir: r.m, flash: r.fl, q: r.q, diag: r.dg, st: r.st, bl: r.b ? 100 : 0, len: len, mult: m,
            wv: (r.wv || 0) * m, ww: r.ww || 0, wa: r.wa || 0, tb: (r.tb || 0) * m, fe: (r.fe || 0) * m, rgb: (r.rgb || 0) * m, cv: cv || null };
    }
    function shInfo(p) { return p.c + " | " + p.a + "px | " + p.f + "Hz | decay " + p.d + (p.wv ? " | wave " + p.wv : "") + (p.tb ? " | turb " + p.tb : "") + (p.fe ? " | fisheye " + p.fe : "") + (p.rgb ? " | RGB " + p.rgb : "") + (p.j ? " | jiggly" : ""); }
    function trInfo(t) { return t.c + " | " + t.d + "s" + (t.wipe ? " | procedural wipe" : " | ease: " + (t.sty || "smooth")) + (t.w || t.fe || t.tb ? " | warp" : "") + (t.bk && t.bk != "n" ? " | blur: " + ({ d: "follows motion", z: "zoom", s: "spin", b: "soft" }[t.bk] || "") : ""); }
    function doShake(P) {
        var n = 0;
        if (run(P.target == "layers", function (c) { n = applyShake(c, P); })) say(done(P.name + (P.target == "layers" ? " keyframed on " + n + " layer(s)." : " added as an adjustment layer.")));
    }
    function doTrans(T, O) {
        if (run(false, function (c) { makeTrans(c, T, O); })) say(done("Created: " + T.n));
    }
    function tgtRow(par) {
        var g = par.add("group"); g.alignment = ["fill", "top"]; g.spacing = 4;
        var l = g.add("statictext", undefined, "Shake applies to"); l.preferredSize.width = 104; paint(l, null, C_TXT);
        var d = g.add("dropdownlist", undefined, ["Adjustment layer (whole edit)", "Selected layer(s)"]); d.selection = 0; d.alignment = ["fill", "center"];
        d.onChange = function () {
            var v = selIdx(d), i; opt.target = v == 1 ? "layers" : "adj";
            for (i = 0; i < tgtDDs.length; i++) if (tgtDDs[i] !== d) { try { tgtDDs[i].selection = v; } catch (e) {} }
        };
        tgtDDs.push(d);
        var g2 = par.add("group"); g2.alignment = ["fill", "top"]; g2.spacing = 4;
        var l2 = g2.add("statictext", undefined, "Shake starts at"); l2.preferredSize.width = 104; paint(l2, null, C_TXT);
        var d2 = g2.add("dropdownlist", undefined, ["Start of selected clip", "Playhead"]); d2.selection = 0; d2.alignment = ["fill", "center"];
        d2.onChange = function () { START_MODE = selIdx(d2) == 1 ? "playhead" : "clip"; };
    }
    win.orientation = "column"; win.alignChildren = ["fill", "top"]; win.spacing = 5; win.margins = 8;
    paint(win, C_VOID, "#FFFFFF");

    var hdr = win.add("statictext", undefined, "◢◤   ShakeCraft   ◥◣");
    hdr.alignment = ["center", "top"]; paint(hdr, null, C_CYAN); setFont(hdr, "BOLD", 15);
    var tag = win.add("statictext", undefined, "JIGGLE  ·  WARP  ·  WHIP  ·  GLITCH");
    tag.alignment = ["center", "top"]; paint(tag, null, C_MAG); setFont(tag, "BOLD", 9);
    glowStrip(win, 2);

    var modeRow = win.add("group"); modeRow.alignment = ["fill", "top"]; modeRow.spacing = 6;
    var bBasic = modeRow.add("button", undefined, "◉  BASIC"), bAdv = modeRow.add("button", undefined, "○  ADVANCED");
    bBasic.alignment = bAdv.alignment = ["fill", "top"]; bBasic.preferredSize.height = bAdv.preferredSize.height = 24;
    setFont(bBasic, "BOLD", 11); setFont(bAdv, "BOLD", 11);

    var stack = win.add("group"); stack.orientation = "stack"; stack.alignChildren = ["fill", "fill"]; stack.alignment = ["fill", "fill"];
    var basicG = stack.add("group"), advG = stack.add("group");
    basicG.orientation = advG.orientation = "column"; basicG.alignChildren = advG.alignChildren = ["fill", "top"]; basicG.spacing = advG.spacing = 4;

    var status = win.add("statictext", undefined, "● Ready", { multiline: true });
    status.alignment = ["fill", "bottom"]; status.preferredSize.height = 26; paint(status, null, C_LIME);
    var bDiag = btn(win, "◇  Report issue", "#1C1C38", true);
    bDiag.onClick = function () {
        var d = new Window("dialog", "ShakeCraft - Report issue"), r, e;
        d.orientation = "column"; d.alignChildren = ["fill", "top"]; d.margins = 14; d.spacing = 8;
        paint(d, "#07070D", "#D6E4FF");
        var h = d.add("statictext", undefined, "Found a bug or a shake that misbehaves?"); paint(h, null, "#00F5D4");
        var t = d.add("statictext", undefined, "Send the details with the effect name and what you expected.", { multiline: true }); paint(t, null, "#D6E4FF"); t.preferredSize = [300, 30];
        function row(k, v) {
            r = d.add("group"); r.alignment = ["fill", "top"]; r.spacing = 6;
            var l = r.add("statictext", undefined, k); l.preferredSize.width = 70; paint(l, null, "#FF007F");
            e = r.add("edittext", undefined, v); e.alignment = ["fill", "center"]; e.preferredSize.width = 220;
            e.onChanging = function () { this.text = v; };
        }
        row("Discord", "slizzy1234");
        row("Name", "Slizzy");
        row("GitHub", "https://github.com/Slizzyfx/ShakeCraft");
        var b = d.add("button", undefined, "Close", { name: "ok" }); b.alignment = ["center", "top"]; b.onClick = function () { d.close(); };
        d.show();
    };
    function say(s) { status.text = "● " + s; }
    function done(label) { return label + (LOG.length ? " (see notes)" : ""); }
    function mkTabs(par, names, h) {
        var nav = par.add("group"), st = par.add("group"), out = [], bs = [], i;
        nav.alignment = ["fill", "top"]; nav.spacing = 3; nav.margins = 0;
        st.orientation = "stack"; st.alignment = ["fill", "fill"]; st.alignChildren = ["fill", "top"];
        function pick(k) {
            var m;
            for (m = 0; m < out.length; m++) { out[m].visible = (m == k); paint(bs[m], m == k ? "#00806C" : "#14142A", m == k ? "#FFFFFF" : "#7FDCE8"); }
            try { par.window.layout.layout(true); } catch (e) {}
        }
        for (i = 0; i < names.length; i++) {
            (function (k) {
                var b = nav.add("button", undefined, names[k].replace("◆ ", "")); b.alignment = ["fill", "top"]; b.preferredSize.height = 24; setFont(b, "BOLD", 10);
                bs.push(b);
                var t = st.add("group"); t.orientation = "column"; t.alignChildren = ["fill", "top"]; t.spacing = 4; t.margins = [2, 6, 2, 2];
                out.push(t);
                b.onClick = function () { pick(k); };
            })(i);
        }
        pick(0);
        return out;
    }
    // sub-sections inside one page: a dropdown picks which card is visible (keeps long pages short)
    function subPages(par, names) {
        var dd = par.add("dropdownlist", undefined, names), st = par.add("group"), out = [], i;
        dd.selection = 0; dd.alignment = ["fill", "top"];
        st.orientation = "stack"; st.alignment = ["fill", "top"]; st.alignChildren = ["fill", "top"];
        for (i = 0; i < names.length; i++) { var g = st.add("group"); g.orientation = "column"; g.alignChildren = ["fill", "top"]; g.spacing = 3; g.margins = 0; out.push(g); }
        function show() { var k = selIdx(dd), m; for (m = 0; m < out.length; m++) out[m].visible = (m == k); try { par.window.layout.layout(true); } catch (e) {} }
        dd.onChange = show; show();
        return out;
    }
    function chk(par, text, v) { var c = par.add("checkbox", undefined, text); c.value = v; paint(c, null, "#FFD54F"); return c; }
    function ddRow(par, label, items, def, cb) {
        var g = par.add("group"); g.alignment = ["fill", "top"]; g.spacing = 4;
        var l = g.add("statictext", undefined, label); l.preferredSize.width = 104; paint(l, null, C_TXT);
        var d = g.add("dropdownlist", undefined, items); d.selection = def; d.alignment = ["fill", "center"]; if (cb) d.onChange = cb;
        return d;
    }
    var curve = { on: false, c: [0.65, 0, 0.35, 1] };
    function cvArr() { return curve.on ? curve.c.slice(0) : null; }

    // ================= BASIC MODE =================
    var sI = null, sSp = null, sJ = null, gBs = null, gBt = null, lBs = null, lBt = null;
    function macro() { return { I: sI ? sI.get() / 100 : 1, S: sSp ? sSp.get() / 100 : 1, J: sJ ? sJ.get() / 100 : 0.3 }; }
    function basicShakeP(r) {
        var M = macro();
        return { name: r.n, target: opt.target, fs: 1, seed: 0, att: 0, amp: r.a * M.I, freq: r.f * M.S, dec: r.d * M.S, x: r.x, y: r.y, rot: r.r * M.I, zoom: r.z * M.I, skew: r.k * M.I, mir: 1, flash: r.fl, q: r.q, diag: r.dg, st: r.st, bl: 100,
            len: 1 / M.S, mult: M.I, wv: M.J * (r.j ? 40 : 20), ww: 120, wa: 0, tb: 0, fe: 0, rgb: 0, cv: null };
    }
    function basicO() { var M = macro(); return { dur: 1 / M.S, blur: M.I, ez: "auto", cv: null, amp: M.I, mir: 1, jig: M.J * 40 }; }
    function updBasic() {
        var r, t;
        if (gBs && lBs) { r = lBs.pick(); if (r) { try { gBs.set(shPreview(basicShakeP(r))); } catch (e) {} } }
        if (gBt && lBt) { t = lBt.pick(); if (t) { try { gBt.set(trPreview(t, basicO())); } catch (e2) {} } }
    }
    var bt2 = mkTabs(basicG, ["◆ Shakes", "◆ Transitions"], 300);
    lBs = listTab(bt2[0], ["All"], BASIC_S, function (p) { return p.n; }, function (p) { return p.c; }, function (p) { return "Basic shake | " + p.a + "px | " + p.f + "Hz" + (p.j ? " | jiggly" : ""); }, function () { updBasic(); }, 150);
    gBs = mkGraph(bt2[0], 36, [0, 0.96, 0.83, 1], [1, 0, 0.5, 1]);
    tgtRow(bt2[0]);
    var bApplyS = btn(bt2[0], "▶  APPLY SHAKE", C_MAG);
    bApplyS.onClick = function () { var r = lBs.pick(); if (!r) { alert("ShakeCraft: Select a preset from the list."); return; } doShake(basicShakeP(r)); };
    lBt = listTab(bt2[1], ["All"], BASIC_T, function (t) { return t.n; }, function (t) { return t.c; }, function (t) { return "Basic transition | " + t.d + "s | auto blur + mirrored edges"; }, function () { updBasic(); }, 150);
    gBt = mkGraph(bt2[1], 36, [0, 0.96, 0.83, 1], [1, 0.55, 0.15, 1]);
    var bApplyT = btn(bt2[1], "▶  CREATE TRANSITION", C_CYAN);
    bApplyT.onClick = function () { var t = lBt.pick(); if (!t) { alert("ShakeCraft: Select a transition from the list."); return; } doTrans(t, basicO()); };
    var mc = card(basicG, "MACRO CONTROLS");
    sI = addSlider(mc, "Intensity %", 25, 200, 100, 0, updBasic);
    sSp = addSlider(mc, "Speed %", 25, 200, 100, 0, updBasic);
    sJ = addSlider(mc, "Jiggle %", 0, 100, 30, 0, updBasic);
    var mh = mc.add("statictext", undefined, "Motion blur and mirrored edges are applied automatically."); paint(mh, null, C_TXT); setFont(mh, "ITALIC", 9);
    updBasic();

    // ================= ADVANCED MODE =================
    var at = mkTabs(advG, ["◆ Shakes", "◆ Transitions", "◆ Studio", "◆ Builder"], 0);

    // ---- Advanced shakes (full shake library) ----
    var ALLS = PRESETS.concat(ADV_S), ASCATS = ["All"].concat(SCATS.slice(1), [AL, AG, AR, AO, AI]), gAs = null, lAs = null, sAm = null, sAl = null, sAsd = null;
    function advShakeP(r) { return shakeFrom(r, sAm.get() / 100, sAl.get(), cvArr(), Math.round(sAsd.get())); }
    function updAs() { var r = lAs ? lAs.pick() : null; if (r && gAs && sAsd) { try { gAs.set(shPreview(advShakeP(r))); } catch (e) {} } }
    lAs = listTab(at[0], ASCATS, ALLS, function (p) { return p.n; }, function (p) { return p.c; }, shInfo, function () { updAs(); }, 96);
    gAs = mkGraph(at[0], 36, [0, 0.96, 0.83, 1], [1, 0, 0.5, 1]);
    var cAs = card(at[0], "TUNE");
    sAm = addSlider(cAs, "Intensity %", 50, 300, 100, 0, updAs);
    sAl = addSlider(cAs, "Length x", 0.25, 3, 1, 2, updAs);
    sAsd = addSlider(cAs, "Variation seed", 0, 50, 0, 0, updAs);
    tgtRow(cAs);
    var bAs = btn(at[0], "▶  APPLY SHAKE", C_MAG);
    bAs.onClick = function () { var r = lAs.pick(); if (!r) { alert("ShakeCraft: Select a shake from the list."); return; } doShake(advShakeP(r)); };
    updAs();

    // ---- Shake studio (granular controls + effect stack) ----
    var gSt = null, sAmp, sFrq, sDec, sAtt, sX, sY, sRot, sZm, sSk, sWv, sWw, sWa, sTb, sFe, sRgb, sBl, sLn, sQ, sSd, sStyle = null, stk = {};
    function studioP() {
        return { name: "Studio Shake", target: opt.target, fs: 1, seed: Math.round(sSd.get()), att: Math.round(sAtt.get()), amp: stk.pos.value ? sAmp.get() : 0, freq: sFrq.get(), dec: sDec.get(), x: sX.get(), y: sY.get(),
            rot: stk.rzs.value ? sRot.get() : 0, zoom: stk.rzs.value ? sZm.get() : 0, skew: stk.rzs.value ? sSk.get() : 0,
            wv: stk.wav.value ? sWv.get() : 0, ww: sWw.get(), wa: sWa.get(), tb: stk.tur.value ? sTb.get() : 0, fe: stk.fis.value ? sFe.get() : 0, rgb: stk.rgb.value ? sRgb.get() : 0,
            mir: stk.mir.value ? 1 : 0, bl: stk.blr.value ? sBl.get() : 0, flash: stk.fl.value ? 1 : 0, len: sLn.get(), q: Math.round(sQ.get()), st: selIdx(sStyle), diag: 0, mult: 1, cv: cvArr() };
    }
    function updSt() { if (gSt && sSd && stk.fl) { try { gSt.set(shPreview(studioP())); } catch (e) {} } }
    var spS = subPages(at[2], ["Motion", "Transform", "Warp & Chroma", "Polish", "Effect Stack"]);
    var c1 = card(spS[0], "MOTION");
    sAmp = addSlider(c1, "Amplitude px", 0, 300, 60, 0, updSt);
    sFrq = addSlider(c1, "Frequency Hz", 0.5, 40, 10, 1, updSt);
    sDec = addSlider(c1, "Decay", 0, 14, 4, 1, updSt);
    sAtt = addSlider(c1, "Attack (frames)", 0, 12, 0, 0, updSt);
    sX = addSlider(c1, "X-Axis %", 0, 100, 100, 0, updSt);
    sY = addSlider(c1, "Y-Axis %", 0, 100, 100, 0, updSt);
    var c2 = card(spS[1], "TRANSFORM");
    sRot = addSlider(c2, "Rotation", 0, 45, 0, 1, updSt);
    sZm = addSlider(c2, "Zoom Bounce %", 0, 50, 0, 1, updSt);
    sSk = addSlider(c2, "Skew", 0, 45, 0, 1, updSt);
    var c3 = card(spS[2], "WARP & CHROMA");
    sWv = addSlider(c3, "Wave Height", 0, 120, 0, 0, updSt);
    sWw = addSlider(c3, "Wave Width", 20, 400, 140, 0, updSt);
    sWa = addSlider(c3, "Warp Angle", 0, 180, 0, 0, updSt);
    sTb = addSlider(c3, "Turbulence", 0, 100, 0, 0, updSt);
    sFe = addSlider(c3, "Fisheye (FOV)", 0, 180, 0, 0, updSt);
    sRgb = addSlider(c3, "RGB Split px", 0, 60, 0, 0, updSt);
    var c4 = card(spS[3], "POLISH");
    sBl = addSlider(c4, "Motion Blur %", 0, 200, 100, 0, updSt);
    sLn = addSlider(c4, "Length x", 0.25, 3, 1, 2, updSt);
    sQ = addSlider(c4, "Hold FPS (0=off)", 0, 30, 0, 0, updSt);
    sSd = addSlider(c4, "Variation seed", 0, 50, 0, 0, updSt);
    sStyle = ddRow(c4, "Noise style", STYLES, 0, updSt);
    tgtRow(c4);
    var c5 = card(spS[4], "EFFECT STACK  (Tile > Transform > Wave > Turb > Optics > Blur > Flash)");
    function srow(a, ak, b, bk) { var g = c5.add("group"); g.alignment = ["fill", "top"]; g.spacing = 8; stk[ak] = chk(g, a, true); stk[bk] = chk(g, b, true); stk[ak].onClick = stk[bk].onClick = updSt; }
    srow("Position Shake", "pos", "Rotate / Zoom / Skew", "rzs");
    srow("Wave Warp", "wav", "Turbulence", "tur");
    srow("Fisheye Warp", "fis", "RGB Split", "rgb");
    srow("Mirror Tiling", "mir", "Motion Blur", "blr");
    var gF = c5.add("group"); gF.alignment = ["fill", "top"]; stk.fl = chk(gF, "Impact Flash", false); stk.fl.onClick = updSt;
    gSt = mkGraph(at[2], 36, [0, 0.96, 0.83, 1], [1, 0, 0.5, 1]);
    var bStudio = btn(at[2], "▶  APPLY STUDIO SHAKE", C_MAG);
    bStudio.onClick = function () { doShake(studioP()); };
    updSt();

    // ---- Advanced transitions (full transition library) ----
    var gAt = null, lAt = null, sTm = null, sTd = null, sTb = null, dTe = null, cTm = null;
    function ezKeyOf(d) { return EZ_KEYS[selIdx(d)] || "auto"; }
    function advO() { var k = ezKeyOf(dTe); return { dur: sTd.get(), blur: sTb.get() / 100, ez: k, cv: k == "custom" ? curve.c.slice(0) : null, amp: sTm.get() / 100, mir: cTm.value ? 1 : 0, jig: 0 }; }
    function updAt() { var t = lAt ? lAt.pick() : null; if (t && gAt && cTm) { try { gAt.set(trPreview(t, advO())); } catch (e) {} } }
    lAt = listTab(at[1], TCATS, TRANS, function (t) { return t.n; }, function (t) { return t.c; }, trInfo, function () { updAt(); }, 96);
    gAt = mkGraph(at[1], 36, [0, 0.96, 0.83, 1], [1, 0.55, 0.15, 1]);
    var cAt = card(at[1], "TUNE");
    sTm = addSlider(cAt, "Intensity %", 50, 200, 100, 0, updAt);
    sTd = addSlider(cAt, "Duration x", 0.4, 2.5, 1, 2, updAt);
    sTb = addSlider(cAt, "Blur %", 0, 200, 100, 0, updAt);
    dTe = ddRow(cAt, "Easing curve", EZ_NAMES, 0, updAt);
    cTm = chk(cAt, "Mirror edges", true); cTm.onClick = updAt;
    var bAt = btn(at[1], "▶  CREATE TRANSITION", C_CYAN);
    bAt.onClick = function () { var t = lAt.pick(); if (!t) { alert("ShakeCraft: Select a transition from the list."); return; } doTrans(t, advO()); };
    updAt();

    // ---- Transition builder (custom transition) ----
    var gBd = null, dBdir, dBst, sBdist, sBz, sBr, sBk, sBfl, sBw, sBfe, sBtb, sBbl, sBdu, dBe, cBm;
    function builderT() {
        return buildCustomT({ dir: selIdx(dBdir) >= 8 ? -1 : selIdx(dBdir), style: selIdx(dBst) == 1 ? "pop" : "whip", dist: sBdist.get(), zoom: sBz.get(), rot: sBr.get(), skew: sBk.get(), flash: sBfl.get(), wave: sBw.get(), fe: sBfe.get(), tb: sBtb.get(), dur: sBdu.get(), mir: cBm.value });
    }
    function builderO() { var k = ezKeyOf(dBe); return { dur: 1, blur: sBbl.get() / 100, ez: k == "auto" ? "expo" : k, cv: k == "custom" ? curve.c.slice(0) : null, amp: 1, mir: cBm.value ? 1 : 0, jig: 0 }; }
    function updBd() { if (gBd && cBm) { var T = builderT(); if (T) { try { gBd.set(trPreview(T, builderO())); } catch (e) {} } else { try { gBd.set([[], []]); } catch (e2) {} } } }
    var spB = subPages(at[3], ["Move", "Warp & Look", "Timing"]);
    var cb1 = card(spB[0], "MOVE");
    dBdir = ddRow(cb1, "Direction", ["Left", "Right", "Up", "Down", "Top-Left", "Top-Right", "Bottom-Left", "Bottom-Right", "None (zoom / spin only)"], 0, updBd);
    dBst = ddRow(cb1, "Style", ["Whip (cut at the peak)", "Pop (out and back)"], 0, updBd);
    sBdist = addSlider(cb1, "Distance %", 10, 200, 100, 0, updBd);
    sBz = addSlider(cb1, "Zoom peak %", 100, 600, 150, 0, updBd);
    sBr = addSlider(cb1, "Rotation", 0, 180, 0, 0, updBd);
    sBk = addSlider(cb1, "Skew", 0, 45, 0, 0, updBd);
    var cb2 = card(spB[1], "WARP & LOOK");
    sBfl = addSlider(cb2, "Flash (exposure)", 0, 8, 0, 1, updBd);
    sBw = addSlider(cb2, "Wave Warp", 0, 120, 0, 0, updBd);
    sBfe = addSlider(cb2, "Fisheye (FOV)", 0, 180, 0, 0, updBd);
    sBtb = addSlider(cb2, "Turbulence", 0, 100, 0, 0, updBd);
    sBbl = addSlider(cb2, "Blur %", 0, 200, 100, 0, updBd);
    var cb3 = card(spB[2], "TIMING");
    sBdu = addSlider(cb3, "Duration (s)", 0.2, 2, 0.7, 2, updBd);
    dBe = ddRow(cb3, "Easing curve", EZ_NAMES, 0, updBd);
    cBm = chk(cb3, "Mirror edges", true); cBm.onClick = updBd;
    gBd = mkGraph(at[3], 38, [0, 0.96, 0.83, 1], [1, 0.55, 0.15, 1]);
    var bBd = btn(at[3], "▶  CREATE CUSTOM TRANSITION", C_CYAN);
    bBd.onClick = function () {
        var T = builderT(); if (!T) { alert("ShakeCraft: Set at least one move, zoom, rotation, skew, flash or warp first."); return; }
        doTrans(T, builderO());
    };
    updBd();

    // ---- mode toggle ----
    function setMode(m) {
        basicG.visible = (m == 0); advG.visible = (m == 1);
        bBasic.text = (m == 0 ? "◉  BASIC" : "○  BASIC"); bAdv.text = (m == 1 ? "◉  ADVANCED" : "○  ADVANCED");
        paint(bBasic, m == 0 ? "#00806C" : "#1C1C38", "#FFFFFF"); paint(bAdv, m == 1 ? "#A00055" : "#1C1C38", "#FFFFFF");
        say(m == 0 ? "Basic mode: 1-click presets, 3 macro sliders." : "Advanced mode: shakes, transitions, studio and builder.");
        try { win.layout.layout(true); } catch (e) {}
    }
    bBasic.onClick = function () { setMode(0); };
    bAdv.onClick = function () { setMode(1); };
    setMode(0);

    win.layout.layout(true);
    win.layout.resize();
    win.onResizing = win.onResize = function () { this.layout.resize(); };
    if (!isPanel) { win.center(); win.show(); }
})(this);
