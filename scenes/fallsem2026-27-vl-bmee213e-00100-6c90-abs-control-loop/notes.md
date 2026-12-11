# ABS — control loop and pressure modulation (slides 69–76)

1. **Purpose.** The full loop is shown. The plot compares vehicle speed with a wheel that locks without ABS (dashed, reaching 0 km/h in about 0.25 s). *Ask:* "The wheel has stopped but the car is still doing 75 km/h. What happens when you turn the steering wheel now?"
2. **Components.** The speed sensor, the ECU and the modulator (inlet valve, outlet valve, accumulator + return pump) light up. *Talking point:* the pole wheel and inductive pickup send a pulse train whose frequency is proportional to wheel speed. *Ask:* "Why does the ECU need all four wheel speeds, not just one?"
3. **Pressure build-up.** With 0 A in the solenoid, the inlet is open and the outlet is closed, so pressure from the master cylinder (MC) reaches the wheel cylinder and pressure rises. *Ask:* "If the ECU or its power fails, what happens to the brakes?" Answer: they still work as normal brakes, without ABS.
4. **Impending lock detected.** Wheel speed falls away from vehicle speed and slip grows. The ECU acts on wheel deceleration/slip crossing a threshold, and estimates a reference vehicle speed. *Ask:* "The car has no sensor for its own speed. How can the ECU know it?"
5. **Hold, then reduce.** In hold, the inlet closes and pressure stays flat. In reduce, the outlet opens and fluid goes to the accumulator, then the return pump sends it back to the MC. The wheel then spins back up. *Ask:* "Why does the driver feel the pedal pulsing during ABS?"
6. **The cycle repeats.** Pressure is re-applied in steps, then held and reduced again. The cycle shown is about 0.25 s (4 Hz); the source gives 4–10 Hz depending on the road. Each phase is named on the coloured bar above the chart. *Ask:* "Would the cycle be faster or slower on ice than on dry asphalt, and why?"

**Simplifications / things to know**
- The cycle is drawn at the slow end of the range (4 Hz) so that each phase block on the bar is wide enough to carry its name. The stepped re-apply (build, short hold, build) is labelled as a single "build-up" block.
- The traces are illustrative, not measured: they start at 80 km/h, decelerate at about 0.57 g, and pressure peaks at 90 bar. Pressure uses the red right-hand axis (0–250 bar) so it sits below the speed curves. The shape follows the slide-76 "pressure modulation during ABS braking" graph: release, hold, stepped re-apply.
- Slide 75 describes a single 3/3 solenoid valve with an "upper" and a "lower" valve. The scene shows these as a separate inlet valve and outlet valve, which is the common 2/2 pair design. The panel shows the 3/3 current levels as "0 A / half / full" (for a 3/3 valve these are typically about 0 / 2 / 5 A).
- Slide 75 says ABS comes in "as soon as the wheel locks". In practice the ECU acts *before* lock, on wheel deceleration or slip. The scene shows that, and it matches slide 69 ("detect the impending wheel lock").
- Slide 73 shows an air-brake (truck) ABS layout with modulator valves and brake chambers. This scene uses the hydraulic car system from slides 75–76. The control loop is the same.
- One wheel channel is shown. A real system has one sensor per wheel and 3–4 modulator channels.
