## Context

`ModelViewer` holds the canvas in a frame of fixed height (`STAGE_CLASSES`), with the preset buttons, "Reset view" and "Reflection lines" below it. A `ResizeObserver` on the frame resizes the renderer.

## Goals / Non-Goals

**Goals:** a whole-screen 3D view whose controls, the presets first, stay usable; an exit that works on every device.

**Non-Goals:** full screen for the plan; keeping full screen across page loads.

## Decisions

1. **One element goes full screen.** It holds the frame and the controls. On "Full screen", the viewer marks itself full and asks the browser to show it full screen (`requestFullscreen`). A refusal, or a browser without the API, leaves the CSS fallback in place: the element covers the window (`fixed inset-0`, above the shell). Either way the result looks the same.
2. **Layout in full screen.** The frame fills the element. The controls sit in a bar over the bottom of the view, on the panel colour with a border, so they keep their contrast. The hint line is hidden.
3. **Exits.** "Exit full screen" leaves the browser's full screen if it is on and clears the mark. The browser's own exit (Escape in full screen, a gesture) fires `fullscreenchange`, which clears the mark too. In the fallback, Escape on the viewer leaves.
4. **Framing.** Entering or leaving changes the view's size. On the next frame the renderer is resized, and a selected preset is shown again at once, fitted to the new size. After a drag (no preset selected), the camera stays.
5. **Focus.** Entering moves focus to the canvas, so the arrow keys orbit at once. Leaving returns focus to the "Full screen" control.
