## Context

The 3D model (`guitar-3d-view`) builds the neck as rows of rounded sections from 10 mm behind the nut to the body's neck end. Each row has a `heel` weight that grows smoothly over the last 80 mm. That weight deepens the section to 2 mm short of the body's depth at the neck and narrows it by up to 18 %. The headstock is a slab tilted back 14° about the nut; its face has its own mesh with a rosewood finish. The neck slot's wood covers the neck, the heel cap and the headstock block.

## Goals / Non-Goals

**Goals:**
- Three heel styles, with the heel's length and its gap above the back.
- A volute behind the nut, on or off, with its length.
- A species, or none, for the headstock's face and back veneers.

**Non-Goals:**
- **2D and outputs:** the plan and the print outputs don't change; the heel, volute and veneers exist only on the 3D model.
- **Parts:** the veneers are not chosen from the parts inventory (the owner chose a species list).

## Decisions

### 1. Storage: columns on the design, outside the numeric field list

The settings are stored as seven columns of `guitar_designs`, with defaults that keep today's look:
- `heel_style` text: `rounded` (default), `pointed` or `square`;
- `heel_length_mm`: 40 to 120, default 80;
- `heel_gap_mm`: 0 to 40, default 2;
- `volute` boolean, default false;
- `volute_length_mm`: 20 to 80, default 45;
- `headstock_face_veneer` and `headstock_back_veneer`: null or one of the eight species.

They are not added to `DESIGN_FIELDS`, so the body templates, readouts, tracing and shape defaults stay as they are. The app reads them as one `NeckDetails` value, like the trim.

### 2. Heel gap rather than heel depth

The heel's depth would have to follow the body's depth at the neck, and every change to that depth would invalidate it. The gap above the back is independent of the body: the heel reaches `depth at the neck − gap`. A 40 mm gap on the shallowest body (60 mm) still leaves a 20 mm heel, deeper than the 18 mm shaft.

### 3. Heel styles

Each row's section is half an ellipse-like curve, `x = w cos a`, `z = −d sin(a)^p`. The heel weight `h` (0 along the shaft, 1 at the body) changes it:

| Style | Width at the cap | Profile exponent `p` | Heel weight |
|---|---|---|---|
| Rounded | `1 − 0.18 h sin a` (today) | 0.85 | smoothstep over the length (today) |
| Pointed | `1 − 0.55 h sin a²` | `0.85 + 0.6 h` | smoothstep |
| Square | `1 − 0.04 h sin a` | `0.85 − 0.6 h` | a steeper curve, `k²`, so the heel drops more abruptly |

These are drawing choices, reviewed on a capture; no formula in the specs depends on them.

### 4. Volute

The volute adds up to 5 mm to the neck's depth. Its weight is 1 at the nut and falls smoothly to 0:
- 65 % of its length towards the body;
- 35 % towards the headstock.

The neck's rows start far enough behind the nut to include it. The part behind the nut sits mostly inside the tilted headstock, so the volute blends into the headstock's back.

### 5. Veneers

- **Face:** the face mesh keeps its rosewood finish by default, or takes the chosen species.
- **Back:** a new mesh, `headstockBack`, a thin copy of the paddle 0.05 mm behind the headstock's back. It is empty when the back veneer is None, so the neck's wood shows.
- **Material:** both use a straight-grained species material, like the fretboard's, made once per species.

### 6. Inputs

- **Neck group:** gets the heel and volute inputs.
- **Headstock group:** gets the two veneer selects, passed into `DesignInputs` as extra content per group.
- **Volute length:** shown only while the volute is on.
- **Errors:** out-of-range values show the designers' usual range message and block "Save", as the pickguard position does.
- **Read-only viewers:** the inputs are disabled.
