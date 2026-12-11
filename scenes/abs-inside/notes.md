# Inside the car: how ABS works — teacher notes

Part 3 of the ABS story. An X-ray of the moving car (road scrolls underneath). Right-hand drive.

0. **Inside the car.** The body turns see-through.
1. **Engine, shafts and axles.** Engine and gearbox at the front; the transmission (propeller) shaft spins and carries drive to the differential and rear axle (rear-wheel drive).
2. **The ordinary brakes.** Pedal → master cylinder → brake pipes (glow = pressure) → calipers squeeze the discs.
3. **Without ABS: the wheels lock** (slow motion). Full pressure: every wheel reads 0 km/h while the car is still doing about 40 km/h. The discs stop turning, red LOCKED badges appear, the tyres leave black skid marks and smoke, and you hear the screech (sound on with **V**).
4. **One wheel locks, then the car spins** (slow motion). Under hard braking weight moves forward, so the rear wheels lock first: rear left, then rear right, while the front wheels keep turning (their readouts stay above 0). With no grip at the back, the rear slides down the road's slight slope and the car ends up about 60° sideways. Ask: *why is a locked rear axle more dangerous than a locked front axle?*
5. **What ABS adds.** Wheel-speed sensors, the control unit (computer) and the valve block (one valve per wheel).
6. **Sensors watch every wheel.** A toothed ring turns with each wheel; the sensor counts the teeth. Blue pulses on the wires come faster when the wheel turns faster — a locked wheel sends none.
7. **Release, hold, apply** (slow motion ×12). Valve colours: green apply, amber hold, red release. Each wheel's pipe dims and brightens with its own pressure; the readouts show each wheel's speed and valve.
8. **The brake, up close** (rear-left wheel, slow motion ×20). Looking along the edge of the disc: piston, pad, disc, pad, piston. Apply: the pistons push the pads onto the disc and the pads glow with braking heat. Release: the pads let go (dark, a gap on both sides) and the wheel speeds up again. Ask: *why does the wheel speed up when the pads let go?*
9. **At real speed.** Repeats a real-time ABS stop: about 10 pressure cycles a second in this model; the pedal twitches.

The spin comes from a small planar model of the whole car (four tyres; locked tyres slide at μ_slide·N against their sliding direction; rolling tyres brake at 75% of peak grip and grip sideways with what's left; load moves forward under braking; a 2% road crown gives the sideways nudge). Sound: the screech is synthesised live, louder the faster a tyre slides; with ABS it becomes short chirps.

Simplifications: in the close-up the pad movement is exaggerated (about 100×): in a real ABS stop the pads stay touching and only the squeeze rises and falls. One valve per wheel shown as a single light (real units have an inlet and an outlet valve per wheel plus a return pump); each wheel runs the same model slightly out of step.
