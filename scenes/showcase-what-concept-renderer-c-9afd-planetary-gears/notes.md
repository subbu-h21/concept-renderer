# Planetary (epicyclic) gear set — teacher notes

Gears: sun Zs = 24, three planets Zp = 18, internal ring Zr = 60, module 0.06 (scaled), 20° involute. Zr = Zs + 2Zp, and (Zs + Zr)/3 = 28 is a whole number, so three equally spaced planets can be fitted. All tooth phasing is computed, so the teeth stay meshed in every configuration. Colours: sun = red, planets = blue, ring = purple, carrier = teal. Hatched blocks = brake/clutch jaws holding a member to the casing. Arrows: orange = input, green = output.

1. **Sun, planets, ring and carrier.** This step names the four members, and the Willis equation is in the HUD. Ask the class: "Why must Zr = Zs + 2Zp here?"
2. **Ring held: reduction, i = 1 + Zr/Zs = 3.5.** The carrier turns slowly, in the same direction as the sun (1000 → 286 rpm). Ask: "Put ω_r = 0 into Willis. Can you get 3.5?"
3. **Sun held: overdrive, i = Zr/(Zr+Zs) ≈ 0.714.** The carrier is the input and the ring the output, so the ring turns faster in the same direction (1000 → 1400 rpm). Ask: "What do you get if you swap input and output here?"
4. **Carrier held: reverse, i = −Zr/Zs = −2.5.** The planets act as idlers on fixed pins, so the ring turns backwards (1000 → −400 rpm). Ask: "Why does the number of planets not change the ratio?"
5. **Uses: direct drive.** With the sun and carrier clutched together, the whole set turns as one block (1:1). Talking point: an automatic gearbox gets its gears by applying clutches and band brakes, with no sliding gears. Bicycle hub gears, hybrid e-CVTs and wind turbines use the same idea.

Simplifications: the on-screen spin speeds are slowed down for viewing, and the rpm values in the HUD assume a nominal 1000 rpm input. The animation slows briefly between steps so you can see the change of configuration. The angles use the convention positive = counter-clockwise seen from the front. Housing, bearings and the real clutch packs are left out.
