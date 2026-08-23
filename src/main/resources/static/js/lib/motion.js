/**
 * Fluid — the motion primitive the rest of the app builds on.
 *
 * Everything here exists so that a gesture and the animation that follows it are
 * the same continuous movement rather than two separate things joined at the
 * seam. Four pieces:
 *
 *   Fluid.spring()    an interruptible spring. Retargeting keeps the current
 *                     value AND the current velocity, so redirecting mid-flight
 *                     never jumps or hits a wall.
 *   Fluid.tracker()   short position/time history, so a release knows how fast
 *                     the finger was actually moving.
 *   Fluid.project()   where a flick would coast to. Used to pick the target
 *                     BEFORE animating, so a small fast flick throws.
 *   Fluid.rubberband() progressive resistance past a boundary, instead of a
 *                     hard stop that reads as "frozen".
 *
 * Springs are parameterised the way Apple parameterises them — damping ratio
 * and response — not as mass/stiffness/damping:
 *
 *   damping   1.0 settles with no overshoot (the default for anything that did
 *             not have momentum behind it). ~0.8 overshoots slightly, which is
 *             right only when the user actually threw the thing.
 *   response  roughly how long it takes to reach the target, in seconds. Not a
 *             duration — a spring has none; the settle time falls out of the
 *             parameters and the incoming velocity.
 *
 * Usage:
 *     var s = Fluid.spring({ from: -280, damping: 0.8, response: 0.3,
 *                            onUpdate: function (v) { el.style.translate = v + "px"; } });
 *     s.set(-140);          // during a drag: no physics, just track the finger
 *     s.to(0, releaseVel);  // on release: hand the gesture's velocity over
 */
(function () {
  "use strict";

  var Fluid = {};

  /* Read live rather than cached: the user can flip the setting mid-session. */
  var motionQuery = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;

  Fluid.reduced = function () {
    return !!(motionQuery && motionQuery.matches);
  };

  /* ── Spring ───────────────────────────────────────────────────────────────
     Integrated with semi-implicit Euler at a fixed substep. A fixed substep is
     what keeps the result identical on a 60Hz and a 144Hz display, and stops a
     dropped frame from turning into an explosion. */

  var STEP = 1 / 240;
  var MAX_FRAME = 0.064; /* a frame longer than this is a stall, not motion */

  Fluid.spring = function (options) {
    options = options || {};

    var value = options.from || 0;
    var velocity = options.velocity || 0;
    var target = options.to === undefined ? value : options.to;
    var damping = options.damping === undefined ? 1 : options.damping;
    var response = options.response === undefined ? 0.35 : options.response;
    var precision = options.precision === undefined ? 0.1 : options.precision;
    var onUpdate = options.onUpdate || function () {};
    var onRest = options.onRest || function () {};

    var frame = null;
    var last = 0;
    var carry = 0;

    function omega() {
      return (2 * Math.PI) / response;
    }

    function settled() {
      return Math.abs(target - value) < precision && Math.abs(velocity) < precision * 10;
    }

    function rest() {
      value = target;
      velocity = 0;
      carry = 0;
      onUpdate(value);
      onRest(value);
    }

    function tick(now) {
      frame = null;

      var delta = Math.min((now - last) / 1000, MAX_FRAME);
      last = now;
      carry += delta;

      var w0 = omega();
      var zeta = damping;

      while (carry > 0) {
        var dt = Math.min(carry, STEP);
        carry -= dt;
        var offset = value - target;
        var accel = -w0 * w0 * offset - 2 * zeta * w0 * velocity;
        velocity += accel * dt;
        value += velocity * dt;
      }

      if (settled()) {
        rest();
        return;
      }

      onUpdate(value);
      frame = requestAnimationFrame(tick);
    }

    function start() {
      if (frame !== null) return;
      last = performance.now();
      carry = 0;
      frame = requestAnimationFrame(tick);
    }

    return {
      get value() {
        return value;
      },
      get velocity() {
        return velocity;
      },
      get animating() {
        return frame !== null;
      },

      /** Track a finger: no physics, but keep velocity meaningful for the handoff. */
      set: function (next) {
        this.stop();
        value = next;
        onUpdate(value);
      },

      /**
       * Retarget. Velocity is carried across unless one is handed in, which is
       * what removes the seam between a drag and the animation after it.
       */
      to: function (next, handoffVelocity) {
        target = next;
        if (handoffVelocity !== undefined) velocity = handoffVelocity;

        if (Fluid.reduced()) {
          this.stop();
          rest();
          return this;
        }
        if (settled()) {
          rest();
          return this;
        }
        start();
        return this;
      },

      stop: function () {
        if (frame !== null) cancelAnimationFrame(frame);
        frame = null;
        carry = 0;
        return this;
      },

      /** Jump with no animation and no callbacks beyond the paint. */
      reset: function (next) {
        this.stop();
        value = next;
        target = next;
        velocity = 0;
        onUpdate(value);
        return this;
      }
    };
  };

  /* ── Velocity tracking ────────────────────────────────────────────────────
     The last event's delta is far too noisy to steer an animation with, so keep
     a short window and measure across it. */

  var WINDOW = 100; /* ms */

  Fluid.tracker = function () {
    var samples = [];

    return {
      reset: function () {
        samples.length = 0;
      },
      push: function (position, time) {
        var now = time === undefined ? performance.now() : time;
        samples.push({ position: position, time: now });
        while (samples.length > 2 && now - samples[0].time > WINDOW) samples.shift();
      },
      /** px per second. Zero until there is something to measure. */
      velocity: function () {
        if (samples.length < 2) return 0;
        var first = samples[0];
        var last = samples[samples.length - 1];
        var elapsed = last.time - first.time;
        if (elapsed <= 0) return 0;
        return ((last.position - first.position) / elapsed) * 1000;
      }
    };
  };

  /* ── Momentum projection ──────────────────────────────────────────────────
     Where the content would come to rest if released here — the same
     exponential decay a native scroll view uses. Choosing the snap target from
     the projected point rather than the release point is what lets a short,
     fast flick throw a panel all the way. */

  Fluid.project = function (velocity, decelerationRate) {
    var rate = decelerationRate === undefined ? 0.998 : decelerationRate;
    return ((velocity / 1000) * rate) / (1 - rate);
  };

  /* ── Rubber-banding ───────────────────────────────────────────────────────
     Past a boundary the surface keeps following the finger, just less and less.
     A hard clamp reads as broken; resistance reads as "nothing more here". */

  Fluid.rubberband = function (overshoot, dimension, constant) {
    var c = constant === undefined ? 0.55 : constant;
    if (!dimension) return 0;
    return (overshoot * dimension * c) / (dimension + c * Math.abs(overshoot));
  };

  /**
   * Clamp with give: inside the range it is the identity, outside it resists.
   */
  Fluid.constrain = function (value, min, max, dimension) {
    if (value < min) return min + Fluid.rubberband(value - min, dimension || max - min);
    if (value > max) return max + Fluid.rubberband(value - max, dimension || max - min);
    return value;
  };

  window.Fluid = Fluid;
})();
