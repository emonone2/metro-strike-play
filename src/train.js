// Distance is measured from the dock along the viaduct. All moving subsystems
// sample this one timetable. Switch reference frames only at zero speed at dock.
const run = 8.8,
  travel = 72,
  dwell = 1.6;
const ease = (t) => (1 - Math.cos(Math.PI * Math.min(1, t))) * 0.5;
export class TrainController {
  constructor(emit = () => {}) {
    this.emit = emit;
    this.reset();
  }
  reset(state = "IDLE") {
    this.state = state;
    this.time = this.z = this.speed = 0;
    this.aperture = state === "PLAYER_BOARDING" ? 1 : 0;
    this.requested = this.riding = this.rideRequested = false;
    this.bays = 3;
  }
  get stationZ() {
    return this.riding ? -this.z : 0;
  }
  get trainZ() {
    return this.riding ? 0 : this.z;
  }
  enter(state) {
    this.state = state;
    this.time = 0;
    this.emit(state);
  }
  summon() {
    if (
      !["IDLE", "DEPARTING", "RETURNING"].includes(this.state) ||
      this.riding ||
      this.requested
    )
      return false;
    this.requested = true;
    if (this.state === "IDLE") this.enter("DEPARTING");
    return true;
  }
  open(bays) {
    if (this.state !== "IDLE") return false;
    this.bays = bays;
    this.enter("DOORS_OPENING");
    return true;
  }
  close(reason, x) {
    if (this.state !== "PLAYER_BOARDING") return false;
    if (reason === "dispatch" ? x > 1.08 : x < 2.18) return false;
    this.rideRequested = reason === "ride";
    this.requested = reason === "dispatch";
    this.enter("DOORS_CLOSING");
    return true;
  }
  tick(dt, x) {
    this.time += dt;
    const t = this.time;
    const old = this.z;
    switch (this.state) {
      case "DEPARTING":
        this.z = -travel * ease(t / run);
        if (t >= run) this.enter("RETURNING");
        break;
      case "RETURNING":
        if (t >= dwell && (this.requested || this.riding)) {
          this.requested = false;
          this.enter("APPROACHING");
        }
        break;
      case "APPROACHING":
      case "DECELERATING": {
        const elapsed = t + (this.state === "DECELERATING" ? run / 2 : 0);
        this.z = -travel * (1 - ease(elapsed / run));
        if (elapsed >= run) {
          this.z = 0;
          this.riding = false;
          this.enter("STOPPED");
        } else if (this.state === "APPROACHING" && elapsed >= run / 2) {
          this.enter("DECELERATING");
          this.time = elapsed - run / 2;
        }
        break;
      }
      case "STOPPED":
        if (t >= 0.65) {
          if (this.rideRequested) {
            this.rideRequested = false;
            this.enter("IDLE");
          } else {
            this.bays = 3;
            this.enter("DOORS_OPENING");
          }
        }
        break;
      case "DOORS_OPENING":
        this.aperture = ease(t / 1.1);
        if (this.aperture === 1) this.enter("DOORS_OPEN");
        break;
      case "DOORS_OPEN":
        if (t >= 0.22) this.enter("PLAYER_BOARDING");
        break;
      case "DOORS_CLOSING":
        // Hold for the chime. An obstruction reopens the leaves from their current position.
        if (this.requested ? x > 1.08 : x < 2.18) {
          this.requested = this.rideRequested = false;
          this.enter("DOORS_OPENING");
          this.time = (Math.acos(1 - 2 * this.aperture) * 1.1) / Math.PI;
          break;
        }
        this.aperture = 1 - ease(Math.max(0, t - 0.88) / 1.12);
        if (this.aperture === 0) {
          this.riding = this.rideRequested;
          this.enter(this.requested || this.riding ? "DEPARTING" : "IDLE");
        }
        break;
    }
    this.speed = dt ? (this.z - old) / dt : 0;
  }
}

// Entries are role indices. Everyone in an arriving wave deploys through a door.
// A manifest is issued only at the remote terminus, once per requested service.
export const services = [
  [4, 4, 1, 0, 1, 2],
  [3, 4, 2, 1],
];
export const guardDetail = [
  [3.86, 23, 0],
  [3.04, 32, 1],
  [3.84, 40, 2],
];
export class EnemyWaveManager {
  constructor(routes = services) {
    this.routes = routes.slice(0, 6).map((group) => group.slice(0, 6));
    this.reset();
  }
  reset(completed = 0) {
    this.completed = completed;
    this.incoming = false;
    this.unloading = false;
    this.wave = completed ? completed + 1 : 1;
  }
  get finished() {
    return (
      this.completed === this.routes.length && !this.incoming && !this.unloading
    );
  }
  request() {
    if (this.incoming || this.unloading || this.finished) return false;
    this.incoming = true;
    return true;
  }
  cancelPending() {
    if (this.incoming && this.wave === this.completed + 1)
      this.incoming = false;
  }
  board(spawn) {
    if (!this.incoming || this.wave > this.completed + 1) return;
    this.wave++;
    this.routes[this.completed].forEach((role, i) => {
      const row = Math.floor(i / 2),
        bay = i % 2 ? 43 : 15;
      const e = spawn(
        3.44,
        bay + (bay === 43 ? -1 : 1) * (row * 1.1 + 0.45),
        role,
      );
      e.transit = { bay, delay: row * 0.44 + (i % 2) * 0.08, row };
      e.state = "boarding";
    });
  }
  unload() {
    if (!this.incoming || this.unloading) return;
    this.incoming = false;
    this.unloading = true;
  }
  landed() {
    this.completed++;
    this.unloading = false;
  }
}
