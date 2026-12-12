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
    var TRANS = Z_.concat(W_, SL_, SP_, FL_, GL_);
    var TCATS = ["All", ZO, WP, SL, SP, FL, GL];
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

    // ================= CORE HELPERS =================
    var LOG = [], TAU = 6.2832, PI = 3.14159265;
    function note(s) { LOG.push(s); }
    function run(needLayer, fn) {
        var c = app.project ? app.project.activeItem : null;
        if (!(c instanceof CompItem)) { alert("ShakeCraft: Please open and activate a composition first."); return false; }
        if (needLayer && c.selectedLayers.length < 1) { alert("ShakeCraft: Please select at least one layer to shake."); return false; }
        var ok = true;
        LOG = [];
        app.beginUndoGroup("ShakeCraft");
        try { fn(c); } catch (err) { ok = false; alert("ShakeCraft error: " + err.toString()); }
        app.endUndoGroup();
        if (ok && LOG.length) alert("ShakeCraft notes:\n- " + LOG.join("\n- ") + "\n\nUse the Diagnostics button and send me the result if this keeps happening.");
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
        var f, lp, dp, i, vary = false, v = B.v, kind = B.kind;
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
        var du = shDur(P), step = P.q > 0 ? 1 / P.q : fd, o = { tau: [], dx: [], dy: [], rot: [], sk: [], zm: [] }, i, x, e, ph, tl = [];
        for (i = 0; i * step < du; i++) tl.push(i * step);
        tl.push(du);
        for (i = 0; i < tl.length; i++) {
            x = tl[i];
            e = x >= du ? 0 : Math.exp(-P.dec * x) * Math.min(1, (du - x) / 0.4);
            ph = x * P.freq * TAU;
            o.tau.push(x);
            o.dx.push(nz(P.st, ph, 0, i) * P.amp * e * P.x / 100);
            o.dy.push((P.diag ? nz(P.st, ph, 0, i) : nz(P.st, ph, 1, i)) * P.amp * e * P.y / 100);
            o.rot.push(nz(P.st, ph, 2, i) * P.rot * e);
            o.sk.push(nz(P.st, ph, 3, i) * P.skew * e);
            o.zm.push(1 + (P.zoom / 100) * e * Math.abs(Math.cos(x * P.freq * 3.1416)));
        }
        return o;
    }
    function shakeLayer(comp, L, P, t0) {
        var tg = L.property("ADBE Transform Group");
        if (!tg) return false;
        var fd = comp.frameDuration, S = shakeSeries(P, fd), ts = [], dx = [], dy = [], rt = [], sk = [], zm = [], i, t, hold = P.q > 0, did = false;
        if (t0 - fd >= 0) { ts.push(t0 - fd); dx.push(0); dy.push(0); rt.push(0); sk.push(0); zm.push(1); }
        for (i = 0; i < S.tau.length; i++) {
            t = t0 + S.tau[i];
            if (t > comp.duration + 0.0001) break;
            ts.push(t); dx.push(S.dx[i]); dy.push(S.dy[i]); rt.push(S.rot[i]); sk.push(S.sk[i]); zm.push(S.zm[i]);
        }
        if (ts.length < 2) { note("The playhead is too close to the end of the comp for a shake"); return false; }
        var pos = tg.property("ADBE Position"), rot = tg.property("ADBE Rotate Z"), sc = tg.property("ADBE Scale");
        clearOld(pos); clearOld(rot); clearOld(sc);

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
        if (rot && P.rot > 0) {
            did = safe("Rotation shake", function () { return bake(rot, ts, function (v, j) { return v + rt[j]; }, hold); }) || did;
        }
        if (sc && P.zoom > 0) {
            did = safe("Zoom bounce", function () {
                return bake(sc, ts, function (v, j) { var o = arr(v), m; for (m = 0; m < o.length; m++) o[m] = o[m] * zm[j]; return o; }, hold);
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
        if (P.mir) {
            var tf = addFx(L, FXM, "Mirror Edges");
            if (tf) { setp(tf, ["Mirror Edges"], 1); setp(tf, ["Output Width"], 150); setp(tf, ["Output Height"], 150); }
        }
        if (P.bl > 0 && maxAbs(dx) + maxAbs(dy) > 0) addBlur(L, velSeries(dx, dy, P.bl / 100), ts, "Shake Blur");
        if (P.flash) {
            var ef = addFx(L, FXE, "Impact Flash");
            if (ef) {
                safe("Impact flash", function () {
                    var ex = pick(ef, ["Exposure"]);
                    if (!ex) { note("Impact Flash: Exposure property not found"); return false; }
                    if (t0 - fd >= 0) ex.setValueAtTime(t0 - fd, 0);
                    ex.setValueAtTime(t0, Math.min(5, 3 * (P.mult || 1)));
                    ex.setValueAtTime(Math.min(comp.duration, t0 + 0.12), 0);
                    return true;
                });
            }
        }
        if (!did && !P.flash && !P.mir && !(P.bl > 0)) note("Nothing was keyframed on layer '" + L.name + "'");
        return true;
    }
    function applyShake(comp, P) {
        var t0 = comp.time, sel = comp.selectedLayers, i, n = 0;
        for (i = 0; i < sel.length; i++) { if (shakeLayer(comp, sel[i], P, t0)) n++; }
        return n;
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
    // samples every track of transition T once per frame along its bezier speed curves
    function tSample(T, fd, durMul, ez) {
        var dur = T.d * durMul, N = Math.max(4, Math.round(dur / fd)), Z = STY[(ez && ez != "auto") ? ez : (T.sty || "smooth")] || STY.smooth;
        var tr = [["p", 2, 3, "P"], ["s", 1, 2, "S"], ["r", 1, 2, "R"], ["k", 1, 2, "K"], ["x", 1, 2, "X"], ["bp", 1, 2, "B"]];
        var R = { N: N, P: [], S: [], R: [], K: [], X: [], B: [] }, F = [], j, k, mxf = N;
        for (j = 0; j < tr.length; j++) { F[j] = T[tr[j][0]] ? frames(T[tr[j][0]], N) : null; if (F[j]) mxf = Math.max(mxf, F[j][F[j].length - 1]); }
        R.N = mxf;
        for (j = 0; j < tr.length; j++) if (F[j]) for (k = 0; k <= mxf; k++) R[tr[j][3]].push(evalTrack(T[tr[j][0]], F[j], tr[j][1], tr[j][2], k, Z));
        return R;
    }
    function makeTrans(comp, T, O) {
        var fd = comp.frameDuration, R = tSample(T, fd, O.dur, O.ez), NT = R.N, dur = NT * fd, t0 = comp.time, W = comp.width, H = comp.height, k, ts = [];
        var st = Math.max(0, t0 - dur / 2);
        if (st + dur > comp.duration) st = Math.max(0, comp.duration - dur);
        for (k = 0; k <= NT; k++) ts.push(st + k * fd);
        var L = comp.layers.addSolid([1, 1, 1], "SC " + T.n, W, H, comp.pixelAspect, comp.duration);
        L.adjustmentLayer = true;
        L.startTime = 0;
        L.inPoint = st;
        L.outPoint = st + dur + fd;
        L.moveToBeginning();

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
                    if (c === L || c.adjustmentLayer || String(c.name).indexOf("SC ") === 0) continue;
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
    // preview curves (normalised -1..1) for the graphs
    function norm(a) { var m = maxAbs(a), o = [], i; for (i = 0; i < a.length; i++) o.push(m > 0 ? a[i] / m : 0); return o; }
    function trPreview(T, O) {
        var R = tSample(T, 1 / 30, O.dur, O.ez), main = [], i, a, b, B;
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
            tests = [["Transform", FXT], ["Box Blur", FXB], ["Directional Blur", FXD], ["Radial Blur", FXR], ["Exposure", FXE], ["Motion Tile", FXM]];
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
    var C_CYAN = "#00E5FF", C_MAG = "#FF2BD6", C_LIME = "#B6FF5C", C_TXT = "#D6E4FF";
    function lerp(a, b, t) { return a + (b - a) * t; }
    // neon gradient: cyan -> violet -> magenta
    function neon(t) {
        var a = t < 0.5 ? [0, 0.9, 1] : [0.54, 0.36, 1], b = t < 0.5 ? [0.54, 0.36, 1] : [1, 0.17, 0.84], u = t < 0.5 ? t * 2 : (t - 0.5) * 2;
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
        return { get: function () { return s.value; } };
    }
    function btn(par, text, color, plain) {
        if (!plain) glowStrip(par, 3);
        var b = par.add("button", undefined, text); b.alignment = ["fill", "top"]; b.preferredSize.height = 32;
        paint(b, color, "#FFFFFF"); setFont(b, "BOLD", 11); return b;
    }
    // glowing line graph; series = arrays of values in -1..1
    function mkGraph(par, h, c1, c2) {
        var g = par.add("group"); g.alignment = ["fill", "top"]; g.preferredSize = [340, h];
        var series = [], cols = [c1 || [0, 0.9, 1, 1], c2 || [1, 0.17, 0.84, 1]], widths = [7, 4, 2], alphas = [0.1, 0.22, 1];
        g.onDraw = function () {
            try {
                var gr = this.graphics, w = this.size[0], hh = this.size[1], i, j, k, x, y, pts, pen, c, n = 10, f;
                for (i = 0; i < n; i++) {
                    f = 1 - i / n;
                    gr.newPath(); gr.rectPath(0, hh * i / n, w, hh / n + 1);
                    gr.fillPath(gr.newBrush(gr.BrushType.SOLID_COLOR, [0.05 + 0.04 * f, 0.04 + 0.03 * f, 0.12 + 0.1 * f, 1]));
                }
                pen = gr.newPen(gr.PenType.SOLID_COLOR, [0, 0.9, 1, 0.08], 1);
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
                pen = gr.newPen(gr.PenType.SOLID_COLOR, [0, 0.9, 1, 0.55], 1);
                gr.newPath(); gr.rectPath(0, 0, w, hh); gr.strokePath(pen);
            } catch (e) {}
        };
        return { set: function (s) { series = s; try { g.notify("onDraw"); } catch (e1) {} } };
    }
    function listTab(tab, cats, items, nameOf, catOf, infoOf, onSel) {
        var cur = [];
        var g = tab.add("group"); g.alignment = ["fill", "top"]; g.spacing = 4;
        var cl = g.add("statictext", undefined, "Category"); cl.preferredSize.width = 58; paint(cl, null, C_TXT);
        var dd = g.add("dropdownlist", undefined, cats); dd.selection = 0; dd.alignment = ["fill", "center"];
        var g2 = tab.add("group"); g2.alignment = ["fill", "top"]; g2.spacing = 4;
        var sl = g2.add("statictext", undefined, "Search"); sl.preferredSize.width = 58; paint(sl, null, C_TXT);
        var se = g2.add("edittext", undefined, ""); se.alignment = ["fill", "center"]; se.preferredSize.width = 220;
        var lb = tab.add("listbox", undefined, []); lb.alignment = ["fill", "fill"]; lb.preferredSize = [340, 130];
        paint(lb, "#100D24", "#E6F7FF");
        var info = tab.add("statictext", undefined, ""); info.alignment = ["fill", "top"]; paint(info, null, C_CYAN);
        function sel() { if (lb.selection) { var it = cur[lb.selection.index]; info.text = infoOf(it); if (onSel) onSel(it); } }
        function fill() {
            var c = dd.selection ? dd.selection.text : "All", q = String(se.text || "").toLowerCase(), i;
            lb.removeAll(); cur = [];
            for (i = 0; i < items.length; i++) {
                if ((c == "All" || catOf(items[i]) == c) && (q == "" || nameOf(items[i]).toLowerCase().indexOf(q) > -1)) { lb.add("item", nameOf(items[i])); cur.push(items[i]); }
            }
            if (lb.items.length) { lb.selection = 0; sel(); } else info.text = "No matches";
        }
        dd.onChange = fill;
        se.onChanging = se.onChange = fill;
        lb.onChange = sel;
        fill();
        return { pick: function () { return lb.selection ? cur[lb.selection.index] : null; }, refresh: sel };
    }

    // ================= UI =================
    win.orientation = "column"; win.alignChildren = ["fill", "top"]; win.spacing = 5; win.margins = 8;
    paint(win, "#0B0A1A", "#FFFFFF");

    // banner
    glowStrip(win, 5);
    var hdr = win.add("statictext", undefined, "◢◤   ShakeCraft   ◥◣");
    hdr.alignment = ["center", "top"]; paint(hdr, null, C_CYAN); setFont(hdr, "BOLD", 19);
    var tag = win.add("statictext", undefined, "SHAKES  ·  WHIPS  ·  ZOOMS  ·  GLITCH");
    tag.alignment = ["center", "top"]; paint(tag, null, C_MAG); setFont(tag, "BOLD", 9);
    glowStrip(win, 3);

    var tp = win.add("tabbedpanel"); tp.alignChildren = ["fill", "fill"]; tp.alignment = ["fill", "fill"]; tp.preferredSize = [400, 640];
    var t1 = tp.add("tab", undefined, "◆ Builder");
    var t2 = tp.add("tab", undefined, "◆ Shakes");
    var t3 = tp.add("tab", undefined, "◆ Transitions");
    var tabs = [t1, t2, t3], ti;
    for (ti = 0; ti < 3; ti++) {
        tabs[ti].orientation = "column"; tabs[ti].alignChildren = ["fill", "top"]; tabs[ti].spacing = 4;
        try { tabs[ti].margins = [10, TOP_PAD, 10, 10]; } catch (me) {}
        paint(tabs[ti], "#15122D", "#FFFFFF");
    }

    var status = win.add("statictext", undefined, "● Ready", { multiline: true });
    status.alignment = ["fill", "bottom"]; status.preferredSize.height = 34; paint(status, null, C_LIME);
    var bDiag = btn(win, "◇  Diagnostics", "#2A2750", true);
    bDiag.onClick = function () { diagnostics(); };
    function say(s) { status.text = "● " + s; }

    // ---- Tab 1: builder ----
    var gB = null, sStyle = null, cMir = null, cFl = null;
    var sAmp, sFrq, sDec, sX, sY, sRot, sZm, sSk, sBl, sLn, sQ;
    function builderP() {
        var q = Math.round(sQ.get());
        return { amp: sAmp.get(), freq: sFrq.get(), dec: sDec.get(), x: sX.get(), y: sY.get(), rot: sRot.get(), zoom: sZm.get(), skew: sSk.get(), bl: sBl.get(), len: sLn.get(),
            q: q, st: sStyle && sStyle.selection ? sStyle.selection.index : 0, mir: cMir && cMir.value ? 1 : 0, flash: cFl && cFl.value ? 1 : 0, diag: 0, mult: 1 };
    }
    function updB() { if (gB && sAmp) { try { gB.set(shPreview(builderP())); } catch (e) {} } }
    section(t1, "MOTION");
    sAmp = addSlider(t1, "Amplitude", 0, 200, 30, 0, updB);
    sFrq = addSlider(t1, "Frequency", 0.5, 40, 10, 1, updB);
    sDec = addSlider(t1, "Decay", 0, 10, 4, 1, updB);
    sX = addSlider(t1, "X-Axis %", 0, 100, 100, 0, updB);
    sY = addSlider(t1, "Y-Axis %", 0, 100, 100, 0, updB);
    section(t1, "TRANSFORM");
    sRot = addSlider(t1, "Rotation", 0, 45, 0, 1, updB);
    sZm = addSlider(t1, "Zoom Bounce %", 0, 50, 0, 1, updB);
    sSk = addSlider(t1, "Skew", 0, 45, 0, 1, updB);
    section(t1, "POLISH");
    sBl = addSlider(t1, "Motion Blur %", 0, 200, 0, 0, updB);
    sLn = addSlider(t1, "Length x", 0.25, 3, 1, 2, updB);
    sQ = addSlider(t1, "Hold FPS (0=off)", 0, 30, 0, 0, updB);
    var gS = t1.add("group"); gS.alignment = ["fill", "top"]; gS.spacing = 4;
    var lS = gS.add("statictext", undefined, "Noise style"); lS.preferredSize.width = 104; paint(lS, null, C_TXT);
    sStyle = gS.add("dropdownlist", undefined, STYLES); sStyle.selection = 0; sStyle.alignment = ["fill", "center"];
    sStyle.onChange = updB;
    var gC = t1.add("group"); gC.alignment = ["fill", "top"]; gC.spacing = 12;
    cMir = gC.add("checkbox", undefined, "Mirror Edges"); paint(cMir, null, "#FFD54F");
    cFl = gC.add("checkbox", undefined, "Impact Flash"); paint(cFl, null, "#FFD54F");
    gB = mkGraph(t1, 56, [0, 0.9, 1, 1], [1, 0.17, 0.84, 1]);
    var bCustom = btn(t1, "▶  APPLY CUSTOM SHAKE", "#FF2BD6");
    bCustom.onClick = function () {
        var P = builderP(), n = 0;
        if (run(true, function (c) { n = applyShake(c, P); })) say("Custom shake keyframed on " + n + " layer(s)." + (LOG.length ? " (see notes)" : ""));
    };
    updB();

    // ---- Tab 2: shake presets ----
    var gP = null, sMul = null, sLen2 = null, pl = null;
    function presetP(r) {
        var m = sMul ? sMul.get() / 100 : 1;
        return { amp: r.a * m, freq: r.f, dec: r.d, x: r.x, y: r.y, rot: r.r * m, zoom: r.z * m, skew: r.k * m, mir: r.m, flash: r.fl, q: r.q, diag: r.dg, st: r.st, bl: r.b ? 100 : 0, len: sLen2 ? sLen2.get() : 1, mult: m };
    }
    function updP() { if (gP && pl) { var r = pl.pick(); if (r) { try { gP.set(shPreview(presetP(r))); } catch (e) {} } } }
    section(t2, "LIBRARY");
    pl = listTab(t2, SCATS, PRESETS, function (p) { return p.n; }, function (p) { return p.c; },
        function (p) { return "Amp " + p.a + "px | " + p.f + "Hz | Decay " + p.d + " | Rot " + p.r + " | Zoom " + p.z + "% | Skew " + p.k + (p.b ? " | blur" : "") + (p.q ? " | hold " + p.q + "fps" : ""); },
        function () { updP(); });
    section(t2, "PREVIEW");
    gP = mkGraph(t2, 56, [0, 0.9, 1, 1], [1, 0.17, 0.84, 1]);
    section(t2, "TUNE");
    sMul = addSlider(t2, "Intensity %", 50, 200, 100, 0, updP);
    sLen2 = addSlider(t2, "Length x", 0.25, 3, 1, 2, updP);
    var bPre = btn(t2, "▶  APPLY PRESET", "#00C2FF");
    bPre.onClick = function () {
        var r = pl.pick(); if (!r) { alert("ShakeCraft: Select a preset from the list."); return; }
        var P = presetP(r), n = 0;
        if (run(true, function (c) { n = applyShake(c, P); })) say(r.n + " keyframed on " + n + " layer(s)." + (LOG.length ? " (see notes)" : ""));
    };
    updP();

    // ---- Tab 3: transitions ----
    var gT = null, tl = null, dEz = null, sTd = null, sTb = null;
    function transO() { return { dur: sTd ? sTd.get() : 1, blur: sTb ? sTb.get() / 100 : 1, ez: dEz && dEz.selection ? EZ_KEYS[dEz.selection.index] : "auto" }; }
    function updT() { if (gT && tl) { var t = tl.pick(); if (t) { try { gT.set(trPreview(t, transO())); } catch (e) {} } } }
    section(t3, "LIBRARY");
    tl = listTab(t3, TCATS, TRANS, function (t) { return t.n; }, function (t) { return t.c; },
        function (t) { return t.c + " | " + t.d + "s | ease: " + (t.sty || "smooth") + " | blur: " + ({ d: "directional (follows motion)", z: "zoom radial", s: "spin radial", b: "soft", n: "none" }[t.bk || "n"]); },
        function () { updT(); });
    section(t3, "MOTION CURVE");
    gT = mkGraph(t3, 56, [0, 0.9, 1, 1], [1, 0.55, 0.15, 1]);
    section(t3, "TUNE");
    var gE = t3.add("group"); gE.alignment = ["fill", "top"]; gE.spacing = 4;
    var lE = gE.add("statictext", undefined, "Easing curve"); lE.preferredSize.width = 104; paint(lE, null, C_TXT);
    dEz = gE.add("dropdownlist", undefined, EZ_NAMES); dEz.selection = 0; dEz.alignment = ["fill", "center"];
    dEz.onChange = updT;
    sTd = addSlider(t3, "Duration x", 0.5, 2.5, 1, 2, updT);
    sTb = addSlider(t3, "Blur %", 0, 200, 100, 0, updT);
    var bTr = btn(t3, "▶  CREATE TRANSITION", "#FFB300");
    bTr.onClick = function () {
        var t = tl.pick(); if (!t) { alert("ShakeCraft: Select a transition from the list."); return; }
        var O = transO();
        if (run(false, function (c) { makeTrans(c, t, O); })) say("Created: " + t.n + (LOG.length ? " (see notes)" : ""));
    };
    updT();

    win.layout.layout(true);
    win.layout.resize();
    win.onResizing = win.onResize = function () { this.layout.resize(); };
    if (!isPanel) { win.center(); win.show(); }
})(this);
