# Four-stroke petrol engine — teacher notes

1. **The engine in section.** This step names the parts of a single-cylinder DOHC engine cut in half. *Ask:* "Which part turns straight-line motion into rotation, and which part turns rotation back into straight-line motion?" (Answer: the crank and connecting rod do the first; the cams and tappets do the second.)
2. **Intake stroke (0–180°).** The piston goes down, the intake valve is open and blue mixture flows in. The HUD shows about 0.9 bar. *Ask:* "Why does the intake valve stay open past BDC?" (Answer: the incoming charge still has momentum, so the cylinder keeps filling; this improves volumetric efficiency.)
3. **Compression stroke (180–360°).** Both valves are shut, and the gas gets brighter as pressure rises to about 14 bar. The red arrows show the gas force on the crown. *Ask:* "If the compression ratio is 8 : 1, why is the pressure about 15 bar and not 8 bar?" (Answer: the compression is roughly adiabatic, so p ∝ V^−1.3 and the temperature rises too.)
4. **Power stroke (360–540°).** The spark fires, there is an orange flash, peak pressure is about 50 bar and the piston is driven down. The exhaust valve opens about 45° before BDC (blowdown). *Ask:* "This is the only stroke that does work. What keeps the engine turning through the other three?" (Answer: the flywheel and crank inertia, or the other cylinders in a multi-cylinder engine.)
5. **Exhaust stroke (540–720°).** The exhaust valve is open and grey particles are pushed out. At TDC both valves are slightly open (overlap). *Ask:* "What could go wrong if the valve overlap were very large at low speed?"
6. **Two crank turns per cycle (rear view).** The 18-tooth crank sprocket drives the 36-tooth cam sprockets through a toothed belt, so N_cam = N_crank / 2. Watch the orange timing marks. *Ask:* "How many times does each valve open per crank revolution? How many power strokes are there per revolution?" (Answer: ½ and ½.)

## Simplifications and exaggerations
- The kinematics follow the exact slider-crank equation, y = r cos θ + √(L² − r² sin² θ), with L/r = 3.5. The valves and cams are driven from the same crank angle (cam angle = θ/2).
- Valve timing: IVO 5° BTDC, IVC 45° ABDC, EVO 45° BBDC, EVC 5° ATDC. These are typical figures, not from a specific engine. Ideal textbook diagrams open and close the valves exactly at the dead centres. Point out the difference.
- The spark is shown at TDC to keep the steps clean. Real engines fire about 10–30° BTDC (spark advance).
- Valve lift is exaggerated by about 40% so it is easy to see. The pressures come from a simple model (n = 1.3, combustion multiplies pressure by 4). They are illustrative, not measured.
- The gas-force arrows are proportional to gauge pressure (50 bar ≈ the full piston height). This makes them short at 7 bar and gone after blowdown; that is correct, not a bug.
- The overhung crank (one web) and the rear-mounted belt keep the section view uncluttered. Most car engines have full crank throws and a chain or belt at the front.
